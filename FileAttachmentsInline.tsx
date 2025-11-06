// Inline File Attachments Component
// Compact file attachment UI integrated into message input bar

import React, { useState, useRef } from 'react';

export interface AttachedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  preview?: string;
}

export interface FileAttachmentsInlineProps {
  attachments: AttachedFile[];
  onAttachmentsChange: (files: AttachedFile[]) => void;
  disabled?: boolean;
}

export function FileAttachmentsInline({ attachments, onAttachmentsChange, disabled }: FileAttachmentsInlineProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Only set dragging to false if we're leaving the entire component
    if (e.currentTarget === e.target) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (disabled) return;

    const files = Array.from(e.dataTransfer.files);
    await processFiles(files);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || disabled) return;

    const files = Array.from(e.target.files);
    await processFiles(files);

    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processFiles = async (files: File[]) => {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const validFiles: AttachedFile[] = [];

    for (const file of files) {
      if (file.size > maxSize) {
        alert(`File "${file.name}" is too large. Maximum size is 10MB.`);
        continue;
      }

      const isImage = file.type.startsWith('image/');
      const isPDF = file.type === 'application/pdf';
      const isText = file.type.startsWith('text/') ||
                     file.name.endsWith('.md') ||
                     file.name.endsWith('.json') ||
                     file.name.endsWith('.txt');

      if (!isImage && !isPDF && !isText) {
        alert(`File type "${file.type}" is not supported. Supported types: images, PDFs, and text files.`);
        continue;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file);
        const preview = isImage ? dataUrl :
                       isText ? await readFileAsText(file) :
                       isPDF ? '📄 PDF Document' : '';

        validFiles.push({
          id: `file_${Date.now()}_${Math.random()}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl,
          preview
        });
      } catch (error) {
        console.error(`Failed to read file "${file.name}":`, error);
        alert(`Failed to read file "${file.name}"`);
      }
    }

    if (validFiles.length > 0) {
      onAttachmentsChange([...attachments, ...validFiles]);
    }
  };

  const readFileAsDataUrl = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const readFileAsText = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        resolve(text.length > 200 ? text.slice(0, 200) + '...' : text);
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  };

  const removeFile = (fileId: string) => {
    onAttachmentsChange(attachments.filter(f => f.id !== fileId));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{
        position: 'relative',
        width: '100%'
      }}
    >
      {/* Drag Overlay */}
      {isDragging && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(74, 158, 255, 0.1)',
          border: '2px dashed #4a9eff',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10,
          pointerEvents: 'none'
        }}>
          <div style={{
            fontSize: '14px',
            color: '#4a9eff',
            fontWeight: '500'
          }}>
            📎 Drop files here
          </div>
        </div>
      )}

      {/* Attached Files - Compact Chips */}
      {attachments.length > 0 && (
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          marginBottom: '8px',
          padding: '8px 8px 0 8px'
        }}>
          {attachments.map(file => (
            <div
              key={file.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 8px',
                background: '#2a2a2a',
                borderRadius: '12px',
                border: '1px solid #444',
                maxWidth: '200px'
              }}
            >
              {/* File Icon/Preview */}
              <div style={{
                width: '20px',
                height: '20px',
                flexShrink: 0,
                borderRadius: '3px',
                overflow: 'hidden',
                background: '#1a1a1a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                {file.type.startsWith('image/') ? (
                  <img
                    src={file.dataUrl}
                    alt={file.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover'
                    }}
                  />
                ) : file.type === 'application/pdf' ? (
                  <span style={{ fontSize: '12px' }}>📄</span>
                ) : (
                  <span style={{ fontSize: '12px' }}>📝</span>
                )}
              </div>

              {/* File Name */}
              <div style={{
                fontSize: '11px',
                color: '#e0e0e0',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
                minWidth: 0
              }}>
                {file.name}
              </div>

              {/* Remove Button */}
              <button
                onClick={() => removeFile(file.id)}
                disabled={disabled}
                style={{
                  padding: 0,
                  width: '16px',
                  height: '16px',
                  fontSize: '10px',
                  background: 'transparent',
                  color: '#888',
                  border: 'none',
                  borderRadius: '50%',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
                onMouseEnter={(e) => {
                  if (!disabled) {
                    e.currentTarget.style.background = '#444';
                    e.currentTarget.style.color = '#fff';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = '#888';
                }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md,.json,text/*"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {/* Attach Button (exposed to parent via ref) */}
      <button
        type="button"
        onClick={() => !disabled && fileInputRef.current?.click()}
        disabled={disabled}
        title="Attach files"
        style={{
          display: 'none' // Will be shown by parent
        }}
        data-attach-button="true"
      >
        📎
      </button>
    </div>
  );
}
