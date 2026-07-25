export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string; // 작성 시간 필드 추가
}

export interface ChatRequest {
  sessionId: string;
  prompt: string;
}

export interface ChatResponse {
  success: boolean;
  message: string;
}