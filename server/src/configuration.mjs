/**
 * Server configuration returned by GET /configuration. It mirrors the
 * upstream schema but disables everything that needs the internet (leaderboards,
 * accounts, premium, inbox, etc.) and enables local result saving.
 */
export const LOCAL_CONFIGURATION = {
  maintenance: false,
  dev: { responseSlowdownMs: 0 },
  results: {
    savingEnabled: true,
    objectHashCheckEnabled: false,
    filterPresets: { enabled: true, maxPresetsPerUser: 8 },
    limits: { regularUser: 100000, premiumUser: 100000 },
    maxBatchSize: 1000,
    savedEventLog: { enabled: false, required: false, minWpm: 130, keys: ["time60"] },
  },
  quotes: {
    reporting: { enabled: false, maxReports: 0, contentReportLimit: 0 },
    submissionsEnabled: false,
    maxFavorites: 500,
  },
  admin: { endpointsEnabled: false },
  apeKeys: {
    endpointsEnabled: false,
    acceptKeys: false,
    maxKeysPerUser: 0,
    apeKeyBytes: 24,
    apeKeySaltRounds: 5,
  },
  users: {
    signUp: false,
    lastHashesCheck: { enabled: false, maxHashes: 0 },
    discordIntegration: { enabled: false },
    autoBan: { enabled: false, maxCount: 5, maxHours: 1 },
    profiles: { enabled: false },
    xp: {
      enabled: true,
      funboxBonus: 0.1,
      gainMultiplier: 1,
      maxDailyBonus: 1000,
      minDailyBonus: 100,
      streak: { enabled: true, maxStreakDays: 100, maxStreakMultiplier: 2 },
    },
    inbox: { enabled: false, maxMail: 0 },
    premium: { enabled: false },
  },
  rateLimiting: {
    badAuthentication: { enabled: false, penalty: 0, flaggedStatusCodes: [] },
  },
  dailyLeaderboards: {
    enabled: false,
    maxResults: 0,
    leaderboardExpirationTimeInDays: 0,
    validModeRules: [],
    scheduleRewardsModeRules: [],
    topResultsToAnnounce: 1,
    xpRewardBrackets: [],
  },
  leaderboards: {
    minTimeTyping: 7200,
    weeklyXp: { enabled: false, expirationTimeInDays: 0, xpRewardBrackets: [] },
  },
  connections: { enabled: false, maxPerUser: 0 },
};
