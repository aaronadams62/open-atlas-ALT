// Browser Tool Definitions for Local LLM
// OpenAI-compatible function definitions for browser automation
// These match the capabilities of Gemini Computer Use for parity

import type { OpenAIFunctionDefinition } from './types';

/**
 * Element-based interaction tools (Set-of-Marks approach)
 * These are the PRIMARY tools - more reliable than coordinate-based
 */
export const ELEMENT_BASED_TOOLS: OpenAIFunctionDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'click_element',
      description: 'Click on a numbered element from the screenshot. PREFERRED over coordinate-based click.',
      parameters: {
        type: 'object',
        properties: {
          element_id: {
            type: 'number',
            description: 'The element number shown in green box on screenshot (e.g., 5 for element #5)'
          }
        },
        required: ['element_id']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'type_in_element',
      description: 'Type text into a numbered input element from the screenshot',
      parameters: {
        type: 'object',
        properties: {
          element_id: {
            type: 'number',
            description: 'The element number of the input field (shown in green box)'
          },
          text: {
            type: 'string',
            description: 'The text to type into the field'
          },
          press_enter: {
            type: 'boolean',
            description: 'Whether to press Enter after typing (default: false)'
          }
        },
        required: ['element_id', 'text']
      }
    }
  }
];

/**
 * All browser automation tools available to local LLMs
 * Canonical names only - aliases mapped in execution layer
 */
export const BROWSER_TOOL_DEFINITIONS: OpenAIFunctionDefinition[] = [
  // Element-based tools (PRIMARY - most reliable)
  ...ELEMENT_BASED_TOOLS,
  
  // Navigation Tools
  {
    type: 'function',
    function: {
      name: 'navigate',
      description: 'Navigate to a specific URL in the browser',
      parameters: {
        type: 'object',
        properties: {
          url: {
            type: 'string',
            description: 'The URL to navigate to (must include http:// or https://)'
          }
        },
        required: ['url']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'go_back',
      description: 'Navigate back to the previous page in browser history',
      parameters: {
        type: 'object',
        properties: {}
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'go_forward',
      description: 'Navigate forward to the next page in browser history',
      parameters: {
        type: 'object',
        properties: {}
      }
    }
  },

  // Mouse Actions
  {
    type: 'function',
    function: {
      name: 'click',
      description: 'Click at specific pixel coordinates on the page. Coordinates must be within the viewport dimensions.',
      parameters: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            description: 'X coordinate in pixels (must be within viewport width)'
          },
          y: {
            type: 'number',
            description: 'Y coordinate in pixels (must be within viewport height)'
          }
        },
        required: ['x', 'y']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'hover',
      description: 'Hover the mouse over specific coordinates without clicking',
      parameters: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            description: 'X coordinate in pixels'
          },
          y: {
            type: 'number',
            description: 'Y coordinate in pixels'
          }
        },
        required: ['x', 'y']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'drag_drop',
      description: 'Drag from one coordinate to another (drag and drop operation)',
      parameters: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            description: 'Starting X coordinate'
          },
          y: {
            type: 'number',
            description: 'Starting Y coordinate'
          },
          destination_x: {
            type: 'number',
            description: 'Ending X coordinate'
          },
          destination_y: {
            type: 'number',
            description: 'Ending Y coordinate'
          }
        },
        required: ['x', 'y', 'destination_x', 'destination_y']
      }
    }
  },

  // Keyboard Actions
  {
    type: 'function',
    function: {
      name: 'type_text',
      description: 'Type text into the currently focused element or at specific coordinates. If coordinates provided, clicks first then types.',
      parameters: {
        type: 'object',
        properties: {
          text: {
            type: 'string',
            description: 'The text to type'
          },
          x: {
            type: 'number',
            description: 'Optional: X coordinate to click before typing'
          },
          y: {
            type: 'number',
            description: 'Optional: Y coordinate to click before typing'
          },
          press_enter: {
            type: 'boolean',
            description: 'Whether to press Enter after typing (default: false)'
          },
          clear_before_typing: {
            type: 'boolean',
            description: 'Whether to clear existing text first (default: true)'
          }
        },
        required: ['text']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'press_key',
      description: 'Press a single keyboard key (e.g., Enter, Escape, Tab, ArrowDown)',
      parameters: {
        type: 'object',
        properties: {
          key: {
            type: 'string',
            description: 'The key to press (e.g., "Enter", "Escape", "Tab", "ArrowDown", "Backspace")'
          }
        },
        required: ['key']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'key_combination',
      description: 'Press a keyboard combination (e.g., Ctrl+A, Ctrl+C, Ctrl+V)',
      parameters: {
        type: 'object',
        properties: {
          keys: {
            type: 'array',
            items: {
              type: 'string'
            },
            description: 'Array of keys to press together (e.g., ["Control", "a"] for Ctrl+A)'
          }
        },
        required: ['keys']
      }
    }
  },

  // Scrolling Actions
  {
    type: 'function',
    function: {
      name: 'scroll',
      description: 'Scroll the page in a specified direction by a certain amount',
      parameters: {
        type: 'object',
        properties: {
          direction: {
            type: 'string',
            enum: ['up', 'down', 'left', 'right'],
            description: 'Direction to scroll'
          },
          amount: {
            type: 'number',
            description: 'Number of pixels to scroll (default: 500)'
          }
        },
        required: ['direction']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'scroll_to',
      description: 'Scroll to specific coordinates on the page',
      parameters: {
        type: 'object',
        properties: {
          x: {
            type: 'number',
            description: 'Horizontal scroll position'
          },
          y: {
            type: 'number',
            description: 'Vertical scroll position'
          }
        },
        required: ['x', 'y']
      }
    }
  },

  // Information Gathering
  {
    type: 'function',
    function: {
      name: 'take_screenshot',
      description: 'Capture a screenshot of the current visible page',
      parameters: {
        type: 'object',
        properties: {}
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_page_context',
      description: 'Get detailed information about the current page including URL, title, text content, links, forms, and viewport dimensions',
      parameters: {
        type: 'object',
        properties: {}
      }
    }
  },

  // Utility Actions
  {
    type: 'function',
    function: {
      name: 'wait',
      description: 'Wait for a specified duration before continuing',
      parameters: {
        type: 'object',
        properties: {
          seconds: {
            type: 'number',
            description: 'Number of seconds to wait'
          }
        },
        required: ['seconds']
      }
    }
  }
];

/**
 * Function name aliases for backwards compatibility and flexibility
 * Maps alternative names to canonical function names
 */
export const FUNCTION_ALIASES: Record<string, string> = {
  // Navigation aliases
  'open_web_browser': 'navigate',
  'navigate_to': 'navigate',
  'go_to': 'navigate',
  'back': 'go_back',
  'forward': 'go_forward',

  // Click aliases
  'click_at': 'click',
  'mouse_click': 'click',

  // Hover aliases
  'hover_at': 'hover',
  'mouse_move': 'hover',

  // Typing aliases
  'type': 'type_text',
  'keyboard_input': 'type_text',
  'input_text': 'type_text',
  'type_text_at': 'type_text', // Parameters will include x, y

  // Key press aliases
  'key_press': 'press_key',
  'keyboard_type': 'press_key',

  // Scroll aliases
  'scroll_down': 'scroll', // Will set direction='down'
  'scroll_up': 'scroll', // Will set direction='up'
  'mouse_scroll': 'scroll',
  'scroll_document': 'scroll',
  'scroll_at': 'scroll_to',

  // Screenshot aliases
  'screenshot': 'take_screenshot',
  'get_screenshot': 'take_screenshot',
  'capture_screenshot': 'take_screenshot',

  // Page info aliases
  'get_url': 'get_page_context',
  'get_page_info': 'get_page_context',
  'get_page_content': 'get_page_context',

  // Wait aliases
  'sleep': 'wait',
  'delay': 'wait',
  'wait_5_seconds': 'wait', // Will set seconds=5
};

/**
 * Maps an alias or canonical name to its canonical form
 */
export function getCanonicalFunctionName(name: string): string {
  return FUNCTION_ALIASES[name] || name;
}

/**
 * Checks if a function name is valid (either canonical or aliased)
 */
export function isValidFunctionName(name: string): boolean {
  const canonical = getCanonicalFunctionName(name);
  return BROWSER_TOOL_DEFINITIONS.some(tool => tool.function.name === canonical);
}

/**
 * Get function definition by name (canonical or alias)
 */
export function getFunctionDefinition(name: string): OpenAIFunctionDefinition | undefined {
  const canonical = getCanonicalFunctionName(name);
  return BROWSER_TOOL_DEFINITIONS.find(tool => tool.function.name === canonical);
}
