// Personal best handling, mirroring the upstream rules:
//  - one PB per (mode, mode2, language, difficulty, punctuation, numbers, lazyMode)
//  - funboxes that can't get a PB never update (but still count as saved results)
//  - quote results never get PBs
//  - a PB is only beaten by a strictly higher wpm

/** Funboxes that cannot earn a PB (mirrors `canGetPb: false` upstream). */
export const NO_PB_FUNBOXES = new Set([
  "58008",
  "arrows",
  "rAnDoMcAsE",
  "sPoNgEcAsE",
  "capitals",
  "gibberish",
  "ascii",
  "specials",
  "nospace",
  "poetry",
  "wikipedia",
  "weakspot",
  "pseudolang",
  "IPv4",
  "IPv6",
  "binary",
  "hexadecimal",
  "zipf",
  "morse",
  "instant_messaging",
  "underscore_spaces",
  "ALL_CAPS",
  "polyglot",
]);

function emptyPbs() {
  return { time: {}, words: {}, quote: {}, zen: {}, custom: {} };
}

export function canFunboxGetPb(result) {
  const funbox = result.funbox ?? [];
  return funbox.every((it) => !NO_PB_FUNBOXES.has(it));
}

function matchesPb(result, pb) {
  return (
    (result.difficulty ?? "normal") === pb.difficulty &&
    (result.language ?? "english") === pb.language &&
    (result.punctuation ?? false) === (pb.punctuation ?? false) &&
    (result.numbers ?? false) === (pb.numbers ?? false) &&
    (result.lazyMode ?? false) === (pb.lazyMode ?? false)
  );
}

function buildPb(result) {
  return {
    acc: result.acc,
    consistency: result.consistency,
    difficulty: result.difficulty ?? "normal",
    lazyMode: result.lazyMode ?? false,
    language: result.language ?? "english",
    punctuation: result.punctuation ?? false,
    numbers: result.numbers ?? false,
    raw: result.rawWpm,
    wpm: result.wpm,
    timestamp: Date.now(),
  };
}

function updatePbList(pbList, result) {
  const existing = pbList.find((pb) => matchesPb(result, pb));
  if (existing !== undefined) {
    if (existing.wpm >= result.wpm) return false;
    Object.assign(existing, buildPb(result));
    return true;
  }
  pbList.push(buildPb(result));
  return true;
}

/**
 * Updates the user's personalBests in place; returns whether this result is a
 * personal best.
 */
export function checkAndUpdatePersonalBests(user, result) {
  if (result.mode === "quote") return false;
  if ((result.stopOnLetter ?? false) && (result.acc ?? 0) < 100) return false;
  if (!canFunboxGetPb(result)) return false;

  user.personalBests ??= emptyPbs();
  const pbs = user.personalBests;
  const mode = result.mode;
  const mode2 = String(result.mode2);
  pbs[mode] ??= {};
  pbs[mode][mode2] ??= [];
  return updatePbList(pbs[mode][mode2], result);
}

/**
 * Updates the personalBests of every tag on the result; returns the ids of
 * the tags whose PB changed.
 */
export function checkAndUpdateTagPbs(user, result) {
  if (result.mode === "quote") return [];
  if ((result.stopOnLetter ?? false) && (result.acc ?? 0) < 100) return [];
  if (!canFunboxGetPb(result)) return [];

  const resultTagIds = result.tags ?? [];
  const updatedTagIds = [];

  for (const tag of user.tags ?? []) {
    if (!resultTagIds.includes(tag._id)) continue;
    tag.personalBests ??= emptyPbs();
    const pbs = tag.personalBests;
    const mode = result.mode;
    const mode2 = String(result.mode2);
    pbs[mode] ??= {};
    pbs[mode][mode2] ??= [];
    if (updatePbList(pbs[mode][mode2], result)) updatedTagIds.push(tag._id);
  }

  return updatedTagIds;
}
