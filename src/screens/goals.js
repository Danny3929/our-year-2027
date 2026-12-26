// Goals list, goal detail, goal editor.
import { h } from '../ui/h.js';
import { icon, CATEGORY_ICON, moodFace, MOOD_LABEL } from '../ui/icons.js';
import { ring, emptyState, button, iconButton, sectionHead } from '../ui/components.js';
import { store } from '../data/store.js';
import { app } from '../app.js';
import { openSheet, confirmDialog } from '../ui/sheet.js';
import { toast } from '../ui/toast.js';
import { friendly } from '../data/errors.js';
import { fmtDay, fmtMonth, monthKey, yearMonths, MONTH_SHORT, PLAN_YEAR } from '../logic/dates.js';
import { goalProgress, milestoneCounts } from '../logic/progress.js';
import { CATEGORIES, CATEGORY_LABEL, LIMITS, goalError, validTitle } from '../logic/validate.js';
import { yearStarted } from '../logic/checkins.js';
import { notFound } from './habits.js';

const STATUS_WORD = { on_track: 'On track', behind: 'Behind', done: 'Done' };
const STATUS_ICON = { on_track: 'check', behind: 'clock', done: 'flag' };

function nextStep(g) {
  const m = (g.milestones || []).filter((x) => !x.done).sort((a, b) => a.month.localeCompare(b.month))[0];
  return m ? `Next: ${m.title}, ${MONTH_SHORT[Number(m.month.slice(5, 7)) - 1]}` : g.milestones?.length ? 'All steps done' : 'No steps yet';
}

function goalRow(g) {
  const pct = goalProgress(g);
  return h('li', null, h('a', { class: 'lrow', href: `#/goal/${g.id}`, style: { textDecoration: 'none', minHeight: '72px' }, 'data-testid': `goal-${g.id}` },
    ring(pct, { size: 40, dim: g.status === 'dropped', key: `g:${g.id}:40` }),
    h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block' } }, g.title),
      h('span', { class: 'lrow-sub' }, g.status === 'dropped' ? 'Dropped' : g.status === 'done' ? `Done${g.doneDay ? ` ${fmtDay(g.doneDay)}` : ''}` : nextStep(g))),
    h('span', { class: 'muted' }, icon(CATEGORY_ICON[g.category] || 'other', { size: 20, label: CATEGORY_LABEL[g.category] }))));
}

export function goalsScreen(_p, query) {
  const all = store.state.goals;
  const cat = query.cat || 'all';
  const list = cat === 'all' ? all : all.filter((g) => g.category === cat);
  const by = (s) => list.filter((g) => g.status === s).sort((a, b) => a.title.localeCompare(b.title));
  const usedCats = CATEGORIES.filter((c) => all.some((g) => g.category === c));
  const chips = [['all', 'All'], ...usedCats.map((c) => [c, CATEGORY_LABEL[c]])].map(([id, label]) =>
    h('button', { type: 'button', class: 'chip', 'aria-pressed': cat === id ? 'true' : 'false', onclick: () => app.replace(id === 'all' ? '/goals' : `/goals?cat=${id}`) },
      id !== 'all' ? icon(CATEGORY_ICON[id], { size: 16 }) : null, label));
  const fold = (title, arr) => arr.length ? h('details', { class: 'fold' }, h('summary', { class: 'sec-title', style: { minHeight: '44px', display: 'flex', alignItems: 'center', cursor: 'pointer' } }, `${title} (${arr.length})`), h('ul', { class: 'list' }, arr.map(goalRow))) : null;
  return h('main', { class: 'page', 'data-testid': 'screen-goals' },
    h('header', { class: 'topbar' }, h('h1', { class: 'topbar-title grow' }, 'Goals'), h('span', { class: 'muted small' }, `${all.length} goal${all.length === 1 ? '' : 's'}`)),
    all.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Filter by category' }, chips) : null,
    all.length
      ? [h('section', null, sectionHead('Active'), by('active').length ? h('ul', { class: 'list' }, by('active').map(goalRow)) : h('p', { class: 'muted' }, 'Nothing active here.')),
        fold('Done', by('done')), fold('Dropped', by('dropped'))]
      : emptyState({
        title: 'What do you want 2027 to bring?', text: 'Goals are private. Only you can see them.', iconName: 'goals', testid: 'goals-empty',
        action: h('div', { class: 'chips', style: { justifyContent: 'center' } }, ['health', 'money', 'learning'].map((c) => h('a', { class: 'chip', href: `#/goal/new?cat=${c}` }, icon(CATEGORY_ICON[c], { size: 16 }), CATEGORY_LABEL[c]))),
      }),
    h('a', { class: 'fab', href: '#/goal/new', 'aria-label': 'New goal', 'data-testid': 'fab-goal' }, icon('plus', { size: 28 })));
}

export function goalDetailScreen({ id }) {
  const g = store.state.goals.find((x) => x.id === id);
  if (!g) return notFound();
  const t = app.today();
  const pct = goalProgress(g);
  const mc = milestoneCounts(g);
  const cur = monthKey(t);
  const passed = g.status === 'active' && g.targetDate && g.targetDate < t;
  const ms = [...(g.milestones || [])].map((m, i) => ({ ...m, i })).sort((a, b) => a.month.localeCompare(b.month) || a.i - b.i);
  const history = Object.entries(g.checkins || {}).sort((a, b) => b[0].localeCompare(a[0]));
  const months = yearStarted(t) ? yearMonths().filter((m) => m <= cur && m >= (g.createdDay || '').slice(0, 7)) : [];
  const hist = months.reverse().map((m) => [m, g.checkins?.[m] || null]);
  return h('main', { class: 'page no-tabs has-sticky', 'data-testid': 'screen-goal' },
    h('header', { class: 'topbar' }, iconButton('back', 'Back', () => app.back('/goals')), h('span', { class: 'grow' }),
      iconButton('edit', 'Edit goal', () => app.go(`/goal/${g.id}/edit`), { testid: 'edit-goal' }),
      iconButton('more', 'More', () => openSheet('goalmore', { goal: g.id }), { testid: 'goal-more' })),
    h('section', { style: { textAlign: 'center' } },
      h('div', { style: { display: 'flex', justifyContent: 'center' } }, ring(pct, { size: 160, stroke: 12, dim: g.status === 'dropped', key: `g:${g.id}:160` })),
      h('h1', { class: 'topbar-title wrap-text', style: { marginTop: 'var(--s-4)' } }, g.title),
      h('p', { class: 'muted' }, mc.total ? `${mc.done} of ${mc.total} steps` : 'No steps yet', ', ', CATEGORY_LABEL[g.category], g.targetDate ? `, by ${fmtDay(g.targetDate)}` : ''),
      g.status !== 'active' ? h('p', { class: 'pill-tag', style: { marginTop: '8px' } }, g.status === 'done' ? 'Done' : 'Dropped') : null,
      passed ? h('p', { class: 'pill-tag tag-warn', style: { marginTop: '8px' } }, icon('clock', { size: 14 }), 'Target date passed') : null),
    g.why ? h('blockquote', { class: 'why quote', style: { margin: 0 } }, g.why) : null,
    h('section', { 'aria-label': 'Steps' }, sectionHead('Steps', h('a', { class: 'link', href: `#/goal/${g.id}/edit` }, ms.length ? 'Edit steps' : 'Add steps')),
      ms.length ? h('ul', { class: 'list' }, ms.map((m) => {
        const late = !m.done && m.month < cur && yearStarted(t);
        return h('li', null, h('button', {
          type: 'button', class: 'lrow', role: 'checkbox', 'aria-checked': m.done ? 'true' : 'false', 'data-testid': `ms-${m.id}`,
          onclick: () => app.run(() => app.api.toggleMilestone(app.uid(), g.id, m.id)),
        },
        h('span', { class: 'tick', style: { width: '28px', height: '28px' }, 'aria-pressed': m.done ? 'true' : 'false' }, icon('check', { size: 18 })),
        h('span', { class: 'grow' }, h('span', { class: 'lrow-title', style: { display: 'block', fontWeight: 400, textDecoration: m.done ? 'line-through' : null, color: m.done ? 'var(--ink-2)' : null } }, m.title),
          h('span', { class: 'lrow-sub' }, fmtMonth(m.month, false), m.done && m.doneDay ? `, done ${fmtDay(m.doneDay)}` : '')),
        late ? h('span', { class: 'pill-tag tag-late' }, `Late, from ${fmtMonth(m.month, false)}`) : null));
      })) : h('p', { class: 'muted' }, 'Break it into monthly steps so the ring can move.')),
    h('section', { 'aria-label': 'Check-ins' }, sectionHead('Check-ins'),
      hist.length ? h('ul', { class: 'list list-inset' }, hist.map(([m, c]) => h('li', { class: 'lrow', style: { alignItems: 'flex-start' } },
        h('span', { class: 'month-chip', style: { marginTop: '2px' } }, MONTH_SHORT[Number(m.slice(5, 7)) - 1]),
        h('span', { class: 'grow' },
          c ? h('span', { class: 'row', style: { gap: '6px' } }, icon(STATUS_ICON[c.status], { size: 16 }), h('span', { class: 'strong' }, STATUS_WORD[c.status]),
            c.mood ? h('span', { class: 'row', style: { gap: '4px' }, 'aria-label': `Mood: ${MOOD_LABEL[c.mood - 1]}`, role: 'img' }, moodFace(c.mood, 16)) : null)
            : h('span', { class: 'muted' }, m === cur ? 'Not yet this month' : 'No check-in'),
          c?.note ? h('p', { class: 'quote small', style: { marginTop: '4px' } }, c.note) : null)))) : h('p', { class: 'muted' }, yearStarted(t) ? 'No check-ins yet.' : 'Check-ins start on 1 January.')),
    h('div', { class: 'sticky-bar' }, g.status === 'active'
      ? button(g.checkins?.[cur] ? 'Update check-in' : 'Check in', { full: true, onclick: () => openSheet('checkin', { goal: g.id }), testid: 'detail-checkin' })
      : button('Make active again', { kind: 'outline', full: true, onclick: () => app.run(() => app.api.saveGoal(app.uid(), { ...g, status: 'active', doneDay: null, checkins: undefined })) })));
}

let msSeq = 0;
export function goalEditScreen({ id }, query) {
  const existing = id ? store.state.goals.find((x) => x.id === id) : null;
  if (id && !existing) return notFound();
  const t = app.today();
  const minMonth = yearStarted(t) ? monthKey(t) : `${PLAN_YEAR}-01`;
  const st = existing ? structuredClone({ ...existing, checkins: undefined }) : {
    title: '', category: CATEGORIES.includes(query.cat) ? query.cat : 'health', why: '', targetDate: `${PLAN_YEAR}-12-31`, status: 'active', milestones: [], remind: { on: false, day: 15 },
  };
  delete st.checkins;
  const orig = JSON.stringify(st);
  const dirty = () => JSON.stringify(st) !== orig;
  const title = h('input', { class: 'input', id: 'g-title', maxlength: LIMITS.title, placeholder: 'Run a 10K', 'data-testid': 'goal-title', value: st.title });
  const why = h('textarea', { class: 'textarea', id: 'g-why', maxlength: LIMITS.why, placeholder: 'Why does this matter to you?' });
  why.value = st.why || '';
  const whyCount = h('p', { class: 'field-hint' }, `${why.value.length}/${LIMITS.why}`);
  const date = h('input', { class: 'input', id: 'g-date', type: 'date', min: yearStarted(t) ? t : `${PLAN_YEAR}-01-01`, max: `${PLAN_YEAR}-12-31`, value: st.targetDate });
  const errEl = h('p', { class: 'field-error', role: 'alert', hidden: true });
  const save = button('Save', { small: true, testid: 'save-goal', disabled: !validTitle(st.title) });
  const refresh = () => { save.disabled = !validTitle(st.title); if (save.disabled) save.setAttribute('aria-disabled', 'true'); else save.removeAttribute('aria-disabled'); };
  title.addEventListener('input', () => { st.title = title.value; refresh(); });
  why.addEventListener('input', () => { st.why = why.value; whyCount.textContent = `${why.value.length}/${LIMITS.why}`; });
  date.addEventListener('change', () => { if (date.value) st.targetDate = date.value; renderMs(); });
  const cats = CATEGORIES.map((c) => h('button', {
    type: 'button', class: 'cat-btn', 'aria-pressed': st.category === c ? 'true' : 'false',
    onclick: () => { st.category = c; cats.forEach((b, i) => b.setAttribute('aria-pressed', String(CATEGORIES[i] === c))); },
  }, icon(CATEGORY_ICON[c], { size: 22 }), CATEGORY_LABEL[c].replace(' / school', '')));
  const msList = h('ul', { class: 'list' });
  const months = () => yearMonths().filter((m) => m >= (existing ? `${PLAN_YEAR}-01` : minMonth) && m <= st.targetDate.slice(0, 7));
  function renderMs() {
    const ok = months();
    for (const m of st.milestones) if (!m.done && m.month > st.targetDate.slice(0, 7)) m.month = ok[ok.length - 1] || m.month; // clamp
    msList.replaceChildren(...st.milestones.map((m, i) => {
      const inp = h('input', { class: 'input', maxlength: LIMITS.title, placeholder: `Step ${i + 1}`, 'aria-label': `Step ${i + 1} title`, value: m.title, 'data-testid': `ms-title-${i}` });
      inp.addEventListener('input', () => { m.title = inp.value; });
      const sel = h('select', { class: 'select', style: { width: '96px', flex: 'none' }, 'aria-label': `Step ${i + 1} month` },
        (ok.includes(m.month) ? ok : [m.month, ...ok]).map((mk) => h('option', { value: mk, selected: mk === m.month || null }, MONTH_SHORT[Number(mk.slice(5, 7)) - 1])));
      sel.addEventListener('change', () => { m.month = sel.value; });
      return h('li', { class: 'row', style: { marginBottom: '8px' } }, inp, sel, iconButton('trash', `Remove step ${i + 1}`, () => { st.milestones.splice(i, 1); renderMs(); }));
    }));
  }
  renderMs();
  const addStep = (month) => {
    if (st.milestones.length >= LIMITS.milestones) { toast('Up to 24 steps per goal.'); return; }
    st.milestones.push({ id: `m${Date.now().toString(36)}${msSeq++}`, title: '', month: month || months()[0] || minMonth, done: false, doneDay: null });
    renderMs();
    msList.querySelectorAll('input')[st.milestones.length - 1]?.focus();
  };
  const planMonthly = () => {
    const have = new Set(st.milestones.map((m) => m.month));
    for (const m of months()) if (!have.has(m) && st.milestones.length < LIMITS.milestones) st.milestones.push({ id: `m${Date.now().toString(36)}${msSeq++}`, title: '', month: m, done: false, doneDay: null });
    renderMs();
  };
  const remind = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': st.remind?.on ? 'true' : 'false', 'aria-label': 'Remind me about this goal on the 15th', onclick: () => { st.remind = { on: !st.remind?.on, day: 15 }; remind.setAttribute('aria-checked', String(st.remind.on)); } });
  save.addEventListener('click', async () => {
    st.title = st.title.trim();
    st.milestones = st.milestones.map((m) => ({ ...m, title: m.title.trim() })).filter((m) => m.title);
    const e = goalError(st);
    if (e) { errEl.hidden = false; errEl.textContent = e; return; }
    if (!existing && store.state.goals.filter((g) => g.status === 'active').length >= LIMITS.goals) { errEl.hidden = false; errEl.textContent = `You have ${LIMITS.goals} active goals. Finish or drop one first.`; return; }
    save.disabled = true;
    try {
      const gid = await app.api.saveGoal(app.uid(), st);
      leaving = true;
      app.replace(`/goal/${gid}`);
      toast(existing ? 'Saved.' : 'Goal added. Only you can see it.');
    } catch (err) { save.disabled = false; toast(friendly(err), { danger: true }); }
  });
  let leaving = false;
  const cancel = async () => {
    if (dirty() && !leaving && !(await confirmDialog({ title: 'Discard changes?', ok: 'Discard', cancel: 'Keep editing', danger: true }))) return;
    leaving = true;
    app.back(existing ? `/goal/${existing.id}` : '/goals');
  };
  return h('main', { class: 'page no-tabs', 'data-testid': 'screen-goal-edit' },
    h('header', { class: 'topbar' }, iconButton('close', 'Cancel', cancel), h('h1', { class: 'grow strong', style: { fontSize: 'var(--t-lg)' } }, existing ? 'Edit goal' : 'New goal'), save),
    h('p', { class: 'muted small' }, icon('goals', { size: 14, cls: 'inline' }), ' Personal goals are private. Nobody else in the family can see them.'),
    h('div', { class: 'field' }, h('label', { for: 'g-title' }, 'Goal'), title),
    h('div', { class: 'field', role: 'group', 'aria-label': 'Category' }, h('span', { class: 'field-label' }, 'Category'), h('div', { class: 'cat-grid' }, cats)),
    h('div', { class: 'field' }, h('label', { for: 'g-why' }, 'Why it matters (optional)'), why, whyCount),
    h('div', { class: 'field' }, h('label', { for: 'g-date' }, 'Target date'), date),
    h('section', { class: 'field' }, h('span', { class: 'field-label' }, 'Monthly steps'), msList,
      h('div', { class: 'row', style: { flexWrap: 'wrap' } }, button('Add a step', { kind: 'outline', small: true, iconName: 'plus', onclick: () => addStep(), testid: 'add-step' }), button('Plan monthly steps', { kind: 'text', small: true, onclick: planMonthly }))),
    h('div', { class: 'row switch-row' }, h('span', { class: 'grow' }, h('span', { class: 'strong', style: { display: 'block' } }, 'Extra reminder'), h('span', { class: 'lrow-sub' }, 'On the 15th of each month (Android)')), remind),
    errEl);
}
