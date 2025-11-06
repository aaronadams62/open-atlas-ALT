// Context Usage Bar Component
// Displays token usage progress bar for browser tools
// Force rebuild - Collapsible functionality added

import React, { useState } from 'react';
import type { ContextUsage } from './types';

export interface ContextUsageBarProps {
  contextUsage: ContextUsage;
}

export function ContextUsageBar({ contextUsage }: ContextUsageBarProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div style={{
      background: '#1e1e1e',
      borderTop: '1px solid #333',
      borderBottom: '1px solid #333'
    }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 16px',
          cursor: 'pointer',
          userSelect: 'none',
          transition: 'background-color 0.15s ease'
        }}
        onClick={(e) => {
          e.stopPropagation();
          setIsExpanded(!isExpanded);
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#252525';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent';
        }}
        title={isExpanded ? 'Click to collapse' : 'Click to expand'}
      >
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontSize: '11px',
          color: '#888',
          flex: 1
        }}>
          <span style={{
            fontSize: '14px',
            transition: 'transform 0.2s ease',
            transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 'bold',
            lineHeight: '1',
            width: '20px',
            height: '20px',
            textAlign: 'center',
            background: '#333',
            borderRadius: '3px',
            marginRight: '4px'
          }}>
            ▼
          </span>
          <span>
            Context Usage {
              contextUsage.countingMethod === 'server' ? '(Server)' :
              contextUsage.countingMethod === 'tokenizer' ? `(${contextUsage.modelType?.toUpperCase()} Tokenizer)` :
              `(${contextUsage.modelType?.toUpperCase()} Heuristic)`
            }
          </span>
        </div>
        {!isExpanded && (
          <span style={{
            fontSize: '11px',
            color: contextUsage.percentage >= 95 ? '#F44336' :
                  contextUsage.percentage >= 75 ? '#FFA726' :
                  contextUsage.percentage >= 50 ? '#FDD835' : '#4CAF50'
          }}>
            {(contextUsage.actualTokens?.totalTokens || contextUsage.estimatedTokens).toLocaleString()} / {contextUsage.maxTokens.toLocaleString()} ({contextUsage.percentage.toFixed(1)}%)
          </span>
        )}
        {isExpanded && (
          <span style={{ fontSize: '11px', color: '#888' }}>
            {(contextUsage.actualTokens?.totalTokens || contextUsage.estimatedTokens).toLocaleString()} / {contextUsage.maxTokens.toLocaleString()} tokens
          </span>
        )}
      </div>
      
      {isExpanded && (
        <div style={{ padding: '0 16px 8px 16px' }}>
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
            {contextUsage.actualTokens ? (
              <>
                <span>Prompt: {contextUsage.actualTokens.promptTokens.toLocaleString()}</span>
                <span>Completion: {contextUsage.actualTokens.completionTokens.toLocaleString()}</span>
                <span>Total: {contextUsage.actualTokens.totalTokens.toLocaleString()}</span>
              </>
            ) : (
              <>
                <span>Text: {contextUsage.textTokens.toLocaleString()}</span>
                <span>Images: {contextUsage.imageTokens.toLocaleString()}</span>
              </>
            )}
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
      )}
    </div>
  );
}
