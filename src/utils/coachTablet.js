// Gym tablets show client names, so a coach signs in once per tablet. What gets
// saved is a key that only opens these screens, never the coach's own login.
// Changing the coach's password ends every tablet key.

const API = 'https://app.bestrongagain.com/api';
const STORE = 'bsa_tablet_key';

// The website's 1-on-1 tab hands over a tablet key made from the coach's website sign-in
// (#tablet=<key>), so a coach with no password isn't asked for one (Glen, 2026-12-09).
// In the hash, so it never reaches a server log; taken out of the address at once.
try {
  const m = /[#&]tablet=([^&]+)/.exec(window.location.hash);
  if (m) {
    localStorage.setItem(STORE, decodeURIComponent(m[1]));
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
} catch { /* no storage: the sign-in box still works */ }

export function tabletHeaders() {
  try {
    const key = localStorage.getItem(STORE);
    return key ? { Authorization: `Bearer ${key}` } : {};
  } catch { return {}; }
}

// fetch() for the tablet screens. A refusal brings up the sign-in (TabletGate).
export async function tabletFetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), ...tabletHeaders() } });
  if (res.status === 401) window.dispatchEvent(new Event('bsa-tablet-signin'));
  // A key saved by a different coach's sign-in (switching accounts on one device) used to
  // stick with no way out but a red box (Glen, 2026-12-10). Drop it and ask to sign in.
  if (res.status === 403) {
    const d = await res.clone().json().catch(() => ({}));
    if (/different coach/i.test(d.error || '')) {
      try { localStorage.removeItem(STORE); } catch { /* nothing saved */ }
      window.dispatchEvent(new Event('bsa-tablet-signin'));
    }
  }
  return res;
}

export async function signInTablet(email, password) {
  const post = async (path, body, headers = {}) => {
    const r = await fetch(API + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Could not sign in. Try again.');
    return d;
  };
  const { token } = await post('/auth/login', { email: email.trim().toLowerCase(), password });
  const { key } = await post('/kiosk/tablet-key', {}, { Authorization: `Bearer ${token}` });
  localStorage.setItem(STORE, key);
}
