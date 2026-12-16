import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { randomUUID } from "node:crypto";

const DEFAULT_USER_NAME = "local";
const DEFAULT_EMAIL = "local@monkeytype.local";

function emptyUser() {
  return {
    uid: "local",
    name: DEFAULT_USER_NAME,
    email: DEFAULT_EMAIL,
    addedAt: Date.now(),
    personalBests: { time: {}, words: {}, quote: {}, zen: {}, custom: {} },
    tags: [],
    customThemes: [],
    resultFilterPresets: [],
    favoriteQuotes: {},
    quoteRatings: {},
    typingStats: { timeTyping: 0, startedTests: 0, completedTests: 0 },
    streak: { length: 0, maxLength: 0, lastResultTimestamp: 0 },
    xp: 0,
    testActivity: {}, // { [year]: number[] } day-of-year index -> tests
    lbOptOut: true,
    lastResultTimestamp: null,
  };
}

function emptyData() {
  return {
    user: emptyUser(),
    results: [],
    config: null,
    presets: [],
  };
}

/**
 * Tiny JSON file store. Every mutation is written through atomically
 * (temp file + rename) so a crash can't leave a half-written data file.
 */
export class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = emptyData();
    this.#load();
  }

  #load() {
    try {
      if (existsSync(this.filePath)) {
        const parsed = JSON.parse(readFileSync(this.filePath, "utf8"));
        this.data = { ...emptyData(), ...parsed };
        this.data.user = { ...emptyUser(), ...this.data.user };
        return;
      }
    } catch (e) {
      console.error("[store] failed to read data file, starting fresh:", e);
    }
    this.data = emptyData();
    this.save();
  }

  save() {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.data), "utf8");
    renameSync(tmp, this.filePath);
  }

  /**
   * Run a mutation against the data, then persist it. A thrown error leaves
   * the (partially changed) in-memory data as-is, matching the per-request
   * nature of the original server's handlers.
   */
  mutate(fn) {
    const out = fn(this.data);
    this.save();
    return out;
  }
}

export function newId() {
  return randomUUID().replace(/-/g, "").slice(0, 24);
}

export function defaultDataPath(baseDir) {
  return join(baseDir, "monkeytype-offline-data.json");
}
