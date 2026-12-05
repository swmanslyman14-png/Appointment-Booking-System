/** Injectable time source so business rules that depend on "now" are testable. */
export const systemClock = Object.freeze({ now: () => new Date() });
