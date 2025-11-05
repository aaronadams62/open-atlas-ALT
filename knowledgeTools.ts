// MCP Knowledge Tools
// Bundled default knowledge tools for grounded answers (Improvement #8)

import type { Citation } from './CitationFormatter';

/**
 * Default knowledge tools to bundle with the extension
 * These provide web search, Wikipedia, and other knowledge sources
 */
export interface KnowledgeTool {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
  execute: (params: any) => Promise<{
    result: string;
    citations?: Citation[];
  }>;
}

/**
 * Web Search Tool (placeholder - would integrate with a search API)
 */
export const webSearchTool: KnowledgeTool = {
  name: 'web_search',
  description: 'Search the web for current information. Returns search results with citations.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'The search query'
      },
      maxResults: {
        type: 'number',
        description: 'Maximum number of results to return (default: 5)',
        default: 5
      }
    },
    required: ['query']
  },
  execute: async (params: { query: string; maxResults?: number }) => {
    // Placeholder implementation
    // In a real implementation, this would call a search API like:
    // - Brave Search API
    // - DuckDuckGo API
    // - Bing Search API
    // - Or use a search MCP server

    return {
      result: `[Placeholder] Search results for "${params.query}" would appear here. This would be integrated with a real search API in production.`,
      citations: [
        {
          id: 'search_1',
          title: `Example result for ${params.query}`,
          url: 'https://example.com',
          snippet: 'This is a placeholder search result snippet...',
          source: 'Web Search'
        }
      ]
    };
  }
};

/**
 * Wikipedia Tool (placeholder - would integrate with Wikipedia API)
 */
export const wikipediaTool: KnowledgeTool = {
  name: 'wikipedia_search',
  description: 'Search Wikipedia for factual information. Returns article summaries with citations.',
  parameters: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'The topic to search for on Wikipedia'
      }
    },
    required: ['query']
  },
  execute: async (params: { query: string }) => {
    // Placeholder implementation
    // In a real implementation, this would call Wikipedia API:
    // https://en.wikipedia.org/w/api.php

    return {
      result: `[Placeholder] Wikipedia summary for "${params.query}" would appear here.`,
      citations: [
        {
          id: 'wiki_1',
          title: `Wikipedia: ${params.query}`,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(params.query)}`,
          snippet: 'Wikipedia article summary...',
          source: 'Wikipedia'
        }
      ]
    };
  }
};

/**
 * All bundled knowledge tools
 */
export const DEFAULT_KNOWLEDGE_TOOLS: KnowledgeTool[] = [
  webSearchTool,
  wikipediaTool
];

/**
 * Convert knowledge tools to AI SDK tool format
 */
export function convertToAISDKTools(knowledgeTools: KnowledgeTool[]) {
  const tools: Record<string, any> = {};

  for (const tool of knowledgeTools) {
    tools[tool.name] = {
      description: tool.description,
      parameters: tool.parameters,
      execute: tool.execute
    };
  }

  return tools;
}

/**
 * Citation manager to collect citations from multiple tool calls
 */
export class CitationManager {
  private citations: Map<string, Citation> = new Map();

  addCitation(citation: Citation) {
    this.citations.set(citation.id, citation);
  }

  addCitations(citations: Citation[]) {
    for (const citation of citations) {
      this.addCitation(citation);
    }
  }

  getCitations(): Citation[] {
    return Array.from(this.citations.values());
  }

  clear() {
    this.citations.clear();
  }

  formatForMessage(result: string, citations?: Citation[]): string {
    if (!citations || citations.length === 0) {
      return result;
    }

    // Add citations to manager
    this.addCitations(citations);

    // Append citation markers to result
    const citationNumbers = citations.map((c, idx) =>
      `[${Array.from(this.citations.keys()).indexOf(c.id) + 1}]`
    ).join('');

    return `${result} ${citationNumbers}`;
  }
}
