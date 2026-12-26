// Habits list, habit detail (month calendar), and the 56 px tick used on Home too.
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { emptyState, button, iconButton, sectionHead } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { openSheet, confirmDialog } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { addDays, fmtDay, fmtMonth, weekStart, daysBetween, parseDay, MONTH_LONG } from '../logic/dates.js';
import { streak, ticksThisWeek } from '../logic/streaks.js';

export function habitTick(x, t) {
  const on = !!x.log?.[t];
  const el = h('button', {
    class: 'tick', type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': `${x.title}, done today`, 'data-testid': `tick-${x.id}`,
    onclick: async () => {
      const next = el.getAttribute('aria-pressed') !== 'true';
      el.setAttribute('aria-pressed', String(next)); // optimistic
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      try { await app.api.toggleHabitDay(app.uid(), x.id, t, next); } catch {
        el.setAttribute('aria-pressed', String(!next));
        toast("Couldn't save. Try again.", { danger: true });
      }
    },
  }, icon('check', { size: 28 }));
  return el;
}

function dots(x, t) {
  const days = x.cadence === 'weekly'
    ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(t), i))
    : Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  return h('span', { class: 'dots7', 'aria-hidden': 'true' }, days.map((d) => h('span', { class: `dot7${x.log?.[d] && d <= t ? ' on' : ''}` })));
}

export function habitsScreen() {
  const t = app.today();
  const list = store.state.habits.filter((x) => !x.archived);
  const archived = store.state.habits.filter((x) => x.archived);
  return h('main', { class: 'page', 'data-testid': 'screen-habits' },
    h('header', { class: 'topbar' }, h('div', { class: 'grow' }, h('h1', { class: 'topbar-title' }, 'Habits'), h('p', { class: 'muted small' }, `Today, ${fmtDay(t, { weekday: true })}`))),
    list.length
      ? h('ul', { class: 'list' }, list.map((x) => {
        const s = streak(x, t);
        return h('li', { class: 'lrow', style: { minHeight: '80px' } },
          habitTick(x, t),
          h('a', { href: `#/habit/${x.id}`, class: 'grow', style: { textDecoration: 'none', color: 'inherit' }, 'data-testid': `habit-${x.id}` },
            h('span', { class: 'lrow-title', style: { display: 'block' } }, x.title),
            h('span', { class: 'lrow-sub' },
              x.cadence === 'weekly'
                ? `${ticksThisWeek(x, t)} of ${x.perWeek} this week, ${s.current} week${s.current === 1 ? '' : 's'}`
                : h('span', { 'data-testid': `streak-${x.id}` }, `${s.current} day${s.current === 1 ? '' : 's'}`),
              h('span', null, `, best ${s.best}`)),
            x.cadence === 'weekly' ? null : dots(x, t)),
          h('span', { class: 'muted', 'aria-hidden': 'true' }, icon('chevron', { size: 20 })));
      }))
      : null,
    // first-use hint: gone as soon as anything is ticked today
    list.length && !list.some((x) => x.log?.[t]) ? h('p', { class: 'muted small', 'data-testid': 'habits-hint', style: { marginTop: 'var(--s-3)' } }, 'Tap a circle to tick today. Tap a name to see its history.') : null,
    list.length ? null
      : emptyState({ title: 'Small daily things add up.', text: 'Walk, read, pray, practise. Tick it each day and watch the streak grow.', iconName: 'habits', action: button('Add a habit', { onclick: () => openSheet('habit'), testid: 'add-habit' }), testid: 'habits-empty' }),
    archived.length ? h('section', null, sectionHead('Archived'), h('ul', { class: 'list' }, archived.map((x) => h('li', null, h('a', { class: 'lrow', href: `#/habit/${x.id}`, style: { textDecoration: 'none' } }, h('span', { class: 'lrow-sub grow' }, x.title)))))) : null,
    list.length ? h('button', { class: 'fab', type: 'button', 'aria-label': 'New habit', onclick: () => openSheet('habit'), 'data-testid': 'fab' }, icon('plus', { size: 28 })) : null);
}

export function habitDetailScreen({ id }, query) {
  const x = store.state.habits.find((y) => y.id === id);
  if (!x) return notFound();
  const t = app.today();
  const s = streak(x, t);
  const mk = query.m || t.slice(0, 7);
  const first = `${mk}-01`;
  const lead = (parseDay(first).getDay() + 6) % 7; // Monday first
  const daysIn = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0).getDate();
  const prev = addDays(first, -1).slice(0, 7);
  const next = addDays(`${mk}-28`, 7).slice(0, 7);
  const canPrev = prev >= '2026-12';
  const canNext = next <= '2027-12';
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(h('span', null));
  for (let d = 1; d <= daysIn; d++) {
    const key = `${mk}-${String(d).padStart(2, '0')}`;
    const on = !!x.log?.[key];
    const editable = key <= t && daysBetween(key, t) < 7;
    cells.push(h('button', {
      type: 'button', class: `cal-d${on ? ' on' : ''}${key === t ? ' today' : ''}`, disabled: !editable || null,
      'aria-pressed': on ? 'true' : 'false', 'aria-label': `${fmtDay(key, { weekday: true })}${on ? ', done' : ''}`,
      onclick: editable ? () => app.run(() => app.api.toggleHabitDay(app.uid(), x.id, key, !on)) : null,
    }, String(d)));
  }
  const nav = (m) => app.replace(`/habit/${x.id}?m=${m}`);
  return h('main', { class: 'page no-tabs', 'data-testid': 'screen-habit' },
    h('header', { class: 'topbar' }, iconButton('back', 'Back', () => app.back('/habits')), h('h1', { class: 'topbar-title grow wrap-text', style: { fontSize: 'var(--t-lg)' } }, x.title),
      iconButton('edit', 'Edit habit', () => openSheet('habit', { id: x.id }))),
    h('div', { class: 'num-grid' },
      h('div', { class: 'card num-tile' }, h('p', { class: 'big-num' }, String(s.current)), h('p', { class: 'muted small' }, x.cadence === 'weekly' ? 'weeks in a row' : 'days in a row')),
      h('div', { class: 'card num-tile' }, h('p', { class: 'big-num' }, String(s.best)), h('p', { class: 'muted small' }, 'best so far'))),
    h('section', { class: 'card' },
      h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: 'var(--s-3)' } },
        iconButton('back', 'Previous month', canPrev ? () => nav(prev) : null, { cls: canPrev ? '' : 'muted' }),
        h('h2', { class: 'strong' }, fmtMonth(mk)),
        h('button', { type: 'button', class: `icon-btn${canNext ? '' : ' muted'}`, 'aria-label': 'Next month', onclick: canNext ? () => nav(next) : null }, icon('chevron'))),
      h('div', { class: 'cal' }, ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => h('span', { class: 'cal-h', 'aria-hidden': 'true' }, d)), cells),
      h('p', { class: 'muted xs', style: { marginTop: 'var(--s-3)' } }, 'You can fix the last 7 days.')),
    x.cadence === 'weekly' ? h('p', { class: 'muted' }, `Goal: ${x.perWeek} times a week. ${ticksThisWeek(x, t)} so far this week.`) : null,
    h('div', { class: 'row' },
      button(x.archived ? 'Bring back' : 'Archive', { kind: 'outline', small: true, onclick: () => app.run(() => app.api.saveHabit(app.uid(), { ...x, archived: !x.archived })) }),
      button('Delete', { kind: 'text', small: true, onclick: async () => {
        if (await confirmDialog({ title: `Delete ${x.title}?`, text: "Its history goes too. This can't be undone.", ok: 'Delete', danger: true })) {
          await app.run(() => app.api.deleteHabit(app.uid(), x.id)); app.replace('/habits');
        }
      } })));
}

export function notFound() {
  return h('main', { class: 'page no-tabs' }, emptyState({ title: "We couldn't find that.", text: 'It may have been deleted.', action: button('Go home', { onclick: () => app.replace('/home') }) }));
}

export { MONTH_LONG };
