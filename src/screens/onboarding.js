// Welcome -> auth -> family (start or join) -> profile.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { button, iconButton, ribbon } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { friendly } from '../data/errors.js';
import { toast } from '../ui/toast.js';
import { isPlaceholder } from '../firebase-config.js';
import { yearMonths, PLAN_YEAR } from '../logic/dates.js';
import { LIMITS } from '../logic/validate.js';
import { normaliseCode, isValidCode } from '../logic/invite.js';
import { colourPicker, themeTiles } from './settings.js';
import { attach } from '../data/store.js';
import { today } from '../logic/clock.js';

const EMU = import.meta.env.VITE_EMULATOR === '1';

function art() {
  // the Year Ribbon as the only "illustration": empty, with the countdown or the year label
  return h('div', { class: 'art', 'aria-hidden': 'true', inert: true }, ribbon({ months: yearMonths().map((m) => ({ month: m, dots: [] })), today: today(), personColorIdx: 0 }));
}

export function welcomeScreen() {
  const demoOnly = isPlaceholder && !EMU;
  const tryDemo = () => import('../main.js').then((m) => m.enterDemo());
  return h('main', { class: 'center-screen', 'data-testid': 'screen-welcome' },
    art(),
    h('div', { class: 'content' },
      h('h1', { class: 'welcome-title' }, 'Our Year ', h('span', { style: { color: 'var(--accent)' } }, String(PLAN_YEAR))),
      h('p', { class: 'muted', style: { fontSize: 'var(--t-lg)', lineHeight: 'var(--lh-lg)' } }, 'Plan the year together. Keep the promises you make in January.'),
      demoOnly
        ? [button('Try the demo', { full: true, onclick: tryDemo, testid: 'try-demo' }),
          h('p', { class: 'muted small' }, 'Accounts switch on when the family project is connected. The demo keeps everything on this device.')]
        : [button('Get started', { full: true, onclick: () => app.go('/auth?mode=up'), testid: 'get-started' }),
          button('I have an account', { full: true, kind: 'outline', onclick: () => app.go('/auth?mode=in'), testid: 'have-account' }),
          h('div', { style: { textAlign: 'center' } }, button('Try the demo', { kind: 'text', onclick: tryDemo, testid: 'try-demo' }))]));
}

export function authScreen(_p, query) {
  let mode = query.mode === 'in' ? 'in' : 'up';
  const email = h('input', { class: 'input', id: 'a-email', type: 'email', autocomplete: 'email', inputmode: 'email', required: true, 'data-testid': 'auth-email' });
  const pass = h('input', { class: 'input grow', id: 'a-pass', type: 'password', autocomplete: mode === 'up' ? 'new-password' : 'current-password', minlength: 8, required: true, 'data-testid': 'auth-pass' });
  const show = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Show password', 'aria-pressed': 'false',
    onclick: () => { const on = pass.type === 'password'; pass.type = on ? 'text' : 'password'; show.setAttribute('aria-pressed', String(on)); show.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); } }, icon('review', { size: 20 }));
  const errEl = h('p', { class: 'field-error', id: 'a-err', role: 'alert', hidden: true });
  const title = h('h1', { class: 'topbar-title' });
  const submit = button('Create account', { full: true, type: 'submit', testid: 'auth-submit' });
  const swap = h('button', { type: 'button', class: 'btn-text', 'data-testid': 'auth-swap' });
  const forgot = button('Forgot password?', { kind: 'text', small: true, onclick: async () => {
    if (!email.value) { showErr('Type your email first, then tap Forgot password.'); return; }
    try { await app.api.resetPassword(email.value.trim()); toast('Check your email for the reset link.'); } catch (e) { showErr(friendly(e)); }
  } });
  const paint = () => {
    title.textContent = mode === 'up' ? 'Create your account' : 'Welcome back';
    submit.querySelector('span').textContent = mode === 'up' ? 'Create account' : 'Sign in';
    swap.textContent = mode === 'up' ? 'I already have an account' : 'Create an account instead';
    pass.autocomplete = mode === 'up' ? 'new-password' : 'current-password';
    forgot.hidden = mode === 'up';
  };
  const showErr = (m) => { errEl.hidden = false; errEl.replaceChildren(icon('alert', { size: 16 }), m); };
  swap.addEventListener('click', () => { mode = mode === 'up' ? 'in' : 'up'; errEl.hidden = true; paint(); });
  paint();
  const form = h('form', { class: 'stack', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    const em = email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { showErr('That email address looks wrong.'); email.setAttribute('aria-invalid', 'true'); return; }
    if (mode === 'up' && pass.value.length < 8) { showErr('Use at least 8 characters.'); pass.setAttribute('aria-invalid', 'true'); return; }
    submit.disabled = true;
    const sp = h('span', { class: 'spinner', 'aria-hidden': 'true' }); submit.prepend(sp);
    try {
      const user = mode === 'up' ? await app.api.signUp(em, pass.value) : await app.api.signIn(em, pass.value);
      if (store.state.user?.uid !== user.uid) { store.set({ user, prefsLoaded: false }); attach(app.api); } // onAuth may have done it already
      app.replace('/home');
    } catch (err) { showErr(friendly(err)); } finally { submit.disabled = false; sp.remove(); }
  } },
  h('div', { class: 'field' }, h('label', { for: 'a-email' }, 'Email'), email),
  h('div', { class: 'field' }, h('label', { for: 'a-pass' }, 'Password'), h('div', { class: 'row', style: { gap: '4px' } }, pass, show), h('p', { class: 'muted xs' }, 'At least 8 characters.')),
  errEl, submit, h('div', { class: 'row', style: { justifyContent: 'space-between', flexWrap: 'wrap' } }, swap, forgot));
  return h('main', { class: 'page no-tabs', style: { maxWidth: '480px' }, 'data-testid': 'screen-auth' },
    h('header', { class: 'topbar' }, iconButton('back', 'Back', () => app.replace('/welcome'))), title,
    h('p', { class: 'muted' }, 'Email and password. Each person in the family has their own account.'), form);
}

export function familySetupScreen() {
  const st = store.state;
  let mode = null;
  const host = h('div', { class: 'stack' });
  const removed = st.removedFrom ? h('div', { class: 'demo-banner', role: 'status' }, `You're no longer in ${st.removedFrom}.`) : null;
  const choose = () => {
    host.replaceChildren(
      h('button', { type: 'button', class: 'card lrow', style: { padding: 'var(--s-5) var(--s-4)' }, onclick: () => { mode = 'start'; render(); }, 'data-testid': 'start-family' },
        h('span', { class: 'icon-tile' }, icon('house', { size: 22 })), h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, 'Start our family'), h('span', { class: 'lrow-sub' }, 'You get a code to send to the others.'))),
      h('button', { type: 'button', class: 'card lrow', style: { padding: 'var(--s-5) var(--s-4)' }, onclick: () => { mode = 'join'; render(); }, 'data-testid': 'join-family' },
        h('span', { class: 'icon-tile' }, icon('family', { size: 22 })), h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, 'Join with a code'), h('span', { class: 'lrow-sub' }, 'Someone already started it.'))));
  };
  const render = () => {
    if (!mode) return choose();
    const errEl = h('p', { class: 'field-error', role: 'alert', hidden: true });
    const showErr = (m) => { errEl.hidden = false; errEl.replaceChildren(icon('alert', { size: 16 }), m); };
    if (mode === 'start') {
      const name = h('input', { class: 'input', id: 'f-name', maxlength: LIMITS.familyName, value: 'Our family', 'data-testid': 'family-name' });
      const go = button('Start our family', { full: true, testid: 'create-family', onclick: async () => {
        const n = name.value.trim();
        if (!n) { showErr('Give the family a name.'); return; }
        go.disabled = true;
        try { await app.api.createFamily(app.uid(), n.slice(0, LIMITS.familyName), { name: 'Person 1', colorIdx: 0, initial: '1' }); store.set({ removedFrom: null }); app.replace('/profile-setup'); }
        catch (e) { go.disabled = false; showErr(friendly(e)); }
      } });
      host.replaceChildren(h('div', { class: 'field' }, h('label', { for: 'f-name' }, 'Family name'), name), errEl, go, button('Back', { kind: 'text', onclick: () => { mode = null; render(); } }));
    } else {
      const code = h('input', { class: 'input code-input', id: 'f-code', maxlength: 9, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'K7M2QX', 'data-testid': 'join-code', 'aria-describedby': 'f-code-hint' });
      code.addEventListener('input', () => { const p = code.selectionStart; code.value = code.value.toUpperCase(); code.setSelectionRange(p, p); });
      const go = button('Join', { full: true, testid: 'join-submit', onclick: async () => {
        const c = normaliseCode(code.value);
        if (!isValidCode(c)) { showErr(friendly({ code: 'oy/bad-format' })); return; }
        go.disabled = true;
        try { await app.api.joinFamily(app.uid(), c, { name: '', colorIdx: null, initial: '' }); store.set({ removedFrom: null }); app.replace('/profile-setup'); }
        catch (e) { go.disabled = false; showErr(friendly(e)); }
      } });
      host.replaceChildren(h('div', { class: 'field' }, h('label', { for: 'f-code' }, 'Invite code'), code, h('p', { class: 'muted xs', id: 'f-code-hint' }, '6 letters and numbers. Spaces and dashes are fine.')), errEl, go, button('Back', { kind: 'text', onclick: () => { mode = null; render(); } }));
    }
  };
  render();
  return h('main', { class: 'page no-tabs', style: { maxWidth: '480px' }, 'data-testid': 'screen-family-setup' },
    h('header', { class: 'topbar' }), removed,
    h('h1', { class: 'topbar-title' }, 'Your family'),
    h('p', { class: 'muted' }, 'One person starts the family. Up to 4 people can join. Your personal goals stay private.'), host,
    st.mode === 'firebase' ? h('div', { style: { textAlign: 'center' } }, button('Sign out', { kind: 'text', small: true, onclick: async () => { await app.api.signOut(); location.replace('#/welcome'); location.reload(); } })) : null);
}

export function profileSetupScreen() {
  const fam = store.state.family;
  const uid = app.uid();
  const me = fam?.members?.[uid];
  if (!fam || !me) return h('main', { class: 'page no-tabs' }, h('div', { class: 'card' }, h('div', { class: 'skel' }), h('div', { class: 'skel' })));
  const pos = fam.memberUids.indexOf(uid) + 1;
  const name = h('input', { class: 'input', id: 'p-name', maxlength: LIMITS.memberName, value: me.name || `Person ${pos}`, 'data-testid': 'setup-name' });
  const initial = h('input', { class: 'input', id: 'p-init', maxlength: 1, value: me.initial || String(pos), style: { width: '64px', textAlign: 'center' } });
  let colorIdx = me.colorIdx ?? 0;
  const go = button('Start planning', { full: true, testid: 'start-planning', onclick: async () => {
    const n = name.value.trim() || `Person ${pos}`;
    go.disabled = true;
    try {
      await app.api.updateMember(fam.id, uid, { name: n.slice(0, LIMITS.memberName), initial: (initial.value.trim() || n[0]).toUpperCase(), colorIdx });
      // not awaited: the prefs listener flips profileDone at once and the route guard moves to Home;
      // awaiting the server ack here used to yank the user back to Home after they had moved on.
      app.api.setPrefs(uid, { profileDone: true }).catch((e) => toast(friendly(e), { danger: true }));
    } catch (e) { go.disabled = false; toast(friendly(e), { danger: true }); }
  } });
  return h('main', { class: 'page no-tabs', style: { maxWidth: '480px' }, 'data-testid': 'screen-profile-setup' },
    h('header', { class: 'topbar' }),
    h('h1', { class: 'topbar-title' }, `You're in ${fam.name}`),
    h('p', { class: 'muted' }, 'How should the family see you? You can change this later in Settings.'),
    h('div', { class: 'row' }, h('div', { class: 'field grow' }, h('label', { for: 'p-name' }, 'Name'), name), h('div', { class: 'field' }, h('label', { for: 'p-init' }, 'Initial'), initial)),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Your colour'), colourPicker(fam, uid, colorIdx, (i) => { colorIdx = i; })),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Look'), themeTiles()),
    go);
}
