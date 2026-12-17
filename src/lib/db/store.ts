import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Pool } from "pg";
import { DEFAULT_INDONESIAN_CATEGORIES } from "@/lib/constants";
import { generateToken } from "@/lib/crypto";
import {
  addUniqueFuelStation,
  DEFAULT_FUEL_PRICE_PRESETS,
} from "@/lib/vehicles/logbook";
import type {
  Category,
  DatabaseState,
  FamilyMember,
  FuelPricePreset,
  PublicFamilyMember,
} from "@/lib/types";

export type DatabaseProvider = "postgres" | "local";

const globalPg = globalThis as unknown as {
  __arsipkuPgPool?: Pool;
  __arsipkuPgUrl?: string;
  __arsipkuPgInitPromise?: Promise<void>;
  __arsipkuPgReadyUrl?: string;
};

export function getDatabaseProvider(): DatabaseProvider {
  return process.env.DATABASE_URL?.trim() ? "postgres" : "local";
}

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

  const fuelPricePresets: FuelPricePreset[] = DEFAULT_FUEL_PRICE_PRESETS.map((seed) => ({
    id: crypto.randomUUID(),
    name: seed.name,
    pricePerLiter: seed.pricePerLiter,
    sortOrder: seed.sortOrder,
    createdAt: now,
    updatedAt: now,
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
    fuelPricePresets,
    fuelStations: [],
    activityLogs: [],
    pushSubscriptions: [],
  };
}

/** Memastikan 8 kategori bawaan Indonesia tersedia secara idempoten. */
export function ensureDefaultCategories(state: DatabaseState): boolean {
  let changed = false;
  if (!Array.isArray(state.categories)) {
    state.categories = [];
    changed = true;
  }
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

/** Memastikan preset jenis & harga BBM default tersedia saat database belum memilikinya. */
export function ensureDefaultFuelPricePresets(state: DatabaseState): boolean {
  if (Array.isArray(state.fuelPricePresets) && state.fuelPricePresets.length > 0) {
    return false;
  }
  const now = new Date().toISOString();
  state.fuelPricePresets = DEFAULT_FUEL_PRICE_PRESETS.map((seed) => ({
    id: crypto.randomUUID(),
    name: seed.name,
    pricePerLiter: seed.pricePerLiter,
    sortOrder: seed.sortOrder,
    createdAt: now,
    updatedAt: now,
  }));
  return true;
}

function normalizeState(state: DatabaseState): boolean {
  let dirty = ensureDefaultCategories(state);
  if (ensureDefaultFuelPricePresets(state)) {
    dirty = true;
  }
  if (!Array.isArray(state.assets)) {
    state.assets = [];
    dirty = true;
  }
  if (!Array.isArray(state.vehicleServiceLogs)) {
    state.vehicleServiceLogs = [];
    dirty = true;
  }
  if (!Array.isArray(state.vehicleFuelLogs)) {
    state.vehicleFuelLogs = [];
    dirty = true;
  }
  if (!Array.isArray(state.fuelStations)) {
    let seeded: string[] = [];
    for (const log of state.vehicleFuelLogs) {
      seeded = addUniqueFuelStation(seeded, log.stationName || "");
    }
    state.fuelStations = seeded;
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
  return dirty;
}

function isLocalPgConnection(url: string): boolean {
  return /localhost|127\.0\.0\.1|sslmode=disable/i.test(url);
}

function getPgPool(): Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL tidak dikonfigurasi.");
  }

  if (!globalPg.__arsipkuPgPool || globalPg.__arsipkuPgUrl !== url) {
    globalPg.__arsipkuPgPool = new Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 10000,
      ssl: isLocalPgConnection(url) ? undefined : { rejectUnauthorized: false },
    });
    globalPg.__arsipkuPgUrl = url;
    globalPg.__arsipkuPgReadyUrl = undefined;
    globalPg.__arsipkuPgInitPromise = undefined;
  }
  return globalPg.__arsipkuPgPool;
}

async function ensurePgStateTable(pool: Pool): Promise<void> {
  const url = process.env.DATABASE_URL?.trim() || "";
  if (globalPg.__arsipkuPgReadyUrl === url) return;

  if (!globalPg.__arsipkuPgInitPromise) {
    globalPg.__arsipkuPgInitPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS arsipku_state (
          id TEXT PRIMARY KEY,
          state JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      const initial = createInitialState();
      await pool.query(
        `
        INSERT INTO arsipku_state (id, state)
        VALUES ('primary', $1::jsonb)
        ON CONFLICT (id) DO NOTHING;
      `,
        [JSON.stringify(initial)]
      );
      globalPg.__arsipkuPgReadyUrl = url;
    })().catch((err) => {
      globalPg.__arsipkuPgInitPromise = undefined;
      throw err;
    });
  }

  await globalPg.__arsipkuPgInitPromise;
}

function readLocalState(): DatabaseState {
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
  if (normalizeState(state)) {
    writeLocalState(state);
  }
  return state;
}

function writeLocalState(state: DatabaseState): void {
  const dataDir = getDataDir();
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = getDbFilePath();
  const tmpPath = `${dbPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmpPath, dbPath);
}

export async function readDatabase(): Promise<DatabaseState> {
  if (getDatabaseProvider() === "local") {
    return readLocalState();
  }

  const pool = getPgPool();
  await ensurePgStateTable(pool);
  const res = await pool.query<{ state: DatabaseState }>(
    "SELECT state FROM arsipku_state WHERE id = 'primary' LIMIT 1"
  );
  const state = res.rows[0]?.state ?? createInitialState();
  if (normalizeState(state)) {
    await pool.query(
      "UPDATE arsipku_state SET state = $1::jsonb, updated_at = NOW() WHERE id = 'primary'",
      [JSON.stringify(state)]
    );
  }
  return state;
}

export async function updateDatabase<T>(
  fn: (state: DatabaseState) => T | Promise<T>
): Promise<T> {
  if (getDatabaseProvider() === "local") {
    const state = readLocalState();
    const result = await fn(state);
    writeLocalState(state);
    return result;
  }

  const pool = getPgPool();
  await ensurePgStateTable(pool);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const res = await client.query<{ state: DatabaseState }>(
      "SELECT state FROM arsipku_state WHERE id = 'primary' FOR UPDATE"
    );
    const state = res.rows[0]?.state ?? createInitialState();
    normalizeState(state);
    const result = await fn(state);
    await client.query(
      "UPDATE arsipku_state SET state = $1::jsonb, updated_at = NOW() WHERE id = 'primary'",
      [JSON.stringify(state)]
    );
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export function sanitizeMember(member: FamilyMember): PublicFamilyMember {
  const { passwordHash: _passwordHash, ...rest } = member;
  return rest;
}
