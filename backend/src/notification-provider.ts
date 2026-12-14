import { createHmac, timingSafeEqual } from 'node:crypto';

export type LegalNotificationChannel = 'whatsapp' | 'sms' | 'email';
export type LegalNotificationKind = 'hearing' | 'payment' | 'document' | 'general' | 'handover';
export type NotificationLanguage = 'en' | 'bn';

export interface LegalNotificationMessage {
  channel: LegalNotificationChannel;
  kind: LegalNotificationKind;
  lang: NotificationLanguage;
  recipient: string;
  body: string;
  subject?: string;
  /** Positional values must match the approved WhatsApp template's body placeholders. */
  templateVariables?: string[];
}

export interface DeliveryResult {
  status: 'sent' | 'dry_run' | 'failed';
  provider: LegalNotificationChannel;
  provider_ref?: string;
}

export interface DeliveryEvent {
  provider: LegalNotificationChannel;
  provider_ref: string;
  recipient?: string;
  status: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed' | 'unknown';
  occurred_at?: string;
  error?: string;
}

export interface NotificationProvider {
  readonly channel: LegalNotificationChannel;
  send(message: LegalNotificationMessage): Promise<DeliveryResult>;
}

export interface SmtpTransport {
  sendMail(message: { from: string; to: string; subject: string; text: string }): Promise<{ messageId?: string }>;
}

export interface ProviderDependencies {
  fetch?: typeof fetch;
  smtpTransport?: SmtpTransport;
}

export interface ProviderEnvironment {
  MINDCRM_NOTIFICATION_DRY_RUN?: string;
  WHATSAPP_API_VERSION?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_ACCESS_TOKEN?: string;
  WHATSAPP_APP_SECRET?: string;
  WHATSAPP_TEMPLATE_HEARING_EN?: string;
  WHATSAPP_TEMPLATE_HEARING_BN?: string;
  WHATSAPP_TEMPLATE_PAYMENT_EN?: string;
  WHATSAPP_TEMPLATE_PAYMENT_BN?: string;
  WHATSAPP_TEMPLATE_DOCUMENT_EN?: string;
  WHATSAPP_TEMPLATE_DOCUMENT_BN?: string;
  WHATSAPP_TEMPLATE_GENERAL_EN?: string;
  WHATSAPP_TEMPLATE_GENERAL_BN?: string;
  WHATSAPP_TEMPLATE_HANDOVER_EN?: string;
  WHATSAPP_TEMPLATE_HANDOVER_BN?: string;
  SMS_GATEWAY_URL?: string;
  SMS_GATEWAY_TOKEN?: string;
  SMS_SENDER_ID?: string;
  SMTP_HOST?: string;
  SMTP_PORT?: string;
  SMTP_USER?: string;
  SMTP_PASSWORD?: string;
  SMTP_FROM?: string;
}

export class ProviderError extends Error {
  readonly retryable: boolean;
  readonly statusCode?: number;
  constructor(message: string, options: { retryable?: boolean; statusCode?: number } = {}) {
    super(message);
    this.name = 'ProviderError';
    this.retryable = options.retryable ?? false;
    this.statusCode = options.statusCode;
  }
}

function isDryRun(env: ProviderEnvironment): boolean {
  const value = env.MINDCRM_NOTIFICATION_DRY_RUN?.trim().toLowerCase();
  return value === undefined || value === '' || !['false', '0', 'no'].includes(value);
}

function required(env: ProviderEnvironment, key: keyof ProviderEnvironment): string {
  const value = env[key]?.trim();
  if (!value) throw new ProviderError(`Missing provider configuration: ${String(key)}`);
  return value;
}

function responseReference(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const row = payload as Record<string, unknown>;
  for (const key of ['message_id', 'id', 'request_id']) {
    if (typeof row[key] === 'string' && row[key]) return row[key] as string;
  }
  const messages = row.messages;
  if (Array.isArray(messages) && messages[0] && typeof messages[0].id === 'string') {
    return messages[0].id as string;
  }
  return undefined;
}

async function postJson(fetchImpl: typeof fetch, provider: 'whatsapp' | 'sms', url: string, token: string, payload: unknown): Promise<DeliveryResult> {
  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ProviderError('Provider network request failed', { retryable: true });
  }
  let body: unknown;
  try { body = await response.json(); } catch { body = undefined; }
  if (!response.ok) {
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    throw new ProviderError(`Provider returned HTTP ${response.status}`, { retryable, statusCode: response.status });
  }
  return { status: 'sent', provider, provider_ref: responseReference(body) };
}

function whatsappLanguage(lang: NotificationLanguage): string {
  return lang === 'bn' ? 'bn' : 'en_US';
}

export function whatsappTemplateName(env: ProviderEnvironment, kind: LegalNotificationKind, lang: NotificationLanguage): string | undefined {
  return env[`WHATSAPP_TEMPLATE_${kind.toUpperCase()}_${lang.toUpperCase()}` as keyof ProviderEnvironment]?.trim() || undefined;
}

export function whatsappPayload(message: LegalNotificationMessage, templateName: string): Record<string, unknown> {
  const template: Record<string, unknown> = {
    name: templateName,
    language: { code: whatsappLanguage(message.lang) },
  };
  const values = message.templateVariables ?? [];
  if (values.length) {
    template.components = [{ type: 'body', parameters: values.map(text => ({ type: 'text', text })) }];
  }
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to: message.recipient,
    type: 'template',
    template,
  };
}

export function createWhatsAppProvider(env: ProviderEnvironment = process.env, deps: ProviderDependencies = {}): NotificationProvider {
  const dryRun = isDryRun(env);
  const fetchImpl = deps.fetch ?? fetch;
  return {
    channel: 'whatsapp',
    async send(message) {
      if (message.channel !== 'whatsapp') throw new ProviderError('Message channel does not match WhatsApp provider');
      if (dryRun) return { status: 'dry_run', provider: 'whatsapp' };
      const version = required(env, 'WHATSAPP_API_VERSION');
      const phoneId = required(env, 'WHATSAPP_PHONE_NUMBER_ID');
      const token = required(env, 'WHATSAPP_ACCESS_TOKEN');
      const template = whatsappTemplateName(env, message.kind, message.lang);
      if (!template) throw new ProviderError(`Missing approved WhatsApp template mapping for ${message.kind}/${message.lang}`);
      const url = `https://graph.facebook.com/${encodeURIComponent(version)}/${encodeURIComponent(phoneId)}/messages`;
      return postJson(fetchImpl, 'whatsapp', url, token, whatsappPayload(message, template));
    },
  };
}

export function createSmsProvider(env: ProviderEnvironment = process.env, deps: ProviderDependencies = {}): NotificationProvider {
  const dryRun = isDryRun(env);
  const fetchImpl = deps.fetch ?? fetch;
  return {
    channel: 'sms',
    async send(message) {
      if (message.channel !== 'sms') throw new ProviderError('Message channel does not match SMS provider');
      if (dryRun) return { status: 'dry_run', provider: 'sms' };
      const payload = {
        to: message.recipient,
        from: env.SMS_SENDER_ID?.trim() || undefined,
        text: message.body,
        language: message.lang,
        kind: message.kind,
      };
      return postJson(fetchImpl, 'sms', required(env, 'SMS_GATEWAY_URL'), required(env, 'SMS_GATEWAY_TOKEN'), payload);
    },
  };
}

export function createSmtpProvider(env: ProviderEnvironment = process.env, deps: ProviderDependencies = {}): NotificationProvider {
  const dryRun = isDryRun(env);
  return {
    channel: 'email',
    async send(message) {
      if (message.channel !== 'email') throw new ProviderError('Message channel does not match SMTP provider');
      if (dryRun) return { status: 'dry_run', provider: 'email' };
      const transport = deps.smtpTransport;
      if (!transport) throw new ProviderError('SMTP transport adapter must be supplied by the host application');
      const from = required(env, 'SMTP_FROM');
      required(env, 'SMTP_HOST');
      required(env, 'SMTP_PORT');
      // Presence is checked without returning or logging the credential.
      if (env.SMTP_USER) required(env, 'SMTP_PASSWORD');
      let result: { messageId?: string };
      try {
        result = await transport.sendMail({
          from,
          to: message.recipient,
          subject: message.subject ?? '',
          text: message.body,
        });
      } catch (error) {
        const statusCode = Number((error as { responseCode?: number } | null)?.responseCode);
        const retryable = statusCode >= 400 && statusCode < 500 || statusCode >= 500;
        throw new ProviderError('SMTP transport request failed', { retryable, statusCode: Number.isFinite(statusCode) ? statusCode : undefined });
      }
      return { status: 'sent', provider: 'email', provider_ref: result.messageId };
    },
  };
}

export function createNotificationProviders(env: ProviderEnvironment = process.env, deps: ProviderDependencies = {}): Record<LegalNotificationChannel, NotificationProvider> {
  return {
    whatsapp: createWhatsAppProvider(env, deps),
    sms: createSmsProvider(env, deps),
    email: createSmtpProvider(env, deps),
  };
}

export function retryDelayMs(attempt: number, baseMs = 500, maxMs = 30_000): number {
  const safeAttempt = Math.max(1, Math.min(30, Math.floor(attempt)));
  return Math.min(maxMs, baseMs * (2 ** (safeAttempt - 1)));
}

export async function sendWithRetry(
  provider: NotificationProvider,
  message: LegalNotificationMessage,
  options: { maxAttempts?: number; baseMs?: number; maxMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<DeliveryResult & { attempts: number; error?: string }> {
  const maxAttempts = Math.max(1, Math.min(10, Math.floor(options.maxAttempts ?? 3)));
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return { ...(await provider.send(message)), attempts: attempt };
    } catch (error) {
      const retryable = error instanceof ProviderError && error.retryable;
      if (!retryable || attempt === maxAttempts) {
        return { status: 'failed', provider: provider.channel, attempts: attempt, error: error instanceof Error ? error.message : 'Provider request failed' };
      }
      await sleep(retryDelayMs(attempt, options.baseMs, options.maxMs));
    }
  }
  return { status: 'failed', provider: provider.channel, attempts: maxAttempts, error: 'Provider request failed' };
}

function normalizeStatus(value: unknown): DeliveryEvent['status'] {
  const status = String(value ?? '').toLowerCase();
  if (status === 'accepted' || status === 'queued' || status === 'pending') return 'accepted';
  if (status === 'sent' || status === 'submitted') return 'sent';
  if (status === 'delivered' || status === 'success') return 'delivered';
  if (status === 'read') return 'read';
  if (status === 'failed' || status === 'undelivered' || status === 'rejected' || status === 'error') return 'failed';
  return 'unknown';
}

function isoSeconds(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const date = new Date(Number(value) * 1000);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export function parseWhatsAppWebhook(payload: unknown): DeliveryEvent[] {
  if (!payload || typeof payload !== 'object') return [];
  const events: DeliveryEvent[] = [];
  const entries = (payload as { entry?: unknown[] }).entry;
  if (!Array.isArray(entries)) return events;
  for (const entry of entries) {
    const changes = (entry as { changes?: unknown[] } | null)?.changes;
    if (!Array.isArray(changes)) continue;
    for (const change of changes) {
      const value = (change as { value?: { statuses?: unknown[] } } | null)?.value;
      if (!Array.isArray(value?.statuses)) continue;
      for (const item of value.statuses) {
        const row = item as Record<string, unknown>;
        if (typeof row.id !== 'string' || !row.id) continue;
        const errors = Array.isArray(row.errors) ? row.errors : [];
        const firstError = errors[0] as Record<string, unknown> | undefined;
        events.push({
          provider: 'whatsapp',
          provider_ref: row.id,
          recipient: typeof row.recipient_id === 'string' ? row.recipient_id : undefined,
          status: normalizeStatus(row.status),
          occurred_at: isoSeconds(row.timestamp),
          error: firstError ? String(firstError.title ?? firstError.message ?? firstError.code ?? 'Delivery failed') : undefined,
        });
      }
    }
  }
  return events;
}

export function parseGenericSmsWebhook(
  payload: unknown,
  fields: { id?: string; status?: string; recipient?: string; timestamp?: string; error?: string } = {},
): DeliveryEvent[] {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
  const row = payload as Record<string, unknown>;
  const idKey = fields.id ?? 'message_id';
  if (typeof row[idKey] !== 'string' || !row[idKey]) return [];
  const timestampValue = row[fields.timestamp ?? 'timestamp'];
  let timestamp: string | undefined;
  if (typeof timestampValue === 'number' || /^\d+$/.test(String(timestampValue ?? ''))) timestamp = isoSeconds(timestampValue);
  else if (typeof timestampValue === 'string' && !Number.isNaN(Date.parse(timestampValue))) timestamp = new Date(timestampValue).toISOString();
  return [{
    provider: 'sms',
    provider_ref: row[idKey] as string,
    recipient: typeof row[fields.recipient ?? 'to'] === 'string' ? row[fields.recipient ?? 'to'] as string : undefined,
    status: normalizeStatus(row[fields.status ?? 'status']),
    occurred_at: timestamp,
    error: row[fields.error ?? 'error'] === undefined ? undefined : String(row[fields.error ?? 'error']),
  }];
}

export function parseSmtpDsnEvent(input: {
  messageId?: string;
  recipient?: string;
  action?: string;
  status?: string;
  diagnosticCode?: string;
  timestamp?: string;
}): DeliveryEvent | undefined {
  if (!input.messageId) return undefined;
  return {
    provider: 'email',
    provider_ref: input.messageId,
    recipient: input.recipient,
    status: normalizeStatus(input.action === 'delayed' ? 'accepted' : input.action === 'failed' ? 'failed' : input.action === 'delivered' ? 'delivered' : input.status),
    occurred_at: input.timestamp && !Number.isNaN(Date.parse(input.timestamp)) ? new Date(input.timestamp).toISOString() : undefined,
    error: input.diagnosticCode,
  };
}

export function verifyHmacSha256(rawBody: string | Uint8Array, header: string | undefined, secret: string | undefined): boolean {
  if (!header || !secret) return false;
  const supplied = header.startsWith('sha256=') ? header.slice(7) : header;
  if (!/^[\da-f]{64}$/i.test(supplied)) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const actual = Buffer.from(supplied, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
