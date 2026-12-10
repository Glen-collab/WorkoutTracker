import React, { useEffect, useState } from 'react';
import { signInTablet, sendTabletCode, signInTabletWithCode } from '../../utils/coachTablet';

const input = {
  width: '100%', boxSizing: 'border-box', padding: '14px', marginBottom: '12px', fontSize: '16px',
  borderRadius: '10px', border: '1px solid #cfd4dc', background: '#fff', color: '#14161c',
};

// Shows the tablet screen, or a one-time coach sign-in when the server asks for it.
export default function TabletGate({ children }) {
  const [locked, setLocked] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // A code by email first: most coaches never set a password (Glen, 2026-12-10).
  const [usePassword, setUsePassword] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const lock = () => setLocked(true);
    window.addEventListener('bsa-tablet-signin', lock);
    return () => window.removeEventListener('bsa-tablet-signin', lock);
  }, []);

  if (!locked) return children;

  // Signed in as a coach other than the link's: open that coach's list.
  const done = (coach) => {
    const link = new URL(window.location.href);
    if (coach && link.searchParams.get('coach') !== coach) { link.searchParams.set('coach', coach); window.location.replace(link.toString()); return; }
    setLocked(false); // remounts the screen, which loads its list again
  };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (usePassword) { const coach = await signInTablet(email, password); setPassword(''); done(coach); }
      else if (!sent) { await sendTabletCode(email); setSent(true); }
      else { const coach = await signInTabletWithCode(email, code); setCode(''); done(coach); }
    } catch (err) { setError(err.message); }
    setBusy(false);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f4f6fa', padding: '48px 16px', color: '#14161c' }}>
      <form onSubmit={submit} style={{ maxWidth: '420px', margin: '0 auto', background: '#fff', border: '1px solid #e4e8ef', borderRadius: '16px', padding: '24px' }}>
        <h1 style={{ fontSize: '24px', margin: '0 0 8px' }}>Coach sign-in</h1>
        <p style={{ color: '#556', fontSize: '15px', lineHeight: 1.5, margin: '0 0 18px' }}>
          Sign in once on this device to see your clients. Clients don&apos;t need to do this.
        </p>
        <input style={input} type="email" placeholder="Email" aria-label="Email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {usePassword && <input style={input} type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />}
        {!usePassword && sent && <>
          <p style={{ color: '#556', fontSize: '15px', margin: '0 0 10px' }}>We emailed an 8-digit code to {email.trim()}. It works for 10 minutes.</p>
          <input style={input} inputMode="numeric" autoComplete="one-time-code" placeholder="8-digit code" aria-label="Code from the email" required value={code} onChange={(e) => setCode(e.target.value)} />
        </>}
        {error && <p role="alert" style={{ color: '#991b1b', fontSize: '14px' }}>{error}</p>}
        <button type="submit" disabled={busy} style={{ width: '100%', padding: '14px', border: 'none', borderRadius: '10px', background: '#1d6fe8', color: '#fff', fontSize: '16px', fontWeight: 800 }}>
          {busy ? 'One moment…' : usePassword || sent ? 'Sign in' : 'Email me a code'}
        </button>
        <button type="button" onClick={() => { setUsePassword(!usePassword); setSent(false); setError(''); }}
          style={{ width: '100%', marginTop: '10px', padding: '12px', border: 'none', background: 'none', color: '#1d6fe8', fontSize: '15px', fontWeight: 700 }}>
          {usePassword ? 'Email me a code instead' : 'Use my password instead'}
        </button>
      </form>
    </div>
  );
}
