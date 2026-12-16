import { createSignal } from "solid-js";

// Offline edition: there is no remote server to lose, so the app is always
// "online" from its own point of view.
const [isOnline] = createSignal(true);
export { isOnline };

export function showOfflineBanner(): void {
  // no-op
}

export function initConnection(): void {
  // no-op
}
