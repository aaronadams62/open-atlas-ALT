// Model Selector Component
// Per-session model selection for local LLM (Improvement #7)

import React, { useState } from 'react';

export interface ModelSelectorProps {
  currentModel: string;
  onModelChange: (model: string) => void;
  disabled?: boolean;
  availableModels?: string[];
  defaultModel?: string;
}

const COMMON_MODELS = [
  { id: 'auto', name: 'Auto-detect' },
  { id: 'gemini-2.5-computer-use-preview-10-2025', name: 'Gemini 2.5 Computer Use (Preview)' },
  { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo (Generic)' },
  { id: 'gpt-4', name: 'GPT-4 (Generic)' },
  { id: 'llama-3-70b-instruct', name: 'Llama 3 70B Instruct' },
  { id: 'llama-3.1-70b-instruct', name: 'Llama 3.1 70B Instruct' },
  { id: 'qwen2-vl-72b-instruct', name: 'Qwen2-VL 72B Instruct' },
  { id: 'qwen2.5-72b-instruct', name: 'Qwen2.5 72B Instruct' },
  { id: 'mistral-large-2', name: 'Mistral Large 2' },
  { id: 'deepseek-coder-v2', name: 'DeepSeek Coder V2' },
  { id: 'custom', name: 'Custom Model ID...' }
];

export function ModelSelector({ currentModel, onModelChange, disabled, availableModels = [], defaultModel }: ModelSelectorProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customModelId, setCustomModelId] = useState('');

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value;
    if (value === 'custom') {
      setShowCustomInput(true);
    } else {
      setShowCustomInput(false);
      onModelChange(value);
    }
  };

  const handleCustomSubmit = () => {
    if (customModelId.trim()) {
      onModelChange(customModelId.trim());
      setShowCustomInput(false);
      setCustomModelId('');
    }
  };

  // Determine effective models list
  const autoLabel = defaultModel && defaultModel !== 'auto' && defaultModel !== 'custom'
    ? `Auto-detect (Default: ${defaultModel})`
    : 'Auto-detect';

  const effectiveModels = availableModels.length > 0
    ? [
      { id: 'auto', name: autoLabel },
      ...availableModels.map(id => ({ id, name: id })),
      { id: 'custom', name: 'Custom Model ID...' }
    ]
    : COMMON_MODELS.map(m => m.id === 'auto' ? { ...m, name: autoLabel } : m);

  // Determine if current model is custom
  const isCustomModel = !effectiveModels.find(m => m.id === currentModel);
  const displayValue = isCustomModel ? 'custom' : currentModel;
  const displayName = effectiveModels.find(m => m.id === currentModel)?.name || currentModel;

  return (
    <div style={{
      background: '#1e1e1e',
      borderBottom: '1px solid #333'
    }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '8px 12px',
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
          fontWeight: 'bold',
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
          <span>Model Selection (Session)</span>
        </div>
        {!isExpanded && (
          <span style={{
            fontSize: '10px',
            color: '#666',
            maxWidth: '60%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            {displayName}
          </span>
        )}
      </div>

      {isExpanded && (
        <div style={{ padding: '0 12px 8px 12px' }}>
          {!showCustomInput ? (
            <>
              <select
                value={displayValue}
                onChange={handleSelectChange}
                onClick={(e) => e.stopPropagation()}
                disabled={disabled}
                style={{
                  width: '100%',
                  padding: '6px 8px',
                  background: '#252525',
                  color: '#e0e0e0',
                  border: '1px solid #555',
                  borderRadius: '4px',
                  fontSize: '12px',
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.5 : 1
                }}
              >
                {effectiveModels.map(model => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))}
              </select>

              {isCustomModel && (
                <div style={{
                  marginTop: '4px',
                  fontSize: '10px',
                  color: '#FFA726',
                  fontFamily: 'monospace'
                }}>
                  Custom: {currentModel}
                </div>
              )}
            </>
          ) : (
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
                value={customModelId}
                onChange={(e) => setCustomModelId(e.target.value)}
                placeholder="Enter model ID..."
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleCustomSubmit();
                  } else if (e.key === 'Escape') {
                    setShowCustomInput(false);
                    setCustomModelId('');
                  }
                }}
                style={{
                  flex: 1,
                  padding: '6px 8px',
                  background: '#252525',
                  color: '#e0e0e0',
                  border: '1px solid #FFA726',
                  borderRadius: '4px',
                  fontSize: '12px',
                  outline: 'none'
                }}
              />
              <button
                onClick={handleCustomSubmit}
                disabled={!customModelId.trim()}
                style={{
                  padding: '6px 12px',
                  background: '#4CAF50',
                  color: '#000',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: customModelId.trim() ? 'pointer' : 'not-allowed',
                  fontSize: '12px',
                  fontWeight: 'bold',
                  opacity: customModelId.trim() ? 1 : 0.5
                }}
              >
                ✓
              </button>
              <button
                onClick={() => {
                  setShowCustomInput(false);
                  setCustomModelId('');
                }}
                style={{
                  padding: '6px 12px',
                  background: '#F44336',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 'bold'
                }}
              >
                ✗
              </button>
            </div>
          )}

          <div style={{
            marginTop: '4px',
            fontSize: '9px',
            color: '#666'
          }}>
            Overrides global model for this session only
          </div>
        </div>
      )}
    </div>
  );
}
