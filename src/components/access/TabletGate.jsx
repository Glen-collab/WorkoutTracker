import React, { useEffect, useState } from 'react';
import { signInTablet } from '../../utils/coachTablet';

const input = {
  width: '100%', boxSizing: 'border-box', padding: '14px', marginBottom: '12px', fontSize: '16px',
  borderRadius: '10px', border: '1px solid #cfd4dc', background: '#fff', color: '#14161c',
};

// Shows the tablet screen, or a one-time coach sign-in when the server asks for it.
export default function TabletGate({ children }) {
  const [locked, setLocked] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const lock = () => setLocked(true);
    window.addEventListener('bsa-tablet-signin', lock);
    return () => window.removeEventListener('bsa-tablet-signin', lock);
  }, []);

  if (!locked) return children;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await signInTablet(email, password);
      setPassword('');
      setLocked(false); // remounts the screen, which loads its list again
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
        <input style={input} type="password" placeholder="Password" aria-label="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p role="alert" style={{ color: '#991b1b', fontSize: '14px' }}>{error}</p>}
        <button type="submit" disabled={busy} style={{ width: '100%', padding: '14px', border: 'none', borderRadius: '10px', background: '#1d6fe8', color: '#fff', fontSize: '16px', fontWeight: 800 }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
