// Offline edition: the version is static, no GitHub release check.

export async function fetchLatestVersion(): Promise<{
  text: string;
  isNew: boolean;
} | null> {
  return null;
}
