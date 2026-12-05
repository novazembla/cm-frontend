// Preloaded into the recording API (NODE_OPTIONS=--require ...) so the seed and the API run on the pinned day.
// An offset clock: `new Date()` and `Date.now()` both start at CM_CLOCK_PIN and run on from there, so durations
// measured with `new Date()` (token expiry, timeouts) stay correct. It is not the page tests' preload, which
// keeps `new Date()` standing.
// CM_CLOCK_REAL_START is the real start time shared by all Node processes of the run, so they agree on one timeline;
// the first process to load this file sets it and its children inherit it.
const pinText = process.env.CM_CLOCK_PIN;
if (!pinText) throw new Error("record-clock-preload: CM_CLOCK_PIN is not set");

const RealDate = Date;
const pin = RealDate.parse(pinText);
if (Number.isNaN(pin))
  throw new Error(
    `record-clock-preload: CM_CLOCK_PIN is not a date: ${pinText}`
  );
const realStart = Number(process.env.CM_CLOCK_REAL_START) || RealDate.now();
process.env.CM_CLOCK_REAL_START = String(realStart);

const nowMs = () => pin + (RealDate.now() - realStart);

function OffsetDate(...args) {
  if (!new.target) return new RealDate(nowMs()).toString();
  return args.length === 0 ? new RealDate(nowMs()) : new RealDate(...args);
}
// the prototype is shared, so instanceof, Date.UTC and Date.parse keep working
OffsetDate.prototype = RealDate.prototype;
Object.setPrototypeOf(OffsetDate, RealDate);
OffsetDate.now = nowMs;
globalThis.Date = OffsetDate;
