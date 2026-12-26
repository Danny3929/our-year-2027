// Settings: profile, theme, reminders, family, account, demo, about.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { avatar, button, iconButton, sectionHead } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { confirmDialog } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { friendly } from '../data/errors.js';
import { THEMES, applyTheme, currentTheme } from '../styles/theme.js';
import { LIMITS } from '../logic/validate.js';
import { getDemoDate } from '../logic/clock.js';
import { fmtDay, dayKey } from '../logic/dates.js';
import { askNotificationPermission, isNative, permission } from '../native/platform.js';
import { shareCode, copyCode } from './family.js';
import { rerender } from '../router.js';
import { isPlaceholder } from '../firebase-config.js';

const group = (title, ...rows) => h('section', { 'aria-label': title }, sectionHead(title), h('div', { class: 'card', style: { padding: 'var(--s-2) var(--s-4)' } }, rows));

export function colourPicker(fam, uid, chosen, onPick) {
  const taken = {};
  for (const [u, m] of Object.entries(fam?.members || {})) if (u !== uid) taken[m.colorIdx] = m;
  const sw = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => h('button', {
    type: 'button', class: 'swatch', style: { background: `var(--p${i})` }, 'aria-pressed': chosen === i ? 'true' : 'false',
    disabled: taken[i] ? true : null, 'aria-label': taken[i] ? `Colour ${i + 1}, taken by ${taken[i].name}` : `Colour ${i + 1}`,
    onclick: () => { sw.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i))); onPick(i); },
  }, taken[i] ? taken[i].initial : chosen === i ? icon('check', { size: 16 }) : ''));
  return h('div', { class: 'swatches', role: 'group', 'aria-label': 'Colour' }, sw);
}

export function themeTiles() {
  const cur = currentTheme();
  const tiles = THEMES.map((t) => h('button', {
    type: 'button', class: 'theme-tile', 'aria-pressed': t.id === cur ? 'true' : 'false', 'data-testid': `theme-${t.id}`,
    style: { background: t.bg, color: t.ink }, 'aria-label': `${t.name} theme`,
    onclick: () => {
      applyTheme(t.id);
      tiles.forEach((b, i) => { b.setAttribute('aria-pressed', String(THEMES[i].id === t.id)); b.querySelector('.tcheck')?.remove(); });
      tiles[THEMES.indexOf(t)].prepend(h('span', { class: 'tcheck', style: { background: t.accent, color: t.bg } }, icon('check', { size: 16 })));
      if (app.uid()) app.run(() => app.api.setPrefs(app.uid(), { theme: t.id }));
    },
  },
  t.id === cur ? h('span', { class: 'tcheck', style: { background: t.accent, color: t.bg } }, icon('check', { size: 16 })) : null,
  h('span', { class: 'mini-ribbon', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => h('span', { style: { background: i < 2 ? t.soft : i === 2 ? t.accent : t.track } }))),
  h('span', null, t.name)));
  return h('div', { class: 'theme-tiles', role: 'group', 'aria-label': 'Theme' }, tiles);
}

export function settingsScreen() {
  const st = store.state;
  const uid = app.uid();
  const fam = st.family;
  const me = app.me();
  const demo = st.mode === 'demo';
  const rem = st.prefs.reminders || { on: false, day: 1, hour: 19 };

  // profile
  const name = h('input', { class: 'input', id: 'pf-name', maxlength: LIMITS.memberName, value: me?.name || '', 'data-testid': 'profile-name' });
  const initial = h('input', { class: 'input', id: 'pf-init', maxlength: 1, value: me?.initial || '', style: { width: '64px', textAlign: 'center' } });
  let colorIdx = me?.colorIdx ?? 0;
  const saveProfile = button('Save profile', { small: true, testid: 'save-profile', onclick: async () => {
    const n = name.value.trim();
    if (!n) { toast('Your name needs at least 1 character.'); return; }
    await app.run(() => app.api.updateMember(app.fid(), uid, { name: n.slice(0, LIMITS.memberName), initial: (initial.value.trim() || n[0]).toUpperCase(), colorIdx }), { ok: 'Profile saved.' });
  } });

  // reminders
  const remSw = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(!!rem.on), 'aria-label': 'Monthly reminders', 'data-testid': 'reminders',
    onclick: async () => {
      const on = !rem.on;
      if (on && isNative()) { const p = await askNotificationPermission(); if (p !== 'granted') { toast('Notifications are off for Our Year. Turn them on in Android settings.'); } }
      await app.run(() => app.api.setPrefs(uid, { reminders: { ...rem, on } }));
    } });
  const daySel = h('select', { class: 'select', style: { width: '110px' }, 'aria-label': 'Reminder day' }, Array.from({ length: 28 }, (_, i) => h('option', { value: i + 1, selected: rem.day === i + 1 || null }, `Day ${i + 1}`)));
  daySel.addEventListener('change', () => app.run(() => app.api.setPrefs(uid, { reminders: { ...rem, day: Number(daySel.value) } })));
  const hourSel = h('select', { class: 'select', style: { width: '110px' }, 'aria-label': 'Reminder time' }, Array.from({ length: 17 }, (_, i) => i + 6).map((hr) => h('option', { value: hr, selected: rem.hour === hr || null }, `${String(hr).padStart(2, '0')}:00`)));
  hourSel.addEventListener('change', () => app.run(() => app.api.setPrefs(uid, { reminders: { ...rem, hour: Number(hourSel.value) } })));

  const leave = async () => {
    const others = fam.memberUids.length - 1;
    if (!(await confirmDialog({ title: `Leave ${fam.name}?`, text: others ? 'Your personal goals and habits stay with you. You can join again with the code.' : 'You are the last person, so the family and its shared goals will be deleted.', ok: 'Leave', danger: true }))) return;
    try { await app.api.leaveFamily(uid, fam.id); setTimeout(() => store.set({ removedFrom: null }), 500); app.replace('/family-setup'); } catch (e) { toast(friendly(e), { danger: true }); }
  };

  return h('main', { class: 'page', 'data-testid': 'screen-settings' },
    h('header', { class: 'topbar' }, iconButton('back', 'Back', () => app.back('/home')), h('h1', { class: 'topbar-title grow' }, 'Settings')),
    demo ? h('div', { class: 'demo-banner', 'data-testid': 'demo-banner' },
      h('p', { class: 'strong' }, 'Demo mode: everything stays on this device.'),
      h('p', { class: 'small' }, `Demo shows ${fmtDay(dayKey(getDemoDate() || new Date()), { year: true })}. Demo data won't move to your real account.`)) : null,
    me ? group('Profile',
      h('div', { class: 'row', style: { padding: 'var(--s-2) 0' } }, avatar(me, { size: 44 }), h('div', { class: 'field grow' }, h('label', { for: 'pf-name' }, 'Name'), name), h('div', { class: 'field' }, h('label', { for: 'pf-init' }, 'Initial'), initial)),
      h('div', { style: { padding: 'var(--s-2) 0' } }, colourPicker(fam, uid, colorIdx, (i) => { colorIdx = i; })),
      h('div', { style: { padding: 'var(--s-2) 0' } }, saveProfile)) : null,
    group('Theme', h('div', { style: { padding: 'var(--s-2) 0' } }, themeTiles())),
    group('Reminders',
      h('div', { class: 'row switch-row' }, h('span', { class: 'grow' }, h('span', { class: 'strong', style: { display: 'block' } }, 'Monthly check-in reminder'), h('span', { class: 'lrow-sub' }, isNative() ? 'A notification on your phone' : 'Notifications work in the Android app')), remSw),
      rem.on ? h('div', { class: 'row switch-row' }, h('span', { class: 'grow' }, 'When'), daySel, hourSel) : null,
      isNative() && permission.notifications === 'denied' ? h('p', { class: 'small', style: { color: 'var(--warning)', padding: '8px 0' } }, 'Notifications are off for Our Year. Turn them on in Android settings: Settings > Apps > Our Year > Notifications.') : null,
      demo && isNative() ? h('div', { style: { padding: '8px 0' } }, button('Send a test reminder in 5 s', { kind: 'outline', small: true, onclick: () => window.__oyDemo?.testReminder() })) : null),
    fam ? group('Family',
      h('div', { class: 'row switch-row' }, h('span', { class: 'grow' }, h('span', { style: { display: 'block' } }, fam.name), h('span', { class: 'lrow-sub num' }, `Code ${fam.inviteCode}`)),
        button('Share', { small: true, kind: 'outline', onclick: () => shareCode(fam) }), iconButton('copy', 'Copy code', () => copyCode(fam))),
      h('div', { class: 'row switch-row' }, button('New code', { small: true, kind: 'text', onclick: async () => {
        if (await confirmDialog({ title: 'Make a new invite code?', text: 'The old code stops working.', ok: 'New code' })) app.run(() => app.api.rotateCode(fam.id, fam.inviteCode), { ok: 'New code ready.' });
      } }), h('span', { class: 'grow' }), button('Leave family', { small: true, kind: 'text', onclick: leave, testid: 'leave-family' }))) : null,
    demo
      ? group('Demo',
        h('p', { class: 'small muted', style: { padding: '8px 0 0' } }, 'Switch person to see what each family member sees. Their goals stay private to them.'),
        h('div', { class: 'row', style: { padding: '8px 0', flexWrap: 'wrap' } }, (fam?.memberUids || []).map((u) => h('button', { type: 'button', class: 'chip', 'aria-pressed': u === uid ? 'true' : 'false', 'data-testid': `switch-${u}`, onclick: () => window.__oyDemo.switchPerson(u) }, avatar(fam.members[u], { size: 24, title: false }), fam.members[u].name))),
        h('div', { class: 'row', style: { padding: '8px 0', flexWrap: 'wrap' } },
          button('Reset demo data', { small: true, kind: 'outline', onclick: async () => { if (await confirmDialog({ title: 'Reset the demo?', text: 'All demo changes on this device go back to the start.', ok: 'Reset', danger: true })) { window.__oyDemo.reset(); toast('Demo reset.'); } } }),
          import.meta.env.VITE_EMULATOR === '1' || !isPlaceholder ? button('Use a real account', { small: true, kind: 'text', onclick: () => import('../main.js').then((m) => m.leaveDemo()) }) : null))
      : group('Account',
        h('p', { class: 'switch-row row' }, h('span', { class: 'grow muted' }, st.user?.email || '')),
        h('div', { class: 'row switch-row', style: { flexWrap: 'wrap' } },
          button('Send password reset', { small: true, kind: 'outline', onclick: () => app.run(() => app.api.resetPassword(st.user.email), { ok: 'Check your email for the reset link.' }) }),
          button('Sign out', { small: true, kind: 'text', testid: 'sign-out', onclick: async () => {
            const { detachAll } = await import('../data/store.js');
            detachAll(); await app.api.signOut(); location.replace('#/welcome'); location.reload();
          } }))),
    group('About', h('p', { class: 'switch-row row muted small' }, `Our Year 2027, version ${typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '1.0.0'}`)));
}

