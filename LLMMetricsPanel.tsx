// LLM Metrics Panel Component
// Displays local LLM health metrics (Improvement #7)

import React from 'react';
import type { LLMMetrics } from './useLLMMetrics';

export interface LLMMetricsPanelProps {
  metrics: LLMMetrics;
  onCheckHealth: () => void;
  isChecking?: boolean;
}

export function LLMMetricsPanel({ metrics, onCheckHealth, isChecking }: LLMMetricsPanelProps) {
  if (metrics.status === 'unknown' && metrics.totalRequests === 0) {
    return null; // Don't show panel if no data yet
  }

  const statusColors = {
    healthy: '#4CAF50',
    degraded: '#FFA726',
    error: '#F44336',
    unknown: '#888'
  };

  const statusColor = statusColors[metrics.status];
  const successRate = metrics.totalRequests > 0
    ? ((metrics.successfulRequests / metrics.totalRequests) * 100).toFixed(1)
    : '0.0';

  return (
    <div style={{
      padding: '12px 16px',
      background: '#1a1a1a',
      borderTop: '1px solid #333',
      borderBottom: '1px solid #333',
      fontSize: '11px'
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '8px'
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontWeight: 'bold',
          color: '#888'
        }}>
          <span style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: statusColor,
            boxShadow: `0 0 8px ${statusColor}`
          }} />
          <span>LLM Health</span>
          <span style={{ color: statusColor, textTransform: 'uppercase', fontSize: '10px' }}>
            {metrics.status}
          </span>
        </div>
        <button
          onClick={onCheckHealth}
          disabled={isChecking}
          style={{
            padding: '4px 8px',
            background: '#333',
            color: '#e0e0e0',
            border: '1px solid #555',
            borderRadius: '4px',
            cursor: isChecking ? 'not-allowed' : 'pointer',
            fontSize: '10px',
            opacity: isChecking ? 0.5 : 1
          }}
        >
          {isChecking ? '⏳ Checking...' : '🔄 Check'}
        </button>
      </div>

      {/* Metrics Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '8px',
        marginBottom: '8px'
      }}>
        {/* Latency */}
        <div style={{
          padding: '6px',
          background: '#252525',
          borderRadius: '4px',
          border: '1px solid #333'
        }}>
          <div style={{ color: '#666', marginBottom: '2px' }}>Avg Latency</div>
          <div style={{ color: '#e0e0e0', fontWeight: 'bold', fontSize: '13px' }}>
            {metrics.avgLatency > 0 ? `${metrics.avgLatency.toFixed(0)}ms` : 'N/A'}
          </div>
        </div>

        {/* Throughput */}
        <div style={{
          padding: '6px',
          background: '#252525',
          borderRadius: '4px',
          border: '1px solid #333'
        }}>
          <div style={{ color: '#666', marginBottom: '2px' }}>Tokens/sec</div>
          <div style={{ color: '#e0e0e0', fontWeight: 'bold', fontSize: '13px' }}>
            {metrics.avgTokensPerSecond > 0 ? metrics.avgTokensPerSecond.toFixed(1) : 'N/A'}
          </div>
        </div>

        {/* Success Rate */}
        <div style={{
          padding: '6px',
          background: '#252525',
          borderRadius: '4px',
          border: '1px solid #333'
        }}>
          <div style={{ color: '#666', marginBottom: '2px' }}>Success Rate</div>
          <div style={{ color: '#e0e0e0', fontWeight: 'bold', fontSize: '13px' }}>
            {successRate}%
          </div>
        </div>

        {/* Total Requests */}
        <div style={{
          padding: '6px',
          background: '#252525',
          borderRadius: '4px',
          border: '1px solid #333'
        }}>
          <div style={{ color: '#666', marginBottom: '2px' }}>Requests</div>
          <div style={{ color: '#e0e0e0', fontWeight: 'bold', fontSize: '13px' }}>
            {metrics.totalRequests}
          </div>
        </div>
      </div>

      {/* Recent Errors */}
      {metrics.recentErrors.length > 0 && (
        <div style={{
          padding: '6px',
          background: '#2d1a1a',
          borderRadius: '4px',
          border: '1px solid #F44336',
          marginTop: '6px'
        }}>
          <div style={{ color: '#F44336', marginBottom: '4px', fontWeight: 'bold' }}>
            Recent Errors
          </div>
          {metrics.recentErrors.slice(0, 2).map((err, idx) => (
            <div key={idx} style={{
              fontSize: '10px',
              color: '#e0e0e0',
              marginBottom: '2px',
              fontFamily: 'monospace'
            }}>
              • {err.error}
            </div>
          ))}
        </div>
      )}

      {/* Endpoint */}
      <div style={{
        fontSize: '9px',
        color: '#666',
        marginTop: '6px',
        wordBreak: 'break-all'
      }}>
        {metrics.endpoint}
      </div>
    </div>
  );
}
