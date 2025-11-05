// Citation Formatter Component
// Auto-formats citations from MCP knowledge tools (Improvement #8)

import React from 'react';

export interface Citation {
  id: string;
  title: string;
  url?: string;
  snippet?: string;
  source?: string;
  timestamp?: number;
}

export interface CitationFormatterProps {
  citations: Citation[];
}

export function CitationFormatter({ citations }: CitationFormatterProps) {
  if (citations.length === 0) return null;

  return (
    <div style={{
      marginTop: '16px',
      padding: '12px',
      background: '#1a1a1a',
      borderRadius: '6px',
      border: '1px solid #333'
    }}>
      {/* Header */}
      <div style={{
        fontSize: '12px',
        fontWeight: 'bold',
        color: '#888',
        marginBottom: '8px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px'
      }}>
        <span>📚</span>
        <span>Sources ({citations.length})</span>
      </div>

      {/* Citations List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {citations.map((citation, idx) => (
          <div
            key={citation.id || idx}
            style={{
              padding: '8px',
              background: '#252525',
              borderRadius: '4px',
              border: '1px solid #333',
              transition: 'border-color 0.2s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = '#555';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = '#333';
            }}
          >
            {/* Citation Number and Title */}
            <div style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
              marginBottom: citation.snippet ? '6px' : 0
            }}>
              <span style={{
                fontSize: '10px',
                color: '#888',
                background: '#333',
                padding: '2px 6px',
                borderRadius: '3px',
                fontWeight: 'bold',
                flexShrink: 0
              }}>
                [{idx + 1}]
              </span>

              {citation.url ? (
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    chrome.tabs.create({ url: citation.url });
                  }}
                  style={{
                    fontSize: '12px',
                    color: '#4a9eff',
                    textDecoration: 'none',
                    fontWeight: '500',
                    flex: 1,
                    lineHeight: '1.4'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.textDecoration = 'underline';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.textDecoration = 'none';
                  }}
                >
                  {citation.title}
                </a>
              ) : (
                <span style={{
                  fontSize: '12px',
                  color: '#e0e0e0',
                  fontWeight: '500',
                  flex: 1,
                  lineHeight: '1.4'
                }}>
                  {citation.title}
                </span>
              )}
            </div>

            {/* Snippet */}
            {citation.snippet && (
              <div style={{
                fontSize: '11px',
                color: '#999',
                lineHeight: '1.5',
                marginLeft: '32px',
                fontStyle: 'italic'
              }}>
                "{citation.snippet}"
              </div>
            )}

            {/* Source and URL */}
            <div style={{
              fontSize: '10px',
              color: '#666',
              marginTop: '4px',
              marginLeft: '32px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap'
            }}>
              {citation.source && (
                <span>
                  Source: {citation.source}
                </span>
              )}
              {citation.url && (
                <span style={{
                  fontFamily: 'monospace',
                  fontSize: '9px',
                  wordBreak: 'break-all'
                }}>
                  {citation.url.length > 60 ? citation.url.slice(0, 57) + '...' : citation.url}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Note */}
      <div style={{
        marginTop: '8px',
        fontSize: '9px',
        color: '#666',
        fontStyle: 'italic'
      }}>
        Click citation numbers in the text above to jump to sources
      </div>
    </div>
  );
}

// Utility function to parse citations from text
// Looks for patterns like [1], [2], etc. and extracts them
export function extractCitationsFromText(text: string): {
  cleanText: string;
  citationMarkers: number[];
} {
  const markers: number[] = [];
  const regex = /\[(\d+)\]/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const num = parseInt(match[1], 10);
    if (!markers.includes(num)) {
      markers.push(num);
    }
  }

  return {
    cleanText: text,
    citationMarkers: markers.sort((a, b) => a - b)
  };
}
