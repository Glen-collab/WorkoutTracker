import React, { useState } from 'react';
import { isSignedIn, saveSession } from '../../utils/chatSession';

const API = 'https://app.bestrongagain.com/api/auth/magic-link';
const LATER = 'bsa_signin_later';
const btn = { padding: '13px 16px', border: 'none', borderRadius: '10px', fontSize: '16px', fontWeight: 700, cursor: 'pointer' };
const gold = { ...btn, background: '#b45309', color: '#fff', flex: '1 1 100%' };
const plain = { ...btn, background: 'transparent', color: '#475569' };

// Optional for now: clients can skip it and work out as usual.
export default function CodeSignIn({ email }) {
  const [hidden, setHidden] = useState(() => {
    try { return isSignedIn(email) || sessionStorage.getItem(LATER) === '1'; } catch { return true; }
  });
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (hidden || !email) return null;

  const post = async (path, body) => {
    setBusy(true); setNote('');
    try {
      const r = await fetch(API + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, ...body }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) throw new Error(d.error || 'Something went wrong. Try again.');
      return d;
    } catch (e) {
      setNote(e instanceof TypeError ? 'No connection. Your workout still works; try this later.' : e.message);
      return null;
    } finally { setBusy(false); }
  };
  const send = async () => { if (await post('/request', { want: 'code' })) { setSent(true); setCode(''); } };
  const verify = async (e) => {
    e.preventDefault();
    const d = await post('/code', { code });
    if (d) { saveSession(d); window.dispatchEvent(new Event('bsa-auth-changed')); setDone(true); }
  };
  const later = () => { try { sessionStorage.setItem(LATER, '1'); } catch { /* private mode */ } setHidden(true); };

  // The wide right padding keeps everything clear of the floating chat bubble.
  return (
    <section aria-label="Sign in" style={{ maxWidth: '600px', width: 'calc(100% - 32px)', margin: '12px auto', background: '#fff', border: '2px solid #f59e0b', borderRadius: '14px', padding: '18px 72px 18px 18px', boxSizing: 'border-box', color: '#1e293b', fontSize: '16px', lineHeight: 1.5 }}>
      {done ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ flex: 1 }}>You&apos;re signed in on this device. Thank you!</span>
          <button type="button" style={plain} onClick={() => setHidden(true)}>Close</button>
        </div>
      ) : !sent ? (
        <>
          <strong style={{ fontSize: '18px' }}>We&apos;re moving to the App Store soon</strong>
          <p style={{ margin: '6px 0 14px' }}>
            For better security, we&apos;re updating our app. Until then, please sign in with a code we email you. You only do this once on this device.
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" style={gold} disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Email me a code'}</button>
            <button type="button" style={plain} onClick={later}>Not now</button>
          </div>
        </>
      ) : (
        <form onSubmit={verify}>
          <label htmlFor="bsa-code">We sent an 8-digit code to <strong style={{ wordBreak: 'break-all' }}>{email}</strong>. Check spam if you don&apos;t see it.</label>
          <input id="bsa-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={12} placeholder="12345678" required
            style={{ width: '100%', boxSizing: 'border-box', margin: '10px 0', padding: '13px', fontSize: '22px', letterSpacing: '3px', textAlign: 'center', border: '1px solid #94a3b8', borderRadius: '10px' }} />
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="submit" style={gold} disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
            <button type="button" style={plain} disabled={busy} onClick={send}>New code</button>
            <button type="button" style={plain} onClick={later}>Not now</button>
          </div>
        </form>
      )}
      {note && <p role="alert" style={{ color: '#b91c1c', margin: '10px 0 0' }}>{note}</p>}
    </section>
  );
}
