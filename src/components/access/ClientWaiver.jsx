// The liability waiver, signed on the trainer's iPad right after adding a studio client
// (Glen, 2026-12-09). The same words and version the app's studio screen signs, sent to the
// same server call, so the website and the app agree on who has signed.
import React, { useState } from 'react';
import { tabletFetch } from '../../utils/coachTablet';
import { legalSections, WAIVER_VERSION } from '../consent/waiverText';

const API = 'https://app.bestrongagain.com/api';
const box = { width: '100%', boxSizing: 'border-box', padding: '12px 14px', fontSize: '16px', border: '1.5px solid rgba(20,22,28,0.2)', borderRadius: '10px', color: '#14161c', background: '#fff' };

export default function ClientWaiver({ name, email, onDone }) {
  const [signed, setSigned] = useState('');
  const [adult, setAdult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const sign = async () => {
    if (signed.trim().length < 3) { setErr('Type your full name to sign.'); return; }
    if (adult === null) { setErr('Say whether you’re 18 or older.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await tabletFetch(`${API}/org/client-waiver`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, version: WAIVER_VERSION, signed_name: signed.trim(), adult, guardian: !adult }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(d.error || 'It didn’t save. Check the connection and try again.'); setBusy(false); return; }
      onDone(true);
    } catch {
      setErr('No connection. It didn’t save; try again when you have signal.'); setBusy(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 60, overflowY: 'auto', padding: '24px 14px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', background: '#fff', borderRadius: 16, padding: '22px 20px', color: '#14161c' }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: '#1d6fe8', textTransform: 'uppercase', letterSpacing: 1 }}>Hand {name} the iPad</div>
        <h2 style={{ margin: '6px 0 12px', fontSize: 24 }}>Liability waiver</h2>
        <div style={{ maxHeight: '38vh', overflowY: 'auto', border: '1px solid #e4e8ef', borderRadius: 10, padding: '4px 14px', background: '#f8fafc' }}>
          {legalSections.map((s) => (
            <div key={s.title} style={{ margin: '12px 0' }}>
              <div style={{ fontWeight: 800 }}>{s.title}</div>
              <div style={{ fontSize: 15, lineHeight: 1.5, color: '#333' }}>{s.text}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 14, fontWeight: 700 }}>Are you 18 or older?</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
          {[[true, 'Yes, 18 or older'], [false, 'No: a parent or guardian signs']].map(([v, label]) => (
            <button key={label} type="button" onClick={() => setAdult(v)}
              style={{ flex: 1, minHeight: 44, borderRadius: 10, fontSize: 14, fontWeight: 700, cursor: 'pointer',
                border: adult === v ? '2px solid #1d6fe8' : '1px solid #e4e8ef', background: adult === v ? '#eaf1fd' : '#fff', color: adult === v ? '#1d6fe8' : '#14161c' }}>
              {label}
            </button>
          ))}
        </div>
        <div style={{ marginTop: 14, fontWeight: 700 }}>{adult === false ? 'Parent or guardian: type your full name to sign' : 'Type your full name to sign'}</div>
        <input style={{ ...box, marginTop: 6 }} value={signed} onChange={(e) => setSigned(e.target.value)} placeholder={adult === false ? 'Parent or guardian’s name' : name} autoComplete="off" />
        {err && <div style={{ marginTop: 10, background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', borderRadius: 10, padding: '10px 12px', fontSize: 14 }}>{err}</div>}
        <button type="button" onClick={sign} disabled={busy}
          style={{ width: '100%', marginTop: 14, minHeight: 50, background: '#1d6fe8', color: '#fff', border: 'none', borderRadius: 12, fontSize: 17, fontWeight: 800, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
          {busy ? 'Saving…' : 'Accept and sign'}
        </button>
        <button type="button" onClick={() => onDone(false)}
          style={{ width: '100%', marginTop: 8, padding: 10, background: 'none', border: 'none', color: 'rgba(20,22,28,0.6)', fontSize: 14, textDecoration: 'underline', cursor: 'pointer' }}>
          Not now (they can sign next time)
        </button>
      </div>
    </div>
  );
}
