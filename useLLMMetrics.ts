// LLM Health Metrics Hook
// Tracks latency, throughput, and endpoint status for local LLMs (Improvement #7)

import { useState, useCallback, useRef } from 'react';

export interface LLMMetrics {
  endpoint: string;
  status: 'healthy' | 'degraded' | 'error' | 'unknown';
  lastChecked: number;
  avgLatency: number; // milliseconds
  avgTokensPerSecond: number;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  recentErrors: Array<{
    timestamp: number;
    error: string;
  }>;
  recentRequests: Array<{
    timestamp: number;
    latency: number;
    tokensGenerated?: number;
    success: boolean;
  }>;
}

const MAX_RECENT_REQUESTS = 10;
const MAX_RECENT_ERRORS = 5;

export function useLLMMetrics() {
  const [metrics, setMetrics] = useState<LLMMetrics>({
    endpoint: '',
    status: 'unknown',
    lastChecked: 0,
    avgLatency: 0,
    avgTokensPerSecond: 0,
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    recentErrors: [],
    recentRequests: []
  });

  // Track a request
  const recordRequest = useCallback((
    endpoint: string,
    latency: number,
    success: boolean,
    tokensGenerated?: number,
    error?: string
  ) => {
    setMetrics(prev => {
      const newRequest = {
        timestamp: Date.now(),
        latency,
        tokensGenerated,
        success
      };

      const recentRequests = [
        newRequest,
        ...prev.recentRequests.slice(0, MAX_RECENT_REQUESTS - 1)
      ];

      const totalRequests = prev.totalRequests + 1;
      const successfulRequests = prev.successfulRequests + (success ? 1 : 0);
      const failedRequests = prev.failedRequests + (success ? 0 : 1);

      // Calculate average latency from recent requests
      const avgLatency = recentRequests.reduce((sum, r) => sum + r.latency, 0) / recentRequests.length;

      // Calculate average tokens/sec from recent successful requests with token counts
      const requestsWithTokens = recentRequests.filter(r => r.success && r.tokensGenerated);
      const avgTokensPerSecond = requestsWithTokens.length > 0
        ? requestsWithTokens.reduce((sum, r) => {
            const tokensPerMs = r.tokensGenerated! / r.latency;
            return sum + (tokensPerMs * 1000);
          }, 0) / requestsWithTokens.length
        : 0;

      // Update error log
      const recentErrors = error
        ? [
            { timestamp: Date.now(), error },
            ...prev.recentErrors.slice(0, MAX_RECENT_ERRORS - 1)
          ]
        : prev.recentErrors;

      // Determine status
      const successRate = successfulRequests / totalRequests;
      let status: 'healthy' | 'degraded' | 'error' | 'unknown' = 'healthy';
      if (successRate < 0.5) {
        status = 'error';
      } else if (successRate < 0.8) {
        status = 'degraded';
      } else if (avgLatency > 10000) {
        status = 'degraded';
      }

      return {
        endpoint,
        status,
        lastChecked: Date.now(),
        avgLatency,
        avgTokensPerSecond,
        totalRequests,
        successfulRequests,
        failedRequests,
        recentErrors,
        recentRequests
      };
    });
  }, []);

  // Reset metrics (e.g., when changing endpoint)
  const resetMetrics = useCallback((endpoint: string) => {
    setMetrics({
      endpoint,
      status: 'unknown',
      lastChecked: 0,
      avgLatency: 0,
      avgTokensPerSecond: 0,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      recentErrors: [],
      recentRequests: []
    });
  }, []);

  // Ping endpoint to check health
  const checkEndpointHealth = useCallback(async (endpoint: string): Promise<boolean> => {
    const startTime = Date.now();
    try {
      const response = await fetch(endpoint.replace(/\/chat\/completions$/, '/models'), {
        method: 'GET',
        signal: AbortSignal.timeout(5000) // 5 second timeout
      });

      const latency = Date.now() - startTime;
      const success = response.ok;

      recordRequest(endpoint, latency, success, undefined, success ? undefined : `HTTP ${response.status}`);

      return success;
    } catch (error: any) {
      const latency = Date.now() - startTime;
      recordRequest(endpoint, latency, false, undefined, error.message);
      return false;
    }
  }, [recordRequest]);

  return {
    metrics,
    recordRequest,
    resetMetrics,
    checkEndpointHealth
  };
}
