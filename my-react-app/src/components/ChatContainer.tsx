import React, { useState, useEffect, useRef } from 'react';
import type { Message, ChatRequest } from '../types/chat';
import ChatHistory from './ChatHistory';
import ChatInputForm from './ChatInputForm';
import styles from '../css/ChatInput.module.css';

export default function ChatContainer(): React.JSX.Element {
  const [prompt, setPrompt] = useState<string>('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string>('');

  // 타이핑 효과용 큐 및 인터벌 참조
  const typingQueueRef = useRef<string>('');
  const intervalRef = useRef<number | null>(null);


  const [sessionId] = useState<string>(() => {
    const savedSessionId = localStorage.getItem('chat_session_id');
    if (savedSessionId) {
      return savedSessionId;
    }
    const newSessionId = 'session_' + Math.random().toString(36).substring(2, 11);
    localStorage.setItem('chat_session_id', newSessionId);
    return newSessionId;
  });

  const getCurrentTime = (): string => {
    return new Date().toLocaleTimeString('ko-KR', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  // 타이핑 효과를 처리하는 루프 시작
  const startTypingEffect = () => {
    if (intervalRef.current) return;

    // window.setInterval을 사용하여 브라우저 타이머 ID(number) 반환
    intervalRef.current = window.setInterval(() => {
      if (typingQueueRef.current.length > 0) {
        const nextChar = typingQueueRef.current.charAt(0);
        typingQueueRef.current = typingQueueRef.current.slice(1);

        setMessages((prevMessages) => {
          const updated = [...prevMessages];
          const lastIndex = updated.length - 1;

          if (lastIndex >= 0 && updated[lastIndex].role === 'assistant') {
            updated[lastIndex] = {
              ...updated[lastIndex],
              content: updated[lastIndex].content + nextChar,
            };
          }
          return updated;
        });
      }
    }, 25);
  };

  // 타이핑 루프 정지
  const stopTypingEffect = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopTypingEffect();
  }, []);

  const sendChatRequestStream = async (textToSend: string): Promise<void> => {
    setIsLoading(true);
    setErrorMessage('');
    typingQueueRef.current = '';

    const assistantTime = getCurrentTime();
    setMessages((prev) => [
      ...prev,
      {
        role: 'assistant',
        content: '',
        timestamp: assistantTime,
      },
    ]);

    try {
      const requestBody: ChatRequest = {
        sessionId: sessionId,
        prompt: textToSend,
      };

      const baseUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

      const response = await fetch(`${baseUrl}/openai/chat-stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok || !response.body) {
        throw new Error(`스트리밍 요청 실패 (상태 코드: ${response.status})`);
      }

      const reader = response.body.getReader();
      
      // ★ stream: true 옵션을 준 TextDecoder를 루프 외부에서 단일 생성하여 바이트 파편 보완
      const decoder = new TextDecoder('utf-8');
      let isDone = false;
      let buffer = ''; // 불완전하게 수신된 line 보관용 버퍼

      startTypingEffect();

      while (!isDone) {
        const { value, done } = await reader.read();
        if (done) break;

        // stream: true 옵션으로 멀티바이트(한글) 깨짐 방지
        buffer += decoder.decode(value, { stream: true });
        
        const lines = buffer.split('\n');
        // 마지막 완성되지 않은 라인은 다음 버퍼로 이관
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmedLine = line.trim();
          if (trimmedLine.startsWith('data:')) {
            const dataStr = trimmedLine.replace(/^data:/, '').trim();
            if (!dataStr) continue;

            try {
              const parsed = JSON.parse(dataStr);

              if (parsed.done) {
                isDone = true;
                break;
              }

              // content 텍스트 추출 (공백 포함)
              if (parsed.content) {
                typingQueueRef.current += parsed.content;
              }
            } catch (err) {
              // 파싱 미완성 건 무시
            }
          }
        }
      }

      // 버퍼에 남아있는 데이터 최종 처리
      if (buffer.trim().startsWith('data:')) {
        const dataStr = buffer.trim().replace(/^data:/, '').trim();
        try {
          const parsed = JSON.parse(dataStr);
          if (parsed.content) {
            typingQueueRef.current += parsed.content;
          }
        } catch (e) {}
      }

      // 큐에 남은 글자가 모두 출력될 때까지 대기
      await new Promise<void>((resolve) => {
        const checkQueue = window.setInterval(() => {
          if (typingQueueRef.current.length === 0) {
            clearInterval(checkQueue);
            resolve();
          }
        }, 50);
      });

      setLastFailedPrompt('');
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('알 수 없는 오류가 발생했습니다.');
      }
      setLastFailedPrompt(textToSend);
    } finally {
      stopTypingEffect();
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isLoading) {
      return;
    }

    const newUserMessage: Message = {
      role: 'user',
      content: trimmedPrompt,
      timestamp: getCurrentTime(),
    };

    setMessages((prev) => [...prev, newUserMessage]);
    setPrompt('');
    await sendChatRequestStream(trimmedPrompt);
  };

  const handleRetry = async (): Promise<void> => {
    if (lastFailedPrompt) {
      await sendChatRequestStream(lastFailedPrompt);
    }
  };

  return (
    <div className={styles.cardContainer}>
      <h1 className={styles.headerTitle}>Your Own Chatbot</h1>
      <ChatHistory messages={messages} isLoading={isLoading} />

      {errorMessage && (
        <div style={{ textAlign: 'center', marginBottom: '10px' }}>
          <p className={styles.errorText}>{errorMessage}</p>
          {lastFailedPrompt && (
            <button
              onClick={handleRetry}
              disabled={isLoading}
              style={{
                marginTop: '6px',
                padding: '4px 12px',
                backgroundColor: '#ff4d4f',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
              }}
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      <ChatInputForm
        prompt={prompt}
        setPrompt={setPrompt}
        onSubmit={handleSubmit}
        isLoading={isLoading}
      />
    </div>
  );
}