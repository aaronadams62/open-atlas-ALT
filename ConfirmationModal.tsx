// Confirmation Modal Component
// Displays sensitive action confirmation dialog (Improvement #5)

import React from 'react';

export interface ConfirmationModalProps {
  action: string;
  params: any;
  pageUrl: string;
  screenshot?: string;
  onApprove: () => void;
  onCancel: () => void;
}

export function ConfirmationModal({
  action,
  params,
  pageUrl,
  screenshot,
  onApprove,
  onCancel
}: ConfirmationModalProps) {
  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.85)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10000,
      padding: '20px'
    }}>
      <div style={{
        background: '#1e1e1e',
        borderRadius: '12px',
        maxWidth: '600px',
        width: '100%',
        maxHeight: '80vh',
        overflow: 'auto',
        border: '2px solid #FFA726',
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)'
      }}>
        {/* Header */}
        <div style={{
          padding: '20px',
          borderBottom: '1px solid #333',
          background: '#252525'
        }}>
          <div style={{
            fontSize: '18px',
            fontWeight: 'bold',
            color: '#FFA726',
            marginBottom: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>🔒</span>
            <span>Action Confirmation Required</span>
          </div>
          <div style={{
            fontSize: '12px',
            color: '#888'
          }}>
            This action requires your approval before proceeding
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '20px' }}>
          {/* Action Details */}
          <div style={{
            marginBottom: '16px',
            padding: '12px',
            background: '#252525',
            borderRadius: '6px',
            border: '1px solid #333'
          }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>
              Action
            </div>
            <div style={{
              fontSize: '14px',
              fontWeight: '500',
              fontFamily: 'monospace',
              color: '#FFA726'
            }}>
              {action}
            </div>
          </div>

          {/* Parameters */}
          <div style={{
            marginBottom: '16px',
            padding: '12px',
            background: '#252525',
            borderRadius: '6px',
            border: '1px solid #333'
          }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>
              Parameters
            </div>
            <pre style={{
              fontSize: '12px',
              fontFamily: 'monospace',
              color: '#e0e0e0',
              margin: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word'
            }}>
              {JSON.stringify(params, null, 2)}
            </pre>
          </div>

          {/* Page URL */}
          <div style={{
            marginBottom: '16px',
            padding: '12px',
            background: '#252525',
            borderRadius: '6px',
            border: '1px solid #333'
          }}>
            <div style={{ fontSize: '12px', color: '#888', marginBottom: '6px' }}>
              Page
            </div>
            <div style={{
              fontSize: '12px',
              color: '#e0e0e0',
              wordBreak: 'break-all'
            }}>
              {pageUrl}
            </div>
          </div>

          {/* Screenshot (if available) */}
          {screenshot && (
            <div style={{
              marginBottom: '16px',
              padding: '12px',
              background: '#252525',
              borderRadius: '6px',
              border: '1px solid #333'
            }}>
              <div style={{ fontSize: '12px', color: '#888', marginBottom: '8px' }}>
                Current Screenshot
              </div>
              <img
                src={screenshot}
                alt="Current page state"
                style={{
                  width: '100%',
                  border: '1px solid #444',
                  borderRadius: '4px'
                }}
              />
            </div>
          )}

          {/* Warning */}
          <div style={{
            padding: '12px',
            background: '#2d1f00',
            borderRadius: '6px',
            border: '1px solid #FFA726',
            marginBottom: '20px'
          }}>
            <div style={{ fontSize: '12px', color: '#FFA726', lineHeight: '1.6' }}>
              ⚠️ This action has been flagged as sensitive. Please review the details above and confirm that you want to proceed.
            </div>
          </div>

          {/* Buttons */}
          <div style={{
            display: 'flex',
            gap: '12px',
            justifyContent: 'flex-end'
          }}>
            <button
              onClick={onCancel}
              style={{
                padding: '10px 20px',
                background: '#333',
                color: '#e0e0e0',
                border: '1px solid #555',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#444';
                e.currentTarget.style.borderColor = '#666';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#333';
                e.currentTarget.style.borderColor = '#555';
              }}
            >
              Cancel
            </button>
            <button
              onClick={onApprove}
              style={{
                padding: '10px 20px',
                background: '#FFA726',
                color: '#000',
                border: 'none',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '600',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#FFB74D';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#FFA726';
              }}
            >
              ✓ Approve
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
