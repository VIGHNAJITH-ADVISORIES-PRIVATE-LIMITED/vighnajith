const TO = 'vijay@vighnajith.com';
const FROM = { email: 'website@vighnajith.com', name: 'Vighnajith website' };
const ORIGIN = 'https://vighnajith.com';
const MAX_BYTES = 16000; // room for a full message in Kannada or Telugu, at 3 bytes a letter
const LIMITS = { name: 100, email: 200, phone: 30, company: 150, service: 80, message: 2000 };

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const escape = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One IPv6 customer owns a whole /64, so limit by that prefix, not by address. */
export function visitorKey(ip) {
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::').map((part) => part.split(':').filter(Boolean));
  const gap = tail ? Array(8 - head.length - tail.length).fill('0') : [];
  return [...head, ...gap, ...(tail ?? [])].slice(0, 4).join(':');
}

/** Reads the body as text, or returns null as soon as it passes MAX_BYTES. */
async function readBody(request) {
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

/** Returns the cleaned enquiry, or null if any field is missing, malformed or too long. */
export function clean(input) {
  if (!input || typeof input !== 'object') return null;
  const out = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const raw = input[key] ?? '';
    if (typeof raw !== 'string' || raw.length > max) return null;
    // single-line fields end up in the subject and reply-to headers
    out[key] = (key === 'message' ? raw : raw.replace(/[\r\n]+/g, ' ')).trim();
  }
  const ok = out.name.length >= 2
    && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(out.email)
    && out.phone.replace(/\D/g, '').length >= 10
    && out.service !== ''
    && out.message.length >= 10;
  return ok ? out : null;
}

export function compose(d) {
  const rows = [['Name', d.name], ['Email', d.email], ['Phone', d.phone], ['Company', d.company || 'Not given'], ['Service', d.service]];
  return {
    to: TO,
    from: FROM,
    replyTo: d.email,
    subject: `New website enquiry: ${d.service} from ${d.name}`,
    text: `The contact form on vighnajith.com was filled in.\n\n${rows.map((r) => r.join(': ')).join('\n')}\n\nMessage:\n${d.message}\n\nReply to this email to answer ${d.name} directly.`,
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#1D1024;max-width:600px"><h2>New website enquiry</h2><table cellpadding="6">${
      rows.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${escape(v)}</td></tr>`).join('')
    }</table><p style="white-space:pre-wrap;background:#F5F2F7;padding:16px">${escape(d.message)}</p><p>Reply to this email to answer ${escape(d.name)} directly.</p></div>`,
  };
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return reply(405, { ok: false, error: 'method' });
    if (request.headers.get('Origin') !== ORIGIN) return reply(403, { ok: false, error: 'origin' });
    const visitor = visitorKey(request.headers.get('CF-Connecting-IP') ?? 'unknown');
    if (!(await env.LIMIT.limit({ key: visitor })).success) return reply(429, { ok: false, error: 'rate' });

    const body = await readBody(request);
    if (body === null) return reply(413, { ok: false, error: 'size' });
    let input;
    try { input = JSON.parse(body); } catch { return reply(400, { ok: false, error: 'json' }); }
    if (input?.website) return reply(200, { ok: true }); // hidden field: only bots fill it
    const enquiry = clean(input);
    if (!enquiry) return reply(400, { ok: false, error: 'fields' });
    // checked last, so junk requests cannot use up the quota real visitors share
    if (!(await env.LIMIT_ALL.limit({ key: 'all' })).success) return reply(429, { ok: false, error: 'rate' });

    try {
      await env.EMAIL.send(compose(enquiry));
    } catch (e) {
      console.error('Email not sent:', e.code, e.message);
      return reply(502, { ok: false, error: 'email' });
    }
    return reply(200, { ok: true });
  },
};
