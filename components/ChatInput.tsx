import React from 'react';
import { FileAttachmentsInline } from '../FileAttachmentsInline';
import type { AttachedFile } from '../types';

interface ChatInputProps {
    input: string;
    setInput: (input: string) => void;
    attachments: AttachedFile[];
    setAttachments: (attachments: AttachedFile[]) => void;
    isLoading: boolean;
    handleSubmit: (e: React.FormEvent) => void;
    stop: () => void;
    onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
    input,
    setInput,
    attachments,
    setAttachments,
    isLoading,
    handleSubmit,
    stop,
    onKeyDown
}) => {
    return (
        <form className="input-form" onSubmit={handleSubmit} style={{ position: 'relative' }}>
            <FileAttachmentsInline
                attachments={attachments}
                onAttachmentsChange={setAttachments}
                disabled={isLoading}
            />

            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        // Allow parent to handle keys first (e.g., for autocomplete)
                        if (onKeyDown) {
                            onKeyDown(e);
                            if (e.defaultPrevented) return;
                        }

                        // Prevent Enter from triggering unintended actions when submit is disabled
                        if (e.key === 'Enter' && !input.trim() && attachments.length === 0) {
                            e.preventDefault();
                        }
                    }}
                    placeholder="Message Atlas..."
                    disabled={isLoading}
                    className="chat-input"
                    style={{ flex: 1 }}
                />

                {/* Attach Files Button */}
                <button
                    type="button"
                    onClick={() => {
                        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
                        if (fileInput) fileInput.click();
                    }}
                    disabled={isLoading}
                    className="settings-icon-btn"
                    title="Attach files"
                    style={{
                        fontSize: '18px',
                        padding: '8px 12px',
                        background: '#2a2a2a',
                        border: '1px solid #444',
                        borderRadius: '6px',
                        cursor: isLoading ? 'not-allowed' : 'pointer',
                        opacity: isLoading ? 0.5 : 1
                    }}
                >
                    📎
                </button>

                {/* Send/Stop Button */}
                {isLoading ? (
                    <button
                        type="button"
                        onClick={stop}
                        className="send-button stop-button"
                    >
                        ⬛
                    </button>
                ) : (
                    <button
                        type="submit"
                        disabled={!input.trim() && attachments.length === 0}
                        className="send-button"
                    >
                        ⏎
                    </button>
                )}
            </div>
        </form>
    );
};
