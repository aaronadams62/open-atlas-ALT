// Command Palette Component
// Keyboard-driven command launcher (Alt+K)

import React, { useState, useEffect, useRef } from 'react';

export interface Command {
  id: string;
  title: string;
  description: string;
  icon: string;
  keywords: string[];
  action: () => void;
  shortcut?: string;
}

export interface CommandPaletteProps {
  commands: Command[];
  onClose: () => void;
  isOpen: boolean;
}

export function CommandPalette({ commands, onClose, isOpen }: CommandPaletteProps) {
  const [search, setSearch] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Filter commands based on search
  const filteredCommands = commands.filter(cmd => {
    const searchLower = search.toLowerCase();
    return (
      cmd.title.toLowerCase().includes(searchLower) ||
      cmd.description.toLowerCase().includes(searchLower) ||
      cmd.keywords.some(k => k.toLowerCase().includes(searchLower))
    );
  });

  // Reset selection when search changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [search]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev =>
            prev < filteredCommands.length - 1 ? prev + 1 : prev
          );
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => prev > 0 ? prev - 1 : prev);
          break;
        case 'Enter':
          e.preventDefault();
          if (filteredCommands[selectedIndex]) {
            filteredCommands[selectedIndex].action();
            onClose();
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredCommands, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '15vh'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '600px',
          maxWidth: '90vw',
          background: '#1e1e1e',
          borderRadius: '12px',
          border: '1px solid #444',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div style={{
          padding: '16px',
          borderBottom: '1px solid #333'
        }}>
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a command or search..."
            style={{
              width: '100%',
              padding: '12px',
              background: '#252525',
              color: '#e0e0e0',
              border: '1px solid #444',
              borderRadius: '6px',
              fontSize: '14px',
              outline: 'none'
            }}
            onFocus={(e) => {
              e.target.style.borderColor = '#4a9eff';
            }}
            onBlur={(e) => {
              e.target.style.borderColor = '#444';
            }}
          />
        </div>

        {/* Command List */}
        <div style={{
          maxHeight: '400px',
          overflowY: 'auto'
        }}>
          {filteredCommands.length === 0 ? (
            <div style={{
              padding: '40px 20px',
              textAlign: 'center',
              color: '#666',
              fontSize: '13px'
            }}>
              No commands found for "{search}"
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => (
              <div
                key={cmd.id}
                onClick={() => {
                  cmd.action();
                  onClose();
                }}
                style={{
                  padding: '12px 16px',
                  background: idx === selectedIndex ? '#2a2a2a' : 'transparent',
                  borderLeft: idx === selectedIndex ? '3px solid #4a9eff' : '3px solid transparent',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}
                onMouseEnter={() => setSelectedIndex(idx)}
              >
                <div style={{ fontSize: '20px', flexShrink: 0 }}>
                  {cmd.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: '13px',
                    fontWeight: '500',
                    color: '#e0e0e0',
                    marginBottom: '2px'
                  }}>
                    {cmd.title}
                  </div>
                  <div style={{
                    fontSize: '11px',
                    color: '#888',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}>
                    {cmd.description}
                  </div>
                </div>
                {cmd.shortcut && (
                  <div style={{
                    fontSize: '10px',
                    color: '#666',
                    background: '#252525',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    border: '1px solid #333',
                    fontFamily: 'monospace',
                    flexShrink: 0
                  }}>
                    {cmd.shortcut}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '8px 16px',
          borderTop: '1px solid #333',
          background: '#1a1a1a',
          fontSize: '10px',
          color: '#666',
          display: 'flex',
          gap: '12px'
        }}>
          <span>↑↓ Navigate</span>
          <span>↵ Select</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
}
