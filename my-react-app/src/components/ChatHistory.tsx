import React, { useRef, useEffect } from 'react';
import type { Message } from '../types/chat';
import styles from '../css/ChatInput.module.css';

interface ChatHistoryProps {
  messages: Message[];
  isLoading: boolean;
}

export default function ChatHistory({ messages, isLoading }: ChatHistoryProps): React.JSX.Element {
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = (): void => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // 메시지 내용이 한 글자씩 이어붙을 때마다 최하단으로 부드럽게 스크롤
  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  return (
    <div className={styles.messageList}>
      {messages.map((msg, index) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={index}
            className={`${styles.messageRow} ${
              isUser ? styles.userRow : styles.assistantRow
            }`}
          >
            <div className={isUser ? styles.userBubble : styles.assistantBubble}>
              <div>{msg.content || (isLoading && !isUser ? '답변을 작성하고 있습니다...' : '')}</div>
              {msg.timestamp && (
                <div className={styles.timestampText}>{msg.timestamp}</div>
              )}
            </div>
          </div>
        );
      })}

      <div ref={messagesEndRef} />
    </div>
  );
}