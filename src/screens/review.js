// Year in Review.
import { h } from '../ui/h.js';
import { icon, moodFace, MOOD_LABEL, CATEGORY_ICON } from '../ui/icons.js';
import { emptyState, avatar, sectionHead, button } from '../ui/components.js';
import { toast } from '../ui/toast.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { MONTH_SHORT, fmtMonth, PLAN_YEAR } from '../logic/dates.js';
import { reviewNumbers } from '../logic/review.js';
import { yearStarted } from '../logic/checkins.js';
import { CATEGORY_LABEL } from '../logic/validate.js';
import { fmtMoney, memberName } from '../logic/activity.js';
import { shareSummary } from '../ui/shareImage.js';

const tile = (num, label, testid) => h('div', { class: 'card num-tile', 'data-testid': testid }, h('p', { class: 'big-num' }, num), h('p', { class: 'muted small' }, label));

export function reviewScreen() {
  const st = store.state;
  const t = app.today();
  const fam = st.family;
  const title = t >= `${PLAN_YEAR}-12-01` ? 'Your 2027' : '2027 so far';
  const head = h('header', { class: 'topbar' }, h('h1', { class: 'topbar-title grow' }, title));
  if (!yearStarted(t) || !st.goals.length) {
    return h('main', { class: 'page review-page', 'data-testid': 'screen-review' }, head,
      emptyState({ title: 'Your year review fills in as you check in.', text: 'Come back after your first month.', iconName: 'review', testid: 'review-empty' }));
  }
  const r = reviewNumbers({ goals: st.goals, habits: st.habits, shared: st.shared, members: fam?.members || {}, today: t });
  const cats = Object.entries(r.categories);
  const maxSteps = Math.max(1, ...Object.values(r.family.stepsBy));
  return h('main', { class: 'page review-page', 'data-testid': 'screen-review' }, head,
    h('div', { class: 'num-grid' },
      tile(`${r.goalsDone} of ${r.goalsPlanned}`, 'goals done', 'rv-goals'),
      tile(`${r.milestonesDone} of ${r.milestonesPlanned}`, 'steps done', 'rv-steps'),
      tile(String(r.checkinCount), r.checkinCount === 1 ? 'check-in made' : 'check-ins made', 'rv-checkins'),
      tile(r.bestStreak ? String(r.bestStreak.days) : '0', r.bestStreak ? `best streak, ${r.bestStreak.title}` : 'best streak', 'rv-streak')),
    h('section', { 'aria-label': 'Planned and done by category' }, sectionHead('Planned and done'),
      h('ul', { class: 'list' }, cats.map(([c, v]) => h('li', { class: 'lrow' },
        h('span', { class: 'icon-tile' }, icon(CATEGORY_ICON[c] || 'other', { size: 20 })),
        h('span', { class: 'grow' }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('span', { class: 'strong' }, CATEGORY_LABEL[c] || c), h('span', { class: 'small num' }, `${v.done} of ${v.planned}`)),
          h('span', { class: 'bar', style: { display: 'block', marginTop: '6px' }, role: 'img', 'aria-label': `${v.done} of ${v.planned} done` }, h('span', { class: 'bar-fill', style: { width: `${(100 * v.done) / v.planned}%`, background: 'var(--accent)' } }))))))),
    h('section', { 'aria-label': 'Month by month' }, sectionHead('Month by month', h('span', { class: 'muted xs' }, 'steps, check-ins, habit days, mood')),
      h('ul', { class: 'list list-inset' }, r.timeline.map((m, i) => h('li', {
        class: 'lrow', style: { minHeight: '44px' }, 'aria-label': m.future ? `${fmtMonth(m.month)}, still ahead` : `${fmtMonth(m.month)}: ${m.milestones} steps, ${m.checkins} check-ins, ${m.habitDays} habit days${m.mood ? `, mood ${m.mood}` : ''}${m.current ? ', this month' : ''}`,
      },
      h('span', { class: `month-chip`, style: m.current ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : m.future ? { background: 'transparent', boxShadow: 'inset 0 0 0 1px var(--surface-2)', color: 'var(--ink-2)' } : null }, MONTH_SHORT[i]),
      m.future ? h('span', { class: 'grow muted small' }, 'Still ahead')
        : h('span', { class: 'grow row small num', style: { gap: 'var(--s-4)' }, 'aria-hidden': 'true' },
          h('span', { class: 'row', style: { gap: '4px' } }, icon('flag', { size: 16 }), String(m.milestones)),
          h('span', { class: 'row', style: { gap: '4px' } }, icon('check', { size: 16 }), String(m.checkins)),
          h('span', { class: 'row', style: { gap: '4px' } }, icon('fun', { size: 16 }), String(m.habitDays))),
      !m.future && m.mood ? h('span', { 'aria-hidden': 'true', title: MOOD_LABEL[Math.round(m.mood) - 1] }, moodFace(Math.round(m.mood), 22)) : null)))),
    r.highlights.length ? h('section', { 'aria-label': 'Highlights' }, sectionHead('Highlights'),
      r.highlights.map((c) => h('figure', { class: 'card', style: { margin: '0 0 var(--s-3)' } },
        h('blockquote', { class: 'quote', style: { margin: 0 } }, `"${c.note}"`),
        h('figcaption', { class: 'muted small', style: { marginTop: '8px' } }, `${c.goalTitle}, ${fmtMonth(c.month, false)}`)))) : null,
    fam ? h('section', { 'aria-label': 'Family' }, sectionHead('Family'),
      h('p', null, `${r.family.sharedDone} shared goal${r.family.sharedDone === 1 ? '' : 's'} done`,
        Object.entries(r.family.saved).map(([cur, v]) => `, ${fmtMoney(v, cur)} saved`).join('')),
      h('p', { class: 'muted small', style: { margin: 'var(--s-3) 0 var(--s-2)' } }, 'Steps ticked'),
      h('ul', { class: 'list' }, Object.entries(r.family.stepsBy).filter(([u]) => fam.members[u]).map(([u, n]) => h('li', { class: 'lrow', style: { minHeight: '44px' } },
        avatar(fam.members[u], { size: 28 }), h('span', { style: { width: '84px' }, class: 'small ellipsis' }, memberName(fam.members, u)),
        h('span', { class: 'grow bar', role: 'img', 'aria-label': `${n} steps` }, h('span', { class: 'bar-fill', style: { width: `${(100 * n) / maxSteps}%`, background: `var(--p${fam.members[u].colorIdx})` } })),
        h('span', { class: 'strong num small', style: { width: '24px', textAlign: 'right' } }, String(n)))))) : null,
    h('div', null, button('Share summary', { kind: 'outline', iconName: 'share', testid: 'share-summary', onclick: () => shareSummary(r, { name: app.me()?.name || '', title, colorIdx: app.me()?.colorIdx || 0 }).then((how) => { if (how === 'downloaded') toast('Summary picture saved.'); }).catch(() => toast('Could not share right now.', { danger: true })) })));
}
