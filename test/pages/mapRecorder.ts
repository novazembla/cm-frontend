// A stand-in for `~/services/CultureMap` (jsdom has no WebGL): every method
// the pages call is recorded as [name, args]. Use it with
//   vi.mock("~/services/CultureMap", async () => (await import("../pages/mapRecorder")).cultureMapModule);
export const mapCalls: [string, unknown[]][] = [];

export const callsTo = (name: string) =>
  mapCalls.filter(([n]) => n === name).map(([, a]) => a);

/**
 * The calls to a method, with the arguments typed as the test expects the page to have handed them over. The recorder
 * keeps what it was given without a type; the test then compares the values.
 */
export const typedCallsTo = <Args extends unknown[]>(name: string) =>
  callsTo(name) as Args[];

class Recorder {
  constructor() {
    return new Proxy(this, {
      get: (target, prop) => {
        if (typeof prop === "symbol" || prop === "then")
          return Reflect.get(target, prop);
        return (...args: unknown[]) => {
          mapCalls.push([prop, args]);
        };
      },
    });
  }
}

export const cultureMapModule = { CultureMap: Recorder };
