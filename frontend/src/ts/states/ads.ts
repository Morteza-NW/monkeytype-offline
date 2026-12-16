// Offline edition: ads are removed entirely.

export function isTestPageHidingAds(): boolean {
  return false;
}

// The result UI checks these to show "ad blocker detected" hints; with ads
// removed there is nothing to hint at.
export const getAdBlock = (): boolean | undefined => undefined;
export const getCookieBlocker = (): boolean | undefined => undefined;
export const setAdBlock = (_value: boolean | undefined): void => {};
export const setCookieBlocker = (_value: boolean | undefined): void => {};
