// All bottom sheets: check-in, contribution, habit editor, "new" menu, month milestones, goal "more".
import { h } from '../ui/h.js';
import { icon, moodFace, MOOD_LABEL } from '../ui/icons.js';
import { button } from '../ui/components.js';
import { registerSheet, confirmDialog } from '../ui/sheet.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { toast } from '../ui/toast.js';
import { friendly } from '../data/errors.js';
import { monthKey, fmtMonth, fmtDay } from '../logic/dates.js';
import { canCheckIn, yearStarted } from '../logic/checkins.js';
import { LIMITS, validTitle, validAmount } from '../logic/validate.js';
import { fmtMoney } from '../logic/activity.js';

const STATUS = [['on_track', 'On track', 'check'], ['behind', 'Behind', 'clock'], ['done', 'Done', 'flag']];

function counter(input, max) {
  const c = h('p', { class: 'field-hint', 'aria-live': 'polite' }, `${input.value.length}/${max}`);
  input.addEventListener('input', () => { c.textContent = `${input.value.length}/${max}`; });
  return c;
}

// ---------- check-in ----------
registerSheet('checkin', (q, ctx) => {
  const g = store.state.goals.find((x) => x.id === q.goal);
  if (!g) return null;
  const t = app.today();
  const mk = monthKey(t);
  if (!canCheckIn(mk, t)) {
    ctx.label = 'Check-in';
    return h('div', null, h('p', { class: 'sheet-title' }, 'Check-ins start on 1 January'), h('p', { class: 'muted' }, 'Come back in 2027 to check in on this goal.'),
      button('OK', { full: true, onclick: ctx.close }));
  }
  const prev = g.checkins?.[mk];
  const st = { status: prev?.status || null, mood: prev?.mood ?? null, note: prev?.note || '' };
  const orig = JSON.stringify(st);
  ctx.dirty = () => JSON.stringify(st) !== orig;
  ctx.label = `${fmtMonth(mk, false)} check-in for ${g.title}`;
  const save = button(prev ? 'Update' : 'Save check-in', { full: true, testid: 'save-checkin', disabled: !st.status });
  const ask = h('div', { class: 'inline-ask', hidden: true });
  const segs = STATUS.map(([id, label, ic]) => h('button', {
    type: 'button', class: 'seg-btn', 'aria-pressed': st.status === id ? 'true' : 'false', 'data-testid': `status-${id}`,
    onclick: () => { st.status = id; segs.forEach((b, i) => b.setAttribute('aria-pressed', String(STATUS[i][0] === id))); save.disabled = false; save.removeAttribute('aria-disabled'); },
  }, icon(ic, { size: 22 }), label));
  const moods = [1, 2, 3, 4, 5].map((m) => h('button', {
    type: 'button', class: 'mood-btn', 'aria-pressed': st.mood === m ? 'true' : 'false', 'aria-label': `Mood: ${MOOD_LABEL[m - 1]}`, 'data-testid': `mood-${m}`,
    onclick: () => { st.mood = st.mood === m ? null : m; moods.forEach((b, i) => b.setAttribute('aria-pressed', String(st.mood === i + 1))); },
  }, moodFace(m, 30)));
  const note = h('textarea', { class: 'textarea', id: 'ci-note', maxlength: LIMITS.note, rows: 3, placeholder: 'What helped, what got in the way?' });
  note.value = st.note;
  note.addEventListener('input', () => { st.note = note.value; });
  const doSave = async (markDone) => {
    save.disabled = true;
    try {
      await app.api.saveCheckin(app.uid(), g.id, mk, { status: st.status, mood: st.mood, note: st.note.trim().slice(0, LIMITS.note) });
      if (markDone) await app.api.saveGoal(app.uid(), { ...g, status: 'done', doneDay: t, checkins: undefined });
      ctx.dirty = null;
      ctx.close();
      toast(markDone ? `${g.title} is done. Well done.` : 'Check-in saved.');
    } catch (e) { save.disabled = false; toast(friendly(e), { danger: true }); }
  };
  save.addEventListener('click', () => {
    if (st.status === 'done' && g.status === 'active') {
      ask.hidden = false;
      ask.replaceChildren(h('span', { class: 'grow strong' }, 'Mark the whole goal as done?'),
        button('No', { kind: 'outline', small: true, onclick: () => doSave(false), testid: 'done-no' }),
        button('Yes', { small: true, onclick: () => doSave(true), testid: 'done-yes' }));
      return;
    }
    doSave(false);
  });
  return h('div', { class: 'stack' },
    h('div', null, h('p', { class: 'sheet-title' }, `${fmtMonth(mk, false)} check-in`), h('p', { class: 'muted' }, g.title)),
    h('div', { role: 'group', 'aria-label': 'How is it going?' }, h('p', { class: 'field-label', style: { marginBottom: '8px' } }, 'How is it going?'), h('div', { class: 'seg3' }, segs)),
    h('div', { role: 'group', 'aria-label': 'Mood (optional)' }, h('p', { class: 'field-label', style: { marginBottom: '8px' } }, 'How do you feel about it?'), h('div', { class: 'moods' }, moods)),
    h('div', { class: 'field' }, h('label', { for: 'ci-note' }, 'Note (optional)'), note, counter(note, LIMITS.note)),
    ask, save);
});

// ---------- money contribution ----------
registerSheet('money', (q, ctx) => {
  const s = store.state.shared.find((x) => x.id === q.shared);
  if (!s?.money) return null;
  ctx.label = `Add money to ${s.title}`;
  const amount = h('input', { class: 'input', id: 'm-amount', inputmode: 'decimal', autocomplete: 'off', placeholder: '1,000', 'data-testid': 'money-amount', autofocus: true });
  const note = h('input', { class: 'input', id: 'm-note', maxlength: LIMITS.contribNote, placeholder: 'From the side business' });
  const errEl = h('p', { class: 'field-error', id: 'm-err', hidden: true });
  ctx.dirty = () => amount.value.trim() !== '' || note.value.trim() !== '';
  const save = button('Add money', { full: true, testid: 'save-money' });
  save.addEventListener('click', async () => {
    const n = Number(amount.value.replace(/[,\s]/g, ''));
    if (!validAmount(n)) { errEl.hidden = false; errEl.replaceChildren(icon('alert', { size: 16 }), 'Enter an amount, like 1000. Use a minus sign to correct a mistake.'); amount.setAttribute('aria-invalid', 'true'); amount.setAttribute('aria-describedby', 'm-err'); return; }
    save.disabled = true;
    try {
      await app.api.addContribution(app.fid(), s.id, app.uid(), n, note.value.trim());
      ctx.dirty = null; ctx.close();
      const after = Math.max(0, s.money.saved + n);
      if (after >= s.money.target && s.status !== 'done') {
        setTimeout(async () => {
          if (await confirmDialog({ title: 'Target reached! Mark the goal done?', ok: 'Mark done', cancel: 'Not yet' })) await app.run(() => app.api.saveShared(app.fid(), app.uid(), { ...s, money: { ...s.money, saved: after }, status: 'done' }));
        }, 300);
      } else toast(`Added ${fmtMoney(n, s.money.currency)}.`);
    } catch (e) { save.disabled = false; toast(friendly(e), { danger: true }); }
  });
  return h('div', { class: 'stack' },
    h('div', null, h('p', { class: 'sheet-title' }, 'Add money'), h('p', { class: 'muted' }, `${s.title}: ${fmtMoney(s.money.saved, s.money.currency)} of ${fmtMoney(s.money.target, s.money.currency)}`)),
    h('div', { class: 'field' }, h('label', { for: 'm-amount' }, `Amount (${s.money.currency})`), amount, errEl),
    h('div', { class: 'field' }, h('label', { for: 'm-note' }, 'Note (optional)'), note),
    save);
});

// ---------- habit editor ----------
registerSheet('habit', (q, ctx) => {
  const x = q.id ? store.state.habits.find((y) => y.id === q.id) : null;
  const st = { title: x?.title || '', cadence: x?.cadence || 'daily', perWeek: x?.perWeek || 3 };
  const orig = JSON.stringify(st);
  ctx.dirty = () => JSON.stringify(st) !== orig;
  ctx.label = x ? 'Edit habit' : 'New habit';
  const title = h('input', { class: 'input', id: 'hb-title', maxlength: 80, placeholder: 'Morning walk', 'data-testid': 'habit-title', autofocus: true });
  title.value = st.title;
  const save = button(x ? 'Save' : 'Add habit', { full: true, testid: 'save-habit', disabled: !validTitle(st.title) });
  title.addEventListener('input', () => { st.title = title.value; save.disabled = !validTitle(st.title); });
  const per = h('select', { class: 'select', id: 'hb-per', 'aria-label': 'Times a week' }, [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: n, selected: n === st.perWeek || null }, `${n} time${n === 1 ? '' : 's'} a week`)));
  per.addEventListener('change', () => { st.perWeek = Number(per.value); });
  const perWrap = h('div', { class: 'field', hidden: st.cadence !== 'weekly' }, h('label', { for: 'hb-per' }, 'How often'), per);
  const cad = [['daily', 'Every day'], ['weekly', 'Some days a week']].map(([id, label]) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': st.cadence === id ? 'true' : 'false',
    onclick: () => { st.cadence = id; cad.forEach((b, i) => b.setAttribute('aria-pressed', String(i === (id === 'daily' ? 0 : 1)))); perWrap.hidden = id !== 'weekly'; },
  }, label));
  save.addEventListener('click', async () => {
    if (!validTitle(st.title)) return;
    if (!x && store.state.habits.filter((y) => !y.archived).length >= LIMITS.habits) { toast(`You have ${LIMITS.habits} habits. Archive one to add another.`); return; }
    save.disabled = true;
    try {
      await app.api.saveHabit(app.uid(), { ...(x || {}), title: st.title.trim(), cadence: st.cadence, perWeek: st.cadence === 'weekly' ? st.perWeek : 1, log: undefined });
      ctx.dirty = null; ctx.close();
    } catch (e) { save.disabled = false; toast(friendly(e), { danger: true }); }
  });
  return h('div', { class: 'stack' }, h('p', { class: 'sheet-title' }, x ? 'Edit habit' : 'New habit'),
    h('div', { class: 'field' }, h('label', { for: 'hb-title' }, 'Habit'), title),
    h('div', { role: 'group', 'aria-label': 'How often' }, h('div', { class: 'chips' }, cad)), perWrap, save);
});

// ---------- "+" menu ----------
registerSheet('new', (_q, ctx) => {
  ctx.label = 'Add something';
  const item = (ic, label, sub, fn, id) => h('button', { type: 'button', class: 'menu-item', onclick: () => ctx.closeAndDo(fn), 'data-testid': id },
    h('span', { class: 'icon-tile' }, icon(ic, { size: 20 })), h('span', { class: 'grow' }, h('span', { style: { display: 'block' } }, label), h('span', { class: 'lrow-sub', style: { fontWeight: 400 } }, sub)));
  return h('div', null, h('p', { class: 'sheet-title' }, 'Add something'),
    item('goals', 'New goal', 'Private to you', () => app.go('/goal/new'), 'new-goal'),
    item('habits', 'New habit', 'A small thing you do often', () => setTimeout(() => import('../ui/sheet.js').then((m) => m.openSheet('habit')), 300), 'new-habit'),
    item('family', 'New shared goal', 'The whole family sees it', () => app.go('/shared/new'), 'new-shared'));
});

// ---------- month milestones (from the ribbon) ----------
registerSheet('month', (q, ctx) => {
  const mk = q.m;
  ctx.label = `${fmtMonth(mk)} milestones`;
  const rows = [];
  for (const g of store.state.goals) for (const m of g.milestones || []) if (m.month === mk) rows.push({ g, m });
  return h('div', null, h('p', { class: 'sheet-title' }, fmtMonth(mk)),
    rows.length ? h('ul', { class: 'list' }, rows.map(({ g, m }) => h('li', null, h('a', { class: 'lrow', href: `#/goal/${g.id}`, onclick: (e) => { e.preventDefault(); ctx.closeAndDo(() => app.go(`/goal/${g.id}`)); } },
      h('span', { class: 'icon-tile', style: m.done ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : null }, icon(m.done ? 'check' : 'flag', { size: 18, label: m.done ? 'Done' : 'Planned' })),
      h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, m.title), h('span', { class: 'lrow-sub' }, g.title, m.done && m.doneDay ? `, done ${fmtDay(m.doneDay)}` : ''))))))
      : h('p', { class: 'muted' }, yearStarted(app.today()) || mk >= '2027-01' ? 'No milestones this month.' : ''),
    button('Close', { kind: 'outline', full: true, onclick: ctx.close }));
});

// ---------- goal "More" ----------
registerSheet('goalmore', (q, ctx) => {
  const g = store.state.goals.find((x) => x.id === q.goal);
  if (!g) return null;
  ctx.label = 'More';
  const set = (patch, msg) => ctx.closeAndDo(() => app.run(() => app.api.saveGoal(app.uid(), { ...g, ...patch, checkins: undefined }), { ok: msg }));
  const n = Object.keys(g.checkins || {}).length;
  return h('div', null, h('p', { class: 'sheet-title' }, g.title),
    g.status === 'active'
      ? [h('button', { type: 'button', class: 'menu-item', onclick: () => set({ status: 'done', doneDay: app.today() }, 'Marked done.'), 'data-testid': 'mark-done' }, icon('flag', { size: 20 }), 'Mark done'),
        h('button', { type: 'button', class: 'menu-item', onclick: () => set({ status: 'dropped' }, 'Dropped. You can bring it back any time.') }, icon('close', { size: 20 }), 'Drop this goal')]
      : h('button', { type: 'button', class: 'menu-item', onclick: () => set({ status: 'active', doneDay: null }, 'Active again.') }, icon('back', { size: 20 }), 'Make active again'),
    h('button', { type: 'button', class: 'menu-item danger', 'data-testid': 'delete-goal', onclick: () => ctx.closeAndDo(async () => {
      const ok = await confirmDialog({ title: `Delete ${g.title}?`, text: `${n ? `Its ${n} check-in${n === 1 ? '' : 's'} go too. ` : ''}This can't be undone.`, ok: 'Delete', danger: true });
      if (ok) { await app.run(() => app.api.deleteGoal(app.uid(), g.id)); app.replace('/goals'); }
    }) }, icon('trash', { size: 20 }), 'Delete'));
});
