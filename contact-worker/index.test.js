// run: node --test contact-worker
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './index.js';

const good = { name: 'Asha Rao', email: 'asha@example.com', phone: '+91 90000 00000', company: '', service: 'Direct Taxation', message: 'Need help with <TDS> filing.' };

async function post(body, { origin = 'https://vighnajith.com', allow = true, fail = false } = {}) {
  const sent = [];
  const env = {
    LIMIT: { limit: async () => ({ success: allow }) },
    EMAIL: { send: async (m) => { if (fail) throw Object.assign(new Error('down'), { code: 'E_TEST' }); sent.push(m); } },
  };
  const res = await worker.fetch(new Request('https://vighnajith.com/api/contact', {
    method: 'POST', headers: { Origin: origin }, body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env);
  return { status: res.status, body: await res.json(), sent };
}

test('a valid enquiry is emailed to Vijay with reply-to set to the visitor', async () => {
  const r = await post(good);
  assert.deepEqual([r.status, r.body.ok, r.sent.length], [200, true, 1]);
  assert.equal(r.sent[0].to, 'vijay@vighnajith.com');
  assert.equal(r.sent[0].replyTo, 'asha@example.com');
  assert.ok(!r.sent[0].html.includes('<TDS>'), 'HTML is escaped');
});

test('line breaks cannot reach the subject', async () => {
  const r = await post({ ...good, name: 'Asha\r\nBcc: x@y.com' });
  assert.ok(!/[\r\n]/.test(r.sent[0].subject));
});

test('bad input, bots, other sites and floods send nothing', async () => {
  for (const [body, opts, status] of [
    [{ ...good, email: 'nope' }, {}, 400],
    [{ ...good, message: 'x'.repeat(2001) }, {}, 400],
    [{ ...good, name: 5 }, {}, 400],
    ['null', {}, 400],
    ['{bad', {}, 400],
    [{ ...good, website: 'spam' }, {}, 200],
    [good, { origin: 'https://evil.example' }, 403],
    [good, { allow: false }, 429],
  ]) {
    const r = await post(body, opts);
    assert.deepEqual([r.status, r.sent.length], [status, 0]);
  }
});

test('a failed send is reported, never shown as sent', async () => {
  const r = await post(good, { fail: true });
  assert.deepEqual([r.status, r.body.ok], [502, false]);
});
