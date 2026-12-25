// Loaded into the app before it starts, so that a test can move its clock, as
// server.ts does with `setClock`. It only shifts "now": a given date stays itself.
const RealDate = Date;
const realNow = RealDate.now.bind(RealDate);
let aheadMs = 0;

/** What server.ts sends: the instant that is "now", or `''` for the real one. */
export type ClockSetting = string;

RealDate.now = () => realNow() + aheadMs;

const MovedDate = new Proxy(RealDate, {
  construct(target, given: unknown[], newTarget) {
    const asked = given.length === 0 ? [target.now()] : given;
    const made: unknown = Reflect.construct(target, asked, newTarget);
    if (!(made instanceof RealDate)) {
      throw new TypeError('Not a Date.');
    }
    return made;
  },
});
// What sends a date to the browser knows it by its constructor.
RealDate.prototype.constructor = MovedDate;
globalThis.Date = MovedDate;

process.on('message', (sent: ClockSetting) => {
  aheadMs = sent === '' ? 0 : RealDate.parse(sent) - realNow();
  process.send?.('moved');
});
// The channel to the test must not keep a stopping app alive.
process.channel?.unref();
