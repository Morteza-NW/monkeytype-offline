// Offline edition: no error reporting to any remote service.

export async function activateSentry(): Promise<void> {
  // no-op
}

export async function setSentryUser(
  _uid: string,
  _name: string,
): Promise<void> {
  // no-op
}

export async function clearSentryUser(): Promise<void> {
  // no-op
}

export async function captureSentryException(_error: Error): Promise<void> {
  // no-op
}

export function toggleSentryDebug(): void {
  // no-op
}
