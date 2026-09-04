import axios from 'axios';
import type { Transaction, AuditLog, ComparisonMetrics, RunMetrics } from '../types';
export * from '../api';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const api = {
  // Check health
  getHealth: async () => {
    const res = await apiClient.get('/health');
    return res.data;
  },

  // Batch endpoints
  generateBatch: async (count: number = 60): Promise<{ status: string; count: number; transactions: Transaction[] }> => {
    const res = await apiClient.post('/api/batch/generate', { count });
    return res.data;
  },

  getCurrentBatch: async (): Promise<Transaction[]> => {
    const res = await apiClient.get('/api/batch/current');
    return res.data;
  },

  // Baseline runner
  runBaseline: async (): Promise<RunMetrics> => {
    const res = await apiClient.post('/api/batch/run-baseline');
    return res.data;
  },

  // Metrics
  getMetrics: async (): Promise<ComparisonMetrics> => {
    const res = await apiClient.get('/api/metrics');
    return res.data;
  },

  // Audit and Exceptions
  getAuditLog: async (transactionId: string): Promise<AuditLog> => {
    const res = await apiClient.get(`/api/audit/${transactionId}`);
    return res.data;
  },

  getExceptions: async (): Promise<AuditLog[]> => {
    const res = await apiClient.get('/api/exceptions');
    return res.data;
  },

  // Stream URL for Agent Pipeline Execution
  getAgentStreamUrl: (): string => {
    return `${API_BASE_URL}/api/batch/run`;
  },
};
