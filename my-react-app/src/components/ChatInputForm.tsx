import React from 'react';
import styles from '../css/ChatInput.module.css';

interface ChatInputFormProps {
  prompt: string;
  setPrompt: (value: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  isLoading: boolean;
}

export default function ChatInputForm({
  prompt,
  setPrompt,
  onSubmit,
  isLoading
}: ChatInputFormProps): React.JSX.Element {
  return (
    <form className={styles.inputForm} onSubmit={onSubmit}>
      <input
        type="text"
        className={styles.textInput}
        value={prompt}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPrompt(e.target.value)}
        placeholder="Enter text here"
        disabled={isLoading}
      />
      <button
        type="submit"
        className={styles.submitButton}
        disabled={isLoading || !prompt.trim()}
      >
        Submit
      </button>
    </form>
  );
}