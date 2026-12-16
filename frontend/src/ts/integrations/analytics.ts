// Offline edition: no analytics, no third-party beacons.

export async function logAnalyticsEvent(
  _eventName: string,
  _params?: Record<string, string>,
): Promise<void> {
  // no-op
}

export async function activateAnalytics(): Promise<void> {
  // no-op
}
