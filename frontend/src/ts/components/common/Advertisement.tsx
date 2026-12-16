import { JSXElement } from "solid-js";

/** Where ad slots would show or hide; kept for the ads integration's imports. */
export const adSlotMediaQueries = [
  "(width < 356px)",
  "(width < 721px)",
  "(width >= 1876px)",
];

/** Offline edition: no ad slots exist, so the ref is an inert callback. */
export function adSlotRef(_id: string): (el: HTMLElement) => void {
  return () => {};
}

export function getAdSlotWrapper(_id: string): HTMLElement | undefined {
  return undefined;
}

export function adSlotClass(size: "h" | "hs" | "v"): string {
  return `ad-slot-${size} hidden`;
}

/**
 * Offline edition: advertisements are removed from the app. Kept as an inert
 * component so existing call sites stay untouched.
 */
export function Advertisement(_props: {
  id: string;
  visible: string | string[];
  vertical?: boolean;
}): JSXElement {
  return null;
}
