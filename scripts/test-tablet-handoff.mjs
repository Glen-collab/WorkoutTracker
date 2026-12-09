// The website's 1-on-1 tab hands the tracker a tablet key in the address (#tablet=...):
// it is saved and taken out of the address at once (Glen, 2026-12-09).
const store = {}; let replaced = null;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
globalThis.window = { location: { hash: '#tablet=abc.def%2Dg', pathname: '/', search: '?mode=1on1&coach=X' } };
globalThis.history = { replaceState: (a, b, url) => { replaced = url; } };
const { tabletHeaders } = await import('../src/utils/coachTablet.js');
let failed = 0;
const check = (n, ok) => { console.log((ok ? '  PASS  ' : '  FAIL  ') + n); if (!ok) failed++; };
check('the handed-over key is saved', store.bsa_tablet_key === 'abc.def-g');
check('  and used on the tablet screens', tabletHeaders().Authorization === 'Bearer abc.def-g');
check('  and taken out of the address, keeping the 1-on-1 part', replaced === '/?mode=1on1&coach=X');
console.log(`\n${failed} failed`); process.exit(failed ? 1 : 0);
