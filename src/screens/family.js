// Family tab, shared goal detail and editor. Everything here is visible to all members.
import { h } from '../ui/h.js';
import { icon, KIND_ICON } from '../ui/icons.js';
import { avatar, moneyBar, emptyState, button, iconButton, sectionHead } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { openSheet, confirmDialog } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { friendly } from '../data/errors.js';
import { fmtDay, PLAN_YEAR } from '../logic/dates.js';
import { sharedProgress, sharedParts, moneyPercent, moneyOver, familyProgress } from '../logic/progress.js';
import { activityText, fmtMoney, memberName } from '../logic/activity.js';
import { relTime } from '../logic/relTime.js';
import { now } from '../logic/clock.js';
import { LIMITS, validTitle, validTarget } from '../logic/validate.js';
import { notFound } from './habits.js';

const KINDS = [['trip', 'Trip'], ['savings', 'Savings'], ['project', 'House project'], ['other', 'Other']];

export async function shareCode(fam) {
  const text = `Join our family on Our Year 2027. Code: ${fam.inviteCode}`;
  try {
    if (window.Capacitor?.isNativePlatform?.()) { const { Share } = await import('@capacitor/share'); await Share.share({ title: 'Our Year 2027', text }); return; }
    if (navigator.share) { await navigator.share({ title: 'Our Year 2027', text }); return; }
  } catch { return; }
  copyCode(fam);
}
export async function copyCode(fam) {
  try { await navigator.clipboard.writeText(fam.inviteCode); toast('Code copied.'); } catch { toast(`The code is ${fam.inviteCode}`); }
}

export function inviteCard(fam) {
  if (fam.memberUids.length >= 4) return h('div', { class: 'card', 'data-testid': 'family-full' }, h('p', { class: 'strong' }, 'Family is full'), h('p', { class: 'muted small' }, 'A family has up to 4 people.'));
  return h('section', { class: 'card', 'aria-label': 'Invite code' },
    h('p', { class: 'muted small' }, 'Invite code'),
    h('p', { class: 'num', style: { fontSize: 'var(--t-xl)', lineHeight: 'var(--lh-xl)', fontWeight: 'var(--w-strong)', letterSpacing: '.12em' }, 'data-testid': 'invite-code' }, fam.inviteCode),
    h('p', { class: 'muted small', style: { marginBottom: 'var(--s-3)' } }, 'Send it to the others. They pick "Join with a code".'),
    h('div', { class: 'row' }, button('Share', { small: true, iconName: 'share', onclick: () => shareCode(fam) }), button('Copy', { small: true, kind: 'outline', iconName: 'copy', onclick: () => copyCode(fam) })));
}

function sharedRow(s) {
  const p = sharedProgress(s);
  const sub = s.status === 'done' ? 'Done' : s.money ? `${fmtMoney(s.money.saved, s.money.currency)} of ${fmtMoney(s.money.target, s.money.currency)}` : `${s.steps.filter((x) => x.done).length} of ${s.steps.length} steps`;
  return h('li', null, h('a', { class: 'lrow', href: `#/shared/${s.id}`, style: { textDecoration: 'none', minHeight: '80px' }, 'data-testid': `shared-${s.id}` },
    h('span', { class: 'icon-tile' }, icon(KIND_ICON[s.kind] || 'other', { size: 20 })),
    h('span', { class: 'grow' },
      h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'lrow-title' }, s.title), h('span', { class: 'strong num small' }, `${p}%`)),
      h('span', { class: 'lrow-sub', style: { display: 'block' } }, sub),
      h('span', { style: { display: 'block', marginTop: '6px' } }, moneyBar(p, { label: `${s.title}, ${p}% done` })))));
}

export function familyScreen() {
  const st = store.state;
  const fam = st.family;
  if (!fam) return h('main', { class: 'page' }, h('div', { class: 'card' }, h('div', { class: 'skel' }), h('div', { class: 'skel' })));
  const members = fam.memberUids.map((u) => [u, fam.members[u]]).filter(([, m]) => m);
  const active = st.shared.filter((s) => s.status !== 'done').sort((a, b) => (a.targetDate || '').localeCompare(b.targetDate || ''));
  const done = st.shared.filter((s) => s.status === 'done');
  const n = now();
  return h('main', { class: 'page', 'data-testid': 'screen-family' },
    h('header', { class: 'topbar' }, h('h1', { class: 'topbar-title grow wrap-text' }, fam.name)),
    h('ul', { class: 'list', 'aria-label': 'Members' }, members.map(([u, m]) => h('li', null,
      h(u === app.uid() ? 'a' : 'div', { class: 'lrow', href: u === app.uid() ? '#/settings' : null, style: { textDecoration: 'none' } }, avatar(m, { size: 40 }),
        h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, m.name, u === app.uid() ? ' (you)' : ''), u === fam.ownerUid ? h('span', { class: 'lrow-sub' }, 'Started the family') : null))))),
    inviteCard(fam),
    h('section', { 'aria-label': 'Shared goals' },
      sectionHead('Shared goals', st.shared.length ? h('span', { class: 'muted small' }, `${familyProgress(st.shared)}% overall`) : null),
      active.length ? h('ul', { class: 'list' }, active.map(sharedRow))
        : emptyState({ title: 'Plan something together.', text: 'A trip, a savings pot or a house project. Everyone can tick steps and add money.', iconName: 'family', action: button('Start a family goal', { onclick: () => app.go('/shared/new'), testid: 'start-shared' }) }),
      done.length ? h('details', null, h('summary', { class: 'sec-title', style: { minHeight: '44px', display: 'flex', alignItems: 'center' } }, `Done (${done.length})`), h('ul', { class: 'list' }, done.map(sharedRow))) : null),
    h('section', { 'aria-label': 'Recent activity', 'data-testid': 'activity' }, sectionHead('Recent activity'),
      st.activity.length ? h('ul', { class: 'list' }, st.activity.slice(0, 20).map((a) => {
        const m = fam.members[a.uid];
        return h('li', { class: 'lrow' }, avatar(m || { name: 'Former member', initial: '?', colorIdx: 7 }, { size: 28 }),
          h('span', { class: 'grow small' }, activityText(a, fam.members)), h('span', { class: 'muted xs', style: { whiteSpace: 'nowrap' } }, relTime(a.at, n)));
      })) : h('p', { class: 'muted' }, 'Ticks and money added show up here.')),
    active.length ? h('a', { class: 'fab', href: '#/shared/new', 'aria-label': 'New shared goal' }, icon('plus', { size: 28 })) : null);
}

export function sharedDetailScreen({ id }) {
  const st = store.state;
  const s = st.shared.find((x) => x.id === id);
  if (!s) return notFound();
  const fam = st.family;
  const members = fam?.members || {};
  const parts = sharedParts(s);
  const p = sharedProgress(s);
  const contribHost = h('div');
  if (s.money) {
    app.api.listContributions(app.fid(), s.id).then((list) => {
      const totals = {};
      for (const c of list) totals[c.uid] = (totals[c.uid] || 0) + c.amount;
      const rows = Object.entries(totals).filter(([, v]) => v !== 0).sort((a, b) => b[1] - a[1]);
      contribHost.replaceChildren(rows.length ? h('ul', { class: 'list' }, rows.map(([u, v]) => h('li', { class: 'lrow' }, avatar(members[u] || { initial: '?', colorIdx: 7, name: 'Former member' }, { size: 28 }), h('span', { class: 'grow' }, memberName(members, u)), h('span', { class: 'strong num' }, fmtMoney(v, s.money.currency))))) : h('p', { class: 'muted' }, 'No money added yet.'));
    }).catch(() => contribHost.replaceChildren(h('p', { class: 'muted' }, 'Totals show when you are online.')));
  }
  const over = moneyOver(s);
  return h('main', { class: 'page no-tabs has-sticky', 'data-testid': 'screen-shared' },
    h('header', { class: 'topbar' }, iconButton('back', 'Back', () => app.back('/family')), h('span', { class: 'grow' }), iconButton('edit', 'Edit shared goal', () => app.go(`/shared/${s.id}/edit`))),
    h('section', null,
      h('p', { class: 'muted small row', style: { gap: '6px' } }, icon(KIND_ICON[s.kind] || 'other', { size: 16 }), KINDS.find((k) => k[0] === s.kind)?.[1] || 'Other', s.targetDate ? `, by ${fmtDay(s.targetDate)}` : ''),
      h('h1', { class: 'topbar-title wrap-text' }, s.title),
      s.why ? h('p', { class: 'why quote', style: { marginTop: 'var(--s-2)' } }, s.why) : null,
      h('p', { class: 'strong', style: { marginTop: 'var(--s-3)' }, 'data-testid': 'shared-progress' }, s.status === 'done' ? 'Done. Well done, everyone.' : `${p}% overall`)),
    s.money ? h('section', { class: 'card', 'aria-label': 'Money' },
      h('p', { class: 'big-num', style: { fontSize: 'var(--t-xl)', lineHeight: 'var(--lh-xl)' }, 'data-testid': 'money-line' }, `${fmtMoney(s.money.saved, s.money.currency)}`),
      h('p', { class: 'muted' }, `of ${fmtMoney(s.money.target, s.money.currency)}, ${moneyPercent(s)}%`),
      over > 0 ? h('p', { class: 'strong', style: { color: 'var(--success)' } }, `${fmtMoney(over, s.money.currency)} over target`) : null,
      h('div', { class: 'bar big', style: { marginTop: 'var(--s-3)' }, role: 'progressbar', 'aria-valuenow': moneyPercent(s), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': 'Money saved' }, h('span', { class: 'bar-fill', style: { width: `${moneyPercent(s)}%`, background: 'var(--accent)' } })),
      h('div', { style: { marginTop: 'var(--s-4)' } }, h('p', { class: 'sec-title', style: { marginBottom: '4px' } }, 'Who added what'), contribHost)) : null,
    h('section', { 'aria-label': 'Steps' }, sectionHead('Steps', parts.steps !== null ? h('span', { class: 'muted small' }, `${s.steps.filter((x) => x.done).length} of ${s.steps.length} steps`) : null),
      s.steps.length ? h('ul', { class: 'list' }, s.steps.map((x) => {
        const by = x.done ? members[x.doneBy] : null;
        return h('li', null, h('button', {
          type: 'button', class: 'lrow', role: 'checkbox', 'aria-checked': x.done ? 'true' : 'false', 'data-testid': `step-${x.id}`,
          onclick: async () => {
            try { const r = await app.api.tickStep(app.fid(), s.id, x.id, app.uid()); if (r?.offline) toast('Saved offline. It will sync.'); } catch (e) { toast(friendly(e), { danger: true }); }
          },
        },
        h('span', { class: `tick${x.done ? ' on' : ''}`, style: { width: '28px', height: '28px', background: by ? `var(--p${by.colorIdx})` : null, color: by ? 'var(--avatar-ink)' : null } }, icon('check', { size: 18 })),
        h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block', fontWeight: 400 } }, x.title),
          x.done ? h('span', { class: 'lrow-sub' }, `by ${memberName(members, x.doneBy)}${x.doneAt ? `, ${fmtDay(dayOf(x.doneAt))}` : ''}`) : null),
        by ? avatar(by, { size: 20 }) : null));
      })) : h('p', { class: 'muted' }, 'No steps. Add some in Edit.')),
    h('div', { class: 'sticky-bar' }, s.money ? button('Add money', { full: true, iconName: 'plus', onclick: () => openSheet('money', { shared: s.id }), testid: 'add-money' })
      : button('Add a step', { full: true, kind: 'outline', iconName: 'plus', onclick: () => app.go(`/shared/${s.id}/edit`) })));
}

const dayOf = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

let seq = 0;
export function sharedEditScreen({ id }) {
  const ex = id ? store.state.shared.find((x) => x.id === id) : null;
  if (id && !ex) return notFound();
  const st = ex ? structuredClone(ex) : { title: '', kind: 'trip', why: '', targetDate: `${PLAN_YEAR}-12-31`, steps: [], money: { target: 0, saved: 0, currency: 'KES' }, status: 'active' };
  delete st.updatedAt;
  let moneyOn = !!st.money;
  if (!st.money) st.money = { target: 0, saved: 0, currency: 'KES' };
  const orig = JSON.stringify(st);
  const title = h('input', { class: 'input', id: 's-title', maxlength: LIMITS.title, value: st.title, placeholder: 'Mombasa trip', 'data-testid': 'shared-title' });
  const why = h('textarea', { class: 'textarea', id: 's-why', maxlength: LIMITS.why, placeholder: 'What will it give the family?' });
  why.value = st.why || '';
  const date = h('input', { class: 'input', id: 's-date', type: 'date', max: `${PLAN_YEAR}-12-31`, value: st.targetDate });
  const target = h('input', { class: 'input', id: 's-target', inputmode: 'decimal', value: st.money.target ? String(st.money.target) : '', placeholder: '120000', 'data-testid': 'shared-target' });
  const cur = h('select', { class: 'select', id: 's-cur', style: { width: '110px', flex: 'none' }, 'aria-label': 'Currency' }, ['KES', 'USD', 'EUR', 'GBP'].map((c) => h('option', { value: c, selected: c === st.money.currency || null }, c)));
  const moneyBox = h('div', { class: 'field', hidden: !moneyOn }, h('label', { for: 's-target' }, 'Target amount'), h('div', { class: 'row' }, target, cur));
  const sw = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(moneyOn), 'aria-label': 'Track money', 'data-testid': 'track-money',
    onclick: () => { if (st.kind === 'savings') return; moneyOn = !moneyOn; sw.setAttribute('aria-checked', String(moneyOn)); moneyBox.hidden = !moneyOn; } });
  const kinds = KINDS.map(([k, label]) => h('button', { type: 'button', class: 'cat-btn', 'aria-pressed': st.kind === k ? 'true' : 'false',
    onclick: () => {
      st.kind = k; kinds.forEach((b, i) => b.setAttribute('aria-pressed', String(KINDS[i][0] === k)));
      if (!ex) { moneyOn = k === 'savings' || k === 'trip'; sw.setAttribute('aria-checked', String(moneyOn)); moneyBox.hidden = !moneyOn; }
      if (k === 'savings') { moneyOn = true; sw.setAttribute('aria-checked', 'true'); moneyBox.hidden = false; }
    } }, icon(KIND_ICON[k], { size: 22 }), label));
  const stepsList = h('ul', { class: 'list' });
  const renderSteps = () => stepsList.replaceChildren(...st.steps.map((x, i) => {
    const inp = h('input', { class: 'input', maxlength: LIMITS.title, value: x.title, placeholder: `Step ${i + 1}`, 'aria-label': `Step ${i + 1}`, 'data-testid': `step-title-${i}` });
    inp.addEventListener('input', () => { x.title = inp.value; });
    return h('li', { class: 'row', style: { marginBottom: '8px' } }, inp, iconButton('trash', `Remove step ${i + 1}`, () => { st.steps.splice(i, 1); renderSteps(); }));
  }));
  renderSteps();
  const errEl = h('p', { class: 'field-error', role: 'alert', hidden: true });
  const save = button('Save', { small: true, testid: 'save-shared' });
  let leaving = false;
  save.addEventListener('click', async () => {
    st.title = title.value.trim(); st.why = why.value; st.targetDate = date.value || st.targetDate;
    st.steps = st.steps.map((x) => ({ ...x, title: x.title.trim() })).filter((x) => x.title);
    const tgt = Number(String(target.value).replace(/[,\s]/g, ''));
    if (!validTitle(st.title)) { errEl.hidden = false; errEl.textContent = 'Give it a title (up to 80 characters).'; return; }
    if (moneyOn && !validTarget(tgt)) { errEl.hidden = false; errEl.textContent = 'Enter a target amount, like 120000.'; return; }
    if (!moneyOn && !st.steps.length) { errEl.hidden = false; errEl.textContent = 'Add at least one step, or track money.'; return; }
    if (!ex && store.state.shared.length >= LIMITS.shared) { errEl.hidden = false; errEl.textContent = `A family can have ${LIMITS.shared} shared goals.`; return; }
    const out = { ...st, money: moneyOn ? { target: tgt, saved: st.money.saved || 0, currency: cur.value } : null };
    save.disabled = true;
    try {
      const sid = await app.api.saveShared(app.fid(), app.uid(), out);
      leaving = true; app.replace(`/shared/${sid}`);
    } catch (e) { save.disabled = false; toast(friendly(e), { danger: true }); }
  });
  const cancel = async () => {
    const changed = JSON.stringify({ ...st, title: title.value, why: why.value }) !== orig;
    if (changed && !leaving && !(await confirmDialog({ title: 'Discard changes?', ok: 'Discard', cancel: 'Keep editing', danger: true }))) return;
    app.back(ex ? `/shared/${ex.id}` : '/family');
  };
  const del = ex ? button('Delete shared goal', { kind: 'text', small: true, onclick: async () => {
    if (await confirmDialog({ title: `Delete ${ex.title}?`, text: "It goes for the whole family. This can't be undone.", ok: 'Delete', danger: true })) {
      await app.run(() => app.api.deleteShared(app.fid(), ex.id)); leaving = true; app.replace('/family');
    }
  } }) : null;
  return h('main', { class: 'page no-tabs', 'data-testid': 'screen-shared-edit' },
    h('header', { class: 'topbar' }, iconButton('close', 'Cancel', cancel), h('h1', { class: 'grow strong', style: { fontSize: 'var(--t-lg)' } }, ex ? 'Edit shared goal' : 'New shared goal'), save),
    h('p', { class: 'muted small' }, 'Everyone in the family can see this, tick steps and add money.'),
    h('div', { class: 'field', role: 'group', 'aria-label': 'Kind' }, h('span', { class: 'field-label' }, 'Kind'), h('div', { class: 'cat-grid' }, kinds)),
    h('div', { class: 'field' }, h('label', { for: 's-title' }, 'Title'), title),
    h('div', { class: 'field' }, h('label', { for: 's-why' }, 'Why (optional)'), why),
    h('div', { class: 'field' }, h('label', { for: 's-date' }, 'Target date'), date),
    h('div', { class: 'row switch-row' }, h('span', { class: 'grow strong' }, 'Track money'), sw), moneyBox,
    h('section', { class: 'field' }, h('span', { class: 'field-label' }, 'Steps'), stepsList,
      button('Add a step', { kind: 'outline', small: true, iconName: 'plus', testid: 'add-shared-step', onclick: () => {
        if (st.steps.length >= LIMITS.steps) { toast('Up to 40 steps.'); return; }
        st.steps.push({ id: `st${Date.now().toString(36)}${seq++}`, title: '', done: false, doneBy: null, doneAt: null }); renderSteps();
        stepsList.querySelectorAll('input')[st.steps.length - 1]?.focus();
      } })),
    errEl, del);
}
