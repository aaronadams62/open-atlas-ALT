// Context Usage Bar Component
// Displays token usage progress bar for browser tools

import React from 'react';
import type { ContextUsage } from './types';

export interface ContextUsageBarProps {
  contextUsage: ContextUsage;
}

export function ContextUsageBar({ contextUsage }: ContextUsageBarProps) {
  return (
    <div style={{
      padding: '8px 16px',
      background: '#1e1e1e',
      borderTop: '1px solid #333',
      borderBottom: '1px solid #333'
    }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '4px',
        fontSize: '11px',
        color: '#888'
      }}>
        <span>Context Usage</span>
        <span>
          {contextUsage.estimatedTokens.toLocaleString()} / {contextUsage.maxTokens.toLocaleString()} tokens
        </span>
      </div>
      <div style={{
        width: '100%',
        height: '6px',
        background: '#2d2d2d',
        borderRadius: '3px',
        overflow: 'hidden'
      }}>
        <div style={{
          width: `${contextUsage.percentage}%`,
          height: '100%',
          background: contextUsage.percentage >= 95 ? '#F44336' :
                      contextUsage.percentage >= 75 ? '#FFA726' :
                      contextUsage.percentage >= 50 ? '#FDD835' :
                      '#4CAF50',
          transition: 'width 0.3s ease, background 0.3s ease'
        }} />
      </div>
      <div style={{
        fontSize: '10px',
        color: '#666',
        marginTop: '4px',
        display: 'flex',
        justifyContent: 'space-between'
      }}>
        <span>Text: {contextUsage.textTokens.toLocaleString()}</span>
        <span>Images: {contextUsage.imageTokens.toLocaleString()}</span>
      </div>
      {contextUsage.percentage >= 90 && (
        <div style={{
          marginTop: '8px',
          padding: '6px',
          background: '#2d1a00',
          borderRadius: '4px',
          border: '1px solid #FFA726',
          fontSize: '11px',
          color: '#FFA726',
          textAlign: 'center'
        }}>
          ⚠️ Context window nearly full - consider starting a new chat
        </div>
      )}
    </div>
  );
}
