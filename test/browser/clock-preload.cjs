// Preloaded into every Node process of the page-test Next.js server (via NODE_OPTIONS).
// `new Date()` answers the pinned moment; `Date.now()` starts at the pin and ticks on.
// CLOCK_REAL_START is the real start time shared by all processes, so they agree on one timeline.
const pinText = process.env.CM_CLOCK_PIN;
if (!pinText) throw new Error("clock-preload: CM_CLOCK_PIN is not set");

const RealDate = Date;
const pin = RealDate.parse(pinText);
if (Number.isNaN(pin))
  throw new Error(`clock-preload: CM_CLOCK_PIN is not a date: ${pinText}`);
const realStart = Number(process.env.CLOCK_REAL_START) || RealDate.now();

const nowMs = () => pin + (RealDate.now() - realStart);

function PinnedDate(...args) {
  if (!new.target) return new RealDate(nowMs()).toString();
  return args.length === 0 ? new RealDate(pin) : new RealDate(...args);
}
// the prototype is shared, so instanceof keeps working
PinnedDate.prototype = RealDate.prototype;
Object.setPrototypeOf(PinnedDate, RealDate);
// The statics are own properties too: Next's own Date wrapper (node-environment-extensions/date.js) copies only the own
// properties of the Date it finds, so without them `Date.parse` and `Date.UTC` vanish from the server.
Object.defineProperty(PinnedDate, "parse", {
  value: RealDate.parse,
  writable: true,
  configurable: true,
});
Object.defineProperty(PinnedDate, "UTC", {
  value: RealDate.UTC,
  writable: true,
  configurable: true,
});
PinnedDate.now = nowMs;
globalThis.Date = PinnedDate;
