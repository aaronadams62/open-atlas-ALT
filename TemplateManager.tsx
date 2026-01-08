// Template Manager Component
// UI for browsing, using, and creating command templates

import React, { useState, useEffect } from 'react';
import type { CommandTemplate } from './commandTemplates';
import {
  getAllTemplates,
  parseTemplateVariables,
  interpolateTemplate,
  addUserTemplate,
  deleteUserTemplate,
  TEMPLATE_VARIABLES
} from './commandTemplates';

export interface TemplateManagerProps {
  onUseTemplate: (prompt: string, template: CommandTemplate) => void;
  onClose: () => void;
  isOpen: boolean;
  initialCreateMode?: boolean;
}

export function TemplateManager({ onUseTemplate, onClose, isOpen, initialCreateMode = false }: TemplateManagerProps) {
  const [templates, setTemplates] = useState<CommandTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<CommandTemplate | null>(null);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [showCreateForm, setShowCreateForm] = useState(initialCreateMode);
  const [newTemplate, setNewTemplate] = useState<{
    name: string;
    description: string;
    icon: string;
    template: string;
    category: 'custom';
    requiresBrowserTools: boolean;
  }>({
    name: '',
    description: '',
    icon: '📝',
    template: '',
    category: 'custom',
    requiresBrowserTools: false
  });

  // Load templates
  useEffect(() => {
    if (isOpen) {
      loadTemplates();
      setShowCreateForm(initialCreateMode);
    }
  }, [isOpen, initialCreateMode]);

  const loadTemplates = async () => {
    const allTemplates = await getAllTemplates();
    setTemplates(allTemplates);
  };

  // Parse variables when template is selected
  useEffect(() => {
    if (selectedTemplate) {
      const vars = parseTemplateVariables(selectedTemplate.template);
      const initialValues: Record<string, string> = {};

      // Set default values for non-auto variables
      vars.forEach(varName => {
        if (!TEMPLATE_VARIABLES[varName]) {
          initialValues[varName] = '';
        }
      });

      setVariableValues(initialValues);
    }
  }, [selectedTemplate]);

  const handleUseTemplate = async () => {
    if (!selectedTemplate) return;

    try {
      const interpolated = await interpolateTemplate(selectedTemplate.template, variableValues);
      onUseTemplate(interpolated, selectedTemplate);
      onClose();
    } catch (e) {
      console.error('[Template] Error using template:', e);
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTemplate.name || !newTemplate.template) return;

    try {
      await addUserTemplate(newTemplate);
      await loadTemplates();
      setShowCreateForm(false);
      setNewTemplate({
        name: '',
        description: '',
        icon: '📝',
        template: '',
        category: 'custom',
        requiresBrowserTools: false
      });
    } catch (e) {
      console.error('[Template] Error creating template:', e);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (confirm('Delete this template?')) {
      try {
        await deleteUserTemplate(id);
        await loadTemplates();
        if (selectedTemplate?.id === id) {
          setSelectedTemplate(null);
        }
      } catch (e) {
        console.error('[Template] Error deleting template:', e);
      }
    }
  };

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
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '900px',
          maxWidth: '95vw',
          height: '650px',
          maxHeight: '90vh',
          background: '#1e1e1e',
          borderRadius: '12px',
          border: '1px solid #444',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{
          padding: '20px',
          borderBottom: '1px solid #333',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '18px', color: '#e0e0e0' }}>
              Command Templates
            </h2>
            <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: '#888' }}>
              Create reusable prompts with variable injection
            </p>
          </div>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            style={{
              padding: '8px 16px',
              background: '#4a9eff',
              color: '#fff',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: '500'
            }}
          >
            {showCreateForm ? 'Cancel' : '+ New Template'}
          </button>
        </div>

        {/* Body */}
        <div style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden'
        }}>
          {/* Template List */}
          {!showCreateForm && (
            <div style={{
              width: '260px',
              borderRight: '1px solid #333',
              overflow: 'auto',
              flexShrink: 0
            }}>
              {templates.map(template => (
                <div
                  key={template.id}
                  onClick={() => {
                    setSelectedTemplate(template);
                    setShowCreateForm(false);
                  }}
                  style={{
                    padding: '12px 16px',
                    background: selectedTemplate?.id === template.id ? '#2a2a2a' : 'transparent',
                    borderLeft: selectedTemplate?.id === template.id ? '3px solid #4a9eff' : '3px solid transparent',
                    cursor: 'pointer',
                    transition: 'background 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    if (selectedTemplate?.id !== template.id) {
                      e.currentTarget.style.background = '#252525';
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (selectedTemplate?.id !== template.id) {
                      e.currentTarget.style.background = 'transparent';
                    }
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <span style={{ fontSize: '18px' }}>{template.icon}</span>
                    <span style={{ fontSize: '13px', fontWeight: '500', color: '#e0e0e0' }}>
                      {template.name}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: '#888', paddingLeft: '26px' }}>
                    {template.description}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Template Details / Create Form */}
          <div style={{
            flex: 1,
            padding: '20px',
            overflow: 'auto'
          }}>
            {showCreateForm ? (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <h3 style={{ marginTop: 0, fontSize: '18px', color: '#e0e0e0', marginBottom: '20px' }}>Create New Template</h3>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#888', marginBottom: '4px', display: 'block' }}>
                      Name
                    </label>
                    <input
                      type="text"
                      value={newTemplate.name}
                      onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                      placeholder="My Template"
                      autoFocus
                      style={{
                        width: '100%',
                        padding: '10px',
                        background: '#252525',
                        color: '#e0e0e0',
                        border: '1px solid #444',
                        borderRadius: '6px',
                        fontSize: '14px'
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', color: '#888', marginBottom: '4px', display: 'block' }}>
                      Description
                    </label>
                    <input
                      type="text"
                      value={newTemplate.description}
                      onChange={(e) => setNewTemplate({ ...newTemplate, description: e.target.value })}
                      placeholder="What does this template do?"
                      style={{
                        width: '100%',
                        padding: '10px',
                        background: '#252525',
                        color: '#e0e0e0',
                        border: '1px solid #444',
                        borderRadius: '6px',
                        fontSize: '14px'
                      }}
                    />
                  </div>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <label style={{ fontSize: '12px', color: '#888', marginBottom: '4px', display: 'block' }}>
                      Template Content
                    </label>
                    <textarea
                      value={newTemplate.template}
                      onChange={(e) => setNewTemplate({ ...newTemplate, template: e.target.value })}
                      placeholder="Use {{variables}} like {{page}}, {{selection}}, {{custom:default}}"
                      style={{
                        flex: 1,
                        width: '100%',
                        padding: '12px',
                        background: '#252525',
                        color: '#e0e0e0',
                        border: '1px solid #444',
                        borderRadius: '6px',
                        fontSize: '13px',
                        fontFamily: 'monospace',
                        resize: 'none',
                        minHeight: '200px'
                      }}
                    />
                  </div>

                  {/* Smart Mode Checkbox */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0' }}>
                    <input
                      type="checkbox"
                      id="requiresBrowserTools"
                      checked={newTemplate.requiresBrowserTools}
                      onChange={(e) => setNewTemplate({ ...newTemplate, requiresBrowserTools: e.target.checked })}
                      style={{ cursor: 'pointer', width: '16px', height: '16px' }}
                    />
                    <label
                      htmlFor="requiresBrowserTools"
                      style={{ fontSize: '13px', color: '#e0e0e0', cursor: 'pointer', userSelect: 'none' }}
                    >
                      Requires Browser Tools
                      <span style={{ display: 'block', fontSize: '11px', color: '#888' }}>
                        Automatically ask to enable automation for this template
                      </span>
                    </label>
                  </div>

                  <div style={{
                    display: 'flex',
                    gap: '12px',
                    paddingTop: '10px',
                    borderTop: '1px solid #333'
                  }}>
                    <button
                      onClick={() => setShowCreateForm(false)}
                      style={{
                        flex: 1,
                        padding: '12px',
                        background: 'transparent',
                        color: '#aaa',
                        border: '1px solid #444',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '14px',
                        fontWeight: '500'
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleCreateTemplate}
                      disabled={!newTemplate.name || !newTemplate.template}
                      style={{
                        flex: 2,
                        padding: '12px',
                        background: newTemplate.name && newTemplate.template ? '#4CAF50' : '#333',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: newTemplate.name && newTemplate.template ? 'pointer' : 'not-allowed',
                        fontSize: '14px',
                        fontWeight: '500'
                      }}
                    >
                      Create Template
                    </button>
                  </div>
                </div>
              </div>
            ) : selectedTemplate ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <span style={{ fontSize: '24px' }}>{selectedTemplate.icon}</span>
                  <h3 style={{ margin: 0, fontSize: '16px', color: '#e0e0e0' }}>
                    {selectedTemplate.name}
                  </h3>
                </div>
                <p style={{ fontSize: '12px', color: '#888', marginBottom: '16px' }}>
                  {selectedTemplate.description}
                </p>

                {/* Template Preview */}
                <div style={{
                  padding: '12px',
                  background: '#252525',
                  borderRadius: '6px',
                  border: '1px solid #333',
                  marginBottom: '16px'
                }}>
                  <div style={{ fontSize: '11px', color: '#888', marginBottom: '6px' }}>
                    Template
                  </div>
                  <pre style={{
                    fontSize: '11px',
                    color: '#e0e0e0',
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'monospace'
                  }}>
                    {selectedTemplate.template}
                  </pre>
                </div>

                {/* Variable Inputs */}
                {Object.keys(variableValues).length > 0 && (
                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '12px', fontWeight: '500', color: '#888', marginBottom: '8px' }}>
                      Custom Values
                    </div>
                    {Object.keys(variableValues).map(varName => (
                      <div key={varName} style={{ marginBottom: '8px' }}>
                        <label style={{ fontSize: '11px', color: '#666', marginBottom: '2px', display: 'block' }}>
                          {varName}
                        </label>
                        <input
                          type="text"
                          value={variableValues[varName]}
                          onChange={(e) => setVariableValues({
                            ...variableValues,
                            [varName]: e.target.value
                          })}
                          style={{
                            width: '100%',
                            padding: '6px 8px',
                            background: '#252525',
                            color: '#e0e0e0',
                            border: '1px solid #444',
                            borderRadius: '4px',
                            fontSize: '12px'
                          }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={handleUseTemplate}
                    style={{
                      flex: 1,
                      padding: '10px',
                      background: '#4a9eff',
                      color: '#fff',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '13px',
                      fontWeight: '500'
                    }}
                  >
                    Use Template
                  </button>
                  {selectedTemplate.id.startsWith('user_') && (
                    <button
                      onClick={() => handleDeleteTemplate(selectedTemplate.id)}
                      style={{
                        padding: '10px 16px',
                        background: '#F44336',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '13px'
                      }}
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: '#666',
                fontSize: '13px'
              }}>
                Select a template or create a new one
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
