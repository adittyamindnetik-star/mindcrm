'use strict';

const OPT_OUT = new Set(['stop', 'unsubscribe', 'cancel', 'end', 'quit', 'বন্ধ', 'থামুন', 'বাতিল', 'আর নয়', 'আর নয়']);
const OPT_IN = new Set(['start', 'subscribe', 'yes', 'হ্যাঁ', 'সম্মতি']);
const CHANNELS = new Set(['whatsapp', 'sms', 'email']);

function normalizeKeyword(value) {
  return String(value ?? '').normalize('NFKC').toLocaleLowerCase('en').trim()
    .replace(/[.!?,;:।]+$/u, '').replace(/\s+/gu, ' ');
}
function classifyConsentMessage(value) {
  const keyword=normalizeKeyword(value);
  if (OPT_OUT.has(keyword)) return 'opt_out';
  if (OPT_IN.has(keyword)) return 'opt_in';
  return 'other';
}
function updateConsent(current, message, { channel, at = new Date().toISOString(), source = 'inbound-keyword' } = {}) {
  if (!CHANNELS.has(channel)) throw new Error('channel must be whatsapp, sms, or email');
  const action=classifyConsentMessage(message);
  if (action === 'other') return current ?? { state:'unknown', channel, updated_at:at, source:'none' };
  return { state:action==='opt_out'?'withdrawn':'granted', channel, updated_at:at, source, last_keyword:normalizeKeyword(message) };
}
function localMinutes(instant, timeZone) {
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant));
  return Number(parts.find(x=>x.type==='hour').value)*60+Number(parts.find(x=>x.type==='minute').value);
}
function isQuietHours(instant, { start='21:00', end='08:00', timeZone='Asia/Dhaka' } = {}) {
  const parse=value=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))throw new Error('quiet hour values must use HH:MM');const [h,m]=value.split(':').map(Number);return h*60+m;};
  const from=parse(start), to=parse(end), now=localMinutes(instant,timeZone);
  if (from===to) return true;
  return from<to ? now>=from&&now<to : now>=from||now<to;
}
function mayNotify(consent, instant, quietHours) {
  if (!consent || consent.state !== 'granted') return { allowed:false, reason:'consent_not_granted' };
  if (isQuietHours(instant,quietHours)) return { allowed:false, reason:'quiet_hours' };
  return { allowed:true, reason:'eligible' };
}

module.exports={OPT_OUT,OPT_IN,CHANNELS,normalizeKeyword,classifyConsentMessage,updateConsent,isQuietHours,mayNotify};
