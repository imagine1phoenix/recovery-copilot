import type { Transaction, AuditLog, ComparisonMetrics, AgentStreamEvent } from './types';

const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const API_BASE = RAW_BASE ? `${RAW_BASE}/api` : '/api';

export async function fetchCurrentBatch(): Promise<Transaction[]> {
  const res = await fetch(`${API_BASE}/batch/current`);
  if (!res.ok) throw new Error('Failed to fetch current batch');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.transactions || []);
}

export async function generateNewBatch(): Promise<Transaction[]> {
  const res = await fetch(`${API_BASE}/batch/generate`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to generate batch');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.transactions || []);
}

export async function loadAnonymizedSample(): Promise<Transaction[]> {
  const res = await fetch(`${API_BASE}/batch/load-sample`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to load anonymized sample');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.transactions || []);
}

export async function injectChaosCases(): Promise<Transaction[]> {
  const res = await fetch(`${API_BASE}/batch/inject-chaos`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to inject chaos cases');
  const data = await res.json();
  return Array.isArray(data) ? data : (data.transactions || []);
}

export async function fetchMetrics(): Promise<ComparisonMetrics> {
  const res = await fetch(`${API_BASE}/metrics`);
  if (!res.ok) throw new Error('Failed to fetch metrics');
  return await res.json();
}

export async function fetchAllAuditLogs(): Promise<AuditLog[]> {
  const res = await fetch(`${API_BASE}/audit`);
  if (!res.ok) throw new Error('Failed to fetch audit logs');
  return await res.json();
}

export async function fetchAuditLog(transactionId: string): Promise<AuditLog> {
  const res = await fetch(`${API_BASE}/audit/${transactionId}`);
  if (!res.ok) throw new Error(`Failed to fetch audit log for ${transactionId}`);
  return await res.json();
}

export async function fetchExceptions(): Promise<AuditLog[]> {
  const res = await fetch(`${API_BASE}/exceptions`);
  if (!res.ok) throw new Error('Failed to fetch exceptions');
  return await res.json();
}

export async function runBaseline(): Promise<any> {
  const res = await fetch(`${API_BASE}/batch/run-baseline`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to run baseline benchmark');
  return await res.json();
}

export function streamAgentExecution(
  onEvent: (event: AgentStreamEvent) => void,
  onError: (err: Error) => void,
  onComplete: () => void
): () => void {
  const controller = new AbortController();

  fetch(`${API_BASE}/batch/run`, {
    method: 'POST',
    signal: controller.signal,
    headers: {
      Accept: 'text/event-stream',
    },
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Response body is null');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const block of lines) {
          const trimmed = block.trim();
          if (!trimmed) continue;

          let eventName = 'message';
          let eventData = '';

          for (const line of trimmed.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              eventData = line.slice(5).trim();
            }
          }

          if (eventData) {
            try {
              const parsed = JSON.parse(eventData);
              onEvent({
                event: eventName as any,
                transaction_id: parsed.transaction_id,
                data: parsed,
              });
            } catch (e) {
              console.warn('Failed to parse SSE line:', eventData, e);
            }
          }
        }
      }

      onComplete();
    })
    .catch((err) => {
      if (err.name !== 'AbortError') {
        onError(err);
      }
    });

  return () => {
    controller.abort();
  };
}

export async function simulateCustomerPayment(
  transactionId: string,
  paymentLinkId?: string,
  paymentMethod = 'upi'
): Promise<{
  status: string;
  message: string;
  event: string;
  transaction_id: string;
  payment_id: string;
  audit_log: AuditLog;
  live_metrics: any;
  total_webhooks_received: number;
}> {
  const res = await fetch(`${API_BASE}/webhook/simulate-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction_id: transactionId,
      payment_link_id: paymentLinkId,
      payment_method: paymentMethod,
    }),
  });
  if (!res.ok) throw new Error(`Webhook simulation failed: ${res.statusText}`);
  return await res.json();
}

export async function fetchWebhookEvents(): Promise<{ count: number; events: any[] }> {
  const res = await fetch(`${API_BASE}/webhook/razorpay/events`);
  if (!res.ok) throw new Error('Failed to fetch webhook events');
  return await res.json();
}

export async function classifyPTPReply(
  transactionId: string,
  customerReply: string,
  amount: number = 1499,
  customerId: string = 'cust_101'
): Promise<any> {
  const res = await fetch(`${API_BASE}/ptp/classify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      transaction_id: transactionId,
      customer_reply: customerReply,
      amount,
      customer_id: customerId,
    }),
  });
  if (!res.ok) throw new Error('Failed to classify PTP reply');
  return await res.json();
}

export async function fetchB2BInvoices(): Promise<any[]> {
  const res = await fetch(`${API_BASE}/b2b/invoices`);
  if (!res.ok) throw new Error('Failed to fetch B2B invoices');
  return await res.json();
}

export async function generateB2BDunning(invoiceId: string, tone: string = 'formal'): Promise<any> {
  const res = await fetch(`${API_BASE}/b2b/dunning`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      invoice_id: invoiceId,
      tone,
    }),
  });
  if (!res.ok) throw new Error('Failed to generate B2B dunning notice');
  return await res.json();
}

export async function fetchKillSwitchStatus(): Promise<any> {
  const res = await fetch(`${API_BASE}/kill-switch/status`);
  if (!res.ok) throw new Error('Failed to fetch kill switch status');
  return await res.json();
}

export async function toggleKillSwitch(
  active: boolean,
  reason: string = 'Emergency human operator intervention',
  operator: string = 'Operations Lead'
): Promise<any> {
  const res = await fetch(`${API_BASE}/kill-switch/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active, reason, operator }),
  });
  if (!res.ok) throw new Error('Failed to toggle kill switch');
  return await res.json();
}


