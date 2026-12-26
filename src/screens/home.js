// Home: what needs you this month (PLAN 3 layout).
import { h } from '../ui/h.js';
import { icon } from '../ui/icons.js';
import { ring, avatar, ribbon, moneyBar, emptyState, button, sectionHead } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { openSheet } from '../ui/sheet.js';
import { now } from '../logic/clock.js';
import { yearMonths, fmtDay, fmtMonth, monthKey, MONTH_SHORT, monthIndex, daysUntilYear } from '../logic/dates.js';
import { homeLists, isOverdue, yearStarted, nextWindow, windowOpen } from '../logic/checkins.js';
import { goalProgress } from '../logic/progress.js';
import { upcomingMilestones, lateLabel, stripGoal, ribbonMonths, greeting } from '../logic/home.js';
import { streak, showToday, ticksThisWeek } from '../logic/streaks.js';
import { habitTick } from './habits.js';

export function goalRing(g, size = 40) {
  return ring(goalProgress(g), { size, dim: g.status === 'dropped', key: `g:${g.id}:${size}` });
}

export function homeScreen() {
  const st = store.state;
  const t = app.today();
  const me = app.me() || { name: 'there', colorIdx: 0, initial: '?' };
  const rd = app.reminderDay();
  const goals = st.goals;
  const active = goals.filter((g) => g.status === 'active');
  const started = yearStarted(t);

  const top = h('header', { class: 'topbar' },
    h('h1', { class: 'greet grow ellipsis', style: { '--me-color': `var(--p${me.colorIdx})` } }, `${greeting(now())}, `, h('span', { class: 'u' }, me.name)),
    h('a', { href: '#/settings', class: 'icon-btn', 'data-testid': 'home-avatar' }, avatar(me, { size: 36, title: false }), h('span', { class: 'sr-only' }, 'Settings and profile')));

  const rib = ribbon({ months: ribbonMonths(goals, yearMonths()), today: t, personColorIdx: me.colorIdx, onMonth: (m) => openSheet('month', { m }) });

  const left = [hero(goals, active, t, rd, started)];
  const { forgotten } = homeLists(goals, t, rd);
  if (forgotten.length) left.push(forgottenBlock(forgotten));
  const right = [upcomingBlock(goals, t), habitsBlock(st.habits, t), familyBlock(st)];

  return h('main', { class: 'page home-wide', 'data-testid': 'screen-home' },
    top, rib,
    h('div', { class: 'home-cols' }, h('div', null, left), h('div', null, right)),
    h('button', { class: 'fab', type: 'button', 'aria-label': 'New goal, habit or shared goal', onclick: () => openSheet('new'), 'data-testid': 'fab' }, icon('plus', { size: 28 })));
}

function checkinButton(g) {
  return button('Check in', { small: true, onclick: () => openSheet('checkin', { goal: g.id }), testid: `checkin-${g.id}` });
}

function goalLine(g, sub) {
  return h('li', { class: 'lrow' },
    h('a', { href: `#/goal/${g.id}`, class: 'row grow', style: { textDecoration: 'none', color: 'inherit', minHeight: '44px' } },
      goalRing(g), h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, g.title), sub ? h('span', { class: 'lrow-sub' }, sub) : null)),
    checkinButton(g));
}

function hero(goals, active, t, rd, started) {
  const mName = fmtMonth(monthKey(t), false);
  if (!goals.length) {
    return h('section', { class: 'card hero', 'aria-label': 'This month', 'data-testid': 'hero-empty' },
      emptyState({
        title: started ? 'What do you want 2027 to bring?' : 'Set your goals now',
        text: started ? 'Pick a place to start. You can change everything later.' : `2027 starts in ${daysUntilYear(t)} days. Write down what you want from it.`,
        action: h('div', { class: 'chips', style: { justifyContent: 'center' } },
          ['health', 'money', 'learning'].map((c) => h('a', { class: 'chip', href: `#/goal/new?cat=${c}` }, icon(c === 'money' ? 'coins' : c, { size: 18 }), c[0].toUpperCase() + c.slice(1)))),
      }),
      !started ? h('div', { style: { textAlign: 'center' } }, button('Add your first goal', { onclick: () => app.go('/goal/new'), testid: 'add-first-goal' })) : null);
  }
  if (!started) {
    return h('section', { class: 'card hero', 'aria-label': 'Getting ready' },
      h('p', { class: 'hero-title' }, 'Getting ready for 2027'),
      h('p', { class: 'muted', style: { marginTop: '4px' } }, `${active.length} goal${active.length === 1 ? '' : 's'} planned. Check-ins start on 1 January.`),
      h('ul', { class: 'list', style: { marginTop: 'var(--s-3)' } }, active.slice(0, 3).map((g) => h('li', null,
        h('a', { href: `#/goal/${g.id}`, class: 'lrow', style: { textDecoration: 'none' } }, goalRing(g), h('span', { class: 'lrow-title grow' }, g.title))))),
      h('div', { style: { marginTop: 'var(--s-3)' } }, button('Add a goal', { kind: 'outline', small: true, onclick: () => app.go('/goal/new') })));
  }
  const { due, forgotten } = homeLists(goals, t, rd);
  if (!due.length) {
    const opens = Number(t.slice(8, 10)) < rd;
    return h('section', { class: 'card hero', 'aria-label': 'This month', 'data-testid': 'hero-done' },
      h('p', { class: 'hero-title' }, opens ? `Check-ins open on ${fmtDay(windowOpen(t, rd))}` : `All caught up for ${mName}. Nice.`),
      h('p', { class: 'muted', style: { marginTop: '4px' } }, opens ? 'Until then, tick off steps as you go.' : `Next check-ins open on ${fmtDay(nextWindow(t, rd))}.`));
  }
  const shown = due.slice(0, 3);
  return h('section', { class: 'card hero', 'aria-label': 'This month', 'data-testid': 'hero-due' },
    h('p', { class: 'hero-title', 'data-testid': 'due-count' }, `${due.length} check-in${due.length === 1 ? '' : 's'} due`),
    forgotten.length ? h('p', { class: 'muted small' }, `and ${forgotten.length} you haven't looked at in a while`) : h('p', { class: 'muted small' }, `Your ${mName} check-in takes a minute.`),
    h('ul', { class: 'list', style: { marginTop: 'var(--s-2)' } }, shown.map((g) => goalLine(g, isOverdue(g, t, app.reminderDay())
      ? h('span', { class: 'pill-tag tag-warn' }, icon('clock', { size: 14 }), 'Overdue') : `${goalProgress(g)}% done`))),
    due.length > 3 ? h('a', { class: 'link', href: '#/goals' }, `See all ${due.length}`) : null);
}

function forgottenBlock(list) {
  const shown = list.slice(0, 2);
  return h('section', { 'aria-label': 'Not looked at in a while', 'data-testid': 'forgotten' },
    h('ul', { class: 'list' }, shown.map((g) => h('li', { class: 'lrow' },
      h('span', { class: 'icon-tile', style: { color: 'var(--warning)' } }, icon('alert', { size: 20, label: 'Needs a look' })),
      h('a', { class: 'grow', href: `#/goal/${g.id}`, style: { textDecoration: 'none', color: 'inherit' } },
        h('span', { class: 'lrow-title', style: { fontWeight: 400 } }, 'No check-in on ', h('strong', null, g.title), ` since ${fmtDay(g.lastCheckinDay || g.createdDay)}.`)),
      button('Check in', { kind: 'outline', small: true, onclick: () => openSheet('checkin', { goal: g.id }), testid: `checkin-${g.id}` })))),
    list.length > 2 ? h('a', { class: 'link', href: '#/goals' }, `+${list.length - 2} more`) : null);
}

function upcomingBlock(goals, t) {
  const items = upcomingMilestones(goals, t);
  return h('section', { 'aria-label': 'Upcoming milestones', 'data-testid': 'upcoming' },
    sectionHead('Upcoming milestones'),
    items.length
      ? h('ul', { class: 'list' }, items.map((m) => h('li', null,
        h('a', { class: 'lrow', href: `#/goal/${m.goalId}`, style: { textDecoration: 'none' } },
          h('span', { class: 'month-chip' }, MONTH_SHORT[monthIndex(m.month + '-01')]),
          h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, m.title),
            h('span', { class: 'lrow-sub' }, m.goalTitle, m.late ? ' ' : null, m.late ? h('span', { class: 'pill-tag tag-late' }, lateLabel(m)) : null))))))
      : emptyState({ title: 'No milestones planned yet.', text: 'Add monthly steps to a goal.', action: button('Add steps', { kind: 'outline', small: true, onclick: () => app.go('/goals') }) }));
}

function habitsBlock(habits, t) {
  const list = habits.filter((x) => !x.archived && showToday(x, t));
  const shown = list.slice(0, 4);
  return h('section', { 'aria-label': 'Habits today', 'data-testid': 'habits-today' },
    sectionHead('Habits today', list.length > 4 ? h('a', { class: 'link', href: '#/habits' }, `+${list.length - 4} more`) : h('a', { class: 'link', href: '#/habits' }, 'All habits')),
    shown.length
      ? h('div', { class: 'habit-strip' }, shown.map((x) => {
        const s = streak(x, t);
        const sub = x.cadence === 'weekly' ? `${ticksThisWeek(x, t)} of ${x.perWeek} this week` : `${s.current} day${s.current === 1 ? '' : 's'}`;
        return h('div', { class: 'habit-mini' }, habitTick(x, t), h('span', { class: 'xs strong wrap-text' }, x.title), h('span', { class: 'xs muted' }, sub));
      }))
      : emptyState({ title: 'Small daily things add up.', action: button('Add a habit', { kind: 'outline', small: true, onclick: () => openSheet('habit') }) }));
}

function familyBlock(st) {
  const fam = st.family;
  const sg = stripGoal(st.shared);
  const members = fam ? fam.memberUids.map((u) => fam.members[u]).filter(Boolean) : [];
  return h('section', { 'aria-label': 'Family', 'data-testid': 'family-strip' },
    sectionHead(fam?.name || 'Family', h('a', { class: 'link', href: '#/family' }, 'Open')),
    h('div', { class: 'row' }, h('div', { class: 'avatars' }, members.map((m) => avatar(m, { size: 44 })))),
    sg
      ? h('a', { href: `#/shared/${sg.id}`, class: 'lrow', style: { textDecoration: 'none', display: 'block', marginTop: 'var(--s-2)' } },
        h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'lrow-title' }, sg.title), h('span', { class: 'strong num' }, `${sg.progress}%`)),
        h('span', { style: { display: 'block', marginTop: '8px' } }, moneyBar(sg.progress, { label: `${sg.title} ${sg.progress}% done` })))
      : h('div', { style: { marginTop: 'var(--s-3)' } }, button('Start a family goal', { kind: 'outline', small: true, onclick: () => app.go('/shared/new') })));
}
