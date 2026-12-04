// The chat login (bsa_token / bsa_user) lives in localStorage and belongs to ONE
// person. Loading a program with an email + access code does not sign anyone in;
// it can only renew a session that person already has.

const norm = (email) => String(email || '').trim().toLowerCase();

function storedEmail() {
  try { return norm(JSON.parse(localStorage.getItem('bsa_user') || 'null')?.email); }
  catch { return ''; }
}

// Send the saved login only when it belongs to the person loading the program.
export function chatAuthHeader(email) {
  try {
    const token = localStorage.getItem('bsa_token');
    return token && norm(email) && storedEmail() === norm(email)
      ? { Authorization: `Bearer ${token}` } : {};
  } catch { return {}; }
}

// After a program load: store a renewed login, or clear someone else's.
// Returns true when the stored login changed.
export function syncChatSession(email, data) {
  try {
    if (!data) return false;
    if (data.bsa_token && data.bsa_user) {
      localStorage.setItem('bsa_token', data.bsa_token);
      localStorage.setItem('bsa_user', JSON.stringify(data.bsa_user));
      return true;
    }
    if (localStorage.getItem('bsa_token') && storedEmail() !== norm(email)) {
      localStorage.removeItem('bsa_token');
      localStorage.removeItem('bsa_user');
      return true;
    }
  } catch { /* localStorage may be unavailable in private/incognito */ }
  return false;
}

export function saveSession({ token, user }) {
  try {
    localStorage.setItem('bsa_token', token);
    localStorage.setItem('bsa_user', JSON.stringify(user));
  } catch { /* private mode: they'll be asked again next time */ }
}

// Signed in by proving they own this email (code or link), and not expired.
export function isSignedIn(email) {
  try {
    if (storedEmail() !== norm(email)) return false;
    const part = localStorage.getItem('bsa_token').split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const p = JSON.parse(atob(part));
    return p.verified === true && p.exp * 1000 > Date.now();
  } catch { return false; }
}
