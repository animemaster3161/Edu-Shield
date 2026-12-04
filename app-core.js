const DB_KEY = 'eduShield.frontend.v1';
const THEME_KEY = 'mgm_portal_dark_mode';
const PREFS_KEY = 'mgm_portal_preferences';
const ROUTES = {
  dashboard: 'dashboard.html', academics: 'acadmics.html', attendance: 'attendence.html',
  elibrary: 'elibrary.html', community: 'community.html', confession: 'confession.html',
  notice: 'notice.html', settings: 'setting_account.html'
};

function readDB() {
  try { return JSON.parse(localStorage.getItem(DB_KEY)) || {}; }
  catch { return {}; }
}
function writeDB(db) { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
export function getLocal(key, fallback = null) { return readDB()[key] ?? fallback; }
export function setLocal(key, value) { const db = readDB(); db[key] = value; writeDB(db); }

function readPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); }
  catch { return {}; }
}
function setDarkMode(enabled) {
  const value = enabled ? '1' : '0';
  localStorage.setItem(THEME_KEY, value);
  try { document.cookie = `${THEME_KEY}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`; } catch {}
  document.documentElement.classList.toggle('portal-dark-mode', enabled);
  try {
    if (window.parent !== window && typeof window.parent.setPortalDarkMode === 'function') window.parent.setPortalDarkMode(enabled);
  } catch {}
}
function initPreferences() {
  const darkToggle = document.getElementById('darkModeToggle');
  const compactToggle = document.getElementById('compactViewToggle');
  const landingSelect = document.getElementById('defaultLandingPage');
  const prefs = readPrefs();
  const themeValue = localStorage.getItem(THEME_KEY) ?? (document.cookie.match(new RegExp(`(?:^|;\\s*)${THEME_KEY}=([01])`)) || [])[1] ?? '0';
  const darkEnabled = themeValue === '1';
  document.documentElement.classList.toggle('portal-dark-mode', darkEnabled);
  if (darkToggle) {
    darkToggle.checked = darkEnabled;
    darkToggle.addEventListener('change', () => setDarkMode(darkToggle.checked));
  }
  if (compactToggle) compactToggle.checked = Boolean(prefs.compact);
  if (landingSelect && prefs.landingPage) landingSelect.value = prefs.landingPage;
  document.getElementById('savePreferencesBtn')?.addEventListener('click', () => {
    const next = { ...readPrefs(), compact: Boolean(compactToggle?.checked), landingPage: landingSelect?.value || 'dashboard' };
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    try { if (window.parent !== window) window.parent.applyPortalPreferences?.(next); } catch {}
    message('Preferences saved on this device.');
  });
  window.addEventListener('storage', event => {
    if (event.key === THEME_KEY) {
      const enabled = event.newValue === '1';
      document.documentElement.classList.toggle('portal-dark-mode', enabled);
      if (darkToggle) darkToggle.checked = enabled;
    }
  });
}

function message(text, kind = 'success') {
  let box = document.querySelector('[data-local-message]');
  if (!box) {
    box = document.createElement('div'); box.dataset.localMessage = '';
    Object.assign(box.style, { position:'fixed', zIndex:9999, right:'20px', bottom:'20px', maxWidth:'min(420px, calc(100vw - 40px))', padding:'12px 16px', borderRadius:'10px', background:kind === 'error' ? '#a83232' : '#173f68', color:'#fff', boxShadow:'0 8px 28px #0003', font:'500 14px Inter, sans-serif' });
    document.body.append(box);
  }
  box.textContent = text; box.style.background = kind === 'error' ? '#a83232' : '#173f68';
  clearTimeout(box._timer); box._timer = setTimeout(() => box.remove(), 3200);
}

function routeShell() {
  const frame = document.getElementById('contentFrame');
  if (!frame) return;
  window.portalAuthReady = true;
  const route = () => {
    const key = location.hash.slice(1).split('?')[0] || 'dashboard';
    const file = ROUTES[key] || ROUTES.dashboard;
    frame.src = file;
    document.querySelectorAll('#navLinks [data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === key));
  };
  window.addEventListener('hashchange', route); route();
  frame.addEventListener('load', () => document.getElementById('loader')?.classList.add('hide'));
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem('eduShield.session'); location.href = 'login.html';
  });
  document.getElementById('profileMini')?.addEventListener('click', () => { location.hash = '#settings'; });
  const profile = getLocal('profile', {});
  const name = document.getElementById('profileName'); if (name && profile.name) name.textContent = profile.name;
  const initial = document.getElementById('avatarLetter'); if (initial && profile.name) initial.textContent = profile.name.trim()[0].toUpperCase();
  const id = document.getElementById('profileId'); if (id && profile.id) id.textContent = profile.id;
}

function authForms(page) {
  const login = document.getElementById('loginForm');
  if (login) login.addEventListener('submit', e => {
    e.preventDefault();
    const identity = document.querySelector('#loginId')?.value.trim();
    if (!identity || !document.querySelector('#loginPassword')?.value) return;
    const profile = getLocal('profile', {});
    if (!profile.name) setLocal('profile', { name: identity.split('@')[0], id: identity });
    localStorage.setItem('eduShield.session', JSON.stringify({ id: identity, at: Date.now() }));
    message('Demo session started on this device.'); setTimeout(() => location.href = 'index.html', 350);
  });
  const signup = document.querySelector('#signupForm, form[data-signup], form');
  if (page === 'signup' && signup) signup.addEventListener('submit', e => {
    e.preventDefault();
    const fields = [...signup.querySelectorAll('input')].filter(x => x.type !== 'password');
    const name = fields.find(x => /name/i.test(x.name + x.id + x.placeholder))?.value.trim() || fields[0]?.value.trim() || 'Student';
    const id = fields.find(x => /email|roll|user/i.test(x.name + x.id + x.placeholder))?.value.trim() || name;
    setLocal('profile', { name, id }); localStorage.setItem('eduShield.session', JSON.stringify({ id, at: Date.now() }));
    message('Demo profile saved on this device.'); setTimeout(() => location.href = 'index.html', 350);
  });
  if (page === 'login') document.getElementById('googleLoginBtn')?.addEventListener('click', () => message('Google sign-in needs a server connection. Use the demo sign-in form.', 'error'));
  if (page === 'forgot_password' || page === 'reset_password') {
    document.querySelectorAll('form').forEach(form => {
      form.dataset.localHandled = 'true';
      form.addEventListener('submit', e => { e.preventDefault(); message('Password recovery needs a backend service and is disabled here.', 'error'); });
    });
  }
}

function localInteractions(page) {
  document.querySelectorAll('[data-tab], [role="tab"]').forEach(tab => tab.addEventListener('click', () => {
    const target = tab.dataset.tab || tab.getAttribute('aria-controls');
    document.querySelectorAll('[data-tab], [role="tab"]').forEach(x => x.setAttribute('aria-selected', String(x === tab)));
    if (target) document.querySelectorAll('[data-panel], [role="tabpanel"]').forEach(panel => panel.hidden = panel.id !== target && panel.dataset.panel !== target);
  }));
  document.querySelectorAll('form').forEach(form => {
    if (['loginForm', 'signupForm'].includes(form.id) || form.dataset.signup !== undefined || form.dataset.localHandled || page === 'signup' || page === 'login') return;
    if (form.querySelector('input[type="password"]') && /login|signup/i.test(location.pathname)) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const record = Object.fromEntries([...new FormData(form).entries()].filter(([key]) => !/password|keyword|secret|token/i.test(key)));
      const key = `form:${location.pathname}:${form.id || form.getAttribute('name') || 'default'}`;
      const items = getLocal(key, []); items.push({ ...record, savedAt: new Date().toISOString() }); setLocal(key, items);
      form.reset(); message('Saved on this device.');
    });
  });
  document.querySelectorAll('[data-local-action="clear"]').forEach(btn => btn.addEventListener('click', () => { localStorage.removeItem(DB_KEY); message('Local demo data cleared.'); }));
}

export function initPage(page) {
  initPreferences(); routeShell(); authForms(page); localInteractions(page);
  document.querySelectorAll('[data-toggle-password]').forEach(control => control.addEventListener('click', () => {
    const input = document.getElementById(control.dataset.togglePassword); if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
  }));
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => {
    const id = a.getAttribute('href').slice(1); if (ROUTES[id] && window.parent !== window) window.parent.location.hash = `#${id}`;
  }));
}
