// Offline edition: no ads, no third-party ad scripts, ever.
// Every export is kept as a no-op so the rest of the app can stay untouched.

export async function checkAdblock(): Promise<void> {
  // no ad scripts exist offline, so nothing to detect
}

export async function checkCookieblocker(): Promise<void> {
  // no ad scripts exist offline, so nothing to detect
}

export async function reinstateAds(): Promise<boolean> {
  return false;
}

export async function refreshVisibleAds(): Promise<void> {
  // no-op
}

export function showConsentPopup(): void {
  // no-op
}

export async function renderResultAds(): Promise<void> {
  // no-op
}

export function destroyResultAds(): void {
  // no-op
}

export function initAds(): void {
  // no-op
}
