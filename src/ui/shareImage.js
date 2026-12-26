// "Share summary": draws a 1080x1350 PNG of the year so far in the current theme, then shares or downloads it.
// Generated on the device; nothing is uploaded.
import { MONTH_SHORT } from '../logic/dates.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export function drawSummary(r, { name, title, colorIdx = 0 }) {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = css('--bg'), ink = css('--ink'), ink2 = css('--ink-2'), accent = css('--accent'), soft = css('--accent-soft'), track = css('--surface-2'), surf = css('--surface');
  // same rule as the Home ribbon: the theme's current-month colour, or (Bright) the person's own colour
  const current = css('--ribbon-current') || css(`--p${colorIdx}`) || accent;
  const display = css('--font-display') || 'serif', body = css('--font-body') || 'sans-serif';
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = ink; g.font = `600 84px ${display}`; g.fillText(title, 80, 170);
  g.fillStyle = ink2; g.font = `400 40px ${body}`; g.fillText(name, 80, 235);
  // ribbon
  const cur = r.timeline.findIndex((m) => m.current);
  const sw = (W - 160 - 11 * 10) / 12;
  // past months: accent, stronger the more got done (steps + check-ins), so it reads in every theme
  const busiest = Math.max(1, ...r.timeline.map((m) => m.milestones + m.checkins));
  r.timeline.forEach((m, i) => {
    const x = 80 + i * (sw + 10);
    roundRect(g, x, 300, sw, 90, 14);
    if (m.future) { g.fillStyle = track; g.fill(); }
    else if (m.current) { g.fillStyle = current; g.fill(); }
    else { g.fillStyle = soft; g.fill(); g.globalAlpha = 0.25 + 0.6 * ((m.milestones + m.checkins) / busiest); g.fillStyle = accent; g.fill(); g.globalAlpha = 1; }
    g.fillStyle = i === cur ? ink : ink2; g.font = `${i === cur ? 600 : 400} 30px ${body}`;
    g.fillText(MONTH_SHORT[i][0], x + sw / 2 - 9, 440);
  });
  // numbers
  const tiles = [[`${r.goalsDone} of ${r.goalsPlanned}`, 'goals done'], [`${r.milestonesDone} of ${r.milestonesPlanned}`, 'steps done'],
    [String(r.checkinCount), 'check-ins'], [String(r.bestStreak?.days || 0), r.bestStreak ? `day streak, ${r.bestStreak.title}` : 'best streak']];
  tiles.forEach(([n, l], i) => {
    const x = 80 + (i % 2) * 470, y = 510 + Math.floor(i / 2) * 330;
    g.fillStyle = surf; roundRect(g, x, y, 450, 300, 36); g.fill();
    g.fillStyle = ink; g.font = `600 96px ${display}`; g.fillText(n, x + 40, y + 150);
    g.fillStyle = ink2; g.font = `400 34px ${body}`; wrap(g, l, x + 40, y + 215, 380, 42);
  });
  g.fillStyle = ink2; g.font = `400 30px ${body}`; g.fillText('Our Year 2027', 80, H - 80);
  return c;
}

function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, x, y, max, lh) {
  let line = '';
  for (const w of text.split(' ')) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > max && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t; }
  if (line) g.fillText(line, x, y);
}

export async function shareSummary(r, opts) {
  await document.fonts.ready;
  const canvas = drawSummary(r, opts);
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
  const file = new File([blob], 'our-year-2027.png', { type: 'image/png' });
  if (window.Capacitor?.isNativePlatform?.()) {
    const { Share } = await import('@capacitor/share');
    // the Android WebView can't share files without an extra plugin, so the app shares the numbers as text
    await Share.share({ title: 'Our Year 2027', text: `${opts.title}: ${r.goalsDone} of ${r.goalsPlanned} goals done, ${r.milestonesDone} steps, ${r.checkinCount} check-ins.` });
    return 'text';
  }
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Our Year 2027' }); return 'shared'; } catch { return 'cancelled'; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'downloaded';
}
