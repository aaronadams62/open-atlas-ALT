// Model Selector Component
// Per-session model selection for local LLM (Improvement #7)

import React, { useState } from 'react';

export interface ModelSelectorProps {
  currentModel: string;
  onModelChange: (model: string) => void;
  disabled?: boolean;
}

const COMMON_MODELS = [
  { id: 'auto', name: 'Auto-detect' },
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

export function ModelSelector({ currentModel, onModelChange, disabled }: ModelSelectorProps) {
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

  // Determine if current model is custom
  const isCustomModel = !COMMON_MODELS.find(m => m.id === currentModel);
  const displayValue = isCustomModel ? 'custom' : currentModel;

  return (
    <div style={{
      padding: '8px 12px',
      background: '#1e1e1e',
      borderBottom: '1px solid #333'
    }}>
      <div style={{
        fontSize: '11px',
        color: '#888',
        marginBottom: '6px',
        fontWeight: 'bold'
      }}>
        Model Selection (Session)
      </div>

      {!showCustomInput ? (
        <>
          <select
            value={displayValue}
            onChange={handleSelectChange}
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
            {COMMON_MODELS.map(model => (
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
  );
}
