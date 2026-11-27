import { vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";

/** What the mocked `useMutation` hands to the form: one spy per test. */
export const mutationSpy = vi.fn();

/** The `data` variable of the last mutation call. */
export const lastData = () => {
  const calls = mutationSpy.mock.calls;
  return calls[calls.length - 1]?.[0]?.variables?.data;
};

/** The pinned moment of the round: 2030-03-28T10:37 Europe/Berlin (CET). */
export const PINNED = new Date("2030-03-28T09:37:00Z");

export const type = (label: string | RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

export const blur = (label: string | RegExp) => {
  const el = screen.getByLabelText(label);
  fireEvent.focus(el);
  fireEvent.blur(el);
};

/** The error text a field shows (read through aria-describedby), or "". A field may also point to a counter. */
export const errorOf = (el: HTMLElement) => {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  const target = ids
    .map((id) => document.getElementById(id))
    .find((node) => node?.getAttribute("data-part") === "error-text");
  return target?.textContent ?? "";
};

export const flush = () =>
  act(async () => {
    await Promise.resolve();
  });

/** jsdom has no scrollIntoView; the form scrolls to the first invalid field. */
export const scrollSpy = vi.fn();
export const installBrowserStubs = () => {
  scrollSpy.mockReset();
  mutationSpy.mockReset();
  Element.prototype.scrollIntoView =
    scrollSpy as unknown as typeof Element.prototype.scrollIntoView;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
};

/** A File of a given size without allocating it. */
export const fileOfSize = (name: string, size: number, type = "image/jpeg") => {
  const f = new File(["x"], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
};
