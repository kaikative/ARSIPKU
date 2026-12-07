import fs from "fs";
import path from "path";
import crypto from "crypto";
import { DEFAULT_INDONESIAN_CATEGORIES } from "@/lib/constants";
import { generateToken } from "@/lib/crypto";
import type { Category, DatabaseState, FamilyMember, PublicFamilyMember } from "@/lib/types";

export function getDataDir(): string {
  return process.env.ARSIPKU_DATA_DIR || path.join(process.cwd(), ".arsipku-data");
}

function getDbFilePath(): string {
  return path.join(getDataDir(), "db.json");
}

function createInitialState(): DatabaseState {
  const now = new Date().toISOString();
  const categories: Category[] = DEFAULT_INDONESIAN_CATEGORIES.map((seed) => ({
    id: crypto.randomUUID(),
    slug: seed.slug,
    name: seed.name,
    iconKey: seed.iconKey,
    sortOrder: seed.sortOrder,
    isDefault: true,
    createdAt: now,
  }));

  return {
    familyMembers: [],
    invites: [],
    categories,
    assets: [],
    documents: [],
    attachments: [],
    vaultConfig: null,
    shareBundles: [],
    notificationSettings: {
      emailEnabled: true,
      emailRecipients: [],
      telegramEnabled: false,
      telegramChatId: "",
      updatedAt: now,
    },
    reminderLogs: [],
    vehicleServiceLogs: [],
    vehicleFuelLogs: [],
    activityLogs: [],
    pushSubscriptions: [],
  };
}

/** Memastikan 8 kategori bawaan Indonesia tersedia secara idempoten. */
export function ensureDefaultCategories(state: DatabaseState): boolean {
  let changed = false;
  const existingSlugs = new Set(state.categories.map((c) => c.slug));
  const now = new Date().toISOString();

  for (const seed of DEFAULT_INDONESIAN_CATEGORIES) {
    if (!existingSlugs.has(seed.slug)) {
      state.categories.push({
        id: crypto.randomUUID(),
        slug: seed.slug,
        name: seed.name,
        iconKey: seed.iconKey,
        sortOrder: seed.sortOrder,
        isDefault: true,
        createdAt: now,
      });
      changed = true;
    }
  }
  return changed;
}

export function readDatabase(): DatabaseState {
  const dataDir = getDataDir();
  const dbPath = getDbFilePath();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dbPath)) {
    const initial = createInitialState();
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  const raw = fs.readFileSync(dbPath, "utf8");
  const state = JSON.parse(raw) as DatabaseState;
  let dirty = ensureDefaultCategories(state);
  if (!Array.isArray(state.vehicleServiceLogs)) {
    state.vehicleServiceLogs = [];
    dirty = true;
  }
  if (!Array.isArray(state.vehicleFuelLogs)) {
    state.vehicleFuelLogs = [];
    dirty = true;
  }
  if (!Array.isArray(state.activityLogs)) {
    state.activityLogs = [];
    dirty = true;
  }
  if (!Array.isArray(state.pushSubscriptions)) {
    state.pushSubscriptions = [];
    dirty = true;
  }
  for (const asset of state.assets) {
    if (asset.type === "vehicle" && !asset.qrToken) {
      asset.qrToken = generateToken(16);
      dirty = true;
    } else if (asset.type !== "vehicle" && asset.qrToken === undefined) {
      asset.qrToken = null;
      dirty = true;
    }
  }
  if (dirty) {
    writeDatabase(state);
  }
  return state;
}

export function writeDatabase(state: DatabaseState): void {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = getDbFilePath();
  const tmpPath = `${dbPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, dbPath);
}

export function updateDatabase<T>(fn: (state: DatabaseState) => T): T {
  const state = readDatabase();
  const result = fn(state);
  writeDatabase(state);
  return result;
}

export function sanitizeMember(member: FamilyMember): PublicFamilyMember {
  const { passwordHash: _passwordHash, ...rest } = member;
  return rest;
}
