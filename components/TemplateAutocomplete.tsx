import React, { useEffect, useRef, useState } from 'react';
import type { CommandTemplate } from '../commandTemplates';

interface TemplateAutocompleteProps {
    isVisible: boolean;
    filterText: string;
    templates: CommandTemplate[];
    onSelect: (template: CommandTemplate) => void;
    selectedIndex: number;
}

export const TemplateAutocomplete: React.FC<TemplateAutocompleteProps> = ({
    isVisible,
    filterText,
    templates,
    onSelect,
    selectedIndex
}) => {
    const [filteredTemplates, setFilteredTemplates] = useState<CommandTemplate[]>([]);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!isVisible) return;

        // Filter templates based on input
        const lowerFilter = filterText.toLowerCase();
        const filtered = templates.filter(t =>
            t.name.toLowerCase().includes(lowerFilter) ||
            t.description.toLowerCase().includes(lowerFilter) ||
            t.id.toLowerCase().includes(lowerFilter)
        ).slice(0, 10); // Limit to 10 results

        setFilteredTemplates(filtered);
    }, [filterText, templates, isVisible]);

    // Scroll selected item into view
    useEffect(() => {
        if (containerRef.current) {
            // Get all selectable children (filtered templates + create option)
            // The first child is the header, so start from index 1
            const items = Array.from(containerRef.current.children).slice(1);
            const selectedElement = items[selectedIndex] as HTMLElement;

            if (selectedElement) {
                selectedElement.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [selectedIndex, filteredTemplates]);

    if (!isVisible || filteredTemplates.length === 0) return null;

    return (
        <div
            ref={containerRef}
            className="template-autocomplete"
            style={{
                position: 'absolute',
                bottom: '100%',
                left: '20px',
                right: '20px',
                maxHeight: '300px',
                overflowY: 'auto',
                background: '#1e1e1e',
                border: '1px solid #444',
                borderBottom: 'none',
                borderRadius: '8px 8px 0 0',
                boxShadow: '0 -4px 12px rgba(0,0,0,0.3)',
                zIndex: 1000,
                display: 'flex',
                flexDirection: 'column'
            }}
        >
            <div style={{
                padding: '8px 12px',
                fontSize: '11px',
                color: '#888',
                borderBottom: '1px solid #333',
                background: '#252525'
            }}>
                Command Templates (↑↓ to navigate, Enter to select)
            </div>

            {filteredTemplates.map((template, index) => (
                <div
                    key={template.id}
                    onClick={() => onSelect(template)}
                    style={{
                        padding: '10px 12px',
                        cursor: 'pointer',
                        background: index === selectedIndex ? '#2a2a2a' : 'transparent',
                        borderLeft: index === selectedIndex ? '3px solid #4a9eff' : '3px solid transparent',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        borderBottom: '1px solid #333'
                    }}
                >
                    <span style={{ fontSize: '18px' }}>{template.icon}</span>
                    <div style={{ flex: 1, overflow: 'hidden' }}>
                        <div style={{
                            fontWeight: '500',
                            color: '#fff',
                            fontSize: '13px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
                            {template.name}
                        </div>
                        <div style={{
                            color: '#888',
                            fontSize: '11px',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}>
                            {template.description}
                        </div>
                    </div>
                    {template.requiresBrowserTools && (
                        <span style={{ fontSize: '10px', background: '#3b82f640', color: '#60a5fa', padding: '2px 6px', borderRadius: '4px' }}>
                            Auto
                        </span>
                    )}
                </div>
            ))}

            {/* Create New Template Option */}
            <div
                onClick={() => onSelect({
                    id: 'CREATE_NEW',
                    name: 'Create New Template',
                    description: 'Draft a new custom prompt',
                    icon: '➕',
                    template: '',
                    category: 'custom',
                    createdAt: 0,
                    updatedAt: 0
                })}
                style={{
                    padding: '10px 12px',
                    cursor: 'pointer',
                    background: selectedIndex === filteredTemplates.length ? '#2a2a2a' : 'transparent',
                    borderLeft: selectedIndex === filteredTemplates.length ? '3px solid #4a9eff' : '3px solid transparent',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    borderTop: '1px solid #333',
                    marginTop: 'auto' // Push to bottom if container has height
                }}
            >
                <span style={{ fontSize: '18px' }}>➕</span>
                <div style={{
                    fontWeight: '500',
                    color: '#4a9eff',
                    fontSize: '13px'
                }}>
                    Create New Template
                </div>
            </div>
        </div>
    );
};
