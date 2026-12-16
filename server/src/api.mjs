// Local, offline implementation of the Monkeytype API used by the frontend.
// Every route mirrors the upstream contract's path + response shape, backed by
// the JSON store instead of MongoDB/Firebase/Redis.

import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { newId } from "./store.mjs";
import { LOCAL_CONFIGURATION } from "./configuration.mjs";
import {
  checkAndUpdatePersonalBests,
  checkAndUpdateTagPbs,
} from "./pb.mjs";
import {
  calculateXp,
  generateCurrentTestActivity,
  incrementTestActivity,
  updateStreak,
} from "./scoring.mjs";

const COMPATIBILITY_CHECK = 7;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".eot": "application/vnd.ms-fontobject",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
  ".map": "application/json",
};

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "x-compatibility-check": String(COMPATIBILITY_CHECK),
    "cache-control": "no-store",
  });
  res.end(payload);
}

function ok(res, message, data) {
  sendJson(res, 200, { message, data });
}

function fail(res, status, message) {
  sendJson(res, status, { message });
}

function readBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > 25 * 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolveBody(undefined);
      const text = Buffer.concat(chunks).toString("utf8");
      if (text.length === 0) return resolveBody(undefined);
      try {
        resolveBody(JSON.parse(text));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function parseQuery(searchParams) {
  const query = {};
  for (const [key, raw] of searchParams.entries()) {
    let value = raw;
    if (raw === "true") value = true;
    else if (raw === "false") value = false;
    else if (raw === "null") value = null;
    else if (raw !== "" && !isNaN(Number(raw)) && raw.trim() !== "") value = Number(raw);
    query[key] = value;
  }
  return query;
}

function buildDbResult(ce, userName, isPb) {
  const res = {
    _id: newId(),
    uid: ce.uid,
    wpm: ce.wpm,
    rawWpm: ce.rawWpm,
    charStats: ce.charStats,
    acc: ce.acc,
    mode: ce.mode,
    mode2: ce.mode2,
    quoteLength: ce.quoteLength,
    timestamp: ce.timestamp,
    restartCount: ce.restartCount,
    incompleteTestSeconds: ce.incompleteTestSeconds,
    testDuration: ce.testDuration,
    afkDuration: ce.afkDuration,
    tags: ce.tags,
    consistency: ce.consistency,
    keyConsistency: ce.keyConsistency,
    chartData: ce.chartData,
    language: ce.language,
    lazyMode: ce.lazyMode,
    difficulty: ce.difficulty,
    funbox: ce.funbox,
    numbers: ce.numbers,
    punctuation: ce.punctuation,
    isPb: isPb,
    bailedOut: ce.bailedOut,
    blindMode: ce.blindMode,
    name: userName,
  };

  if (!ce.bailedOut) delete res.bailedOut;
  if (!ce.blindMode) delete res.blindMode;
  if (!ce.lazyMode) delete res.lazyMode;
  if (ce.difficulty === "normal") delete res.difficulty;
  if (ce.funbox.length === 0) delete res.funbox;
  if (ce.language === "english") delete res.language;
  if (!ce.numbers) delete res.numbers;
  if (!ce.punctuation) delete res.punctuation;
  if (ce.mode !== "quote") delete res.quoteLength;
  if (ce.restartCount === 0) delete res.restartCount;
  if (ce.incompleteTestSeconds === 0) delete res.incompleteTestSeconds;
  if (ce.afkDuration === 0) delete res.afkDuration;
  if (ce.tags.length === 0) delete res.tags;
  if (res.isPb === false) delete res.isPb;
  return res;
}

function minifiedResult(result) {
  const { name, chartData, ...rest } = result;
  return rest;
}

function defaultEmptyUser() {
  return {
    uid: "local",
    name: "local",
    email: "local@monkeytype.local",
    addedAt: Date.now(),
    personalBests: { time: {}, words: {}, quote: {}, zen: {}, custom: {} },
    tags: [],
    customThemes: [],
    resultFilterPresets: [],
    favoriteQuotes: {},
    quoteRatings: {},
    completedTests: 0,
    startedTests: 0,
    timeTyping: 0,
    streak: { length: 0, maxLength: 0, lastResultTimestamp: 0 },
    xp: 0,
    testActivity: {},
    lbOptOut: true,
    lastResultTimestamp: null,
  };
}

export function createApi({ store, distDir, logger = console }) {
  const data = () => store.data;
  const user = () => store.data.user;

  function publicUser() {
    const u = user();
    const streak = u.streak ?? { length: 0, maxLength: 0, lastResultTimestamp: 0 };
    const typingStats = u.typingStats ?? { timeTyping: 0, startedTests: 0, completedTests: 0 };
    const testActivity = generateCurrentTestActivity(u.testActivity);
    return {
      uid: u.uid,
      name: u.name,
      email: u.email,
      addedAt: u.addedAt,
      personalBests: u.personalBests,
      lastReultHashes: undefined,
      completedTests: typingStats.completedTests,
      startedTests: typingStats.startedTests,
      timeTyping: typingStats.timeTyping,
      streak: streak.length > 0 ? streak : undefined,
      xp: u.xp,
      tags: u.tags,
      customThemes: u.customThemes,
      resultFilterPresets: u.resultFilterPresets,
      favoriteQuotes: u.favoriteQuotes,
      quoteRatings: u.quoteRatings,
      lbMemory: u.lbMemory,
      lbOptOut: true,
      isPremium: false,
      allTimeLbs: { time: { "15": {}, "60": {} } },
      inventory: { badges: [] },
      needsToChangeName: false,
      testActivity,
      inboxUnreadSize: 0,
    };
  }

  async function handleApi(req, res, url) {
    const pathname = url.pathname.replace(/^\/api/, "") || "/";
    const method = req.method ?? "GET";
    const query = parseQuery(url.searchParams);
    let body;
    if (method !== "GET" && method !== "HEAD") {
      try {
        body = await readBody(req);
      } catch (e) {
        return fail(res, 400, e.message);
      }
    }

    const route = `${method} ${pathname}`;
    try {
      // ---- configuration ----
      if (route === "GET /configuration") {
        return ok(res, "Configuration retrieved", LOCAL_CONFIGURATION);
      }
      if (route === "GET /configuration/schema") {
        return ok(res, "", {});
      }
      if (route === "PATCH /configuration") {
        return ok(res, "Configuration updated", null);
      }

      // ---- psas ----
      if (route === "GET /psas") {
        return ok(res, "PSAs retrieved", []);
      }

      // ---- public stats ----
      if (route === "GET /public/typingStats") {
        const u = user();
        const results = data().results;
        const timeTyping = results.reduce(
          (sum, r) => sum + (r.testDuration ?? 0) + (r.incompleteTestSeconds ?? 0) - (r.afkDuration ?? 0),
          0,
        );
        const testsCompleted = results.length;
        const testsStarted = results.reduce((sum, r) => sum + (r.restartCount ?? 0) + 1, 0);
        return ok(res, "Typing stats retrieved", {
          timeTyping,
          testsCompleted,
          testsStarted,
        });
      }
      if (route === "GET /public/speedHistogram") {
        return ok(res, "Speed histogram retrieved", {});
      }

      // ---- users ----
      if (route === "GET /users") {
        return ok(res, "User data retrieved", publicUser());
      }
      if (route === "GET /users/tags") {
        return ok(res, "Tags retrieved", user().tags ?? []);
      }
      if (route === "POST /users/tags") {
        const tag = {
          _id: newId(),
          name: body.tagName,
          personalBests: { time: {}, words: {}, quote: {}, zen: {}, custom: {} },
        };
        store.mutate((d) => {
          d.user.tags ??= [];
          if (d.user.tags.length >= 15) throw Object.assign(new Error("Maximum number of tags reached"), { status: 400 });
          d.user.tags.push(tag);
        });
        return ok(res, "Tag updated", tag);
      }
      if (route === "PATCH /users/tags") {
        const tag = (user().tags ?? []).find((it) => it._id === body.tagId);
        if (tag === undefined) return fail(res, 404, "Tag not found");
        store.mutate((d) => {
          const t = d.user.tags.find((it) => it._id === body.tagId);
          if (t) t.name = body.newName;
        });
        return ok(res, "Tag updated", null);
      }
      if (method === "DELETE" && /^\/users\/tags\/[^/]+$/.test(pathname)) {
        const tagId = decodeURIComponent(pathname.split("/").pop());
        store.mutate((d) => {
          d.user.tags = (d.user.tags ?? []).filter((it) => it._id !== tagId);
        });
        return ok(res, "Tag deleted", null);
      }
      if (method === "DELETE" && /^\/users\/tags\/[^/]+\/personalBest$/.test(pathname)) {
        const tagId = decodeURIComponent(pathname.split("/")[3]);
        store.mutate((d) => {
          const t = (d.user.tags ?? []).find((it) => it._id === tagId);
          if (t) t.personalBests = { time: {}, words: {}, quote: {}, zen: {}, custom: {} };
        });
        return ok(res, "Tag PB cleared", null);
      }
      if (route === "GET /users/customThemes") {
        return ok(res, "Custom themes retrieved", user().customThemes ?? []);
      }
      if (route === "POST /users/customThemes") {
        const theme = { _id: newId(), name: body.name, colors: body.colors };
        store.mutate((d) => {
          d.user.customThemes ??= [];
          if (d.user.customThemes.length >= 20) throw Object.assign(new Error("Maximum number of custom themes reached"), { status: 409 });
          d.user.customThemes.push(theme);
        });
        return ok(res, "Custom theme added", { _id: theme._id, name: theme.name });
      }
      if (route === "PATCH /users/customThemes") {
        store.mutate((d) => {
          const t = (d.user.customThemes ?? []).find((it) => it._id === body.themeId);
          if (t) {
            t.name = body.theme.name;
            t.colors = body.theme.colors;
          }
        });
        return ok(res, "Custom theme updated", null);
      }
      if (route === "DELETE /users/customThemes") {
        store.mutate((d) => {
          d.user.customThemes = (d.user.customThemes ?? []).filter((it) => it._id !== body.themeId);
        });
        return ok(res, "Custom theme deleted", null);
      }
      if (route === "GET /users/favoriteQuotes") {
        return ok(res, "Favorite quotes retrieved", user().favoriteQuotes ?? {});
      }
      if (route === "POST /users/favoriteQuotes") {
        store.mutate((d) => {
          d.user.favoriteQuotes ??= {};
          const list = d.user.favoriteQuotes[body.language] ?? [];
          if (!list.includes(body.quoteId)) list.push(body.quoteId);
          d.user.favoriteQuotes[body.language] = list;
        });
        return ok(res, "Quote added to favorites", null);
      }
      if (route === "DELETE /users/favoriteQuotes") {
        store.mutate((d) => {
          const list = d.user.favoriteQuotes?.[body.language] ?? [];
          d.user.favoriteQuotes[body.language] = list.filter((id) => id !== body.quoteId);
        });
        return ok(res, "Quote removed from favorites", null);
      }
      if (route === "GET /users/stats") {
        const u = user();
        const ts = u.typingStats ?? { timeTyping: 0, startedTests: 0, completedTests: 0 };
        return ok(res, "Stats retrieved", {
          completedTests: ts.completedTests,
          startedTests: ts.startedTests,
          timeTyping: ts.timeTyping,
        });
      }
      if (route === "GET /users/streak") {
        return ok(res, "Streak retrieved", user().streak ?? null);
      }
      if (route === "GET /users/currentTestActivity") {
        return ok(res, "Current test activity data retrieved", generateCurrentTestActivity(user().testActivity) ?? null);
      }
      if (route === "GET /users/testActivity") {
        // premium-only upstream; local users get their whole activity
        return ok(res, "Test activity data retrieved", user().testActivity ?? null);
      }
      if (route === "POST /users/setStreakHourOffset") {
        store.mutate((d) => {
          d.user.streak ??= { length: 0, maxLength: 0, lastResultTimestamp: 0 };
          d.user.streak.hourOffset = body.hourOffset;
        });
        return ok(res, "Streak hour offset set", null);
      }
      if (route === "POST /users/optOutOfLeaderboards") {
        return ok(res, "Opted out of leaderboards", null);
      }
      if (route === "PATCH /users/leaderboardMemory") {
        store.mutate((d) => {
          d.user.lbMemory ??= {};
          d.user.lbMemory[body.mode] ??= {};
          d.user.lbMemory[body.mode][body.mode2] ??= {};
          d.user.lbMemory[body.mode][body.mode2][body.language] = body.rank;
        });
        return ok(res, "Leaderboard memory updated", null);
      }
      if (route === "PATCH /users/name") {
        const name = body.name;
        if (!/^[a-zA-Z0-9_.-]+$/.test(name)) return fail(res, 422, "Invalid name");
        store.mutate((d) => {
          d.user.name = name;
        });
        return ok(res, "User's name updated", null);
      }
      if (route === "PATCH /users/email") {
        store.mutate((d) => {
          d.user.email = body.newEmail;
        });
        return ok(res, "Email updated", null);
      }
      if (route === "PATCH /users/password") {
        return ok(res, "Password updated", null);
      }
      if (route === "DELETE /users/personalBests") {
        store.mutate((d) => {
          d.user.personalBests = { time: {}, words: {}, quote: {}, zen: {}, custom: {} };
          for (const tag of d.user.tags ?? []) {
            tag.personalBests = { time: {}, words: {}, quote: {}, zen: {}, custom: {} };
          }
          for (const r of d.results) delete r.isPb;
        });
        return ok(res, "User's PB cleared", null);
      }
      if (route === "POST /users/resultFilterPresets") {
        const preset = { ...body, _id: newId(), name: body.name };
        store.mutate((d) => {
          d.user.resultFilterPresets ??= [];
          d.user.resultFilterPresets.push(preset);
        });
        return ok(res, "Result filter preset added", preset._id);
      }
      if (method === "DELETE" && /^\/users\/resultFilterPresets\/[^/]+$/.test(pathname)) {
        const presetId = decodeURIComponent(pathname.split("/").pop());
        store.mutate((d) => {
          d.user.resultFilterPresets = (d.user.resultFilterPresets ?? []).filter((it) => it._id !== presetId);
        });
        return ok(res, "Result filter preset removed", null);
      }
      if (route === "PATCH /users/profile") {
        store.mutate((d) => {
          d.user.profileDetails = {
            bio: body.bio,
            keyboard: body.keyboard,
            socialProfiles: body.socialProfiles,
            showActivityOnPublicProfile: body.showActivityOnPublicProfile,
          };
          if (body.selectedBadgeId !== undefined) {
            d.user.inventory ??= { badges: [] };
            for (const b of d.user.inventory.badges) b.selected = b.id === body.selectedBadgeId;
          }
        });
        return ok(res, "Profile updated", {
          bio: body.bio,
          keyboard: body.keyboard,
          socialProfiles: body.socialProfiles,
        });
      }
      if (route === "GET /users/friends") {
        return ok(res, "Friends retrieved", []);
      }
      if (route === "PATCH /users/reset") {
        store.mutate((d) => {
          const uid = d.user.uid;
          const name = d.user.name;
          const email = d.user.email;
          const addedAt = d.user.addedAt;
          d.user = { ...defaultEmptyUser(), uid, name, email, addedAt };
          d.results = [];
          d.config = null;
          d.presets = [];
        });
        return ok(res, "User reset", null);
      }
      if (route === "DELETE /users") {
        store.mutate((d) => {
          const uid = d.user.uid;
          const name = d.user.name;
          const email = d.user.email;
          d.user = { ...defaultEmptyUser(), uid, name, email, addedAt: Date.now() };
          d.results = [];
          d.config = null;
          d.presets = [];
        });
        return ok(res, "User deleted", null);
      }
      if (method === "GET" && /^\/users\/checkName\/[^/]+$/.test(pathname)) {
        return ok(res, "Name availability checked", { available: true });
      }
      if (route === "GET /users/verificationEmail" || route === "POST /users/verificationEmail") {
        return ok(res, "Verification email sent", null);
      }
      if (route === "POST /users/forgotPasswordEmail") {
        return ok(res, "Forgot password email sent", null);
      }
      if (route === "POST /users/revokeAllTokens") {
        return ok(res, "All tokens revoked", null);
      }
      if (route === "GET /users/getDiscordOauth" || route === "GET /users/discord/oauth") {
        return fail(res, 503, "Discord integration is not available in the offline edition");
      }
      if (route === "POST /users/discord/link" || route === "POST /users/discord/unlink") {
        return fail(res, 503, "Discord integration is not available in the offline edition");
      }
      if (route === "GET /users/tribeTicket") {
        return ok(res, "Tribe ticket generated", {});
      }
      if (route === "GET /users/inbox") {
        return ok(res, "Inbox retrieved", { inbox: [], maxMail: 0 });
      }
      if (route === "PATCH /users/inbox") {
        return ok(res, "Inbox updated", null);
      }
      if (method === "GET" && /^\/users\/[^/]+\/profile$/.test(pathname)) {
        return fail(res, 503, "Profiles are not available in the offline edition");
      }
      if (route === "POST /users/report") {
        return fail(res, 503, "User reporting is unavailable in the offline edition");
      }
      if (route === "GET /users/personalBests") {
        return ok(res, "Personal bests retrieved", null);
      }

      // ---- results ----
      if (route === "GET /results") {
        let results = [...data().results].sort((a, b) => b.timestamp - a.timestamp);
        if (typeof query.onOrAfterTimestamp === "number") {
          results = results.filter((r) => r.timestamp >= query.onOrAfterTimestamp);
        }
        const offset = typeof query.offset === "number" ? query.offset : 0;
        const limit = typeof query.limit === "number" ? query.limit : 1000;
        results = results.slice(offset, offset + limit);
        return ok(res, "Results retrieved", results.map(minifiedResult));
      }
      if (method === "GET" && /^\/results\/id\/[^/]+$/.test(pathname)) {
        const id = decodeURIComponent(pathname.split("/")[3]);
        const result = data().results.find((r) => r._id === id);
        if (result === undefined) return fail(res, 404, "Result not found");
        return ok(res, "Result retrieved", result);
      }
      if (route === "GET /results/last") {
        const sorted = [...data().results].sort((a, b) => b.timestamp - a.timestamp);
        if (sorted.length === 0) return fail(res, 404, "Result not found");
        return ok(res, "Result retrieved", sorted[0]);
      }
      if (route === "POST /results") {
        const ce = structuredClone(body.result);
        const u = user();
        ce.uid = u.uid;

        if (!LOCAL_CONFIGURATION.results.savingEnabled) {
          return fail(res, 503, "Results are not being saved at this time.");
        }
        if (u.needsToChangeName) return fail(res, 403, "Please change your name before submitting a result");
        if (ce.testDuration === undefined || ce.testDuration < 1) {
          return fail(res, 460, "Test too short");
        }

        const lastResultTimestamp = u.lastResultTimestamp ?? null;

        let isPb = false;
        let tagPbs = [];
        if (!ce.bailedOut) {
          isPb = checkAndUpdatePersonalBests(u, ce);
          tagPbs = checkAndUpdateTagPbs(u, ce);
        }

        const durationTyped =
          ce.testDuration + (ce.incompleteTestSeconds ?? 0) - (ce.afkDuration ?? 0);
        u.typingStats ??= { timeTyping: 0, startedTests: 0, completedTests: 0 };
        u.typingStats.timeTyping += durationTyped;
        u.typingStats.startedTests += (ce.restartCount ?? 0) + 1;
        u.typingStats.completedTests += 1;

        const streak = updateStreak(u, ce.timestamp);
        const xpGained = calculateXp({
          result: ce,
          xpConfig: LOCAL_CONFIGURATION.users.xp,
          lastResultTimestamp,
          currentTotalXp: u.xp ?? 0,
          streak,
        });

        const dbResult = buildDbResult(ce, u.name, isPb);
        u.xp = (u.xp ?? 0) + xpGained.xp;
        u.lastResultTimestamp = ce.timestamp;
        incrementTestActivity(u, ce.timestamp);

        store.mutate((d) => {
          d.results.push(dbResult);
        });

        return ok(res, "Result saved", {
          isPb,
          tagPbs,
          insertedId: dbResult._id,
          xp: xpGained.xp,
          dailyXpBonus: xpGained.dailyBonus ?? false,
          xpBreakdown: xpGained.breakdown ?? {},
          streak,
        });
      }
      if (route === "PATCH /results/tags") {
        store.mutate((d) => {
          const r = d.results.find((it) => it._id === body.resultId);
          if (r === undefined) throw Object.assign(new Error("Result not found"), { status: 404 });
          r.tags = body.tagIds;
        });
        const r = data().results.find((it) => it._id === body.resultId);
        if (r === undefined) return fail(res, 404, "Result not found");
        // the tag PBs are recomputed from the result's tags
        const u = user();
        for (const tagId of body.tagIds ?? []) {
          const tag = (u.tags ?? []).find((it) => it._id === tagId);
          if (tag === undefined) continue;
          tag.personalBests ??= { time: {}, words: {}, quote: {}, zen: {}, custom: {} };
          const pbs = tag.personalBests;
          const mode = r.mode;
          const mode2 = String(r.mode2);
          pbs[mode] ??= {};
          pbs[mode][mode2] ??= [];
          const pb = {
            acc: r.acc,
            consistency: r.consistency,
            difficulty: r.difficulty ?? "normal",
            lazyMode: r.lazyMode ?? false,
            language: r.language ?? "english",
            punctuation: r.punctuation ?? false,
            numbers: r.numbers ?? false,
            raw: r.rawWpm,
            wpm: r.wpm,
            timestamp: r.timestamp,
          };
          const existing = pbs[mode][mode2].find(
            (it) =>
              it.difficulty === pb.difficulty &&
              it.language === pb.language &&
              (it.punctuation ?? false) === pb.punctuation &&
              (it.numbers ?? false) === pb.numbers &&
              (it.lazyMode ?? false) === pb.lazyMode,
          );
          if (existing === undefined) pbs[mode][mode2].push(pb);
          else if (existing.wpm < pb.wpm) Object.assign(existing, pb);
        }
        store.save();
        return ok(res, "Result tags updated", { tagPbs: [] });
      }

      // ---- configs ----
      if (route === "GET /configs") {
        return ok(res, "Configuration retrieved", data().config ?? null);
      }
      if (route === "PATCH /configs") {
        store.mutate((d) => {
          d.config = { ...(d.config ?? {}), ...body };
        });
        return ok(res, "Config updated", null);
      }
      if (route === "DELETE /configs") {
        store.mutate((d) => {
          d.config = null;
        });
        return ok(res, "Config deleted", null);
      }

      // ---- presets ----
      if (route === "GET /presets") {
        return ok(res, "Presets retrieved", data().presets ?? []);
      }
      if (route === "POST /presets") {
        const preset = { ...body, _id: newId() };
        store.mutate((d) => {
          d.presets ??= [];
          d.presets.push(preset);
        });
        return ok(res, "Preset created", { presetId: preset._id });
      }
      if (route === "PATCH /presets") {
        store.mutate((d) => {
          const p = (d.presets ?? []).find((it) => it._id === body._id);
          if (p === undefined) return;
          p.name = body.name;
          if (body.config !== undefined) p.config = body.config;
          if (body.settingGroups !== undefined) p.settingGroups = body.settingGroups;
        });
        return ok(res, "Preset updated", null);
      }
      if (method === "DELETE" && /^\/presets\/[^/]+$/.test(pathname)) {
        const presetId = decodeURIComponent(pathname.split("/").pop());
        store.mutate((d) => {
          d.presets = (d.presets ?? []).filter((it) => it._id !== presetId);
        });
        return ok(res, "Preset deleted", null);
      }

      // ---- quotes ----
      if (route === "GET /quotes/rating") {
        const ratings = user().quoteRatings?.[query.language] ?? {};
        const total = ratings[String(query.quoteId)] ?? 0;
        if (total === 0) return ok(res, "Quote rating retrieved", null);
        return ok(res, "Quote rating retrieved", {
          _id: "local",
          language: query.language,
          quoteId: Number(query.quoteId),
          average: total,
          ratings: 1,
          totalRating: total,
        });
      }
      if (route === "POST /quotes/rating") {
        store.mutate((d) => {
          d.user.quoteRatings ??= {};
          d.user.quoteRatings[body.language] ??= {};
          d.user.quoteRatings[body.language][String(body.quoteId)] = body.rating;
        });
        return ok(res, "Quote rating added", null);
      }
      if (route === "GET /quotes/isSubmissionEnabled") {
        return ok(res, "Quote submission status retrieved", { isEnabled: false });
      }
      if (route === "POST /quotes/report") {
        return fail(res, 503, "Quote reporting is unavailable in the offline edition");
      }
      if (route === "POST /quotes") {
        return fail(res, 503, "Quote submission is disabled in the offline edition");
      }
      if (route === "GET /quotes") {
        return ok(res, "Quotes retrieved", []);
      }

      // ---- leaderboards (offline: empty) ----
      if (pathname.startsWith("/leaderboards")) {
        return ok(res, "Leaderboard retrieved", { entries: [], count: 0 });
      }

      // ---- connections ----
      if (route === "GET /connections") {
        return ok(res, "Connections retrieved", []);
      }

      // ---- ape keys ----
      if (route === "GET /ape-keys") {
        return fail(res, 503, "APE keys are not available in the offline edition");
      }

      logger.warn(`[api] unhandled ${route}`);
      return fail(res, 404, `Not found: ${route}`);
    } catch (e) {
      const status = typeof e.status === "number" ? e.status : 500;
      logger.error(`[api] ${route} failed:`, e);
      return fail(res, status, e.message ?? "Unknown error");
    }
  }

  function serveStatic(req, res, url) {
    if (distDir === undefined || !existsSync(distDir)) {
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
      res.end("Frontend build not found. Run the frontend build first.");
      return;
    }

    const pathname = decodeURIComponent(url.pathname);
    const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
    let filePath = resolve(distDir, `.${safePath}`);

    if (!filePath.startsWith(resolve(distDir))) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    if (!existsSync(filePath) || !isFile(filePath)) {
      // SPA fallback for non-file routes (except directories with an index)
      const alt = join(filePath, "index.html");
      if (existsSync(alt) && isFile(alt)) {
        filePath = alt;
      } else if (extname(pathname) === "") {
        filePath = join(distDir, "index.html");
      } else {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
    }

    const ext = extname(filePath).toLowerCase();
    const headers = {
      "content-type": MIME[ext] ?? "application/octet-stream",
      "cache-control": ext === ".html" ? "no-cache" : "public, max-age=3600",
    };
    if (ext === ".js" || ext === ".mjs") headers["cross-origin-opener-policy"] = "same-origin";

    res.writeHead(200, headers);
    res.end(readFileSync(filePath));
  }

  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      void handleApi(req, res, url);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      res.end();
      return;
    }
    serveStatic(req, res, url);
  });
}

function isFile(p) {
  try {
    return statSync(p).isFile();
  } catch {
    return false;
  }
}
