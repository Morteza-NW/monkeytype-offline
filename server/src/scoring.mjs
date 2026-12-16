// XP, streak and test-activity calculations, mirroring the upstream backend
// (calculateXp / updateStreak / incrementTestActivity).

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(timestamp) {
  const d = new Date(timestamp);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
}

/** Day of year (0-based, UTC). */
function dayOfYear(timestamp) {
  const d = new Date(timestamp);
  const start = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((d.getTime() - start) / DAY_MS);
}

function mapRange(value, inMin, inMax, outMin, outMax) {
  if (inMax === inMin) return outMax;
  const clamped = Math.min(Math.max(value, inMin), inMax);
  return ((clamped - inMin) / (inMax - inMin)) * (outMax - outMin) + outMin;
}

/**
 * Mirrors the upstream `calculateXp`. Returns `{ xp, dailyBonus, breakdown }`.
 */
export function calculateXp({
  result,
  xpConfig,
  lastResultTimestamp,
  currentTotalXp,
  streak,
}) {
  const {
    mode,
    acc,
    testDuration,
    incompleteTestSeconds,
    incompleteTests,
    afkDuration,
    charStats,
    punctuation,
    numbers,
    funbox: resultFunboxes,
  } = result;

  const {
    enabled,
    gainMultiplier,
    maxDailyBonus,
    minDailyBonus,
    funboxBonus: funboxBonusConfiguration,
    streak: streakConfig,
  } = xpConfig;

  if (mode === "zen" || !enabled) return { xp: 0 };

  const breakdown = {};
  const baseXp = Math.round((testDuration - afkDuration) * 2);
  breakdown.base = baseXp;

  let modifier = 1;

  const correctedEverything = charStats.slice(1).every((it) => it === 0);
  if (acc === 100) {
    modifier += 0.5;
    breakdown.fullAccuracy = Math.round(baseXp * 0.5);
  } else if (correctedEverything) {
    modifier += 0.25;
    breakdown.corrected = Math.round(baseXp * 0.25);
  }

  if (mode === "quote") {
    modifier += 0.5;
    breakdown.quote = Math.round(baseXp * 0.5);
  } else {
    if (punctuation) {
      modifier += 0.4;
      breakdown.punctuation = Math.round(baseXp * 0.4);
    }
    if (numbers) {
      modifier += 0.1;
      breakdown.numbers = Math.round(baseXp * 0.1);
    }
  }

  if (funboxBonusConfiguration > 0 && resultFunboxes !== undefined && resultFunboxes.length !== 0) {
    const funboxModifier = resultFunboxes.reduce((sum, name) => {
      return sum + 0; // difficulty levels are unknown here; keep it simple
    }, 0);
    if (funboxModifier > 0) {
      modifier += funboxModifier;
      breakdown.funbox = Math.round(baseXp * funboxModifier);
    }
  }

  if (streakConfig.enabled) {
    const streakModifier = parseFloat(
      mapRange(
        streak,
        0,
        streakConfig.maxStreakDays,
        0,
        streakConfig.maxStreakMultiplier,
        true,
      ).toFixed(1),
    );
    if (streakModifier > 0) {
      modifier += streakModifier;
      breakdown.streak = Math.round(baseXp * streakModifier);
    }
  }

  let incompleteXp = 0;
  if (incompleteTests !== undefined && incompleteTests.length > 0) {
    for (const it of incompleteTests) {
      let mod = (it.acc - 50) / 50;
      if (mod < 0) mod = 0;
      incompleteXp += Math.round(it.seconds * mod);
    }
    breakdown.incomplete = incompleteXp;
  } else if (incompleteTestSeconds && incompleteTestSeconds > 0) {
    incompleteXp = Math.round(incompleteTestSeconds);
    breakdown.incomplete = incompleteXp;
  }

  const accuracyModifier = (acc - 50) / 50;

  let dailyBonus = 0;
  if (typeof lastResultTimestamp === "number" && lastResultTimestamp > 0) {
    const lastResultDay = startOfDay(lastResultTimestamp);
    const today = startOfDay(Date.now());
    if (lastResultDay !== today) {
      const proportionalXp = Math.round(currentTotalXp * 0.05);
      dailyBonus = Math.max(Math.min(maxDailyBonus, proportionalXp), minDailyBonus);
      breakdown.daily = dailyBonus;
    }
  }

  const xpWithModifiers = Math.round(baseXp * modifier);
  const xpAfterAccuracy = Math.round(xpWithModifiers * accuracyModifier);
  breakdown.accPenalty = xpWithModifiers - xpAfterAccuracy;

  const totalXp =
    Math.round((xpAfterAccuracy + incompleteXp) * gainMultiplier) + dailyBonus;

  if (gainMultiplier !== 1) breakdown.configMultiplier = gainMultiplier;

  return { xp: totalXp, dailyBonus: dailyBonus > 0, breakdown };
}

function isSameOrAdjacentDay(previousTimestamp, currentTimestamp, hourOffset = 0) {
  if (previousTimestamp === 0) return false;
  const offsetMs = hourOffset * 60 * 60 * 1000;
  const prev = startOfDay(previousTimestamp + offsetMs);
  const curr = startOfDay(currentTimestamp + offsetMs);
  const diff = Math.round((curr - prev) / DAY_MS);
  return diff === 0 || diff === 1;
}

/**
 * Updates the user's streak in place; returns the new streak length.
 */
export function updateStreak(user, timestamp) {
  const streak = user.streak ?? { length: 0, maxLength: 0, lastResultTimestamp: 0 };
  const hourOffset = streak.hourOffset ?? 0;

  const prev = startOfDay(streak.lastResultTimestamp + hourOffset * 3600 * 1000);
  const curr = startOfDay(timestamp + hourOffset * 3600 * 1000);
  const diffDays = streak.lastResultTimestamp === 0 ? -1 : Math.round((curr - prev) / DAY_MS);

  if (diffDays === 1) {
    streak.length += 1;
  } else if (diffDays !== 0) {
    streak.length = 1;
  }

  if (streak.length > streak.maxLength) streak.maxLength = streak.length;
  streak.lastResultTimestamp = timestamp;

  user.streak = streak;
  return streak.length;
}

/** Mirrors `incrementTestActivity`: counts a test in the year/day bucket. */
export function incrementTestActivity(user, timestamp) {
  const date = new Date(timestamp);
  const year = String(date.getUTCFullYear());
  const day = dayOfYear(timestamp);
  user.testActivity ??= {};
  user.testActivity[year] ??= [];
  while (user.testActivity[year].length <= day) user.testActivity[year].push(null);
  user.testActivity[year][day] = (user.testActivity[year][day] ?? 0) + 1;
}

/**
 * Mirrors `generateCurrentTestActivity`: the current year's days plus enough
 * of last year to fill the 372-day calendar view.
 */
export function generateCurrentTestActivity(testActivity) {
  if (testActivity === undefined) return undefined;
  const now = new Date();
  const thisYear = now.getUTCFullYear();
  const lastYear = thisYear - 1;

  let thisYearData = testActivity[String(thisYear)];
  let lastYearData = testActivity[String(lastYear)];
  if (thisYearData === undefined && lastYearData === undefined) return undefined;

  thisYearData = [...(thisYearData ?? [])];
  lastYearData = [...(lastYearData ?? [])];

  const lastYearDays = ((lastYear % 4 === 0 && lastYear % 100 !== 0) || lastYear % 400 === 0) ? 366 : 365;
  while (lastYearData.length < lastYearDays) lastYearData.push(null);
  lastYearData = lastYearData.slice(-372 + thisYearData.length);

  const thisYearStart = Date.UTC(thisYear, 0, 1);
  const lastDay = thisYearStart + Math.max(0, thisYearData.length - 1) * DAY_MS;

  return {
    testsByDays: [...lastYearData, ...thisYearData],
    lastDay,
  };
}
