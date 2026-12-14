const test = require('node:test');
const assert = require('node:assert/strict');

let providerModule;
test.before(async () => {
  providerModule = await import('../src/notification-provider.ts');
});

const message = (channel = 'sms') => ({
  channel, kind: 'hearing', lang: 'bn', recipient: '+8801700000000',
  subject: 'শুনানির স্মরণ', body: 'শুনানির তারিখ যাচাই করুন', templateVariables: ['2026-12-20'],
});

test('dry-run is the default and never invokes provider transports', async () => {
  let requests = 0;
  let emails = 0;
  const deps = { fetch: async () => { requests++; throw new Error('must not call'); }, smtpTransport: { sendMail: async () => { emails++; } } };
  const env = {};
  const providers = providerModule.createNotificationProviders(env, deps);
  for (const channel of ['whatsapp', 'sms', 'email']) {
    assert.deepEqual(await providers[channel].send(message(channel)), { status: 'dry_run', provider: channel });
  }
  assert.equal(requests, 0);
  assert.equal(emails, 0);
});

test('WhatsApp templates map kind and language without free-form text fallback', async () => {
  let request;
  const env = {
    MINDCRM_NOTIFICATION_DRY_RUN: 'false', WHATSAPP_API_VERSION: 'v-test',
    WHATSAPP_PHONE_NUMBER_ID: 'phone-id', WHATSAPP_ACCESS_TOKEN: 'test-secret',
    WHATSAPP_TEMPLATE_HEARING_BN: 'hearing_bn_approved',
  };
  const provider = providerModule.createWhatsAppProvider(env, { fetch: async (url, init) => {
    request = { url, init };
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.test' }] }) };
  } });
  const result = await provider.send(message('whatsapp'));
  const payload = JSON.parse(request.init.body);
  assert.equal(result.provider_ref, 'wamid.test');
  assert.equal(payload.template.name, 'hearing_bn_approved');
  assert.equal(payload.template.language.code, 'bn');
  assert.equal(payload.template.components[0].parameters[0].text, '2026-12-20');
  assert.equal(payload.type, 'template');
  assert.ok(!JSON.stringify(payload).includes('শুনানির তারিখ যাচাই করুন'));
});

test('SMS adapter sends generic documented JSON contract and extracts provider reference', async () => {
  let request;
  const env = { MINDCRM_NOTIFICATION_DRY_RUN: '0', SMS_GATEWAY_URL: 'https://sms.invalid/send', SMS_GATEWAY_TOKEN: 'secret', SMS_SENDER_ID: 'CHAMBER' };
  const provider = providerModule.createSmsProvider(env, { fetch: async (url, init) => {
    request = { url, init };
    return { ok: true, status: 202, json: async () => ({ message_id: 'sms-1' }) };
  } });
  const result = await provider.send(message());
  assert.equal(request.url, 'https://sms.invalid/send');
  assert.equal(JSON.parse(request.init.body).from, 'CHAMBER');
  assert.equal(result.provider_ref, 'sms-1');
});

test('SMTP adapter delegates to injected host transport and does not store credentials', async () => {
  let sent;
  const env = { MINDCRM_NOTIFICATION_DRY_RUN: 'no', SMTP_HOST: 'smtp.example.invalid', SMTP_PORT: '587', SMTP_USER: 'mailer', SMTP_PASSWORD: 'secret', SMTP_FROM: 'chamber@example.invalid' };
  const provider = providerModule.createSmtpProvider(env, { smtpTransport: { sendMail: async m => { sent = m; return { messageId: 'mail-1' }; } } });
  const result = await provider.send({ ...message('email'), recipient: 'client@example.invalid', subject: 'Hearing', body: 'Please check the official list.' });
  assert.equal(sent.to, 'client@example.invalid');
  assert.equal(sent.subject, 'Hearing');
  assert.equal(result.provider_ref, 'mail-1');
  assert.ok(!JSON.stringify(sent).includes('secret'));
});

test('retry uses bounded exponential delays and stops after success', async () => {
  let calls = 0;
  const delays = [];
  const provider = { channel: 'sms', send: async () => {
    calls++;
    if (calls < 3) throw new providerModule.ProviderError('temporary', { retryable: true });
    return { status: 'sent', provider: 'sms', provider_ref: 'sms-2' };
  } };
  const result = await providerModule.sendWithRetry(provider, message(), { baseMs: 100, maxMs: 300, sleep: async ms => delays.push(ms) });
  assert.deepEqual(delays, [100, 200]);
  assert.equal(result.attempts, 3);
  assert.equal(result.provider_ref, 'sms-2');
});

test('retry does not repeat permanent provider errors and reports final failure', async () => {
  let calls = 0;
  const provider = { channel: 'sms', send: async () => { calls++; throw new providerModule.ProviderError('bad request', { statusCode: 400 }); } };
  const result = await providerModule.sendWithRetry(provider, message(), { maxAttempts: 5, sleep: async () => {} });
  assert.equal(calls, 1);
  assert.equal(result.attempts, 1);
  assert.equal(result.error, 'bad request');
});

test('WhatsApp and generic SMS webhook status payloads normalize to delivery events', () => {
  const wa = providerModule.parseWhatsAppWebhook({ entry: [{ changes: [{ value: { statuses: [{ id: 'wamid.1', recipient_id: '88017', status: 'delivered', timestamp: '1797724800' }, { id: 'wamid.2', status: 'failed', errors: [{ title: 'Undeliverable' }] }] } }] }] });
  assert.equal(wa.length, 2);
  assert.equal(wa[0].status, 'delivered');
  assert.equal(wa[1].error, 'Undeliverable');
  const sms = providerModule.parseGenericSmsWebhook({ ref: 's-1', state: 'delivered', destination: '88017', at: '2026-12-14T09:00:00Z' }, { id: 'ref', status: 'state', recipient: 'destination', timestamp: 'at' });
  assert.equal(sms[0].provider_ref, 's-1');
  assert.equal(sms[0].status, 'delivered');
});

test('SMTP DSN parsing and webhook HMAC verification reject invalid signatures', () => {
  const event = providerModule.parseSmtpDsnEvent({ messageId: 'mail-2', recipient: 'client@example.invalid', action: 'failed', diagnosticCode: '5.1.1' });
  assert.equal(event.status, 'failed');
  const { createHmac } = require('node:crypto');
  const body = Buffer.from('{"ok":true}');
  const header = 'sha256=' + createHmac('sha256', 'wh-secret').update(body).digest('hex');
  assert.equal(providerModule.verifyHmacSha256(body, header, 'wh-secret'), true);
  assert.equal(providerModule.verifyHmacSha256(body, 'sha256=' + '0'.repeat(64), 'wh-secret'), false);
  assert.deepEqual(providerModule.parseWhatsAppWebhook({}), []);
});
