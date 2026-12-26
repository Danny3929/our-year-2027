// Demo family (PLAN 5a). Deterministic: no Math.random, fixed ids, dates in 2027 local time.
// seed.test.js checks the numbers the mockups show, so app and mockups can't drift apart.

const t = (y, m, d, hh = 12, mm = 0) => new Date(y, m - 1, d, hh, mm).getTime();
const range = (from, to) => { // inclusive day keys within 2027 (or Dec 2026)
  const out = [];
  const d = new Date(from + 'T12:00:00');
  const end = new Date(to + 'T12:00:00');
  while (d <= end) {
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    d.setDate(d.getDate() + 1);
  }
  return out;
};
const log = (...lists) => Object.fromEntries(lists.flat().map((k) => [k, true]));
const ms = (goalId, list) => list.map(([title, month, doneDay], i) => ({
  id: `${goalId}-m${i + 1}`, title, month: `2027-${month}`, done: !!doneDay, doneDay: doneDay ? `2027-${doneDay}` : null,
}));
const ci = (status, mood, day, note = '') => ({ status, mood, note, day: `2027-${day}` });

function goal(id, o) {
  const checkins = o.checkins || {};
  const days = Object.values(checkins).map((c) => c.day).sort();
  return {
    id, title: o.title, category: o.category, why: o.why || '', targetDate: o.targetDate || '2027-12-31',
    status: o.status || 'active', milestones: o.milestones || [], remind: { on: false, day: 15 },
    checkins, createdAt: t(2027, 1, 2), createdDay: o.createdDay || '2027-01-02', updatedAt: t(2027, 3, 1),
    lastCheckinDay: days.length ? days[days.length - 1] : null, doneDay: o.doneDay || null,
  };
}

function habit(id, o) {
  return { id, title: o.title, cadence: o.cadence || 'daily', perWeek: o.perWeek || 1, createdDay: o.createdDay || '2027-01-01', archived: false, log: o.log || {} };
}

const twoAMonth = (months) => months.flatMap((mm) => [['Save KES 5,000', mm], ['Save KES 5,000', mm]]);

export function buildSeed() {
  // ---------- Person 1 ----------
  const laptopList = twoAMonth(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10']).map((x, i) => {
    if (i < 12) return [...x, '01-31'];
    if (i === 12) return [...x, '02-28'];
    return x;
  });
  const p1goals = [
    goal('g-10k', {
      title: 'Run a 10K', category: 'health', why: 'To feel strong and keep up with the kids.',
      milestones: ms('g-10k', [
        ['Run 2K without stopping', '01', '01-20'], ['Buy running shoes', '01', '01-27'],
        ['Run 3K', '02', '02-14'], ['Join a running group', '02', '02-24'],
        ['5K under 30 min', '03'], ['Run 3 times a week', '03'],
        ['Run 7K', '04'], ['Parkrun twice', '04'],
        ['Run 10K', '05'], ['Enter a race', '05'],
      ]),
      checkins: { '2027-01': ci('on_track', 4, '01-28'), '2027-02': ci('behind', 3, '02-26', 'Knee hurt for a week. Back on it now.') },
    }),
    goal('g-laptop', {
      title: 'Save for a laptop', category: 'money', why: 'For school work and the side business.',
      milestones: ms('g-laptop', laptopList),
      checkins: { '2027-01': ci('on_track', 4, '01-31'), '2027-02': ci('on_track', 4, '02-28', 'Bonus went straight into savings.') },
    }),
    goal('g-books', {
      title: 'Read 12 books', category: 'learning', why: 'Less phone, more pages.',
      milestones: ms('g-books', Array.from({ length: 12 }, (_, i) => [`Book ${i + 1}`, String(i + 1).padStart(2, '0'), ['01-29', '02-25', '03-05'][i]])),
      checkins: { '2027-01': ci('on_track', 3, '01-25'), '2027-02': ci('behind', 3, '02-02') },
    }),
    goal('g-pray', {
      title: 'Pray every morning', category: 'faith', why: 'Start the day calm.',
      checkins: { '2027-01': ci('on_track', 4, '01-30'), '2027-02': ci('on_track', 4, '02-27'), '2027-03': ci('on_track', 4, '03-03') },
    }),
    goal('g-bike', {
      title: 'Fix the bike', category: 'fun', status: 'done', doneDay: '2027-02-20', targetDate: '2027-03-31',
      milestones: ms('g-bike', [['Buy parts', '01', '01-18'], ['New brakes', '02', '02-20'], ['New chain', '02', '02-20']]),
      checkins: { '2027-01': ci('behind', 3, '01-29', 'Waiting for parts.'), '2027-02': ci('done', 5, '02-20', 'Fixed the brakes and the chain. Rode to church on Sunday.') },
    }),
  ];
  const p1habits = [
    habit('h-walk', { title: 'Morning walk', createdDay: '2027-01-01', log: log(range('2027-01-03', '2027-01-22'), range('2027-02-25', '2027-03-08')) }),
    habit('h-read', { title: 'Read 20 min', createdDay: '2027-02-01', log: log(['2027-03-06', '2027-03-07', '2027-03-08']) }),
    habit('h-gym', { title: 'Gym', cadence: 'weekly', perWeek: 3, createdDay: '2027-02-01', log: log(['2027-02-22', '2027-02-24', '2027-02-26', '2027-03-01', '2027-03-03', '2027-03-06', '2027-03-08']) }),
  ];

  // ---------- Persons 2-4 ----------
  const p2goals = [
    goal('g-p2-diploma', { title: 'Finish my diploma', category: 'career', createdDay: '2027-01-03',
      milestones: ms('g-p2-diploma', [['Module 1 exam', '01', '01-28'], ['Module 2 exam', '02', '02-25'], ['Project proposal', '03'], ['Module 3 exam', '04'], ['Project hand-in', '05'], ['Final exam', '06']]),
      checkins: { '2027-01': ci('on_track', 4, '01-30'), '2027-02': ci('on_track', 4, '02-28') } }),
    goal('g-p2-save', { title: 'Save KES 50,000', category: 'money', createdDay: '2027-01-03',
      milestones: ms('g-p2-save', Array.from({ length: 10 }, (_, i) => ['Save KES 5,000', String(i + 1).padStart(2, '0'), ['01-30', '02-27', '03-05'][i]])),
      checkins: { '2027-02': ci('on_track', 3, '02-27') } }),
  ];
  const p2habits = [habit('h-p2-study', { title: 'Study 1 hour', log: log(range('2027-03-04', '2027-03-08')) })];

  const p3goals = [
    goal('g-p3-swim', { title: 'Learn to swim', category: 'health', createdDay: '2027-03-01',
      milestones: ms('g-p3-swim', [['First lesson', '03'], ['Float on my own', '04'], ['Swim one length', '05'], ['Swim 4 lengths', '06']]) }),
    goal('g-p3-bible', { title: 'Read the Bible in a year', category: 'faith',
      milestones: ms('g-p3-bible', Array.from({ length: 12 }, (_, i) => [`Month ${i + 1} plan`, String(i + 1).padStart(2, '0'), ['01-31', '02-28'][i]])),
      checkins: { '2027-01': ci('on_track', 5, '01-31'), '2027-02': ci('on_track', 4, '02-28') } }),
  ];
  const p3habits = [habit('h-p3-bible', { title: 'Bible reading', log: log(range('2027-01-28', '2027-03-08')) })];

  const p4goals = [
    goal('g-p4-grades', { title: 'Get a B+ average', category: 'career',
      milestones: ms('g-p4-grades', [['Term 1 report', '04'], ['Term 2 report', '08'], ['Term 3 report', '11']]),
      checkins: { '2027-02': ci('behind', 2, '02-20') } }),
    goal('g-p4-guitar', { title: 'Learn 10 guitar chords', category: 'fun',
      milestones: ms('g-p4-guitar', Array.from({ length: 10 }, (_, i) => [`Chord ${i + 1}`, String(Math.min(12, i + 1)).padStart(2, '0'), i < 6 ? `0${1 + Math.floor(i / 3)}-${String(10 + i).padStart(2, '0')}` : null])),
      checkins: { '2027-02': ci('on_track', 5, '02-26') } }),
  ];
  const p4habits = [
    habit('h-p4-guitar', { title: 'Guitar 15 min', log: log(['2027-03-07', '2027-03-08']) }),
    habit('h-p4-tidy', { title: 'Tidy my room', cadence: 'weekly', perWeek: 2, log: log(['2027-03-01', '2027-03-04']) }),
  ];

  // ---------- Family + shared ----------
  const members = {
    p1: { name: 'Person 1', colorIdx: 0, initial: '1' },
    p2: { name: 'Person 2', colorIdx: 1, initial: '2' },
    p3: { name: 'Person 3', colorIdx: 2, initial: '3' },
    p4: { name: 'Person 4', colorIdx: 3, initial: '4' },
  };
  const family = { id: 'fam-demo', name: 'Our family', ownerUid: 'p1', memberUids: ['p1', 'p2', 'p3', 'p4'], members, inviteCode: 'K7M2QX', createdAt: t(2027, 1, 1) };

  const step = (id, title, doneBy = null, doneAt = null) => ({ id, title, done: !!doneBy, doneBy, doneAt });
  const shared = [
    { id: 's-trip', title: 'Mombasa trip', kind: 'trip', why: 'A week by the sea together at Easter.', targetDate: '2027-04-02', createdBy: 'p1', status: 'active',
      steps: [step('s-trip-1', 'Pick dates', 'p2', t(2027, 3, 8, 19, 0)), step('s-trip-2', 'Book flights'), step('s-trip-3', 'Book hotel')],
      money: { target: 120000, saved: 38000, currency: 'KES' }, updatedAt: t(2027, 3, 9, 7, 40), updatedBy: 'p3' },
    { id: 's-paint', title: 'Paint the sitting room', kind: 'project', why: 'Fresh walls before the trip photos go up.', targetDate: '2027-06-30', createdBy: 'p2', status: 'active',
      steps: [step('s-paint-1', 'Choose colours', 'p3', t(2027, 3, 6)), step('s-paint-2', 'Buy paint', 'p4', t(2027, 3, 7)), step('s-paint-3', 'Move furniture'), step('s-paint-4', 'Paint walls'), step('s-paint-5', 'Put it all back')],
      money: null, updatedAt: t(2027, 3, 7), updatedBy: 'p4' },
    { id: 's-movie', title: 'Family movie night every month', kind: 'other', why: 'One night a month, phones away.', targetDate: '2027-12-31', createdBy: 'p4', status: 'active',
      steps: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) =>
        step(`s-movie-${i + 1}`, m, i === 0 ? 'p4' : i === 1 ? 'p4' : null, i === 0 ? t(2027, 1, 30) : i === 1 ? t(2027, 3, 4) : null)),
      money: null, updatedAt: t(2027, 3, 4), updatedBy: 'p4' },
  ];
  const contributions = {
    's-trip': [
      { id: 'c1', uid: 'p3', amount: 6000, note: '', at: t(2027, 2, 28) },
      { id: 'c2', uid: 'p1', amount: 10000, note: 'From the bonus', at: t(2027, 3, 1) },
      { id: 'c3', uid: 'p4', amount: 5000, note: '', at: t(2027, 3, 2) },
      { id: 'c4', uid: 'p2', amount: 10000, note: '', at: t(2027, 3, 3) },
      { id: 'c5', uid: 'p1', amount: 5000, note: '', at: t(2027, 3, 8, 12, 0) },
      { id: 'c6', uid: 'p3', amount: 2000, note: 'Pocket money', at: t(2027, 3, 9, 7, 40) },
    ],
  };
  const A = (id, uid, type, at, extra) => ({ id, uid, type, at, ...extra });
  const activity = [
    A('a12', 'p3', 'money_added', t(2027, 3, 9, 7, 40), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 2000, currency: 'KES' }),
    A('a11', 'p2', 'step_done', t(2027, 3, 8, 19, 0), { sharedId: 's-trip', title: 'Pick dates' }),
    A('a10', 'p1', 'money_added', t(2027, 3, 8, 12, 0), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 5000, currency: 'KES' }),
    A('a09', 'p4', 'step_done', t(2027, 3, 7), { sharedId: 's-paint', title: 'Buy paint' }),
    A('a08', 'p3', 'step_done', t(2027, 3, 6), { sharedId: 's-paint', title: 'Choose colours' }),
    A('a07', 'p4', 'step_done', t(2027, 3, 4), { sharedId: 's-movie', title: 'February' }),
    A('a06', 'p2', 'money_added', t(2027, 3, 3), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 10000, currency: 'KES' }),
    A('a05', 'p4', 'money_added', t(2027, 3, 2), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 5000, currency: 'KES' }),
    A('a04', 'p1', 'money_added', t(2027, 3, 1), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 10000, currency: 'KES' }),
    A('a03', 'p3', 'money_added', t(2027, 2, 28, 18, 0), { sharedId: 's-trip', goalTitle: 'Mombasa trip', amount: 6000, currency: 'KES' }),
    A('a02', 'p2', 'shared_created', t(2027, 2, 28, 9, 0), { sharedId: 's-paint', title: 'Paint the sitting room' }),
    A('a01', 'p1', 'shared_created', t(2027, 2, 27), { sharedId: 's-trip', title: 'Mombasa trip' }),
  ];

  const prefs = () => ({ theme: null, reminders: { on: false, day: 1, hour: 19 } });
  return {
    version: 1,
    family,
    users: {
      p1: { prefs: prefs(), goals: p1goals, habits: p1habits },
      p2: { prefs: prefs(), goals: p2goals, habits: p2habits },
      p3: { prefs: prefs(), goals: p3goals, habits: p3habits },
      p4: { prefs: prefs(), goals: p4goals, habits: p4habits },
    },
    shared, contributions, activity,
  };
}

/** An empty demo: same family, no goals/habits/shared (for empty-state shots). */
export function buildEmptySeed() {
  const s = buildSeed();
  for (const u of Object.values(s.users)) { u.goals = []; u.habits = []; }
  s.shared = []; s.contributions = {}; s.activity = [];
  return s;
}
