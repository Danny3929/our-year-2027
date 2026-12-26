// The app's clock. Order: test override (emulator builds) > demo date (demo mode) > real device time.
// Notification scheduling must use realNow(), never the demo date (alarms are real).
import { dayKey } from './dates.js';

let override = null; // Date or null
let demoDate = null; // Date or null

export function setOverride(d) { override = d ? new Date(d) : null; }
export function setDemoDate(d) { demoDate = d ? new Date(d) : null; }
export function getDemoDate() { return demoDate; }

export function realNow() { return new Date(); }

export function now() {
  if (override) return new Date(override);
  if (demoDate) return new Date(demoDate);
  return new Date();
}

export function today() { return dayKey(now()); }

/** Demo mode pins 9 Mar 2027 08:10 unless the real date is already in 2027. */
export function pickDemoDate(real = new Date()) {
  if (real.getFullYear() === 2027) return real;
  return new Date(2027, 2, 9, 8, 10, 0);
}
