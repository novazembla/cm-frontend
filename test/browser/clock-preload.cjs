// Preloaded into every Node process of the page-test Next.js server (via NODE_OPTIONS).
// `new Date()` answers the pinned moment; `Date.now()` starts at the pin and ticks on.
// CLOCK_REAL_START is the real start time shared by all processes, so they agree on one timeline.
const pinText = process.env.CM_CLOCK_PIN;
if (!pinText) throw new Error("clock-preload: CM_CLOCK_PIN is not set");

const RealDate = Date;
const pin = RealDate.parse(pinText);
if (Number.isNaN(pin)) throw new Error(`clock-preload: CM_CLOCK_PIN is not a date: ${pinText}`);
const realStart = Number(process.env.CLOCK_REAL_START) || RealDate.now();

const nowMs = () => pin + (RealDate.now() - realStart);

function PinnedDate(...args) {
  if (!new.target) return new RealDate(nowMs()).toString();
  return args.length === 0 ? new RealDate(pin) : new RealDate(...args);
}
// the prototype is shared, so instanceof, Date.UTC and Date.parse keep working
PinnedDate.prototype = RealDate.prototype;
Object.setPrototypeOf(PinnedDate, RealDate);
PinnedDate.now = nowMs;
globalThis.Date = PinnedDate;
