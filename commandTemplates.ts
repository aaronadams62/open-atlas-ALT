// Command Templates System
// Allows users to create custom prompts with variable injection

export interface CommandTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  template: string; // Template with {{variables}}
  category: 'analysis' | 'automation' | 'writing' | 'custom';
  requiresBrowserTools?: boolean;
  createdAt: number;
  updatedAt: number;
}

export const DEFAULT_TEMPLATES: CommandTemplate[] = [
  {
    id: 'extract-emails',
    name: 'Extract Emails',
    description: 'Find all email addresses on the page',
    icon: '📧',
    template: 'Extract all email addresses from {{page}} and list them in a table',
    category: 'analysis',
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'summarize-selection',
    name: 'Summarize Selection',
    description: 'Summarize selected text',
    icon: '✂️',
    template: 'Summarize the following text in 3 bullet points:\n\n{{selection}}',
    category: 'analysis',
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'translate-page',
    name: 'Translate Page',
    description: 'Translate page to target language',
    icon: '🌍',
    template: 'Translate {{page}} to {{language:English}}',
    category: 'writing',
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'fill-form',
    name: 'Fill Form',
    description: 'Auto-fill form with provided data',
    icon: '📝',
    template: 'Fill out the form on {{page}} with the following information:\n{{data}}',
    category: 'automation',
    requiresBrowserTools: true,
    createdAt: Date.now(),
    updatedAt: Date.now()
  },
  {
    id: 'check-prices',
    name: 'Price Comparison',
    description: 'Compare prices on the page',
    icon: '💰',
    template: 'Find all prices on {{page}} and create a comparison table',
    category: 'analysis',
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
];

/**
 * Variable definitions for template interpolation
 */
export interface TemplateVariable {
  name: string;
  description: string;
  type: 'text' | 'number' | 'boolean' | 'auto';
  provider: () => Promise<string>;
}

/**
 * Built-in template variables
 */
export const TEMPLATE_VARIABLES: Record<string, TemplateVariable> = {
  page: {
    name: 'page',
    description: 'Current page URL and title',
    type: 'auto',
    provider: async () => {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs[0]) {
        return `Page: ${tabs[0].title}\nURL: ${tabs[0].url}`;
      }
      return 'Unknown page';
    }
  },
  url: {
    name: 'url',
    description: 'Current page URL',
    type: 'auto',
    provider: async () => {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs[0]?.url || '';
    }
  },
  title: {
    name: 'title',
    description: 'Current page title',
    type: 'auto',
    provider: async () => {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      return tabs[0]?.title || '';
    }
  },
  selection: {
    name: 'selection',
    description: 'Selected text on the page',
    type: 'auto',
    provider: async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs[0]?.id) {
          const result = await chrome.tabs.sendMessage(tabs[0].id, { type: 'GET_SELECTION' });
          return result?.selection || '';
        }
      } catch (e) {
        return '';
      }
      return '';
    }
  },
  date: {
    name: 'date',
    description: 'Current date',
    type: 'auto',
    provider: async () => {
      return new Date().toLocaleDateString();
    }
  },
  time: {
    name: 'time',
    description: 'Current time',
    type: 'auto',
    provider: async () => {
      return new Date().toLocaleTimeString();
    }
  }
};

/**
 * Parse template variables from a template string
 * Returns array of variable names found in the template
 */
export function parseTemplateVariables(template: string): string[] {
  const regex = /\{\{([^:}]+)(?::([^}]+))?\}\}/g;
  const variables: string[] = [];
  let match;

  while ((match = regex.exec(template)) !== null) {
    const varName = match[1].trim();
    if (!variables.includes(varName)) {
      variables.push(varName);
    }
  }

  return variables;
}

/**
 * Interpolate template with provided values
 * Handles both auto-filled variables and user-provided values
 */
export async function interpolateTemplate(
  template: string,
  userValues: Record<string, string> = {}
): Promise<string> {
  let result = template;

  // Find all variables in template
  const regex = /\{\{([^:}]+)(?::([^}]+))?\}\}/g;
  const matches = Array.from(template.matchAll(regex));

  // Process each variable
  for (const match of matches) {
    const fullMatch = match[0];
    const varName = match[1].trim();
    const defaultValue = match[2]?.trim();

    let value = '';

    // Check if user provided a value
    if (userValues[varName] !== undefined) {
      value = userValues[varName];
    }
    // Check if it's a built-in variable
    else if (TEMPLATE_VARIABLES[varName]) {
      try {
        value = await TEMPLATE_VARIABLES[varName].provider();
      } catch (e) {
        console.error(`[Template] Error getting variable ${varName}:`, e);
        value = defaultValue || '';
      }
    }
    // Use default value if provided
    else if (defaultValue) {
      value = defaultValue;
    }

    result = result.replace(fullMatch, value);
  }

  return result;
}

/**
 * Load user templates from storage
 */
export async function loadUserTemplates(): Promise<CommandTemplate[]> {
  try {
    const result = await chrome.storage.local.get(['userTemplates']);
    return result.userTemplates || [];
  } catch (e) {
    console.error('[Template] Error loading templates:', e);
    return [];
  }
}

/**
 * Save user templates to storage
 */
export async function saveUserTemplates(templates: CommandTemplate[]): Promise<void> {
  try {
    await chrome.storage.local.set({ userTemplates: templates });
  } catch (e) {
    console.error('[Template] Error saving templates:', e);
  }
}

/**
 * Add a new user template
 */
export async function addUserTemplate(template: Omit<CommandTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<CommandTemplate> {
  const newTemplate: CommandTemplate = {
    ...template,
    id: `user_${Date.now()}`,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  const templates = await loadUserTemplates();
  templates.push(newTemplate);
  await saveUserTemplates(templates);

  return newTemplate;
}

/**
 * Update an existing user template
 */
export async function updateUserTemplate(id: string, updates: Partial<CommandTemplate>): Promise<void> {
  const templates = await loadUserTemplates();
  const index = templates.findIndex(t => t.id === id);

  if (index >= 0) {
    templates[index] = {
      ...templates[index],
      ...updates,
      updatedAt: Date.now()
    };
    await saveUserTemplates(templates);
  }
}

/**
 * Delete a user template
 */
export async function deleteUserTemplate(id: string): Promise<void> {
  const templates = await loadUserTemplates();
  const filtered = templates.filter(t => t.id !== id);
  await saveUserTemplates(filtered);
}

/**
 * Get all templates (default + user)
 */
export async function getAllTemplates(): Promise<CommandTemplate[]> {
  const userTemplates = await loadUserTemplates();
  return [...DEFAULT_TEMPLATES, ...userTemplates];
}
