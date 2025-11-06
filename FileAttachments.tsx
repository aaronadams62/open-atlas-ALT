// File Attachments Component
// Drag-and-drop interface for uploading images, PDFs, and documents

import React, { useState, useRef } from 'react';

export interface AttachedFile {
  id: string;
  name: string;
  type: string;
  size: number;
  dataUrl: string; // base64 data URL for images, or text content for text files
  preview?: string; // thumbnail or text preview
}

export interface FileAttachmentsProps {
  attachments: AttachedFile[];
  onAttachmentsChange: (files: AttachedFile[]) => void;
  disabled?: boolean;
}

export function FileAttachments({ attachments, onAttachmentsChange, disabled }: FileAttachmentsProps) {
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
    setIsDragging(false);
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

    // Reset input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processFiles = async (files: File[]) => {
    const maxSize = 10 * 1024 * 1024; // 10MB max per file
    const validFiles: AttachedFile[] = [];

    for (const file of files) {
      // Check file size
      if (file.size > maxSize) {
        alert(`File "${file.name}" is too large. Maximum size is 10MB.`);
        continue;
      }

      // Check file type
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
        // Return first 200 chars as preview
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
    <div>
      {/* Drop Zone */}
      {attachments.length === 0 && (
        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          onClick={() => !disabled && fileInputRef.current?.click()}
          style={{
            border: isDragging ? '2px dashed #4a9eff' : '2px dashed #444',
            borderRadius: '8px',
            padding: '20px',
            textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer',
            background: isDragging ? '#1e3a5f' : '#1a1a1a',
            transition: 'all 0.2s',
            opacity: disabled ? 0.5 : 1
          }}
        >
          <div style={{ fontSize: '32px', marginBottom: '8px' }}>📎</div>
          <div style={{ fontSize: '13px', color: '#888', marginBottom: '4px' }}>
            {isDragging ? 'Drop files here' : 'Drag & drop files here'}
          </div>
          <div style={{ fontSize: '11px', color: '#666' }}>
            or click to browse
          </div>
          <div style={{ fontSize: '10px', color: '#555', marginTop: '8px' }}>
            Supported: Images, PDFs, Text files (max 10MB each)
          </div>
        </div>
      )}

      {/* Attached Files List */}
      {attachments.length > 0 && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          marginBottom: '8px'
        }}>
          {attachments.map(file => (
            <div
              key={file.id}
              style={{
                display: 'flex',
                gap: '8px',
                padding: '8px',
                background: '#1e1e1e',
                borderRadius: '6px',
                border: '1px solid #333',
                alignItems: 'center'
              }}
            >
              {/* Preview */}
              <div style={{
                width: '40px',
                height: '40px',
                flexShrink: 0,
                borderRadius: '4px',
                overflow: 'hidden',
                background: '#2a2a2a',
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
                  <span style={{ fontSize: '20px' }}>📄</span>
                ) : (
                  <span style={{ fontSize: '20px' }}>📝</span>
                )}
              </div>

              {/* File Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '12px',
                  color: '#e0e0e0',
                  fontWeight: '500',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap'
                }}>
                  {file.name}
                </div>
                <div style={{ fontSize: '10px', color: '#666' }}>
                  {formatFileSize(file.size)}
                </div>
              </div>

              {/* Remove Button */}
              <button
                onClick={() => removeFile(file.id)}
                disabled={disabled}
                style={{
                  padding: '4px 8px',
                  fontSize: '12px',
                  background: '#333',
                  color: '#888',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.5 : 1
                }}
                onMouseEnter={(e) => {
                  if (!disabled) {
                    e.currentTarget.style.background = '#444';
                    e.currentTarget.style.color = '#e0e0e0';
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = '#333';
                  e.currentTarget.style.color = '#888';
                }}
              >
                ✕
              </button>
            </div>
          ))}

          {/* Add More Button */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
            style={{
              padding: '8px',
              fontSize: '12px',
              background: '#2a2a2a',
              color: '#888',
              border: '1px dashed #444',
              borderRadius: '6px',
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.5 : 1,
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => {
              if (!disabled) {
                e.currentTarget.style.background = '#333';
                e.currentTarget.style.borderColor = '#666';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#2a2a2a';
              e.currentTarget.style.borderColor = '#444';
            }}
          >
            + Add more files
          </button>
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
    </div>
  );
}
