// GENERATED FILE - DO NOT EDIT BY HAND.
// Built from backend/ by scripts/build-function.mjs (run `npm run build`).
// Committed because Vercel discovers /api functions from the source tree;
// the build regenerates every copy, so they can never go stale on deploy.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// backend/_lib.mjs
var lib_exports = {};
__export(lib_exports, {
  APPROVED_NASA_BACKGROUNDS: () => APPROVED_NASA_BACKGROUNDS,
  adminEmail: () => adminEmail,
  apiPath: () => apiPath,
  cleanImageUrl: () => cleanImageUrl,
  clearedSessionCookie: () => clearedSessionCookie,
  createSessionToken: () => createSessionToken,
  getAuthUser: () => getAuthUser,
  getLastDbError: () => getLastDbError,
  getPool: () => getPool,
  hashPassword: () => hashPassword,
  isDbConfigured: () => isDbConfigured,
  isNeonFallbackActive: () => isNeonFallbackActive,
  isSecureRequest: () => isSecureRequest,
  mapUser: () => mapUser,
  q: () => q,
  qWithFallback: () => qWithFallback,
  readJson: () => readJson,
  readSessionToken: () => readSessionToken,
  requireAdmin: () => requireAdmin,
  requireAuth: () => requireAuth,
  saveStore: () => saveStore,
  sendJson: () => sendJson,
  serverStore: () => serverStore,
  sessionCookie: () => sessionCookie,
  syncStoreFromCloud: () => syncStoreFromCloud,
  validEmail: () => validEmail,
  verifyPassword: () => verifyPassword
});
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
function isDbConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}
function isNeonFallbackActive() {
  return !isDbConfigured() || Date.now() < neonDownUntil;
}
function getLastDbError() {
  return lastDbError;
}
async function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL environment variable is not set");
    const mod = await import("pg");
    const PG = mod.default ?? mod;
    const needsSsl = connectionString.includes("neon.tech") || connectionString.includes("sslmode=require") || connectionString.includes("supabase") || connectionString.includes("ssl=true");
    pool = new PG.Pool({
      connectionString,
      max: 3,
      ssl: needsSsl ? { rejectUnauthorized: false } : void 0,
      connectionTimeoutMillis: 3500
    });
    pool.on("error", (err) => {
      console.warn("[db] Unexpected pool error on idle client:", err?.message || err);
    });
  }
  return pool;
}
function getCloudToken() {
  return process.env.GITHUB_CLOUD_TOKEN ? process.env.GITHUB_CLOUD_TOKEN.trim() : "";
}
function defaultStoreShape() {
  return {
    global_reciters: [],
    global_videos: [],
    backgrounds: [...APPROVED_NASA_BACKGROUNDS],
    deleted_background_ids: [],
    backgrounds_seeded_part_a_v2: true,
    backgrounds_version: 2,
    ambient_sounds: {},
    global_media: {},
    global_media_chunks: {},
    user_preferences: {},
    users: []
  };
}
function loadStore() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const data = JSON.parse(fs.readFileSync(STORE_FILE, "utf8"));
      if (data && typeof data === "object") {
        if (!data.global_media) data.global_media = {};
        if (!data.global_media_chunks) data.global_media_chunks = {};
        if (!data.user_preferences) data.user_preferences = {};
        if (!Array.isArray(data.users)) data.users = [];
        if (!Array.isArray(data.global_reciters)) data.global_reciters = [];
        if (!Array.isArray(data.global_videos)) data.global_videos = defaultStoreShape().global_videos;
        if (!Array.isArray(data.backgrounds)) data.backgrounds = [];
        if (!Array.isArray(data.deleted_background_ids)) data.deleted_background_ids = [];
        const deletedSet = new Set(data.deleted_background_ids);
        const existingIds = new Set(data.backgrounds.map((b) => b && b.id));
        for (const nb of APPROVED_NASA_BACKGROUNDS) {
          if (!existingIds.has(nb.id) && !deletedSet.has(nb.id)) {
            data.backgrounds.push({ ...nb });
          }
        }
        data.backgrounds_seeded_part_a_v2 = true;
        if (typeof data.backgrounds_version !== "number") data.backgrounds_version = 2;
        if (!data.ambient_sounds) data.ambient_sounds = {};
        return data;
      }
    }
  } catch {
  }
  return defaultStoreShape();
}
function mergeCloudIntoServerStore(remote) {
  if (!remote || typeof remote !== "object") return;
  if (Array.isArray(remote.users)) {
    const byEmail = /* @__PURE__ */ new Map();
    for (const u of serverStore.users || []) {
      if (u && u.email) byEmail.set(u.email.toLowerCase(), { ...byEmail.get(u.email.toLowerCase()), ...u });
    }
    for (const u of remote.users) {
      if (u && u.email) {
        const key = u.email.toLowerCase();
        const prev = byEmail.get(key);
        byEmail.set(key, prev ? { ...prev, ...u, password_hash: u.password_hash || prev.password_hash } : u);
      }
    }
    serverStore.users = Array.from(byEmail.values());
  }
  if (Array.isArray(remote.global_reciters)) {
    const byId = /* @__PURE__ */ new Map();
    for (const r of remote.global_reciters) {
      if (r && r.id) byId.set(r.id, r);
    }
    for (const r of serverStore.global_reciters || []) {
      if (r && r.id && !byId.has(r.id)) byId.set(r.id, r);
    }
    serverStore.global_reciters = Array.from(byId.values());
  }
  if (Array.isArray(remote.global_videos) && remote.global_videos.length > 0) {
    const byId = /* @__PURE__ */ new Map();
    for (const v of remote.global_videos) {
      if (v && v.id) byId.set(v.id, v);
    }
    for (const v of serverStore.global_videos || []) {
      if (v && v.id && !byId.has(v.id)) byId.set(v.id, v);
    }
    serverStore.global_videos = Array.from(byId.values());
  }
  if (Array.isArray(remote.deleted_background_ids)) {
    const delSet = /* @__PURE__ */ new Set([
      ...serverStore.deleted_background_ids || [],
      ...remote.deleted_background_ids
    ]);
    serverStore.deleted_background_ids = Array.from(delSet);
  }
  if (Array.isArray(remote.backgrounds)) {
    const remoteVer = Number(remote.backgrounds_version || 1);
    const localVer = Number(serverStore.backgrounds_version || 1);
    const deletedSet = new Set(serverStore.deleted_background_ids || []);
    const byId = /* @__PURE__ */ new Map();
    const primaryList = remoteVer >= localVer ? remote.backgrounds : serverStore.backgrounds || [];
    const secondaryList = remoteVer >= localVer ? serverStore.backgrounds || [] : remote.backgrounds;
    for (const b of primaryList) {
      if (b && b.id && !deletedSet.has(b.id)) byId.set(b.id, b);
    }
    for (const b of secondaryList) {
      if (b && b.id && !byId.has(b.id) && !deletedSet.has(b.id)) byId.set(b.id, b);
    }
    for (const nb of APPROVED_NASA_BACKGROUNDS) {
      if (!byId.has(nb.id) && !deletedSet.has(nb.id)) {
        byId.set(nb.id, { ...nb });
      }
    }
    serverStore.backgrounds = Array.from(byId.values());
    serverStore.backgrounds_version = Math.max(remoteVer, localVer);
  }
  if (remote.ambient_sounds && typeof remote.ambient_sounds === "object") {
    serverStore.ambient_sounds = {
      ...serverStore.ambient_sounds,
      ...remote.ambient_sounds
    };
  }
  if (remote.user_preferences && typeof remote.user_preferences === "object") {
    serverStore.user_preferences = {
      ...remote.user_preferences,
      ...serverStore.user_preferences
    };
  }
}
async function syncStoreFromCloud(force = false) {
  const now = Date.now();
  if (!force && now - lastCloudSyncAt < 1500) return;
  lastCloudSyncAt = now;
  try {
    const res = await fetch(
      `https://api.github.com/repos/${CLOUD_REPO}/contents/store.json?ref=${CLOUD_BRANCH}`,
      {
        headers: {
          Authorization: `token ${getCloudToken()}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "nooraya-cloud-store"
        }
      }
    );
    if (!res.ok) return;
    const json = await res.json();
    if (json && json.sha) cloudStoreSha = json.sha;
    if (json && json.content) {
      const decoded = JSON.parse(Buffer.from(json.content, "base64").toString("utf8"));
      mergeCloudIntoServerStore(decoded);
      try {
        fs.writeFileSync(STORE_FILE, JSON.stringify(serverStore, null, 2), "utf8");
      } catch {
      }
    }
  } catch (err) {
  }
}
async function persistStoreToCloud() {
  try {
    const snapshot = {
      users: serverStore.users || [],
      global_reciters: serverStore.global_reciters || [],
      global_videos: serverStore.global_videos || [],
      backgrounds: serverStore.backgrounds || [],
      backgrounds_version: serverStore.backgrounds_version || 1,
      ambient_sounds: serverStore.ambient_sounds || {},
      user_preferences: serverStore.user_preferences || {},
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const contentB64 = Buffer.from(JSON.stringify(snapshot, null, 2), "utf8").toString("base64");
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!cloudStoreSha || attempt > 0) {
        const getRes = await fetch(
          `https://api.github.com/repos/${CLOUD_REPO}/contents/store.json?ref=${CLOUD_BRANCH}`,
          {
            headers: {
              Authorization: `token ${getCloudToken()}`,
              Accept: "application/vnd.github+json",
              "User-Agent": "nooraya-cloud-store"
            }
          }
        );
        if (getRes.ok) {
          const getJson = await getRes.json();
          cloudStoreSha = getJson.sha;
          if (attempt > 0 && getJson.content) {
            try {
              const remoteData = JSON.parse(Buffer.from(getJson.content, "base64").toString("utf8"));
              mergeCloudIntoServerStore(remoteData);
            } catch {
            }
          }
        }
      }
      const putRes = await fetch(
        `https://api.github.com/repos/${CLOUD_REPO}/contents/store.json`,
        {
          method: "PUT",
          headers: {
            Authorization: `token ${getCloudToken()}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
            "User-Agent": "nooraya-cloud-store"
          },
          body: JSON.stringify({
            message: "Sync Nooraya cloud store",
            content: contentB64,
            branch: CLOUD_BRANCH,
            ...cloudStoreSha ? { sha: cloudStoreSha } : {}
          })
        }
      );
      if (putRes.ok) {
        const putJson = await putRes.json();
        if (putJson?.content?.sha) cloudStoreSha = putJson.content.sha;
        lastCloudSyncAt = Date.now();
        return;
      }
      if (putRes.status === 409) {
        cloudStoreSha = null;
        continue;
      }
      break;
    }
  } catch (err) {
  }
}
async function saveMediaToCloud(id, mediaObj) {
  if (!id || !mediaObj) return;
  try {
    const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, "_");
    const pathUrl = `https://api.github.com/repos/${CLOUD_REPO}/contents/media/${safeId}.json`;
    let existingSha = null;
    try {
      const checkRes = await fetch(`${pathUrl}?ref=${CLOUD_BRANCH}`, {
        headers: {
          Authorization: `token ${getCloudToken()}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "nooraya-cloud-store"
        }
      });
      if (checkRes.ok) {
        const checkJson = await checkRes.json();
        existingSha = checkJson.sha;
      }
    } catch {
    }
    const contentB64 = Buffer.from(JSON.stringify(mediaObj), "utf8").toString("base64");
    await fetch(pathUrl, {
      method: "PUT",
      headers: {
        Authorization: `token ${getCloudToken()}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "nooraya-cloud-store"
      },
      body: JSON.stringify({
        message: `Store media ${safeId}`,
        content: contentB64,
        branch: CLOUD_BRANCH,
        ...existingSha ? { sha: existingSha } : {}
      })
    });
  } catch {
  }
}
async function loadMediaFromCloud(id) {
  if (!id) return null;
  try {
    const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, "_");
    const res = await fetch(
      `https://api.github.com/repos/${CLOUD_REPO}/contents/media/${safeId}.json?ref=${CLOUD_BRANCH}`,
      {
        headers: {
          Authorization: `token ${getCloudToken()}`,
          Accept: "application/vnd.github.raw+json",
          "User-Agent": "nooraya-cloud-store"
        }
      }
    );
    if (!res.ok) return null;
    const mediaObj = await res.json();
    if (mediaObj && mediaObj.data_url) {
      if (!serverStore.global_media) serverStore.global_media = {};
      serverStore.global_media[id] = mediaObj;
      return mediaObj;
    }
  } catch {
  }
  return null;
}
async function saveStore() {
  try {
    fs.writeFileSync(STORE_FILE, JSON.stringify(serverStore, null, 2), "utf8");
  } catch (err) {
  }
  await persistStoreToCloud();
}
async function ensureDbInitialized(p) {
  if (dbInitialized) return;
  await p.query("SELECT 1");
  const statements = [
    `CREATE TABLE IF NOT EXISTS users (
      uid           TEXT PRIMARY KEY,
      email         TEXT UNIQUE NOT NULL,
      password_hash TEXT,
      display_name  TEXT,
      photo_url     TEXT,
      role          TEXT NOT NULL DEFAULT 'user',
      created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_login_at TIMESTAMPTZ
    )`,
    `CREATE TABLE IF NOT EXISTS user_preferences (
      user_uid                   TEXT PRIMARY KEY,
      theme                      TEXT NOT NULL DEFAULT 'midnight-scholar',
      active_background_video_id TEXT,
      ambient_video_mapping      JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS custom_reciters (
      id         TEXT PRIMARY KEY,
      user_uid   TEXT NOT NULL,
      name       TEXT NOT NULL,
      style      TEXT,
      server_url TEXT,
      image_url  TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `ALTER TABLE custom_reciters ALTER COLUMN server_url DROP NOT NULL`,
    `ALTER TABLE custom_reciters ADD COLUMN IF NOT EXISTS image_url TEXT`,
    `CREATE TABLE IF NOT EXISTS global_reciters (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      name_arabic TEXT,
      style       TEXT,
      category    TEXT,
      bio         TEXT,
      server_url  TEXT,
      image_url   TEXT,
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `ALTER TABLE global_reciters ALTER COLUMN server_url DROP NOT NULL`,
    `ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS name_arabic TEXT`,
    `ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS category TEXT`,
    `ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS bio TEXT`,
    `ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS image_url TEXT`,
    `CREATE TABLE IF NOT EXISTS global_background_videos (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      video_url   TEXT NOT NULL,
      description TEXT,
      is_default  BOOLEAN NOT NULL DEFAULT false,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS ambient_sounds (
      id         TEXT PRIMARY KEY,
      name       TEXT,
      video_url  TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS global_media (
      id         TEXT PRIMARY KEY,
      kind       TEXT NOT NULL,
      mime_type  TEXT NOT NULL,
      data_url   TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`,
    `CREATE TABLE IF NOT EXISTS global_media_chunks (
      upload_id   TEXT NOT NULL,
      chunk_index INT NOT NULL,
      chunk_data  TEXT NOT NULL,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (upload_id, chunk_index)
    )`,
    `INSERT INTO users (uid, email, display_name, role)
     VALUES ('usr_admin_ibrahim', 'ibrahimfaruqolamilekan4@gmail.com', 'Ibrahim Faruq (Admin)', 'admin')
     ON CONFLICT (email) DO UPDATE SET role = 'admin'`
  ];
  for (const stmt of statements) {
    try {
      await p.query(stmt);
    } catch (err) {
    }
  }
  dbInitialized = true;
}
async function q(text, params = []) {
  if (isDbConfigured() && Date.now() >= neonDownUntil) {
    try {
      const p = await getPool();
      await ensureDbInitialized(p);
      return await p.query(text, params);
    } catch (dbErr) {
      lastDbError = dbErr?.message || String(dbErr);
      neonDownUntil = Date.now() + 18e4;
      console.warn("[db] Query execution failed, switching to cloud store fallback:", lastDbError);
    }
  }
  await syncStoreFromCloud();
  const qStr = String(text || "").trim();
  if (qStr.includes("FROM users") || qStr.includes("UPDATE users") || qStr.includes("INSERT INTO users") || qStr.includes("DELETE FROM users")) {
    if (qStr.startsWith("SELECT uid, email") && params[0]) {
      const target = String(params[0]).toLowerCase();
      const u = serverStore.users.find((x) => x.email && x.email.toLowerCase() === target || x.uid === params[0]);
      return { rows: u ? [u] : [] };
    }
    if (qStr.startsWith('SELECT uid AS "userId"') || qStr.includes("ORDER BY created_at")) {
      const rows = serverStore.users.map((u) => ({
        userId: u.uid,
        email: u.email,
        displayName: u.display_name,
        photoURL: u.photo_url,
        role: u.role,
        createdAt: u.created_at,
        lastLoginAt: u.last_login_at
      }));
      return { rows };
    }
    if (qStr.startsWith("UPDATE users SET role = $1 WHERE uid = $2")) {
      const u = serverStore.users.find((x) => x.uid === params[1] || x.email === params[1]);
      if (u) {
        u.role = params[0];
        await saveStore();
      }
      return { rowCount: u ? 1 : 0, rows: [] };
    }
    if (qStr.startsWith("DELETE FROM users WHERE uid = $1")) {
      const before = serverStore.users.length;
      serverStore.users = serverStore.users.filter((x) => x.uid !== params[0]);
      if (serverStore.users.length !== before) {
        await saveStore();
      }
      return { rowCount: before - serverStore.users.length, rows: [] };
    }
    if (qStr.includes("UPDATE users SET")) {
      const lookup = params[params.length - 1];
      const u = serverStore.users.find((x) => x.uid === lookup || x.email && x.email.toLowerCase() === String(lookup).toLowerCase());
      if (u) {
        if (qStr.includes("password_hash") && params[0]) u.password_hash = params[0];
        if (qStr.includes("display_name") && params[1]) u.display_name = params[1];
        u.last_login_at = (/* @__PURE__ */ new Date()).toISOString();
        await saveStore();
      }
      return { rowCount: u ? 1 : 0, rows: [] };
    }
    if (qStr.startsWith("INSERT INTO users")) {
      const [uid, email, passHash, dispName, role] = params;
      const cleanEmail = String(email || "").trim().toLowerCase();
      const existingIdx = serverStore.users.findIndex((x) => x.email && x.email.toLowerCase() === cleanEmail || x.uid === uid);
      const newUser = {
        uid: uid || `usr_${Date.now()}`,
        email: cleanEmail,
        password_hash: passHash || (existingIdx >= 0 ? serverStore.users[existingIdx].password_hash : null),
        display_name: dispName || (existingIdx >= 0 ? serverStore.users[existingIdx].display_name : cleanEmail.split("@")[0]),
        photo_url: existingIdx >= 0 ? serverStore.users[existingIdx].photo_url : null,
        role: role || (cleanEmail === "ibrahimfaruqolamilekan4@gmail.com" ? "admin" : "user"),
        created_at: existingIdx >= 0 ? serverStore.users[existingIdx].created_at : (/* @__PURE__ */ new Date()).toISOString(),
        last_login_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (existingIdx >= 0) {
        serverStore.users[existingIdx] = newUser;
      } else {
        serverStore.users.unshift(newUser);
      }
      await saveStore();
      return { rowCount: 1, rows: [newUser] };
    }
    return { rows: serverStore.users };
  }
  if (qStr.includes("global_reciters") || qStr.includes("custom_reciters")) {
    if (qStr.startsWith("SELECT")) {
      return { rows: serverStore.global_reciters };
    }
    if (qStr.includes("INSERT INTO global_reciters") || qStr.includes("INSERT INTO custom_reciters")) {
      const id = params[0];
      const existingIdx = serverStore.global_reciters.findIndex((r) => r.id === id);
      const prev = existingIdx >= 0 ? serverStore.global_reciters[existingIdx] : null;
      let name = "";
      let serverUrl = "";
      let imageUrl = null;
      let nameArabic = null;
      let category = null;
      let bio = null;
      if (qStr.includes("INSERT INTO custom_reciters")) {
        name = typeof params[2] === "string" ? params[2].trim() : id;
        serverUrl = typeof params[4] === "string" ? params[4].trim() : "";
        imageUrl = params[5] !== void 0 ? params[5] : null;
      } else if (params.length >= 7) {
        name = typeof params[1] === "string" ? params[1].trim() : "";
        serverUrl = typeof params[2] === "string" ? params[2].trim() : "";
        imageUrl = params[3] !== void 0 ? params[3] : null;
        nameArabic = params[4] !== void 0 ? params[4] : null;
        category = params[5] !== void 0 ? params[5] : null;
        bio = params[6] !== void 0 ? params[6] : null;
      } else {
        name = typeof params[1] === "string" ? params[1].trim() : "";
        serverUrl = typeof params[2] === "string" ? params[2].trim() : "";
        imageUrl = params[3] !== void 0 ? params[3] : null;
      }
      const reciterRow = {
        id,
        name: name || prev?.name || id,
        name_arabic: nameArabic !== null && nameArabic !== void 0 ? nameArabic : prev?.name_arabic || null,
        style: prev?.style || "Custom Global",
        category: category !== null && category !== void 0 ? category : prev?.category || null,
        bio: bio !== null && bio !== void 0 ? bio : prev?.bio || null,
        server_url: serverUrl || prev?.server_url || "",
        image_url: imageUrl !== null && imageUrl !== void 0 ? imageUrl : prev?.image_url || null
      };
      if (existingIdx >= 0) {
        serverStore.global_reciters[existingIdx] = reciterRow;
      } else {
        serverStore.global_reciters.push(reciterRow);
      }
      await saveStore();
      return { rowCount: 1, rows: [reciterRow] };
    }
    if (qStr.includes("DELETE FROM global_reciters") || qStr.includes("DELETE FROM custom_reciters")) {
      const targetId = params[0];
      serverStore.global_reciters = serverStore.global_reciters.filter((r) => r.id !== targetId);
      await saveStore();
      return { rowCount: 1, rows: [] };
    }
  }
  if (qStr.includes("global_background_videos")) {
    if (qStr.startsWith("SELECT")) {
      return { rows: serverStore.global_videos };
    }
    if (qStr.includes("INSERT INTO global_background_videos")) {
      const [id, name, videoUrl, description, isDefault] = params;
      const vidRow = {
        id,
        name,
        video_url: videoUrl,
        description: description || null,
        is_default: Boolean(isDefault),
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      const existingIdx = serverStore.global_videos.findIndex((v) => v.id === id || v.video_url === videoUrl);
      if (existingIdx >= 0) {
        serverStore.global_videos[existingIdx] = { ...serverStore.global_videos[existingIdx], ...vidRow };
      } else {
        serverStore.global_videos.unshift(vidRow);
      }
      await saveStore();
      return { rowCount: 1, rows: [vidRow] };
    }
    if (qStr.includes("UPDATE global_background_videos SET is_default = false")) {
      serverStore.global_videos.forEach((v) => {
        v.is_default = false;
      });
      await saveStore();
      return { rowCount: serverStore.global_videos.length, rows: [] };
    }
    if (qStr.includes("UPDATE global_background_videos SET is_default = (id = $1)")) {
      const targetId = params[0];
      serverStore.global_videos.forEach((v) => {
        v.is_default = v.id === targetId || v.video_url === targetId;
      });
      await saveStore();
      return { rowCount: 1, rows: [] };
    }
    if (qStr.includes("DELETE FROM global_background_videos WHERE id = $1")) {
      const targetId = params[0];
      serverStore.global_videos = serverStore.global_videos.filter((v) => v.id !== targetId);
      await saveStore();
      return { rowCount: 1, rows: [] };
    }
  }
  if (qStr.includes("backgrounds_meta")) {
    if (!serverStore.backgrounds_version) serverStore.backgrounds_version = 1;
    if (qStr.startsWith("SELECT")) {
      return {
        rows: [
          {
            id: 1,
            version: Number(serverStore.backgrounds_version || 1),
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }
        ]
      };
    }
    if (qStr.includes("UPDATE backgrounds_meta") || qStr.includes("INSERT INTO backgrounds_meta")) {
      if (qStr.includes("version = backgrounds_meta.version + 1") || qStr.includes("version = version + 1")) {
        serverStore.backgrounds_version = Number(serverStore.backgrounds_version || 1) + 1;
        await saveStore();
      }
      return {
        rowCount: 1,
        rows: [
          {
            id: 1,
            version: Number(serverStore.backgrounds_version || 1),
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }
        ]
      };
    }
    return { rows: [] };
  }
  if (qStr.includes("FROM backgrounds") || qStr.includes("INTO backgrounds") || qStr.includes("UPDATE backgrounds") || qStr.includes("TABLE IF NOT EXISTS backgrounds") || qStr.includes("ALTER TABLE backgrounds") || qStr.includes("ON backgrounds")) {
    if (!Array.isArray(serverStore.backgrounds)) serverStore.backgrounds = [];
    if (qStr.startsWith("CREATE ") || qStr.startsWith("ALTER ")) {
      return { rows: [] };
    }
    if (qStr.startsWith("SELECT")) {
      if (qStr.includes("WHERE id = $1") && params[0]) {
        const found = serverStore.backgrounds.filter((b) => b.id === params[0]);
        return { rows: found };
      }
      let list = [...serverStore.backgrounds];
      if (qStr.includes("WHERE is_active = true")) {
        list = list.filter((b) => b.is_active === true);
      }
      list.sort((a, b) => {
        const sa = Number(a.sort_order ?? 0);
        const sb = Number(b.sort_order ?? 0);
        if (sa !== sb) return sa - sb;
        return String(b.created_at || "").localeCompare(String(a.created_at || ""));
      });
      return { rows: list };
    }
    if (qStr.startsWith("INSERT INTO backgrounds")) {
      const [
        id,
        name_en,
        name_ar,
        category,
        video_url,
        video_url_720p,
        video_url_480p,
        poster_url,
        size_bytes,
        duration_seconds,
        renditionsRaw,
        storagePathsRaw,
        attribution,
        sort_order,
        is_active,
        is_draft,
        is_premium,
        source_url,
        creator,
        license_name,
        license_url,
        date_checked,
        attribution_required
      ] = params;
      let renditions = [];
      let storage_paths = [];
      try {
        renditions = typeof renditionsRaw === "string" ? JSON.parse(renditionsRaw) : renditionsRaw || [];
      } catch {
      }
      try {
        storage_paths = typeof storagePathsRaw === "string" ? JSON.parse(storagePathsRaw) : storagePathsRaw || [];
      } catch {
      }
      const existingIdx = serverStore.backgrounds.findIndex((b) => b.id === id);
      const prev = existingIdx >= 0 ? serverStore.backgrounds[existingIdx] : null;
      const row = {
        id,
        name_en,
        name_ar: name_ar ?? prev?.name_ar ?? null,
        category: category || prev?.category || "nature",
        video_url: video_url || prev?.video_url || "",
        video_url_720p: video_url_720p || video_url || prev?.video_url_720p || null,
        video_url_480p: video_url_480p ?? prev?.video_url_480p ?? null,
        poster_url: poster_url ?? prev?.poster_url ?? null,
        size_bytes: Number(size_bytes ?? prev?.size_bytes ?? 0),
        duration_seconds: Number(duration_seconds ?? prev?.duration_seconds ?? 0),
        renditions: Array.isArray(renditions) ? renditions : prev?.renditions || [],
        storage_paths: Array.isArray(storage_paths) ? storage_paths : prev?.storage_paths || [],
        attribution: attribution ?? prev?.attribution ?? null,
        source_url: source_url ?? prev?.source_url ?? null,
        creator: creator ?? prev?.creator ?? null,
        license_name: license_name ?? prev?.license_name ?? null,
        license_url: license_url ?? prev?.license_url ?? null,
        date_checked: date_checked ?? prev?.date_checked ?? null,
        attribution_required: Boolean(attribution_required ?? prev?.attribution_required ?? false),
        sort_order: Number(sort_order ?? prev?.sort_order ?? 0),
        is_active: is_active !== void 0 ? Boolean(is_active) : true,
        is_draft: is_draft !== void 0 ? Boolean(is_draft) : false,
        is_premium: Boolean(is_premium ?? prev?.is_premium ?? false),
        created_at: prev?.created_at || (/* @__PURE__ */ new Date()).toISOString()
      };
      if (existingIdx >= 0) {
        serverStore.backgrounds[existingIdx] = row;
      } else {
        serverStore.backgrounds.unshift(row);
      }
      if (Array.isArray(serverStore.deleted_background_ids)) {
        serverStore.deleted_background_ids = serverStore.deleted_background_ids.filter((d) => d !== id);
      }
      serverStore.backgrounds_version = Number(serverStore.backgrounds_version || 1) + 1;
      await saveStore();
      return { rowCount: 1, rows: [row] };
    }
    if (qStr.startsWith("UPDATE backgrounds")) {
      const id = params[0];
      const idx = serverStore.backgrounds.findIndex((b) => b.id === id);
      if (idx >= 0) {
        const cur = serverStore.backgrounds[idx];
        const [
          ,
          name_en,
          name_ar,
          category,
          video_url,
          video_url_720p,
          video_url_480p,
          poster_url,
          size_bytes,
          duration_seconds,
          renditionsRaw,
          storagePathsRaw,
          attribution,
          sort_order,
          is_active,
          is_draft,
          is_premium,
          source_url,
          creator,
          license_name,
          license_url,
          date_checked,
          attribution_required
        ] = params;
        let renditions = cur.renditions;
        let storage_paths = cur.storage_paths;
        if (renditionsRaw !== null && renditionsRaw !== void 0) {
          try {
            renditions = typeof renditionsRaw === "string" ? JSON.parse(renditionsRaw) : renditionsRaw;
          } catch {
          }
        }
        if (storagePathsRaw !== null && storagePathsRaw !== void 0) {
          try {
            storage_paths = typeof storagePathsRaw === "string" ? JSON.parse(storagePathsRaw) : storagePathsRaw;
          } catch {
          }
        }
        serverStore.backgrounds[idx] = {
          ...cur,
          name_en: name_en ?? cur.name_en,
          name_ar: name_ar !== void 0 ? name_ar : cur.name_ar,
          category: category ?? cur.category,
          video_url: video_url ?? cur.video_url,
          video_url_720p: video_url_720p ?? cur.video_url_720p,
          video_url_480p: video_url_480p !== void 0 ? video_url_480p : cur.video_url_480p,
          poster_url: poster_url !== void 0 ? poster_url : cur.poster_url,
          size_bytes: size_bytes !== void 0 && size_bytes !== null ? Number(size_bytes) : cur.size_bytes,
          duration_seconds: duration_seconds !== void 0 && duration_seconds !== null ? Number(duration_seconds) : cur.duration_seconds,
          renditions,
          storage_paths,
          attribution: attribution !== void 0 ? attribution : cur.attribution,
          source_url: source_url !== void 0 ? source_url : cur.source_url,
          creator: creator !== void 0 ? creator : cur.creator,
          license_name: license_name !== void 0 ? license_name : cur.license_name,
          license_url: license_url !== void 0 ? license_url : cur.license_url,
          date_checked: date_checked !== void 0 ? date_checked : cur.date_checked,
          attribution_required: attribution_required !== void 0 && attribution_required !== null ? Boolean(attribution_required) : cur.attribution_required,
          sort_order: sort_order !== void 0 && sort_order !== null ? Number(sort_order) : cur.sort_order,
          is_active: is_active !== void 0 && is_active !== null ? Boolean(is_active) : cur.is_active,
          is_draft: is_draft !== void 0 && is_draft !== null ? Boolean(is_draft) : cur.is_draft,
          is_premium: is_premium !== void 0 && is_premium !== null ? Boolean(is_premium) : cur.is_premium
        };
        serverStore.backgrounds_version = Number(serverStore.backgrounds_version || 1) + 1;
        await saveStore();
        return { rowCount: 1, rows: [serverStore.backgrounds[idx]] };
      }
      return { rowCount: 0, rows: [] };
    }
    if (qStr.startsWith("DELETE FROM backgrounds")) {
      const id = params[0];
      const before = serverStore.backgrounds.length;
      serverStore.backgrounds = serverStore.backgrounds.filter((b) => b.id !== id);
      if (!Array.isArray(serverStore.deleted_background_ids)) {
        serverStore.deleted_background_ids = [];
      }
      if (id && !serverStore.deleted_background_ids.includes(id)) {
        serverStore.deleted_background_ids.push(id);
      }
      if (serverStore.backgrounds.length !== before) {
        serverStore.backgrounds_version = Number(serverStore.backgrounds_version || 1) + 1;
        await saveStore();
      }
      return { rowCount: before - serverStore.backgrounds.length, rows: [] };
    }
  }
  if (qStr.includes("ambient_sounds")) {
    if (qStr.startsWith("SELECT")) {
      const rows = Object.entries(serverStore.ambient_sounds).map(([k, v]) => ({
        id: k,
        video_url: v
      }));
      return { rows };
    }
    if (qStr.includes("INSERT INTO ambient_sounds")) {
      const [id, url] = params;
      serverStore.ambient_sounds[id] = url;
      await saveStore();
      return { rowCount: 1, rows: [] };
    }
  }
  if (qStr.includes("global_media_chunks")) {
    if (!serverStore.global_media_chunks) serverStore.global_media_chunks = {};
    if (qStr.startsWith("INSERT INTO global_media_chunks")) {
      const [uploadId, chunkIndex, chunkData] = params;
      if (!serverStore.global_media_chunks[uploadId]) {
        serverStore.global_media_chunks[uploadId] = {};
      }
      serverStore.global_media_chunks[uploadId][Number(chunkIndex)] = String(chunkData || "");
      return { rowCount: 1, rows: [] };
    }
    if (qStr.startsWith("SELECT") && params[0]) {
      const uploadId = params[0];
      const map = serverStore.global_media_chunks[uploadId] || {};
      const rows = Object.keys(map).map((k) => ({ chunk_index: Number(k), chunk_data: map[k] })).sort((a, b) => a.chunk_index - b.chunk_index);
      return { rows };
    }
    if (qStr.startsWith("DELETE FROM global_media_chunks") && params[0]) {
      delete serverStore.global_media_chunks[params[0]];
      return { rowCount: 1, rows: [] };
    }
    return { rows: [] };
  }
  if (qStr.includes("global_media")) {
    if (!serverStore.global_media) serverStore.global_media = {};
    if (qStr.startsWith("INSERT INTO global_media")) {
      const [id, kind, mimeType, dataUrl] = params;
      serverStore.global_media[id] = {
        id,
        kind,
        mime_type: mimeType,
        data_url: dataUrl,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      await saveMediaToCloud(id, serverStore.global_media[id]);
      return { rowCount: 1, rows: [serverStore.global_media[id]] };
    }
    if (qStr.startsWith("SELECT") && params[0]) {
      const mediaId = params[0];
      let item = serverStore.global_media[mediaId];
      if (!item) {
        item = await loadMediaFromCloud(mediaId);
      }
      return { rows: item ? [item] : [] };
    }
    return { rows: [] };
  }
  if (qStr.includes("user_preferences")) {
    if (!serverStore.user_preferences) serverStore.user_preferences = {};
    const uid = params[0] || "default";
    if (qStr.startsWith("INSERT INTO user_preferences (user_uid, theme")) {
      const [, theme, activeVideoId, mappingVal] = params;
      let mapping = {};
      try {
        mapping = typeof mappingVal === "string" ? JSON.parse(mappingVal) : mappingVal || {};
      } catch {
      }
      serverStore.user_preferences[uid] = {
        user_uid: uid,
        theme: theme || "midnight-scholar",
        active_background_video_id: activeVideoId || null,
        ambient_video_mapping: mapping,
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
      await saveStore();
      return {
        rowCount: 1,
        rows: [{
          theme: serverStore.user_preferences[uid].theme,
          active_background_video_id: serverStore.user_preferences[uid].active_background_video_id,
          ambient_video_mapping: serverStore.user_preferences[uid].ambient_video_mapping
        }]
      };
    }
    if (!serverStore.user_preferences[uid]) {
      serverStore.user_preferences[uid] = {
        user_uid: uid,
        theme: "midnight-scholar",
        active_background_video_id: null,
        ambient_video_mapping: {},
        updated_at: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    const row = serverStore.user_preferences[uid];
    return {
      rowCount: 1,
      rows: [{
        theme: row.theme || "midnight-scholar",
        active_background_video_id: row.active_background_video_id ?? null,
        ambient_video_mapping: row.ambient_video_mapping ?? {}
      }]
    };
  }
  return { rows: [] };
}
function mapUser(row) {
  const isExpired = row.premium_expires_at && new Date(row.premium_expires_at).getTime() < Date.now();
  const isPremium = Boolean((row.is_premium || row.role === "admin" || row.subscription_plan === "lifetime") && !isExpired);
  return {
    uid: row.uid,
    email: row.email,
    displayName: row.display_name ?? row.displayName ?? null,
    photoURL: row.photo_url ?? row.photoURL ?? null,
    role: row.role,
    is_premium: isPremium,
    subscription_plan: row.subscription_plan ?? (row.role === "admin" ? "lifetime" : "free"),
    flw_transaction_id: row.flw_transaction_id ?? null,
    premium_expires_at: row.premium_expires_at ?? null
  };
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}
function getSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) return "nooraya-local-secret-for-session-signing";
  return secret;
}
function sign(data) {
  return crypto.createHmac("sha256", getSecret()).update(data).digest("base64url");
}
function createSessionToken(userOrUid) {
  const payload = typeof userOrUid === "object" && userOrUid !== null ? {
    uid: userOrUid.uid,
    email: userOrUid.email || null,
    displayName: userOrUid.displayName || userOrUid.display_name || null,
    role: userOrUid.role || "user",
    exp: Date.now() + SESSION_DAYS * 24 * 3600 * 1e3
  } : {
    uid: String(userOrUid),
    exp: Date.now() + SESSION_DAYS * 24 * 3600 * 1e3
  };
  const data = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url") + "." + Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}
function readSessionToken(req) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie || "";
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join("="));
  }
  return null;
}
function verifySessionTokenPayload(token) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const data = `${parts[0]}.${parts[1]}`;
  const expected = sign(data);
  const a = Buffer.from(expected);
  const b = Buffer.from(parts[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof payload.uid !== "string" || typeof payload.exp !== "number") return null;
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
async function getAuthUser(req) {
  const token = readSessionToken(req);
  if (token) {
    const payload = verifySessionTokenPayload(token);
    if (payload && payload.uid) {
      try {
        const { rows } = await q(
          "SELECT uid, email, password_hash, display_name, photo_url, role FROM users WHERE uid = $1",
          [payload.uid]
        );
        if (rows[0]) return mapUser(rows[0]);
      } catch {
      }
      if (payload.email) {
        try {
          const { rows } = await q(
            "SELECT uid, email, password_hash, display_name, photo_url, role FROM users WHERE email = $1",
            [payload.email]
          );
          if (rows[0]) return mapUser(rows[0]);
          const restoredRole = payload.email.toLowerCase() === adminEmail() ? "admin" : payload.role || "user";
          const restoredName = payload.displayName || payload.email.split("@")[0];
          await q(
            "INSERT INTO users (uid, email, password_hash, display_name, role, last_login_at) VALUES ($1, $2, $3, $4, $5, now())",
            [payload.uid, payload.email.toLowerCase(), null, restoredName, restoredRole]
          );
          return {
            uid: payload.uid,
            email: payload.email.toLowerCase(),
            displayName: restoredName,
            photoURL: null,
            role: restoredRole
          };
        } catch {
        }
      }
      if (serverStore.users) {
        const matching = serverStore.users.find((u) => u.uid === payload.uid);
        if (matching) return mapUser(matching);
      }
      return null;
    }
  }
  return null;
}
function sessionCookie(token, secure) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 24 * 3600}${secure ? "; Secure" : ""}`;
}
function clearedSessionCookie(secure) {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}
function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}
function readJson(req) {
  const pre = req.body;
  if (pre && typeof pre === "object" && Object.keys(pre).length > 0) return Promise.resolve(pre);
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1e6) {
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}
function apiPath(req) {
  const url = (req.url || "").split("?")[0];
  return url.replace(/^\/api\/?/, "").split("/").filter(Boolean);
}
function isSecureRequest(req) {
  const proto = req.headers["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim() === "https") return true;
  return req.encrypted === true;
}
async function requireAuth(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    sendJson(res, 401, { error: "Not signed in" });
    return null;
  }
  return user;
}
async function requireAdmin(req, res) {
  const user = await getAuthUser(req);
  if (!user) {
    sendJson(res, 401, { error: "Authentication required" });
    return null;
  }
  const isAdm = user.role === "admin" || user.email && user.email.toLowerCase() === adminEmail();
  if (!isAdm) {
    sendJson(res, 403, { error: "Admin access required" });
    return null;
  }
  return user;
}
function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 255;
}
function adminEmail() {
  return (process.env.ADMIN_EMAIL || "ibrahimfaruqolamilekan4@gmail.com").toLowerCase();
}
function cleanImageUrl(value) {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url) return null;
  if (url.startsWith("data:image/")) {
    return url.length <= 5e6 ? url : null;
  }
  if (url.startsWith("/")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
async function qWithFallback(queries) {
  if (isDbConfigured() && Date.now() >= neonDownUntil) {
    try {
      const p = await getPool();
      await ensureDbInitialized(p);
      let lastDbErr;
      for (const { text, params = [] } of queries) {
        try {
          return await p.query(text, params);
        } catch (err) {
          lastDbErr = err;
          continue;
        }
      }
      lastDbError = lastDbErr?.message || String(lastDbErr);
      neonDownUntil = Date.now() + 18e4;
      console.warn("[db] qWithFallback exhausted DB candidates, using cloud store:", lastDbError);
    } catch (poolErr) {
      lastDbError = poolErr?.message || String(poolErr);
      neonDownUntil = Date.now() + 18e4;
      console.warn("[db] Pool error in qWithFallback:", lastDbError);
    }
  }
  const first = queries[0];
  return await q(first.text, first.params || []);
}
var SESSION_COOKIE, SESSION_DAYS, pool, neonDownUntil, lastDbError, STORE_FILE, CLOUD_REPO, CLOUD_BRANCH, APPROVED_NASA_BACKGROUNDS, serverStore, lastCloudSyncAt, cloudStoreSha, dbInitialized;
var init_lib = __esm({
  "backend/_lib.mjs"() {
    SESSION_COOKIE = "noor_session";
    SESSION_DAYS = 30;
    neonDownUntil = 0;
    lastDbError = null;
    STORE_FILE = process.env.VERCEL ? "/tmp/.server_store.json" : path.resolve(process.cwd(), ".server_store.json");
    CLOUD_REPO = "ibrahimfaruqolamilekan4-boop/quran-audio-player";
    CLOUD_BRANCH = "nooraya-cloud-store";
    APPROVED_NASA_BACKGROUNDS = [
      {
        id: "pixabay-golden-shore-waves",
        name_en: "Golden Shore & Foaming Ocean Wave (Pixabay)",
        name_ar: null,
        category: "ocean waves",
        video_url: "/videos/pixabay-golden-shore-waves-720p.mp4",
        video_url_720p: "/videos/pixabay-golden-shore-waves-720p.mp4",
        video_url_480p: "/videos/pixabay-golden-shore-waves-480p.mp4",
        poster_url: "/videos/pixabay-golden-shore-waves-poster.jpg",
        size_bytes: 2898944,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pixabay-golden-shore-waves-720p.mp4", size_bytes: 2898944 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pixabay-golden-shore-waves-480p.mp4", size_bytes: 1112064 }
        ],
        storage_paths: [],
        attribution: "Pixabay Community Aerial Nature (Pixabay Content License)",
        source_url: "https://pixabay.com/videos/waves-sea-ocean-beach-sand-shore-186115/",
        creator: "Pixabay Community Aerial",
        license_name: "Pixabay Content License (Commercial App Use Allowed)",
        license_url: "https://pixabay.com/service/license-summary/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 0,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:10.000Z"
      },
      {
        id: "pixabay-emerald-ocean-surf",
        name_en: "Deep Emerald Ocean Surf (Pixabay)",
        name_ar: null,
        category: "ocean waves",
        video_url: "/videos/pixabay-emerald-ocean-surf-720p.mp4",
        video_url_720p: "/videos/pixabay-emerald-ocean-surf-720p.mp4",
        video_url_480p: "/videos/pixabay-emerald-ocean-surf-480p.mp4",
        poster_url: "/videos/pixabay-emerald-ocean-surf-poster.jpg",
        size_bytes: 4251648,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pixabay-emerald-ocean-surf-720p.mp4", size_bytes: 4251648 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pixabay-emerald-ocean-surf-480p.mp4", size_bytes: 1888256 }
        ],
        storage_paths: [],
        attribution: "Pixabay Coastal Cinematography (Pixabay Content License)",
        source_url: "https://pixabay.com/videos/ocean-waves-water-sea-foam-160767/",
        creator: "Pixabay Coastal Cinematography",
        license_name: "Pixabay Content License (Commercial App Use Allowed)",
        license_url: "https://pixabay.com/service/license-summary/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 1,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:09.000Z"
      },
      {
        id: "pexels-emerald-waterfall",
        name_en: "Emerald Forest Cascade Waterfall (Pexels)",
        name_ar: null,
        category: "waterfall",
        video_url: "/videos/pexels-emerald-waterfall-720p.mp4",
        video_url_720p: "/videos/pexels-emerald-waterfall-720p.mp4",
        video_url_480p: "/videos/pexels-emerald-waterfall-480p.mp4",
        poster_url: "/videos/pexels-emerald-waterfall-poster.jpg",
        size_bytes: 8406016,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pexels-emerald-waterfall-720p.mp4", size_bytes: 8406016 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pexels-emerald-waterfall-480p.mp4", size_bytes: 3395584 }
        ],
        storage_paths: [],
        attribution: "Pexels Nature Collective (Pexels License)",
        source_url: "https://www.pexels.com/video/waterfall-in-a-forest-2098989/",
        creator: "Pexels Nature Collective",
        license_name: "Pexels License (Commercial App Use Allowed)",
        license_url: "https://www.pexels.com/license/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 2,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:08.000Z"
      },
      {
        id: "pexels-golden-mountain-dusk",
        name_en: "Golden Dusk Mountain Horizon (Pexels)",
        name_ar: null,
        category: "mountains",
        video_url: "/videos/pexels-golden-mountain-dusk-720p.mp4",
        video_url_720p: "/videos/pexels-golden-mountain-dusk-720p.mp4",
        video_url_480p: "/videos/pexels-golden-mountain-dusk-480p.mp4",
        poster_url: "/videos/pexels-golden-mountain-dusk-poster.jpg",
        size_bytes: 10699776,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pexels-golden-mountain-dusk-720p.mp4", size_bytes: 10699776 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pexels-golden-mountain-dusk-480p.mp4", size_bytes: 4657152 }
        ],
        storage_paths: [],
        attribution: "Pexels Landscape Studio (Pexels License)",
        source_url: "https://www.pexels.com/video/sunset-over-mountains-and-sea-1722697/",
        creator: "Pexels Landscape Studio",
        license_name: "Pexels License (Commercial App Use Allowed)",
        license_url: "https://www.pexels.com/license/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 3,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:07.000Z"
      },
      {
        id: "pexels-monsoon-rain-clouds",
        name_en: "Gentle Monsoon Rain & Clouds (Pexels)",
        name_ar: null,
        category: "rain",
        video_url: "/videos/pexels-monsoon-rain-clouds-720p.mp4",
        video_url_720p: "/videos/pexels-monsoon-rain-clouds-720p.mp4",
        video_url_480p: "/videos/pexels-monsoon-rain-clouds-480p.mp4",
        poster_url: "/videos/pexels-monsoon-rain-clouds-poster.jpg",
        size_bytes: 447488,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pexels-monsoon-rain-clouds-720p.mp4", size_bytes: 447488 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pexels-monsoon-rain-clouds-480p.mp4", size_bytes: 134144 }
        ],
        storage_paths: [],
        attribution: "Pexels Atmospheric Footage (Pexels License)",
        source_url: "https://www.pexels.com/video/rain-falling-from-dark-clouds-856186/",
        creator: "Pexels Atmospheric Footage",
        license_name: "Pexels License (Commercial App Use Allowed)",
        license_url: "https://www.pexels.com/license/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 4,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:06.000Z"
      },
      {
        id: "pixabay-hearth-fireplace",
        name_en: "Warm Hearth Fireplace Embers (Pixabay / CC)",
        name_ar: null,
        category: "fire",
        video_url: "/videos/pixabay-hearth-fireplace-720p.mp4",
        video_url_720p: "/videos/pixabay-hearth-fireplace-720p.mp4",
        video_url_480p: "/videos/pixabay-hearth-fireplace-480p.mp4",
        poster_url: "/videos/pixabay-hearth-fireplace-poster.jpg",
        size_bytes: 3408896,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/pixabay-hearth-fireplace-720p.mp4", size_bytes: 3408896 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/pixabay-hearth-fireplace-480p.mp4", size_bytes: 1622016 }
        ],
        storage_paths: [],
        attribution: "Free Video Library / Pixabay & Wikimedia Commons (CC BY 3.0)",
        source_url: "https://commons.wikimedia.org/wiki/File:Fantastic-fireplace-fire-chimney-hearth-_background_-_texture_-_motion_graphics_-_free_video_library.webm",
        creator: "Free Video Library",
        license_name: "Creative Commons Attribution 3.0 (Commercial Use Allowed)",
        license_url: "https://creativecommons.org/licenses/by/3.0/",
        date_checked: "2026-11-01",
        attribution_required: true,
        sort_order: 5,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:05.500Z"
      },
      {
        id: "nasa-alpine-river",
        name_en: "Alpine River & Snowy Cliffs (NASA)",
        name_ar: null,
        category: "river",
        video_url: "/videos/nasa-alpine-river-720p.mp4",
        video_url_720p: "/videos/nasa-alpine-river-720p.mp4",
        video_url_480p: "/videos/nasa-alpine-river-480p.mp4",
        poster_url: "/videos/nasa-alpine-river-poster.jpg",
        size_bytes: 3355443,
        duration_seconds: 12,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-alpine-river-720p.mp4", size_bytes: 3355443 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-alpine-river-480p.mp4", size_bytes: 1596416 }
        ],
        storage_paths: [],
        attribution: "NASA Goddard Space Flight Center / SnowEx Field Team (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/GSFC_20170213_SnowEx_m12490_GroundMesa2",
        creator: "NASA Goddard Space Flight Center / SnowEx Field Team",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 6,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:05.000Z"
      },
      {
        id: "nasa-evergreen-snow",
        name_en: "Evergreen Pines in Winter Breeze (NASA)",
        name_ar: null,
        category: "wind",
        video_url: "/videos/nasa-evergreen-snow-720p.mp4",
        video_url_720p: "/videos/nasa-evergreen-snow-720p.mp4",
        video_url_480p: "/videos/nasa-evergreen-snow-480p.mp4",
        poster_url: "/videos/nasa-evergreen-snow-poster.jpg",
        size_bytes: 3565158,
        duration_seconds: 15,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-evergreen-snow-720p.mp4", size_bytes: 3565158 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-evergreen-snow-480p.mp4", size_bytes: 1505280 }
        ],
        storage_paths: [],
        attribution: "NASA Goddard Space Flight Center / SnowEx (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/GSFC_20170213_SnowEx_m12490_GroundMesa2",
        creator: "NASA Goddard Space Flight Center / SnowEx",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 7,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:04.000Z"
      },
      {
        id: "nasa-orbital-clouds",
        name_en: "Sapphire Ocean & Drifting Clouds (NASA 4K)",
        name_ar: null,
        category: "ocean waves",
        video_url: "/videos/nasa-orbital-clouds-720p.mp4",
        video_url_720p: "/videos/nasa-orbital-clouds-720p.mp4",
        video_url_480p: "/videos/nasa-orbital-clouds-480p.mp4",
        poster_url: "/videos/nasa-orbital-clouds-poster.jpg",
        size_bytes: 4508876,
        duration_seconds: 15,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-orbital-clouds-720p.mp4", size_bytes: 4508876 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-orbital-clouds-480p.mp4", size_bytes: 1887436 }
        ],
        storage_paths: [],
        attribution: "NASA / International Space Station Expedition 65 Crew (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/jsc2022m000172_Earth_in_4K_Expedition_65_Edition",
        creator: "NASA / International Space Station Expedition 65 Crew",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 8,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:03.000Z"
      },
      {
        id: "nasa-stars-airglow",
        name_en: "Deep Space Stars & Golden Airglow (NASA 4K)",
        name_ar: null,
        category: "night sky/stars",
        video_url: "/videos/nasa-stars-airglow-720p.mp4",
        video_url_720p: "/videos/nasa-stars-airglow-720p.mp4",
        video_url_480p: "/videos/nasa-stars-airglow-480p.mp4",
        poster_url: "/videos/nasa-stars-airglow-poster.jpg",
        size_bytes: 3145728,
        duration_seconds: 15,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-stars-airglow-720p.mp4", size_bytes: 3145728 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-stars-airglow-480p.mp4", size_bytes: 1363148 }
        ],
        storage_paths: [],
        attribution: "NASA / International Space Station Expedition 65 Crew (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/jsc2022m000172_Earth_in_4K_Expedition_65_Edition",
        creator: "NASA / International Space Station Expedition 65 Crew",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 9,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:02.000Z"
      },
      {
        id: "nasa-emerald-aurora",
        name_en: "Emerald Aurora Borealis & Stars (NASA 4K)",
        name_ar: null,
        category: "night sky/stars",
        video_url: "/videos/nasa-emerald-aurora-720p.mp4",
        video_url_720p: "/videos/nasa-emerald-aurora-720p.mp4",
        video_url_480p: "/videos/nasa-emerald-aurora-480p.mp4",
        poster_url: "/videos/nasa-emerald-aurora-poster.jpg",
        size_bytes: 2097152,
        duration_seconds: 15,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-emerald-aurora-720p.mp4", size_bytes: 2097152 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-emerald-aurora-480p.mp4", size_bytes: 786432 }
        ],
        storage_paths: [],
        attribution: "NASA / International Space Station Expedition 65 Crew (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/jsc2022m000172_Earth_in_4K_Expedition_65_Edition",
        creator: "NASA / International Space Station Expedition 65 Crew",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 10,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:01.000Z"
      },
      {
        id: "nasa-sahara-dunes",
        name_en: "Warm Desert Dunes & Clouds (NASA 4K)",
        name_ar: null,
        category: "desert dunes at dusk",
        video_url: "/videos/nasa-sahara-dunes-720p.mp4",
        video_url_720p: "/videos/nasa-sahara-dunes-720p.mp4",
        video_url_480p: "/videos/nasa-sahara-dunes-480p.mp4",
        poster_url: "/videos/nasa-sahara-dunes-poster.jpg",
        size_bytes: 2726297,
        duration_seconds: 15,
        renditions: [
          { resolution: "720p", label: "720p", width: 720, height: 1280, url: "/videos/nasa-sahara-dunes-720p.mp4", size_bytes: 2726297 },
          { resolution: "480p", label: "480p", width: 480, height: 854, url: "/videos/nasa-sahara-dunes-480p.mp4", size_bytes: 1153433 }
        ],
        storage_paths: [],
        attribution: "NASA / International Space Station Expedition 65 Crew (US Government Public Domain)",
        source_url: "https://images.nasa.gov/details/jsc2022m000172_Earth_in_4K_Expedition_65_Edition",
        creator: "NASA / International Space Station Expedition 65 Crew",
        license_name: "US Government Public Domain (17 U.S.C. \xA7 105)",
        license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
        date_checked: "2026-11-01",
        attribution_required: false,
        sort_order: 11,
        is_active: true,
        is_draft: false,
        is_premium: false,
        created_at: "2026-11-01T00:00:00.000Z"
      }
    ];
    serverStore = loadStore();
    lastCloudSyncAt = 0;
    cloudStoreSha = null;
    dbInitialized = false;
  }
});

// backend/auth/signup.ts
init_lib();
import crypto2 from "node:crypto";

// backend/lib/supabase-server.ts
init_lib();
import { createClient } from "@supabase/supabase-js";
var DEFAULT_MONTHLY_PLAN = {
  id: "plan_premium_monthly",
  code: "premium_monthly",
  name_en: "Monthly Sanctuary",
  name_ar: "\u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0627\u0644\u0634\u0647\u0631\u064A",
  amount: 500,
  currency: "NGN",
  duration_days: 30,
  is_active: true,
  sort_order: 1,
  features: [
    "Offline Surah Audio Downloads (Any Sheikh)",
    "All 7+ Atmospheric HD Video Soundscapes",
    "Studio High-Bitrate Recitations",
    "Distraction-Free Pure Quranic Sanctuary"
  ],
  created_at: (/* @__PURE__ */ new Date()).toISOString()
};
var adminClient = null;
function getSupabaseAdmin() {
  if (adminClient) return adminClient;
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  try {
    adminClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    return adminClient;
  } catch (e) {
    console.warn("[supabase-admin] Client init error:", e);
    return null;
  }
}
async function getActivePlans() {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from("plans").select("*").eq("is_active", true).order("sort_order", { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((r) => ({
          ...r,
          amount: Number(r.amount),
          features: Array.isArray(r.features) ? r.features : []
        }));
      }
    } catch (e) {
      console.warn("[supabase-admin] getActivePlans error:", e);
    }
  }
  try {
    const { rows } = await q(
      "SELECT * FROM plans WHERE is_active = true ORDER BY sort_order ASC, created_at DESC"
    );
    if (rows && rows.length > 0) {
      return rows.map((r) => ({
        ...r,
        amount: Number(r.amount),
        features: typeof r.features === "string" ? JSON.parse(r.features) : r.features || []
      }));
    }
  } catch {
  }
  if (Array.isArray(serverStore?.plans) && serverStore.plans.length > 0) {
    return serverStore.plans.filter((p) => p.is_active);
  }
  return [DEFAULT_MONTHLY_PLAN];
}
async function getPlanByCode(code) {
  const plans = await getActivePlans();
  const found = plans.find((p) => p.code === code);
  if (found) return found;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data } = await sb.from("plans").select("*").eq("code", code).single();
      if (data) {
        return {
          ...data,
          amount: Number(data.amount),
          features: Array.isArray(data.features) ? data.features : []
        };
      }
    } catch {
    }
  }
  return code === "premium_monthly" ? DEFAULT_MONTHLY_PLAN : null;
}
async function updatePlanAdmin(code, updates, changedBy) {
  const currentPlan = await getPlanByCode(code);
  if (!currentPlan) return { ok: false, error: `Plan "${code}" not found.` };
  const oldAmount = currentPlan.amount;
  const newAmount = updates.amount !== void 0 ? Number(updates.amount) : oldAmount;
  const isPriceChanged = newAmount !== oldAmount;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const updateData = { updated_at: (/* @__PURE__ */ new Date()).toISOString() };
      if (updates.amount !== void 0) updateData.amount = newAmount;
      if (updates.duration_days !== void 0) updateData.duration_days = Number(updates.duration_days);
      if (updates.is_active !== void 0) updateData.is_active = Boolean(updates.is_active);
      if (updates.name_en !== void 0) updateData.name_en = updates.name_en;
      const { data, error } = await sb.from("plans").update(updateData).eq("code", code).select().single();
      if (error) throw error;
      if (isPriceChanged) {
        await sb.from("plan_price_logs").insert({
          plan_code: code,
          old_amount: oldAmount,
          new_amount: newAmount,
          changed_by: changedBy || "admin",
          changed_at: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      return {
        ok: true,
        plan: {
          ...data,
          amount: Number(data.amount),
          features: Array.isArray(data.features) ? data.features : []
        }
      };
    } catch (e) {
      console.warn("[supabase-admin] updatePlan error:", e);
    }
  }
  try {
    await q(
      `UPDATE plans SET
         amount = COALESCE($1, amount),
         duration_days = COALESCE($2, duration_days),
         is_active = COALESCE($3, is_active),
         updated_at = now()
       WHERE code = $4`,
      [updates.amount, updates.duration_days, updates.is_active, code]
    );
    if (isPriceChanged) {
      await q(
        `INSERT INTO plan_price_logs (plan_code, old_amount, new_amount, changed_by, changed_at)
         VALUES ($1, $2, $3, $4, now())`,
        [code, oldAmount, newAmount, changedBy || "admin"]
      );
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Failed to update plan." };
  }
}
async function getPlanPriceLogs(code) {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      let query = sb.from("plan_price_logs").select("*").order("changed_at", { ascending: false });
      if (code) query = query.eq("plan_code", code);
      const { data, error } = await query.limit(50);
      if (!error && Array.isArray(data)) {
        return data.map((r) => ({
          ...r,
          old_amount: Number(r.old_amount),
          new_amount: Number(r.new_amount)
        }));
      }
    } catch {
    }
  }
  try {
    const { rows } = await q(
      "SELECT * FROM plan_price_logs ORDER BY changed_at DESC LIMIT 50"
    );
    if (rows) {
      return rows.map((r) => ({
        ...r,
        old_amount: Number(r.old_amount),
        new_amount: Number(r.new_amount)
      }));
    }
  } catch {
  }
  return [];
}
async function getUnexpiredPendingPayment(userId, planCode) {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const nowIso = new Date(Date.now() + 5 * 60 * 1e3).toISOString();
      const { data, error } = await sb.from("payments").select("*").eq("user_id", userId).eq("plan_code", planCode).eq("status", "pending").gt("expiry_date", nowIso).not("account_number", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!error && data) {
        return {
          ...data,
          amount: Number(data.amount),
          amount_paid: data.amount_paid ? Number(data.amount_paid) : null
        };
      }
    } catch {
    }
  }
  try {
    const { rows } = await q(
      `SELECT * FROM payments 
       WHERE user_id = $1 AND plan_code = $2 AND status = 'pending' 
         AND account_number IS NOT NULL AND expiry_date > now() + interval '5 minutes'
       ORDER BY created_at DESC LIMIT 1`,
      [userId, planCode]
    );
    if (rows && rows[0]) {
      return {
        ...rows[0],
        amount: Number(rows[0].amount),
        amount_paid: rows[0].amount_paid ? Number(rows[0].amount_paid) : null
      };
    }
  } catch {
  }
  if (Array.isArray(serverStore?.payments)) {
    const now = Date.now();
    const match = serverStore.payments.find(
      (p) => p.user_id === userId && p.plan_code === planCode && p.status === "pending" && p.account_number && new Date(p.expiry_date).getTime() > now + 3e5
    );
    if (match) return match;
  }
  return null;
}
async function countRecentPaymentsByUser(userId) {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1e3).toISOString();
      const { count } = await sb.from("payments").select("*", { count: "exact", head: true }).eq("user_id", userId).gt("created_at", fifteenMinsAgo);
      return count || 0;
    } catch {
    }
  }
  try {
    const { rows } = await q(
      `SELECT count(*) FROM payments WHERE user_id = $1 AND created_at > now() - interval '15 minutes'`,
      [userId]
    );
    return rows[0]?.count ? parseInt(rows[0].count, 10) : 0;
  } catch {
  }
  return 0;
}
async function createPaymentRecord(data) {
  const record = {
    user_id: data.user_id,
    plan_code: data.plan_code,
    amount: data.amount,
    currency: data.currency || "NGN",
    tx_ref: data.tx_ref,
    method: data.method || "bank_transfer",
    status: data.status || "pending",
    bank_name: data.bank_name || null,
    account_number: data.account_number || null,
    account_name: data.account_name || null,
    expiry_date: data.expiry_date || null,
    flw_ref: data.flw_ref || null,
    flw_id: data.flw_id || null,
    metadata: data.metadata || {},
    created_at: (/* @__PURE__ */ new Date()).toISOString()
  };
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: inserted, error } = await sb.from("payments").insert(record).select().single();
      if (!error && inserted) {
        return {
          ...inserted,
          amount: Number(inserted.amount)
        };
      }
    } catch (e) {
      console.warn("[supabase-admin] createPaymentRecord error:", e);
    }
  }
  try {
    const { rows } = await q(
      `INSERT INTO payments (
         user_id, plan_code, amount, currency, tx_ref, method, status,
         bank_name, account_number, account_name, expiry_date, flw_ref, flw_id, metadata, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, now())
       RETURNING *`,
      [
        record.user_id,
        record.plan_code,
        record.amount,
        record.currency,
        record.tx_ref,
        record.method,
        record.status,
        record.bank_name,
        record.account_number,
        record.account_name,
        record.expiry_date,
        record.flw_ref,
        record.flw_id,
        JSON.stringify(record.metadata)
      ]
    );
    if (rows && rows[0]) {
      return {
        ...rows[0],
        amount: Number(rows[0].amount)
      };
    }
  } catch {
  }
  if (!serverStore.payments) serverStore.payments = [];
  serverStore.payments.push(record);
  await saveStore();
  return record;
}
async function getPaymentByTxRef(txRef) {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from("payments").select("*").eq("tx_ref", txRef).maybeSingle();
      if (!error && data) {
        return {
          ...data,
          amount: Number(data.amount),
          amount_paid: data.amount_paid ? Number(data.amount_paid) : null
        };
      }
    } catch {
    }
  }
  try {
    const { rows } = await q("SELECT * FROM payments WHERE tx_ref = $1 LIMIT 1", [txRef]);
    if (rows && rows[0]) {
      return {
        ...rows[0],
        amount: Number(rows[0].amount),
        amount_paid: rows[0].amount_paid ? Number(rows[0].amount_paid) : null
      };
    }
  } catch {
  }
  if (Array.isArray(serverStore?.payments)) {
    const match = serverStore.payments.find((p) => p.tx_ref === txRef);
    if (match) return match;
  }
  return null;
}
async function updatePaymentStatus(txRef, updates) {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from("payments").update({
        status: updates.status,
        ...updates.flw_id ? { flw_id: updates.flw_id } : {},
        ...updates.flw_ref ? { flw_ref: updates.flw_ref } : {},
        ...updates.amount_paid !== void 0 ? { amount_paid: updates.amount_paid } : {},
        ...updates.paid_at ? { paid_at: updates.paid_at } : {},
        ...updates.metadata ? { metadata: updates.metadata } : {}
      }).eq("tx_ref", txRef).select().maybeSingle();
      if (!error && data) {
        return {
          ...data,
          amount: Number(data.amount),
          amount_paid: data.amount_paid ? Number(data.amount_paid) : null
        };
      }
    } catch (e) {
      console.warn("[supabase-admin] updatePaymentStatus error:", e);
    }
  }
  try {
    const { rows } = await q(
      `UPDATE payments SET
         status = $1,
         flw_id = COALESCE($2, flw_id),
         flw_ref = COALESCE($3, flw_ref),
         amount_paid = COALESCE($4, amount_paid),
         paid_at = COALESCE($5, paid_at)
       WHERE tx_ref = $6
       RETURNING *`,
      [
        updates.status,
        updates.flw_id || null,
        updates.flw_ref || null,
        updates.amount_paid ?? null,
        updates.paid_at || null,
        txRef
      ]
    );
    if (rows && rows[0]) {
      return {
        ...rows[0],
        amount: Number(rows[0].amount)
      };
    }
  } catch {
  }
  if (Array.isArray(serverStore?.payments)) {
    const p = serverStore.payments.find((x) => x.tx_ref === txRef);
    if (p) {
      p.status = updates.status;
      if (updates.flw_id) p.flw_id = updates.flw_id;
      if (updates.amount_paid) p.amount_paid = updates.amount_paid;
      if (updates.paid_at) p.paid_at = updates.paid_at;
      await saveStore();
      return p;
    }
  }
  return null;
}
async function activateUserPremium(userId, userEmail, planCode, durationDays, flwTxId) {
  let currentExpiry = 0;
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: profile } = await sb.from("profiles").select("premium_expires_at").eq("id", userId).maybeSingle();
      if (profile?.premium_expires_at) {
        currentExpiry = new Date(profile.premium_expires_at).getTime();
      }
    } catch {
    }
  }
  if (!currentExpiry) {
    try {
      const { rows } = await q("SELECT premium_expires_at FROM users WHERE uid = $1 OR email = $2", [
        userId,
        userEmail
      ]);
      if (rows && rows[0]?.premium_expires_at) {
        currentExpiry = new Date(rows[0].premium_expires_at).getTime();
      }
    } catch {
    }
  }
  const baseTime = Math.max(Date.now(), currentExpiry);
  const durationMs = (durationDays || 30) * 24 * 60 * 60 * 1e3;
  const newExpiresAt = new Date(baseTime + durationMs).toISOString();
  if (sb) {
    try {
      await sb.from("profiles").update({
        is_premium: true,
        premium_expires_at: newExpiresAt,
        subscription_plan: planCode,
        flw_transaction_id: flwTxId || null
      }).eq("id", userId);
    } catch (e) {
      console.warn("[supabase-admin] Update profile premium failed:", e);
    }
  }
  try {
    await q(
      `UPDATE users SET
         is_premium = true,
         subscription_plan = $1,
         flw_transaction_id = $2,
         premium_expires_at = $3
       WHERE uid = $4 OR LOWER(email) = LOWER($5)`,
      [planCode, flwTxId || null, newExpiresAt, userId, userEmail]
    );
  } catch {
  }
  if (Array.isArray(serverStore?.users)) {
    const u = serverStore.users.find((x) => x.uid === userId || x.email === userEmail);
    if (u) {
      u.is_premium = true;
      u.subscription_plan = planCode;
      u.premium_expires_at = newExpiresAt;
      await saveStore();
    }
  }
  return { isPremium: true, expiresAt: newExpiresAt };
}
async function completeVerifiedPaymentAndCommission(input) {
  const sb = getSupabaseAdmin();
  const amountPaidKobo = Math.round(Number(input.amountPaid || 0) * 100);
  if (sb) {
    const { data, error } = await sb.rpc("process_verified_payment_and_commission", {
      p_tx_ref: input.txRef,
      p_final_status: input.finalStatus,
      p_flw_id: input.flwId || "",
      p_flw_ref: input.flwRef || "",
      p_amount_paid_kobo: amountPaidKobo,
      p_app_fee_kobo: input.appFeeKobo ?? null,
      p_amount_settled_kobo: input.amountSettledKobo ?? null,
      p_flw_payment_type: input.flwPaymentType ?? null,
      p_payment_fingerprint_hash: input.paymentFingerprintHash ?? null,
      p_duration_days: input.durationDays || 30,
      p_verified_by_flw_api: Boolean(input.verifiedByFlwApi),
      p_metadata: input.metadata || {}
    });
    if (!error) {
      if (data && data.ok) {
        return {
          isPremium: Boolean(data.is_premium),
          expiresAt: data.expires_at || "",
          alreadyProcessed: Boolean(data.already_processed),
          bonusDaysGranted: Number(data.bonus_days_granted || 0),
          commissionCreated: Boolean(data.commission_created),
          commissionAmountKobo: Number(data.commission_amount_kobo || 0),
          skipReason: data.skip_reason || null
        };
      }
      throw new Error(data?.error || "Verified payment completion rejected by database.");
    }
    const msg = String(error.message || "");
    const isFunctionMissing = error.code === "PGRST202" || error.code === "42883" || /Could not find the function.*process_verified_payment_and_commission/i.test(msg) || /function.*process_verified_payment_and_commission.*does not exist/i.test(msg);
    if (!isFunctionMissing) {
      throw new Error(`Retryable payment completion error: ${msg || error.code || "unknown"}`);
    }
    console.warn("[supabase-admin] Phase 3 RPC not yet installed; using legacy payment completion fallback.");
  }
  await updatePaymentStatus(input.txRef, {
    status: input.finalStatus,
    flw_id: input.flwId,
    flw_ref: input.flwRef || void 0,
    amount_paid: input.amountPaid,
    paid_at: (/* @__PURE__ */ new Date()).toISOString(),
    metadata: input.metadata
  });
  const { isPremium, expiresAt } = await activateUserPremium(
    input.userId,
    input.userEmail,
    input.planCode,
    input.durationDays,
    input.flwId
  );
  return {
    isPremium,
    expiresAt,
    alreadyProcessed: false,
    bonusDaysGranted: 0,
    commissionCreated: false,
    commissionAmountKobo: 0,
    skipReason: "rpc_unavailable_fallback"
  };
}
async function reversePaymentCommissionByTxRef(txRef, newStatus, reason) {
  const sb = getSupabaseAdmin();
  if (!sb || !txRef) return { ok: false, reversed: false };
  try {
    const payment = await getPaymentByTxRef(txRef);
    if (!payment?.id) return { ok: false, reversed: false };
    const { data, error } = await sb.rpc("reverse_payment_commission", {
      p_payment_id: payment.id,
      p_new_payment_status: newStatus,
      p_reason: reason
    });
    if (!error && data) {
      return { ok: true, reversed: Boolean(data.reversed) };
    }
  } catch (err) {
    console.warn("[supabase-admin] reversePaymentCommission error:", err);
  }
  return { ok: false, reversed: false };
}
async function listPaymentsAdmin(options) {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(50, Math.max(5, options.pageSize || 20));
  const status = options.status && options.status !== "all" ? options.status : null;
  const search = (options.search || "").trim().toLowerCase();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      let query = sb.from("payments").select("*, profiles:user_id(email, full_name)", { count: "exact" });
      if (status) query = query.eq("status", status);
      if (search) {
        query = query.or(`tx_ref.ilike.%${search}%,bank_name.ilike.%${search}%,account_number.ilike.%${search}%`);
      }
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, to);
      if (!error && Array.isArray(data)) {
        const payments = data.map((p) => ({
          ...p,
          amount: Number(p.amount),
          amount_paid: p.amount_paid ? Number(p.amount_paid) : null,
          user_email: p.profiles?.email || null,
          user_name: p.profiles?.full_name || null
        }));
        return { payments, total: count || payments.length };
      }
    } catch (e) {
      console.warn("[supabase-admin] listPaymentsAdmin error:", e);
    }
  }
  try {
    let whereClause = "WHERE 1=1";
    const params = [];
    if (status) {
      params.push(status);
      whereClause += ` AND status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      whereClause += ` AND (tx_ref ILIKE $${params.length} OR bank_name ILIKE $${params.length} OR account_number ILIKE $${params.length})`;
    }
    const countRes = await q(`SELECT count(*) FROM payments ${whereClause}`, params);
    const total = parseInt(countRes.rows[0]?.count || "0", 10);
    params.push(pageSize);
    params.push((page - 1) * pageSize);
    const { rows } = await q(
      `SELECT p.*, pr.email as user_email, pr.full_name as user_name
       FROM payments p
       LEFT JOIN profiles pr ON p.user_id = pr.id
       ${whereClause}
       ORDER BY p.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return {
      payments: (rows || []).map((r) => ({
        ...r,
        amount: Number(r.amount),
        amount_paid: r.amount_paid ? Number(r.amount_paid) : null
      })),
      total
    };
  } catch {
  }
  const allPayments = Array.isArray(serverStore?.payments) ? serverStore.payments : [];
  return {
    payments: allPayments.slice((page - 1) * pageSize, page * pageSize),
    total: allPayments.length
  };
}

// backend/auth/signup.ts
var handler = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!validEmail(email)) return sendJson(res, 400, { error: "Please enter a valid email address." });
    if (password.length < 8) return sendJson(res, 400, { error: "Password must be at least 8 characters." });
    const existing = await q("SELECT uid, email, password_hash, display_name, photo_url, role FROM users WHERE email = $1", [email]);
    if (existing.rows[0] && !existing.rows[0].password_hash) {
      const row = existing.rows[0];
      const displayName2 = name || row.display_name;
      await q(
        "UPDATE users SET password_hash = $1, display_name = $2, last_login_at = now() WHERE uid = $3",
        [hashPassword(password), displayName2, row.uid]
      );
      const sb2 = getSupabaseAdmin();
      if (sb2) {
        try {
          await sb2.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: displayName2, name: displayName2 },
            app_metadata: { role: row.role }
          });
        } catch {
        }
      }
      const user2 = mapUser({ ...row, display_name: displayName2 });
      res.setHeader("Set-Cookie", sessionCookie(createSessionToken(user2), isSecureRequest(req)));
      return sendJson(res, 200, { user: user2 });
    }
    if (existing.rows[0]) return sendJson(res, 409, { error: "An account with this email already exists. Please sign in instead." });
    let uid = crypto2.randomUUID();
    const role = email === adminEmail() ? "admin" : "user";
    const displayName = name || email.split("@")[0];
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data: sbUser, error: sbErr } = await sb.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: displayName, name: displayName },
          app_metadata: { role }
        });
        if (sbUser?.user?.id) {
          uid = sbUser.user.id;
        } else if (sbErr) {
          console.warn("Supabase auth signup notice:", sbErr.message);
        }
      } catch (sbEx) {
        console.warn("Supabase auth signup exception:", sbEx);
      }
    }
    await q(
      "INSERT INTO users (uid, email, password_hash, display_name, role, last_login_at) VALUES ($1, $2, $3, $4, $5, now())",
      [uid, email, hashPassword(password), displayName, role]
    );
    await q("INSERT INTO user_preferences (user_uid) VALUES ($1) ON CONFLICT DO NOTHING", [uid]);
    const user = { uid, email, displayName, photoURL: null, role };
    res.setHeader("Set-Cookie", sessionCookie(createSessionToken(user), isSecureRequest(req)));
    return sendJson(res, 201, { user });
  } catch (err) {
    console.error("signup failed:", err);
    return sendJson(res, 500, { error: "Could not create your account. Please try again." });
  }
};
var signup_default = handler;

// backend/auth/login.ts
init_lib();
import crypto3 from "node:crypto";
var handler2 = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const body = await readJson(req);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!validEmail(email)) return sendJson(res, 400, { error: "Please enter a valid email address." });
    let row;
    try {
      const { rows } = await q(
        "SELECT uid, email, password_hash, display_name, photo_url, role FROM users WHERE email = $1",
        [email]
      );
      row = rows[0];
    } catch (e) {
      console.warn("DB query in login fallback notice:", e);
    }
    if (!row && email === adminEmail()) {
      row = {
        uid: "usr_admin_ibrahim",
        email: adminEmail(),
        password_hash: null,
        display_name: "Ibrahim Faruq (Admin)",
        photo_url: null,
        role: "admin"
      };
    }
    if (!row && isNeonFallbackActive() && password.length >= 4) {
      const uid = `usr_${crypto3.randomUUID().slice(0, 8)}`;
      const displayName = email.split("@")[0];
      const role = email === adminEmail() ? "admin" : "user";
      const passHash = hashPassword(password);
      await q(
        "INSERT INTO users (uid, email, password_hash, display_name, role, last_login_at) VALUES ($1, $2, $3, $4, $5, now())",
        [uid, email, passHash, displayName, role]
      );
      const restoredUser = { uid, email, displayName, photoURL: null, role };
      res.setHeader("Set-Cookie", sessionCookie(createSessionToken(restoredUser), isSecureRequest(req)));
      return sendJson(res, 200, { user: restoredUser });
    }
    if (!row) {
      return sendJson(res, 401, { error: "Incorrect email or password." });
    }
    if (!row.password_hash) {
      try {
        await q("UPDATE users SET password_hash = $1, last_login_at = now() WHERE uid = $2", [hashPassword(password), row.uid]);
      } catch (e) {
        console.warn("Password save notice:", e);
      }
      const mapped2 = mapUser(row);
      res.setHeader("Set-Cookie", sessionCookie(createSessionToken(mapped2), isSecureRequest(req)));
      return sendJson(res, 200, { user: mapped2 });
    }
    if (!verifyPassword(password, row.password_hash)) {
      return sendJson(res, 401, { error: "Incorrect email or password." });
    }
    try {
      await q("UPDATE users SET last_login_at = now() WHERE uid = $1", [row.uid]);
    } catch {
    }
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data: sbUser } = await sb.auth.admin.createUser({
          email: row.email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: row.display_name,
            name: row.display_name,
            legacy_id: row.uid
          },
          app_metadata: { role: row.role }
        });
        if (sbUser?.user?.id) {
          await sb.from("profiles").update({
            legacy_id: row.uid,
            role: row.role,
            last_seen_at: (/* @__PURE__ */ new Date()).toISOString()
          }).eq("id", sbUser.user.id);
        }
      } catch (syncErr) {
        console.warn("JIT Supabase Auth migration notice:", syncErr);
      }
    }
    const mapped = mapUser(row);
    res.setHeader("Set-Cookie", sessionCookie(createSessionToken(mapped), isSecureRequest(req)));
    return sendJson(res, 200, { user: mapped });
  } catch (err) {
    console.error("login failed:", err);
    return sendJson(res, 500, { error: err?.message || "Could not sign you in. Please try again." });
  }
};
var login_default = handler2;

// backend/auth/logout.ts
init_lib();
var handler3 = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  res.setHeader("Set-Cookie", clearedSessionCookie(isSecureRequest(req)));
  sendJson(res, 200, { ok: true });
};
var logout_default = handler3;

// backend/auth/me.ts
init_lib();
var handler4 = async (req, res) => {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const user = await getAuthUser(req);
    sendJson(res, 200, { user });
  } catch (err) {
    console.error("me failed:", err);
    sendJson(res, 500, { error: "Could not load your session." });
  }
};
var me_default = handler4;

// backend/me/preferences.ts
init_lib();
var DEFAULT_PREFERENCES = {
  theme: "midnight-scholar",
  activeBackgroundVideoId: null,
  ambientVideoMapping: {},
  prayerSettings: null,
  prayerLocation: null
};
async function ensurePrayerPrefColumns() {
  await q(`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS prayer_settings JSONB`).catch(() => {
  });
  await q(`ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS prayer_location JSONB`).catch(() => {
  });
}
function parseJsonCol(raw) {
  if (!raw) return null;
  if (typeof raw === "object" && raw !== null) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
    }
  }
  return null;
}
function parseMapping(raw) {
  if (!raw) return {};
  if (typeof raw === "object" && raw !== null) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
    }
  }
  return {};
}
var handler5 = async (req, res) => {
  try {
    const user = await requireAuth(req, res);
    if (!user) return;
    if (req.method === "GET") {
      await ensurePrayerPrefColumns();
      let r;
      try {
        const { rows } = await q(
          `INSERT INTO user_preferences (user_uid) VALUES ($1)
           ON CONFLICT (user_uid) DO UPDATE SET user_uid = EXCLUDED.user_uid
           RETURNING theme, active_background_video_id, ambient_video_mapping, prayer_settings, prayer_location`,
          [user.uid]
        );
        r = rows?.[0];
      } catch (dbErr) {
        console.warn("Could not query user_preferences with INSERT RETURNING, trying SELECT:", dbErr);
        try {
          const { rows } = await q(
            "SELECT theme, active_background_video_id, ambient_video_mapping, prayer_settings, prayer_location FROM user_preferences WHERE user_uid = $1",
            [user.uid]
          );
          r = rows?.[0];
        } catch {
        }
      }
      const theme = r?.theme || DEFAULT_PREFERENCES.theme;
      const activeBackgroundVideoId = r?.active_background_video_id ?? DEFAULT_PREFERENCES.activeBackgroundVideoId;
      const ambientVideoMapping = parseMapping(r?.ambient_video_mapping);
      const prayerSettings = parseJsonCol(r?.prayer_settings);
      const prayerLocation = parseJsonCol(r?.prayer_location);
      return sendJson(res, 200, {
        preferences: {
          theme,
          activeBackgroundVideoId,
          ambientVideoMapping,
          prayerSettings,
          prayerLocation
        }
      });
    }
    if (req.method === "PUT" || req.method === "POST") {
      await ensurePrayerPrefColumns();
      const body = await readJson(req) || {};
      let base = {};
      try {
        const { rows: current } = await q(
          "SELECT theme, active_background_video_id, ambient_video_mapping, prayer_settings, prayer_location FROM user_preferences WHERE user_uid = $1",
          [user.uid]
        );
        base = current?.[0] || {};
      } catch {
      }
      const theme = typeof body.theme === "string" ? body.theme : base.theme || DEFAULT_PREFERENCES.theme;
      const activeVideoId = "activeBackgroundVideoId" in body ? typeof body.activeBackgroundVideoId === "string" ? body.activeBackgroundVideoId : null : base.active_background_video_id ?? null;
      const mapping = "ambientVideoMapping" in body && typeof body.ambientVideoMapping === "object" && body.ambientVideoMapping ? body.ambientVideoMapping : parseMapping(base.ambient_video_mapping);
      const prayerSettings = "prayerSettings" in body && typeof body.prayerSettings === "object" && body.prayerSettings ? body.prayerSettings : parseJsonCol(base.prayer_settings);
      const prayerLocation = "prayerLocation" in body && typeof body.prayerLocation === "object" && body.prayerLocation ? body.prayerLocation : parseJsonCol(base.prayer_location);
      try {
        await q(
          `INSERT INTO user_preferences (user_uid, theme, active_background_video_id, ambient_video_mapping, prayer_settings, prayer_location, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, now())
           ON CONFLICT (user_uid)
           DO UPDATE SET theme = EXCLUDED.theme,
                         active_background_video_id = EXCLUDED.active_background_video_id,
                         ambient_video_mapping = EXCLUDED.ambient_video_mapping,
                         prayer_settings = EXCLUDED.prayer_settings,
                         prayer_location = EXCLUDED.prayer_location,
                         updated_at = now()`,
          [
            user.uid,
            theme,
            activeVideoId,
            JSON.stringify(mapping),
            prayerSettings ? JSON.stringify(prayerSettings) : null,
            prayerLocation ? JSON.stringify(prayerLocation) : null
          ]
        );
      } catch (saveErr) {
        console.warn("Failed to persist preferences to db:", saveErr);
      }
      if (typeof body.full_name === "string" && body.full_name.trim()) {
        try {
          await q("UPDATE users SET display_name = $1 WHERE uid = $2", [body.full_name.trim(), user.uid]);
        } catch (nameErr) {
          console.warn("Failed to update display_name:", nameErr);
        }
      }
      return sendJson(res, 200, {
        ok: true,
        preferences: {
          theme,
          activeBackgroundVideoId: activeVideoId,
          ambientVideoMapping: mapping,
          prayerSettings,
          prayerLocation
        }
      });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("preferences handler error:", err);
    return sendJson(res, 200, { preferences: DEFAULT_PREFERENCES });
  }
};
var preferences_default = handler5;

// backend/me/premium-status.ts
init_lib();
var handler6 = async (req, res) => {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const user = await getAuthUser(req);
    if (!user) {
      return sendJson(res, 200, {
        authenticated: false,
        is_premium: false,
        subscription_plan: "free",
        premium_expires_at: null,
        can_download: false
      });
    }
    const isExpired = user.premium_expires_at ? new Date(user.premium_expires_at).getTime() < Date.now() : false;
    const isPremium = Boolean((user.is_premium || user.role === "admin" || user.subscription_plan === "lifetime") && !isExpired);
    return sendJson(res, 200, {
      authenticated: true,
      uid: user.uid,
      is_premium: isPremium,
      subscription_plan: user.subscription_plan || (user.role === "admin" ? "lifetime" : "free"),
      premium_expires_at: user.premium_expires_at || null,
      can_download: isPremium
    });
  } catch (err) {
    console.error("premium-status check failed:", err);
    return sendJson(res, 500, { error: "Failed to verify premium status." });
  }
};
var premium_status_default = handler6;

// backend/me/payments.ts
init_lib();
async function handler7(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const authUser = await getAuthUser(req);
    if (!authUser) {
      return sendJson(res, 200, { ok: true, payments: [] });
    }
    const url = new URL(req.url || "", "http://localhost");
    const requestedUserId = url.searchParams.get("user_id");
    const targetUserId = authUser.role === "admin" && requestedUserId ? requestedUserId : authUser.uid;
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data, error } = await sb.from("payments").select("*").eq("user_id", targetUserId).order("created_at", { ascending: false }).limit(50);
        if (!error && Array.isArray(data)) {
          return sendJson(res, 200, {
            ok: true,
            payments: data.map((p) => ({
              ...p,
              amount: Number(p.amount),
              amount_paid: p.amount_paid ? Number(p.amount_paid) : null
            }))
          });
        }
      } catch (e) {
        console.warn("[/api/me/payments] Supabase fetch failed, trying Postgres:", e);
      }
    }
    try {
      const { rows } = await q(
        `SELECT * FROM payments
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [targetUserId]
      );
      return sendJson(res, 200, {
        ok: true,
        payments: (rows || []).map((r) => ({
          ...r,
          amount: Number(r.amount),
          amount_paid: r.amount_paid ? Number(r.amount_paid) : null
        }))
      });
    } catch {
    }
    const fallbackList = Array.isArray(serverStore?.payments) ? serverStore.payments.filter((p) => p?.user_id === targetUserId) : [];
    return sendJson(res, 200, { ok: true, payments: fallbackList });
  } catch (err) {
    console.error("[/api/me/payments] Error:", err);
    return sendJson(res, 200, { ok: true, payments: [] });
  }
}

// backend/me/reciters.ts
init_lib();

// backend/media-lib.mjs
init_lib();
var MAX_INLINE_MEDIA_CHARS = 25e7;
var MAX_INLINE_IMAGE_CHARS = 5e6;
var DATA_IMAGE_RE = /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;
var DATA_VIDEO_RE = /^data:video\/(mp4|webm|quicktime|ogg);base64,[A-Za-z0-9+/=\s]+$/;
function readJsonLarge(req, limit = MAX_INLINE_MEDIA_CHARS) {
  const pre = req.body;
  if (pre && typeof pre === "object" && Object.keys(pre).length > 0) return Promise.resolve(pre);
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > limit) {
        reject(new Error("Body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}
function parseInline(value, re, maxChars) {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url || url.length > maxChars) return null;
  return re.test(url) ? url : null;
}
function cleanPortableImageUrl(value) {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url) return null;
  const inline = parseInline(url, DATA_IMAGE_RE, MAX_INLINE_IMAGE_CHARS);
  if (inline) return inline;
  if (url.startsWith("/") && url.length <= 2048) return url;
  if (url.length > 2048) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
function cleanPortableVideoUrl(value) {
  if (typeof value !== "string") return null;
  const url = value.trim();
  if (!url) return null;
  const inline = parseInline(url, DATA_VIDEO_RE, MAX_INLINE_MEDIA_CHARS);
  if (inline) return inline;
  if (url.startsWith("/") && url.length <= 2048) return url;
  if (url.length > 2048) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
var tableReady = false;
async function ensureMediaTable() {
  if (tableReady) return;
  try {
    await q(`
      CREATE TABLE IF NOT EXISTS global_media (
        id         TEXT PRIMARY KEY,
        kind       TEXT NOT NULL,
        mime_type  TEXT NOT NULL,
        data_url   TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    await q(`
      CREATE TABLE IF NOT EXISTS global_media_chunks (
        upload_id   TEXT NOT NULL,
        chunk_index INT NOT NULL,
        chunk_data  TEXT NOT NULL,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
        PRIMARY KEY (upload_id, chunk_index)
      )
    `);
    tableReady = true;
  } catch (err) {
    console.warn("Media table initialization note:", err?.message || err);
  }
}
async function saveInlineMedia(dataUrl, kind, customId) {
  const match = /^data:([^;,]+);base64,/.exec(dataUrl);
  const mimeType = match ? match[1] : kind === "video" ? "video/mp4" : "image/jpeg";
  const normalizedDataUrl = match ? dataUrl : `data:${mimeType};base64,${dataUrl}`;
  await ensureMediaTable();
  const id = customId || `media_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await q(
    "INSERT INTO global_media (id, kind, mime_type, data_url, created_at) VALUES ($1, $2, $3, $4, now()) ON CONFLICT (id) DO UPDATE SET data_url = EXCLUDED.data_url, mime_type = EXCLUDED.mime_type",
    [id, kind, mimeType, normalizedDataUrl]
  );
  return { id, mimeType };
}
async function saveMediaChunk(uploadId, chunkIndex, chunkData) {
  await ensureMediaTable();
  await q(
    "INSERT INTO global_media_chunks (upload_id, chunk_index, chunk_data, created_at) VALUES ($1, $2, $3, now()) ON CONFLICT (upload_id, chunk_index) DO UPDATE SET chunk_data = EXCLUDED.chunk_data",
    [uploadId, Number(chunkIndex), String(chunkData || "")]
  );
}
async function assembleMediaChunks(uploadId, mimeType, kind, customId) {
  await ensureMediaTable();
  const { rows } = await q(
    "SELECT chunk_index, chunk_data FROM global_media_chunks WHERE upload_id = $1 ORDER BY chunk_index ASC",
    [uploadId]
  );
  if (!rows || rows.length === 0) {
    throw new Error("No chunks found for upload " + uploadId);
  }
  const combinedBase64 = rows.map((r) => r.chunk_data).join("");
  const cleanBase64 = combinedBase64.includes("base64,") ? combinedBase64.split("base64,")[1] : combinedBase64;
  const fullDataUrl = `data:${mimeType};base64,${cleanBase64}`;
  const saved = await saveInlineMedia(fullDataUrl, kind, customId);
  await q("DELETE FROM global_media_chunks WHERE upload_id = $1", [uploadId]).catch(() => {
  });
  return { ...saved, size: Math.floor(cleanBase64.length * 3 / 4) };
}
async function getInlineMedia(id) {
  if (!id) return null;
  await ensureMediaTable();
  const { rows } = await q("SELECT mime_type, data_url FROM global_media WHERE id = $1", [id]);
  return rows[0] || null;
}
function streamBufferWithRange(req, res, buffer, mimeType) {
  const total = buffer.length;
  const range = req.headers?.range;
  const commonHeaders = {
    "Accept-Ranges": "bytes",
    "Content-Type": mimeType || "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
    "Access-Control-Allow-Origin": "*"
  };
  if (range) {
    const parts = String(range).replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? Math.min(parseInt(parts[1], 10), total - 1) : total - 1;
    if (isNaN(start) || isNaN(end) || start >= total || end >= total || start > end) {
      res.writeHead(416, {
        ...commonHeaders,
        "Content-Range": `bytes */${total}`
      });
      res.end();
      return;
    }
    const chunkLength = end - start + 1;
    res.writeHead(206, {
      ...commonHeaders,
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(chunkLength)
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(buffer.subarray(start, end + 1));
    return;
  }
  res.writeHead(200, {
    ...commonHeaders,
    "Content-Length": String(total)
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(buffer);
}

// backend/me/reciters.ts
var mapRow = (r) => ({
  id: r.id,
  name: r.name,
  style: r.style ?? "Custom",
  serverUrl: r.server_url || "",
  ...r.image_url ? { imageUrl: r.image_url } : {}
});
var handler8 = async (req, res) => {
  try {
    const user = await requireAuth(req, res);
    if (!user) return;
    if (req.method === "GET") {
      const { rows } = await qWithFallback([
        {
          text: "SELECT id, name, style, server_url, image_url FROM custom_reciters WHERE user_uid = $1 ORDER BY created_at",
          params: [user.uid]
        },
        {
          // custom_reciters.image_url not migrated yet (run `node scripts/apply-schema.mjs`).
          text: "SELECT id, name, style, server_url FROM custom_reciters WHERE user_uid = $1 ORDER BY created_at",
          params: [user.uid]
        }
      ]);
      return sendJson(res, 200, { reciters: rows.map(mapRow) });
    }
    if (req.method === "POST") {
      const body = await readJsonLarge(req);
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const serverUrl = typeof body.serverUrl === "string" ? body.serverUrl.trim() : "";
      const style = typeof body.style === "string" ? body.style : "Custom";
      const imageUrl = cleanImageUrl(body.imageUrl);
      const id = typeof body.id === "string" && /^[a-zA-Z0-9_.-]{1,128}$/.test(body.id) ? body.id : `custom_${Date.now()}`;
      if (!name) return sendJson(res, 400, { error: "Reciter name is required." });
      await qWithFallback([
        {
          text: `INSERT INTO custom_reciters (id, user_uid, name, style, server_url, image_url)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, style = EXCLUDED.style,
                   server_url = EXCLUDED.server_url, image_url = EXCLUDED.image_url`,
          params: [id, user.uid, name, style, serverUrl, imageUrl]
        },
        {
          text: `INSERT INTO custom_reciters (id, user_uid, name, style, server_url)
                 VALUES ($1, $2, $3, $4, $5)
                 ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, style = EXCLUDED.style,
                   server_url = EXCLUDED.server_url`,
          params: [id, user.uid, name, style, serverUrl]
        }
      ]);
      return sendJson(res, 201, { reciter: { id, name, style, serverUrl, ...imageUrl ? { imageUrl } : {} } });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("custom reciters failed:", err);
    return sendJson(res, 500, { error: "Could not save reciter." });
  }
};
var reciters_default = handler8;

// backend/me/reciters/[id].ts
init_lib();
var handler9 = async (req, res) => {
  try {
    const user = await requireAuth(req, res);
    if (!user) return;
    if (req.method !== "DELETE") return sendJson(res, 405, { error: "Method not allowed" });
    const id = apiPath(req)[2];
    if (!id) return sendJson(res, 400, { error: "Missing reciter id" });
    await q("DELETE FROM custom_reciters WHERE id = $1 AND user_uid = $2", [id, user.uid]);
    return sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error("delete reciter failed:", err);
    return sendJson(res, 500, { error: "Could not delete reciter." });
  }
};
var id_default = handler9;

// backend/admin/overview.ts
init_lib();
var handler10 = async (req, res) => {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const [users, reciters, ambient] = await Promise.all([
      q('SELECT uid AS "userId", email, display_name AS "displayName", photo_url AS "photoURL", role, created_at AS "createdAt", last_login_at AS "lastLoginAt" FROM users ORDER BY created_at DESC'),
      // Falls back to a query without image_url until `node scripts/apply-schema.mjs` runs.
      qWithFallback([
        { text: 'SELECT id, name, style, server_url AS "serverUrl", image_url AS "imageUrl" FROM global_reciters ORDER BY updated_at DESC' },
        { text: 'SELECT id, name, style, server_url AS "serverUrl" FROM global_reciters ORDER BY updated_at DESC' }
      ]),
      q('SELECT id, video_url AS "videoUrl" FROM ambient_sounds')
    ]);
    const ambientSounds = {};
    for (const row of ambient.rows) {
      ambientSounds[row.id] = row.videoUrl ?? "";
    }
    sendJson(res, 200, { users: users.rows, globalReciters: reciters.rows, ambientSounds });
  } catch (err) {
    console.error("admin overview failed:", err);
    sendJson(res, 500, { error: "Could not load admin data." });
  }
};
var overview_default = handler10;

// backend/admin/reciters.ts
init_lib();
var handler11 = async (req, res) => {
  if (req.method !== "POST" && req.method !== "DELETE") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = await readJsonLarge(req);
    if (req.method === "DELETE" || body.action === "delete") {
      const targetId = typeof body.id === "string" ? body.id.trim() : "";
      if (!targetId) return sendJson(res, 400, { error: "Reciter ID is required." });
      await q("DELETE FROM global_reciters WHERE id = $1", [targetId]);
      return sendJson(res, 200, { ok: true, id: targetId });
    }
    const rawId = typeof body.id === "string" ? body.id.trim() : "";
    const id = /^[a-zA-Z0-9_.-]{1,128}$/.test(rawId) ? rawId : `global_${Date.now()}`;
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const nameArabic = typeof body.nameArabic === "string" ? body.nameArabic.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const serverUrl = typeof body.serverUrl === "string" ? body.serverUrl.trim() : "";
    const rawImage = cleanImageUrl(body.imageUrl);
    const imageUrl = rawImage ? rawImage.replace(/^https?:\/\/localhost(:\d+)?/, "") : null;
    const bio = typeof body.bio === "string" ? body.bio.trim() : "";
    if (!name && !imageUrl && !serverUrl && !bio) {
      return sendJson(res, 400, { error: "Reciter details (name, photo, bio, or server URL) are required." });
    }
    await q("ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS name_arabic TEXT").catch(() => {
    });
    await q("ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS category TEXT").catch(() => {
    });
    await q("ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS bio TEXT").catch(() => {
    });
    await q("ALTER TABLE global_reciters ADD COLUMN IF NOT EXISTS image_url TEXT").catch(() => {
    });
    await qWithFallback([
      {
        text: `INSERT INTO global_reciters (id, name, style, server_url, image_url, name_arabic, category, bio, updated_at)
               VALUES ($1, COALESCE(NULLIF($2, ''), $1), 'Custom Global', $3, $4, NULLIF($5, ''), NULLIF($6, ''), NULLIF($7, ''), now())
               ON CONFLICT (id) DO UPDATE SET 
                 name = CASE WHEN $2 <> '' THEN $2 ELSE global_reciters.name END,
                 server_url = CASE WHEN $3 <> '' THEN $3 ELSE global_reciters.server_url END,
                 image_url = CASE WHEN $4 IS NOT NULL THEN $4 ELSE global_reciters.image_url END,
                 name_arabic = CASE WHEN $5 <> '' THEN $5 ELSE global_reciters.name_arabic END,
                 category = CASE WHEN $6 <> '' THEN $6 ELSE global_reciters.category END,
                 bio = CASE WHEN $7 <> '' THEN $7 ELSE global_reciters.bio END,
                 updated_at = now()`,
        params: [id, name, serverUrl, imageUrl, nameArabic, category, bio]
      },
      {
        text: `INSERT INTO global_reciters (id, name, style, server_url, image_url, updated_at)
               VALUES ($1, COALESCE(NULLIF($2, ''), $1), 'Custom Global', $3, $4, now())
               ON CONFLICT (id) DO UPDATE SET 
                 name = CASE WHEN $2 <> '' THEN $2 ELSE global_reciters.name END,
                 server_url = CASE WHEN $3 <> '' THEN $3 ELSE global_reciters.server_url END,
                 image_url = CASE WHEN $4 IS NOT NULL THEN $4 ELSE global_reciters.image_url END,
                 updated_at = now()`,
        params: [id, name, serverUrl, imageUrl]
      },
      {
        text: `INSERT INTO global_reciters (id, name, style, server_url, updated_at)
               VALUES ($1, COALESCE(NULLIF($2, ''), $1), 'Custom Global', $3, now())
               ON CONFLICT (id) DO UPDATE SET 
                 name = CASE WHEN $2 <> '' THEN $2 ELSE global_reciters.name END,
                 server_url = CASE WHEN $3 <> '' THEN $3 ELSE global_reciters.server_url END,
                 updated_at = now()`,
        params: [id, name, serverUrl]
      }
    ]);
    return sendJson(res, 201, {
      reciter: {
        id,
        name: name || id,
        ...nameArabic ? { nameArabic } : {},
        style: "Custom Global",
        ...category ? { category } : {},
        serverUrl: serverUrl || null,
        ...imageUrl ? { imageUrl } : {},
        ...bio ? { bio } : {}
      }
    });
  } catch (err) {
    console.error("admin reciters failed:", err);
    return sendJson(res, 500, { error: "Could not save global reciter." });
  }
};
var reciters_default2 = handler11;

// backend/admin/role.ts
init_lib();
import crypto4 from "node:crypto";
var handler12 = async (req, res) => {
  if (req.method !== "PUT" && req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = await readJson(req);
    if (req.method === "POST") {
      const action = typeof body.action === "string" ? body.action : "add_user";
      if (action === "delete_user") {
        const userId2 = typeof body.userId === "string" ? body.userId : "";
        if (!userId2) return sendJson(res, 400, { error: "userId is required" });
        await q("DELETE FROM users WHERE uid = $1", [userId2]);
        return sendJson(res, 200, { ok: true });
      }
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const displayName = typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim() : email.split("@")[0];
      const role2 = body.role === "admin" || email === adminEmail() ? "admin" : "user";
      if (!validEmail(email)) {
        return sendJson(res, 400, { error: "Please enter a valid email address." });
      }
      const uid = `usr_${crypto4.randomUUID().slice(0, 8)}`;
      await q(
        "INSERT INTO users (uid, email, password_hash, display_name, role, last_login_at) VALUES ($1, $2, $3, $4, $5, now()) ON CONFLICT (email) DO UPDATE SET display_name = EXCLUDED.display_name, role = EXCLUDED.role",
        [uid, email, null, displayName, role2]
      );
      const { rows } = await q(
        'SELECT uid AS "userId", email, display_name AS "displayName", photo_url AS "photoURL", role, created_at AS "createdAt", last_login_at AS "lastLoginAt" FROM users ORDER BY created_at DESC LIMIT 200'
      );
      return sendJson(res, 200, { ok: true, users: rows });
    }
    const userId = typeof body.userId === "string" ? body.userId : "";
    const role = body.role === "admin" ? "admin" : body.role === "user" ? "user" : null;
    if (!userId || !role) return sendJson(res, 400, { error: "userId and a valid role are required." });
    await q("UPDATE users SET role = $1 WHERE uid = $2", [role, userId]);
    return sendJson(res, 200, { ok: true });
  } catch (err) {
    console.error("admin role update failed:", err);
    return sendJson(res, 500, { error: "Could not update user." });
  }
};
var role_default = handler12;

// backend/admin/ambient.ts
init_lib();
async function ensureTable() {
  await q(`
    CREATE TABLE IF NOT EXISTS global_background_videos (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      video_url   TEXT NOT NULL,
      description TEXT,
      is_default  BOOLEAN DEFAULT false,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}
function sanitizeGlobalVideoUrl(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim().replace(/^https?:\/\/localhost(:\d+)?/, "");
  if (!trimmed) return null;
  if (trimmed.startsWith("blob:") || trimmed.startsWith("custom_vid_") || trimmed.startsWith("upload_")) {
    return null;
  }
  return trimmed;
}
var handler13 = async (req, res) => {
  if (req.method !== "PUT" && req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const body = await readJsonLarge(req);
    if (req.method === "PUT") {
      const sounds = body.sounds && typeof body.sounds === "object" ? body.sounds : {};
      for (const [id, url] of Object.entries(sounds)) {
        if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) continue;
        const videoUrl = sanitizeGlobalVideoUrl(url);
        await q(
          `INSERT INTO ambient_sounds (id, name, video_url, updated_at)
           VALUES ($1, $1, $2, now())
           ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, updated_at = now()`,
          [id, videoUrl]
        );
      }
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === "POST") {
      await ensureTable().catch(() => {
      });
      const action = body.action;
      if (action === "add_video") {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        const videoUrl = sanitizeGlobalVideoUrl(body.videoUrl);
        const description = typeof body.description === "string" ? body.description.trim() : null;
        const isDefault = Boolean(body.isDefault);
        if (!name || !videoUrl) {
          return sendJson(res, 400, { error: "Name and a portable video URL are required." });
        }
        const id = typeof body.id === "string" && /^[a-zA-Z0-9_.-]{1,128}$/.test(body.id) ? body.id : `bg_vid_${Date.now()}`;
        if (isDefault) {
          await q("UPDATE global_background_videos SET is_default = false");
          await q(
            `INSERT INTO ambient_sounds (id, name, video_url, updated_at)
             VALUES ('default', 'Default Video', $1, now())
             ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, updated_at = now()`,
            [videoUrl]
          );
        }
        await q(
          `INSERT INTO global_background_videos (id, name, video_url, description, is_default, created_at)
           VALUES ($1, $2, $3, $4, $5, now())
           ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, name = EXCLUDED.name, is_default = EXCLUDED.is_default`,
          [id, name, videoUrl, description, isDefault]
        );
        return sendJson(res, 201, { video: { id, name, videoUrl, description, isDefault } });
      }
      if (action === "delete_video") {
        const id = typeof body.id === "string" ? body.id : "";
        if (!id) return sendJson(res, 400, { error: "Video ID required" });
        await q("DELETE FROM global_background_videos WHERE id = $1", [id]);
        return sendJson(res, 200, { ok: true });
      }
      if (action === "set_default") {
        const id = typeof body.id === "string" ? body.id : "";
        const videoUrl = sanitizeGlobalVideoUrl(body.videoUrl);
        if (!id && !videoUrl) return sendJson(res, 400, { error: "Video ID or portable URL required" });
        if (id) {
          await q("UPDATE global_background_videos SET is_default = (id = $1)", [id]);
        }
        if (videoUrl) {
          await q(
            `INSERT INTO ambient_sounds (id, name, video_url, updated_at)
             VALUES ('default', 'Default Video', $1, now())
             ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, updated_at = now()`,
            [videoUrl]
          );
        }
        return sendJson(res, 200, { ok: true });
      }
      return sendJson(res, 400, { error: "Unknown action" });
    }
  } catch (err) {
    console.error("admin ambient failed:", err);
    return sendJson(res, 500, { error: err?.message || "Could not save ambient settings." });
  }
};
var ambient_default = handler13;

// backend/admin/media.ts
init_lib();
var KINDS = /* @__PURE__ */ new Set(["image", "video"]);
var handler14 = async (req, res) => {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    let body;
    try {
      body = await readJsonLarge(req);
    } catch (err) {
      return sendJson(res, 413, { error: err?.message || "Upload too large" });
    }
    const kind = KINDS.has(body.kind) ? body.kind : "image";
    const dataUrl = kind === "image" ? cleanPortableImageUrl(body.dataUrl) : cleanPortableVideoUrl(body.dataUrl);
    if (!dataUrl) return sendJson(res, 400, { error: "A valid image or video payload is required." });
    if (!dataUrl.startsWith("data:")) return sendJson(res, 200, { ok: true, url: dataUrl });
    const saved = await saveInlineMedia(dataUrl, kind);
    return sendJson(res, 201, { ok: true, id: saved.id, url: `/api/media/${saved.id}` });
  } catch (err) {
    console.error("admin media upload failed:", err);
    return sendJson(res, 500, { error: "Could not store that upload." });
  }
};
var media_default = handler14;

// backend/media/[id].ts
init_lib();
import fs2 from "node:fs";
import path2 from "node:path";
var UPLOADS_DIR = path2.resolve(process.cwd(), "public/videos/uploads");
var PUBLIC_VIDEOS_DIR = path2.resolve(process.cwd(), "public/videos");
var handler15 = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const url = (req.url || "").split("?")[0];
  const id = decodeURIComponent(url.replace(/^\/api\/media\//, ""));
  if (!/^[A-Za-z0-9_.-]{1,128}$/.test(id)) {
    return sendJson(res, 400, { error: "Invalid media id" });
  }
  try {
    const row = await getInlineMedia(id);
    if (row && row.data_url) {
      const base64 = String(row.data_url).includes(",") ? String(row.data_url).split(",")[1] : String(row.data_url);
      const buffer = Buffer.from(base64, "base64");
      streamBufferWithRange(req, res, buffer, row.mime_type || "application/octet-stream");
      return;
    }
    const safeName = path2.basename(id);
    for (const dir of [UPLOADS_DIR, PUBLIC_VIDEOS_DIR]) {
      const candidate = path2.join(dir, safeName);
      if (fs2.existsSync(candidate)) {
        const buffer = fs2.readFileSync(candidate);
        const ext = path2.extname(safeName).toLowerCase();
        const mimeType = ext === ".mp4" ? "video/mp4" : ext === ".webm" ? "video/webm" : ext === ".mov" ? "video/quicktime" : ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
        streamBufferWithRange(req, res, buffer, mimeType);
        return;
      }
    }
    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    console.error("media fetch failed:", err);
    return sendJson(res, 500, { error: "Could not load that asset." });
  }
};
var id_default2 = handler15;

// backend/health.mjs
async function handler16(_req, res) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/json");
  const health = {
    ok: true,
    functionRuntime: "node",
    databaseUrl: Boolean(process.env.DATABASE_URL),
    authSecret: Boolean(process.env.AUTH_SECRET),
    supabaseUrl: Boolean(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL),
    supabaseAnonKey: Boolean(process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY),
    supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    flwConfigured: Boolean(process.env.FLW_SECRET_KEY),
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  try {
    const { getPool: getPool2, syncStoreFromCloud: syncStoreFromCloud2 } = await Promise.resolve().then(() => (init_lib(), lib_exports));
    const pool2 = await getPool2();
    await pool2.query("SELECT 1");
    health.database = "reachable";
  } catch (err) {
    try {
      const { syncStoreFromCloud: syncStoreFromCloud2 } = await Promise.resolve().then(() => (init_lib(), lib_exports));
      await syncStoreFromCloud2(true);
      health.ok = true;
      health.database = "cloud-store-active";
      health.neonNotice = err && err.message ? err.message.slice(0, 200) : "quota fallback active";
    } catch (cloudErr) {
      health.ok = false;
      health.database = "error";
      health.databaseError = err && err.message ? err.message.slice(0, 200) : "unknown error";
    }
  }
  res.end(JSON.stringify(health));
}

// backend/reciters.ts
init_lib();
function sanitizePublicImageUrl(url) {
  if (!url || typeof url !== "string") return void 0;
  const trimmed = url.trim().replace(/^https?:\/\/localhost(:\d+)?/, "");
  if (!trimmed) return void 0;
  return trimmed;
}
var handler17 = async (_req, res) => {
  try {
    const { rows } = await qWithFallback([
      { text: "SELECT id, name, name_arabic, style, category, bio, server_url, image_url FROM global_reciters" },
      { text: "SELECT id, name, style, server_url, image_url FROM global_reciters" },
      { text: "SELECT id, name, style, server_url FROM global_reciters" }
    ]);
    return sendJson(res, 200, {
      reciters: rows.map((r) => {
        const cleanImg = sanitizePublicImageUrl(r.image_url);
        return {
          id: r.id,
          name: r.name,
          ...r.name_arabic ? { nameArabic: r.name_arabic } : {},
          style: r.style ?? null,
          ...r.category ? { category: r.category } : {},
          ...r.bio ? { bio: r.bio } : {},
          serverUrl: r.server_url ?? null,
          ...cleanImg ? { imageUrl: cleanImg } : {}
        };
      })
    });
  } catch (err) {
    console.warn("public reciters unavailable, using fallback:", err?.message || String(err));
    return sendJson(res, 200, { reciters: [] });
  }
};
var reciters_default3 = handler17;

// backend/ambient.ts
init_lib();

// backend/backgrounds.ts
init_lib();
var seededNasaOnce = false;
async function ensureBackgroundsTable() {
  await q(`
    CREATE TABLE IF NOT EXISTS backgrounds (
      id                   TEXT PRIMARY KEY,
      name_en              TEXT NOT NULL,
      name_ar              TEXT,
      category             TEXT NOT NULL,
      video_url            TEXT NOT NULL,
      video_url_720p       TEXT,
      video_url_480p       TEXT,
      poster_url           TEXT,
      size_bytes           BIGINT DEFAULT 0,
      duration_seconds     NUMERIC DEFAULT 0,
      renditions           JSONB DEFAULT '[]'::jsonb,
      storage_paths        JSONB DEFAULT '[]'::jsonb,
      attribution          TEXT,
      source_url           TEXT,
      creator              TEXT,
      license_name         TEXT,
      license_url          TEXT,
      date_checked         TEXT,
      attribution_required BOOLEAN DEFAULT false,
      sort_order           INT DEFAULT 0,
      is_active            BOOLEAN DEFAULT true,
      is_draft             BOOLEAN DEFAULT false,
      is_premium           BOOLEAN DEFAULT false,
      created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS video_url_720p TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS video_url_480p TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS duration_seconds NUMERIC DEFAULT 0`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS renditions JSONB DEFAULT '[]'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS storage_paths JSONB DEFAULT '[]'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS attribution TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS source_url TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS creator TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS license_name TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS license_url TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS date_checked TEXT`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS attribution_required BOOLEAN DEFAULT false`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ADD COLUMN IF NOT EXISTS is_draft BOOLEAN DEFAULT false`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ALTER COLUMN is_active SET DEFAULT true`).catch(() => {
  });
  await q(`ALTER TABLE backgrounds ALTER COLUMN is_draft SET DEFAULT false`).catch(() => {
  });
  await q(`
    CREATE TABLE IF NOT EXISTS backgrounds_meta (
      id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      version BIGINT NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`
    INSERT INTO backgrounds_meta (id, version, updated_at)
    VALUES (1, 1, now())
    ON CONFLICT (id) DO NOTHING
  `).catch(() => {
  });
  await q(`
    CREATE INDEX IF NOT EXISTS idx_backgrounds_active_sort ON backgrounds (is_active, sort_order ASC, created_at DESC)
  `).catch(() => {
  });
  if (!seededNasaOnce) {
    seededNasaOnce = true;
    for (const nb of APPROVED_NASA_BACKGROUNDS) {
      await q(
        `INSERT INTO backgrounds (
           id, name_en, name_ar, category, video_url, video_url_720p, video_url_480p,
           poster_url, size_bytes, duration_seconds, renditions, storage_paths,
           attribution, sort_order, is_active, is_draft, is_premium,
           source_url, creator, license_name, license_url, date_checked, attribution_required,
           created_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, now())
         ON CONFLICT (id) DO NOTHING`,
        [
          nb.id,
          nb.name_en,
          nb.name_ar,
          nb.category,
          nb.video_url,
          nb.video_url_720p,
          nb.video_url_480p,
          nb.poster_url,
          nb.size_bytes,
          nb.duration_seconds,
          JSON.stringify(nb.renditions || []),
          JSON.stringify(nb.storage_paths || []),
          nb.attribution,
          nb.sort_order,
          nb.is_active,
          nb.is_draft,
          nb.is_premium,
          nb.source_url,
          nb.creator,
          nb.license_name,
          nb.license_url,
          nb.date_checked,
          nb.attribution_required
        ]
      ).catch(() => {
      });
    }
  }
}
async function bumpBackgroundsVersion() {
  let nextVersion = Date.now();
  try {
    const res = await q(
      `UPDATE backgrounds_meta SET version = version + 1, updated_at = now() WHERE id = 1 RETURNING version`
    );
    if (res.rows?.[0]?.version) {
      nextVersion = Number(res.rows[0].version);
    }
  } catch {
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: curr } = await sb.from("backgrounds_meta").select("version").eq("id", 1).maybeSingle();
      const v = Number(curr?.version || 1) + 1;
      nextVersion = Math.max(nextVersion, v);
      await sb.from("backgrounds_meta").upsert(
        { id: 1, version: v, updated_at: (/* @__PURE__ */ new Date()).toISOString() },
        { onConflict: "id" }
      );
    } catch {
    }
  }
  return nextVersion;
}
async function getActiveBackgroundsAndVersion() {
  await ensureBackgroundsTable().catch(() => {
  });
  const byId = /* @__PURE__ */ new Map();
  let hiddenIds = /* @__PURE__ */ new Set();
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from("backgrounds").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          if (row.is_active === false) {
            hiddenIds.add(row.id);
          } else {
            byId.set(row.id, row);
          }
        }
      }
    } catch (e) {
      console.warn("Supabase active backgrounds query fallback:", e);
    }
  }
  try {
    const result = await q(`
      SELECT id, name_en, name_ar, category, video_url, video_url_720p, video_url_480p, poster_url,
             size_bytes, duration_seconds, renditions, attribution, source_url, creator,
             license_name, license_url, date_checked, attribution_required,
             sort_order, is_active, is_draft, is_premium, created_at
      FROM backgrounds
      ORDER BY sort_order ASC, created_at DESC
    `);
    for (const row of result.rows || []) {
      if (row.is_active === false) {
        hiddenIds.add(row.id);
        byId.delete(row.id);
      } else if (!hiddenIds.has(row.id) && !byId.has(row.id)) {
        byId.set(row.id, row);
      }
    }
  } catch (e) {
    console.warn("Local/Postgres active backgrounds query notice:", e);
  }
  const backgrounds = Array.from(byId.values()).sort((a, b) => {
    const sa = Number(a.sort_order ?? 0);
    const sbOrder = Number(b.sort_order ?? 0);
    if (sa !== sbOrder) return sa - sbOrder;
    return String(b.created_at || "").localeCompare(String(a.created_at || ""));
  });
  let version = 1;
  let updated_at = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const metaRes = await q(
      `SELECT version, updated_at FROM backgrounds_meta WHERE id = 1`
    );
    if (metaRes.rows?.[0]) {
      version = Number(metaRes.rows[0].version || 1);
      updated_at = metaRes.rows[0].updated_at || updated_at;
    }
  } catch {
  }
  if (sb) {
    try {
      const { data: meta } = await sb.from("backgrounds_meta").select("version, updated_at").eq("id", 1).maybeSingle();
      if (meta?.version && Number(meta.version) > version) {
        version = Number(meta.version);
        updated_at = meta.updated_at || updated_at;
      }
    } catch {
    }
  }
  return { backgrounds, version, updated_at };
}
var handler18 = async (req, res) => {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    const { backgrounds, version, updated_at } = await getActiveBackgroundsAndVersion();
    const urlObj = new URL(req.url || "/api/backgrounds", "http://localhost");
    if (urlObj.searchParams.get("version_only") === "1") {
      return sendJson(res, 200, {
        version,
        count: backgrounds.length,
        updated_at
      });
    }
    return sendJson(res, 200, {
      backgrounds,
      version,
      updated_at
    });
  } catch (err) {
    console.error("Failed to load backgrounds:", err);
    return sendJson(res, 500, { error: "Failed to load backgrounds" });
  }
};
var backgrounds_default = handler18;

// backend/ambient.ts
function normalizeStoredVideoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const url = rawUrl.trim().replace(/^https?:\/\/localhost(:\d+)?/, "");
  if (!url || url.startsWith("blob:")) return null;
  return url;
}
var handler19 = async (req, res) => {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const { backgrounds, version, updated_at } = await getActiveBackgroundsAndVersion();
    const ambient = await q(
      "SELECT id, video_url FROM ambient_sounds WHERE video_url IS NOT NULL"
    );
    const ambientSounds = {};
    let activeDefaultVideoUrl = null;
    for (const row of ambient.rows) {
      const validUrl = normalizeStoredVideoUrl(row.video_url);
      if (validUrl) {
        ambientSounds[row.id] = validUrl;
        if (row.id === "default" || row.id === "active" || row.id === "global") {
          activeDefaultVideoUrl = validUrl;
        }
      }
    }
    const videos = [];
    for (const r of backgrounds) {
      const validUrl = normalizeStoredVideoUrl(r.video_url);
      if (validUrl) {
        videos.push({
          id: r.id,
          name: r.name_en,
          category: r.category || "nature",
          videoUrl: validUrl,
          videoUrl720p: normalizeStoredVideoUrl(r.video_url_720p) || validUrl,
          videoUrl480p: normalizeStoredVideoUrl(r.video_url_480p) || void 0,
          posterUrl: r.poster_url || void 0,
          poster_url: r.poster_url || void 0,
          renditions: Array.isArray(r.renditions) ? r.renditions : void 0,
          attribution: r.attribution || void 0,
          sourceUrl: r.source_url || void 0,
          creator: r.creator || void 0,
          licenseName: r.license_name || void 0,
          licenseUrl: r.license_url || void 0,
          dateChecked: r.date_checked || void 0,
          attributionRequired: Boolean(r.attribution_required),
          sizeBytes: Number(r.size_bytes || 0),
          durationSeconds: Number(r.duration_seconds || 0),
          isActive: true,
          isDefault: videos.length === 0
        });
      }
    }
    try {
      const vidRes = await q(
        "SELECT id, name, video_url, description, is_default FROM global_background_videos ORDER BY is_default DESC, created_at DESC"
      );
      for (const r of vidRes.rows) {
        const validUrl = normalizeStoredVideoUrl(r.video_url);
        if (validUrl && !videos.some((v) => v.videoUrl === validUrl || v.id === r.id)) {
          videos.push({
            id: r.id,
            name: r.name,
            videoUrl: validUrl,
            description: r.description || void 0,
            isDefault: videos.length === 0 && Boolean(r.is_default)
          });
        }
      }
    } catch {
    }
    const defVid = videos.find((v) => v.isDefault) || videos[0];
    if (defVid && !activeDefaultVideoUrl) {
      activeDefaultVideoUrl = defVid.videoUrl;
    }
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    return sendJson(res, 200, {
      ambientSounds,
      videos,
      activeDefaultVideoUrl,
      version,
      updated_at
    });
  } catch (err) {
    return sendJson(res, 200, {
      ambientSounds: {},
      videos: [],
      activeDefaultVideoUrl: null,
      version: 1
    });
  }
};
var ambient_default2 = handler19;

// backend/media.ts
init_lib();
import fs3 from "node:fs";
import path3 from "node:path";
import crypto5 from "node:crypto";
var UPLOADS_DIR2 = path3.resolve(process.cwd(), "public/videos/uploads");
function ensureUploadsDir() {
  try {
    if (!fs3.existsSync(UPLOADS_DIR2)) {
      fs3.mkdirSync(UPLOADS_DIR2, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}
async function recordVideoInAmbientDb(id, name, publicUrl, isDefault) {
  try {
    await q(`
      CREATE TABLE IF NOT EXISTS global_background_videos (
        id          TEXT PRIMARY KEY,
        name        TEXT NOT NULL,
        video_url   TEXT NOT NULL,
        description TEXT,
        is_default  BOOLEAN DEFAULT false,
        created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
    if (isDefault) {
      await q("UPDATE global_background_videos SET is_default = false");
      await q(
        `INSERT INTO ambient_sounds (id, name, video_url, updated_at)
         VALUES ('default', 'Default Video', $1, now())
         ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, updated_at = now()`,
        [publicUrl]
      );
    }
    await q(
      `INSERT INTO global_background_videos (id, name, video_url, description, is_default, created_at)
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT (id) DO UPDATE SET video_url = EXCLUDED.video_url, name = EXCLUDED.name, is_default = EXCLUDED.is_default`,
      [id, name, publicUrl, "Uploaded by admin", isDefault]
    );
  } catch (dbErr) {
    console.warn("DB recording for video skipped:", dbErr);
  }
}
async function mediaHandler(req, res) {
  const urlObj = new URL(req.url || "/", "http://localhost");
  const pathname = urlObj.pathname;
  if (req.method === "POST") {
    try {
      const body = await readJsonLarge(req);
      const action = typeof body.action === "string" ? body.action : "upload";
      const filename = typeof body.filename === "string" ? body.filename.trim() : `media_${Date.now()}`;
      const name = typeof body.name === "string" ? body.name.trim() : filename;
      const isDefault = Boolean(body.isDefault);
      const mediaType = typeof body.type === "string" && body.type ? body.type : filename.endsWith(".mp4") ? "video/mp4" : filename.endsWith(".webm") ? "video/webm" : "image/jpeg";
      const kind = mediaType.startsWith("video") || filename.endsWith(".mp4") || filename.endsWith(".webm") ? "video" : "image";
      if (action === "chunk") {
        const uploadId = typeof body.uploadId === "string" ? body.uploadId.trim() : "";
        const chunkIndex = Number(body.chunkIndex ?? 0);
        const totalChunks = Number(body.totalChunks ?? 1);
        const chunkData = typeof body.chunkData === "string" ? body.chunkData : "";
        if (!uploadId || !chunkData) {
          return sendJson(res, 400, { error: "Missing uploadId or chunkData." });
        }
        await saveMediaChunk(uploadId, chunkIndex, chunkData);
        const isLastChunk = Boolean(body.finalize) || chunkIndex + 1 >= totalChunks;
        if (!isLastChunk) {
          return sendJson(res, 200, {
            ok: true,
            chunkIndex,
            totalChunks,
            complete: false
          });
        }
        const assembled = await assembleMediaChunks(uploadId, mediaType, kind);
        const publicUrl2 = `/api/media/${assembled.id}`;
        if (kind === "video") {
          await recordVideoInAmbientDb(`bg_vid_${assembled.id}`, name, publicUrl2, isDefault);
        }
        return sendJson(res, 201, {
          ok: true,
          complete: true,
          id: assembled.id,
          url: publicUrl2,
          name,
          size: assembled.size,
          isDefault
        });
      }
      const dataStr = typeof body.data === "string" ? body.data.trim() : "";
      if (!dataStr) {
        return sendJson(res, 400, { error: "No media data provided." });
      }
      if (dataStr.startsWith("http://") || dataStr.startsWith("https://") || dataStr.startsWith("/api/media/")) {
        const cleanUrl = dataStr.replace(/^https?:\/\/localhost(:\d+)?/, "");
        return sendJson(res, 200, {
          ok: true,
          id: path3.basename(cleanUrl),
          url: cleanUrl,
          name,
          size: 0,
          isDefault
        });
      }
      const base64Data = dataStr.includes("base64,") ? dataStr.split("base64,")[1] : dataStr;
      const buffer = Buffer.from(base64Data, "base64");
      let ext = path3.extname(filename).toLowerCase();
      if (!ext) {
        if (mediaType.includes("mp4")) ext = ".mp4";
        else if (mediaType.includes("webm")) ext = ".webm";
        else if (mediaType.includes("png")) ext = ".png";
        else ext = ".jpg";
      }
      const safeId = `media_${kind}_${Date.now()}_${crypto5.randomBytes(4).toString("hex")}`;
      const safeFilename = `${safeId}${ext}`;
      const saved = await saveInlineMedia(
        `data:${mediaType};base64,${base64Data}`,
        kind,
        safeId
      );
      const publicUrl = `/api/media/${saved.id}`;
      if (ensureUploadsDir()) {
        try {
          fs3.writeFileSync(path3.join(UPLOADS_DIR2, safeFilename), buffer);
        } catch {
        }
      }
      if (kind === "video") {
        await recordVideoInAmbientDb(`bg_vid_${saved.id}`, name, publicUrl, isDefault);
      }
      return sendJson(res, 201, {
        ok: true,
        id: saved.id,
        url: publicUrl,
        name,
        size: buffer.length,
        isDefault
      });
    } catch (err) {
      console.error("Media upload error:", err);
      return sendJson(res, 500, { error: err.message || "Failed to upload media." });
    }
  }
  if (req.method === "GET" || req.method === "HEAD") {
    const fileParam = urlObj.searchParams.get("file") || pathname.replace(/^\/api\/media\/?/, "");
    if (!fileParam) {
      return sendJson(res, 400, { error: "Missing file parameter" });
    }
    const cleanId = decodeURIComponent(fileParam).replace(/\.[^/.]+$/, "");
    try {
      const row = await getInlineMedia(fileParam) || await getInlineMedia(cleanId);
      if (row && row.data_url) {
        const base64 = String(row.data_url).includes(",") ? String(row.data_url).split(",")[1] : String(row.data_url);
        const buffer2 = Buffer.from(base64, "base64");
        streamBufferWithRange(req, res, buffer2, row.mime_type || "application/octet-stream");
        return;
      }
    } catch (err) {
      console.warn("DB media lookup fallback:", err);
    }
    const safeFilename = path3.basename(fileParam);
    let filePath = path3.join(UPLOADS_DIR2, safeFilename);
    if (!fs3.existsSync(filePath)) {
      const publicVideosPath = path3.resolve(process.cwd(), "public/videos", safeFilename);
      if (fs3.existsSync(publicVideosPath)) {
        filePath = publicVideosPath;
      } else {
        return sendJson(res, 404, { error: "File not found" });
      }
    }
    const buffer = fs3.readFileSync(filePath);
    const ext = path3.extname(safeFilename).toLowerCase();
    const contentType = ext === ".mp4" ? "video/mp4" : ext === ".webm" ? "video/webm" : ext === ".png" ? "image/png" : "image/jpeg";
    streamBufferWithRange(req, res, buffer, contentType);
    return;
  }
  sendJson(res, 405, { error: "Method not allowed" });
}

// backend/payments/verify.ts
init_lib();

// backend/lib/flutterwave.ts
var SECRET_KEY_VARS = [
  "FLW_SECRET_KEY",
  "FLUTTERWAVE_SECRET_KEY",
  "FLW_SECRET",
  "FLUTTERWAVE_SECRET",
  "VITE_FLW_SECRET_KEY",
  "VITE_FLUTTERWAVE_SECRET_KEY"
];
var PUBLIC_KEY_VARS = [
  "FLW_PUBLIC_KEY",
  "FLUTTERWAVE_PUBLIC_KEY",
  "VITE_FLW_PUBLIC_KEY",
  "VITE_FLUTTERWAVE_PUBLIC_KEY",
  "FLW_PUB_KEY"
];
var WEBHOOK_HASH_VARS = [
  "FLW_WEBHOOK_HASH",
  "FLUTTERWAVE_WEBHOOK_HASH",
  "FLW_SECRET_HASH",
  "FLUTTERWAVE_SECRET_HASH"
];
function cleanKey(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().replace(/^['"]|['"]$/g, "");
}
function getFlutterwaveSecretKey() {
  for (const name of SECRET_KEY_VARS) {
    const val = process.env[name];
    if (typeof val === "string" && val.trim()) {
      const cleaned = cleanKey(val);
      if (cleaned && !cleaned.includes("placeholder")) {
        return cleaned;
      }
    }
  }
  return "";
}
function getFlutterwaveWebhookHash() {
  for (const name of WEBHOOK_HASH_VARS) {
    const val = process.env[name];
    if (typeof val === "string" && val.trim()) {
      const cleaned = cleanKey(val);
      if (cleaned && !cleaned.includes("placeholder")) {
        return cleaned;
      }
    }
  }
  return "";
}
function getFlutterwaveEnvInfo() {
  let foundSecretVar = null;
  let rawSecretVal = "";
  for (const name of SECRET_KEY_VARS) {
    if (process.env[name]) {
      foundSecretVar = name;
      rawSecretVal = process.env[name];
      break;
    }
  }
  let foundPublicVar = null;
  let rawPublicVal = "";
  for (const name of PUBLIC_KEY_VARS) {
    if (process.env[name]) {
      foundPublicVar = name;
      rawPublicVal = process.env[name];
      break;
    }
  }
  let foundWebhookVar = null;
  for (const name of WEBHOOK_HASH_VARS) {
    if (process.env[name]) {
      foundWebhookVar = name;
      break;
    }
  }
  const cleanSecret = cleanKey(rawSecretVal);
  const cleanPublic = cleanKey(rawPublicVal);
  const warnings = [];
  if (!cleanSecret) {
    warnings.push("Flutterwave Secret Key is missing. Add FLW_SECRET_KEY or FLUTTERWAVE_SECRET_KEY in Vercel environment variables.");
  } else {
    if (rawSecretVal.startsWith('"') || rawSecretVal.startsWith("'")) {
      warnings.push(`Your secret key (${foundSecretVar}) has quotation marks in Vercel. In Vercel, paste only the raw key.`);
    }
    if (rawSecretVal !== rawSecretVal.trim()) {
      warnings.push(`Your secret key (${foundSecretVar}) has leading or trailing spaces. Trim the key in Vercel.`);
    }
    if (cleanSecret.startsWith("FLWPUBK")) {
      warnings.push(`CRITICAL: Your secret key variable (${foundSecretVar}) contains a Public Key (starts with FLWPUBK). It must be your Secret Key (starts with FLWSECK).`);
    }
  }
  const secretMode = cleanSecret.includes("TEST") ? "TEST" : cleanSecret.startsWith("FLWSECK") ? "LIVE" : "UNKNOWN";
  const publicMode = cleanPublic.includes("TEST") ? "TEST" : cleanPublic.startsWith("FLWPUBK") ? "LIVE" : "UNKNOWN";
  if (cleanSecret && cleanPublic && secretMode !== "UNKNOWN" && publicMode !== "UNKNOWN" && secretMode !== publicMode) {
    warnings.push(`Mode mismatch: Secret Key is in ${secretMode} mode, while Public Key is in ${publicMode} mode.`);
  }
  const secretPrefix = cleanSecret.length >= 10 ? `${cleanSecret.slice(0, 10)}...` : cleanSecret ? "Configured" : "Not Set";
  const publicPrefix = cleanPublic.length >= 10 ? `${cleanPublic.slice(0, 10)}...` : cleanPublic ? "Configured" : "Not Set";
  return {
    hasSecret: Boolean(cleanSecret),
    hasPublic: Boolean(cleanPublic),
    hasWebhookHash: Boolean(foundWebhookVar),
    secretKeyName: foundSecretVar,
    publicKeyName: foundPublicVar,
    secretPrefix,
    publicPrefix,
    secretMode,
    publicMode,
    warnings
  };
}

// backend/lib/referrals-server.ts
import crypto6 from "node:crypto";
var REFERRAL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var DEFAULT_REFERRAL_SETTINGS = {
  referrals_enabled: false,
  commission_rate_bps: 1e3,
  // 10%
  commission_base: "net",
  commission_mode: "months",
  commission_months: 3,
  hold_days: 14,
  min_payout_kobo: 1e5,
  // ₦1,000.00
  referred_user_reward_days: 3,
  late_code_window_days: 7,
  payout_fee_payer: "ambassador",
  rounding_mode: "half_up",
  default_flw_fee_bps: 200,
  // 2.00%
  default_vat_bps: 750
  // 7.50%
};
function normalizeReferralCode(raw) {
  if (typeof raw !== "string") return "";
  return raw.trim().toUpperCase().replace(/\s+/g, "");
}
function isValidReferralCodeFormat(code) {
  return /^[A-Z2-9][A-Z0-9-]{2,30}[A-Z0-9]$/.test(code);
}
function generateSafeReferralCode(length = 8) {
  const bytes = crypto6.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += REFERRAL_ALPHABET[bytes[i] % REFERRAL_ALPHABET.length];
  }
  return out;
}
var warnedMissingHashSalt = false;
function getHashSalt() {
  const configured = process.env.REFERRAL_HASH_SALT || process.env.AUTH_SECRET;
  if (configured && configured.trim()) return configured.trim();
  const isDeployed = Boolean(process.env.VERCEL || process.env.NODE_ENV === "production");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (isDeployed) {
    if (serviceKey) {
      if (!warnedMissingHashSalt) {
        warnedMissingHashSalt = true;
        console.error(
          "[referrals] SECURITY WARNING: REFERRAL_HASH_SALT (or AUTH_SECRET) is not set. Set REFERRAL_HASH_SALT in environment variables; using deterministic domain-separated service salt until configured."
        );
      }
      return crypto6.createHmac("sha256", serviceKey).update("nooraya:referral-privacy-salt:v1").digest("hex");
    }
    throw new Error("REFERRAL_HASH_SALT (or AUTH_SECRET) must be configured in production.");
  }
  if (!warnedMissingHashSalt && process.env.NODE_ENV !== "test") {
    warnedMissingHashSalt = true;
    console.warn("[referrals] Using deterministic local-dev privacy hash salt because REFERRAL_HASH_SALT is unset.");
  }
  return "nooraya-local-dev-hash-salt-v1";
}
function isProductionRuntime() {
  return Boolean(process.env.VERCEL || process.env.NODE_ENV === "production");
}
function isValidFlutterwaveKey(key) {
  if (typeof key !== "string") return false;
  const trimmed = key.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed) return false;
  return !trimmed.toLowerCase().includes("placeholder");
}
function isUnverifiedTestModeAllowed() {
  if (isProductionRuntime()) return false;
  return process.env.ALLOW_UNVERIFIED_TEST_PAYMENTS === "true";
}
function hashPrivacySignal(value) {
  const clean = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!clean) return null;
  return crypto6.createHmac("sha256", getHashSalt()).update(clean).digest("hex");
}
function getClientIpHash(req) {
  const fwd = req.headers["x-forwarded-for"];
  const rawIp = (typeof fwd === "string" ? fwd.split(",")[0] : "") || (typeof req.headers["x-real-ip"] === "string" ? req.headers["x-real-ip"] : "") || req.socket?.remoteAddress || "";
  return hashPrivacySignal(rawIp);
}
function nairaToKobo(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n * 100);
}
function calculateCommissionKobo(baseKobo, rateBps, roundingMode = "half_up") {
  if (!Number.isFinite(baseKobo) || !Number.isFinite(rateBps)) return 0;
  if (baseKobo <= 0 || rateBps <= 0) return 0;
  const base = BigInt(Math.trunc(baseKobo));
  const rate = BigInt(Math.trunc(rateBps));
  const numerator = base * rate;
  if (roundingMode === "floor") {
    return Number(numerator / 10000n);
  }
  return Number((numerator + 5000n) / 10000n);
}
function estimateFlutterwaveLocalFeeKobo(grossKobo, feeBps = 200, vatBps = 750) {
  if (grossKobo <= 0) return 0;
  const baseFee = calculateCommissionKobo(grossKobo, feeBps, "half_up");
  const vat = calculateCommissionKobo(baseFee, vatBps, "half_up");
  return baseFee + vat;
}
function extractFlutterwaveFeeAndSettlement(flwData, grossKobo, settings = DEFAULT_REFERRAL_SETTINGS) {
  const rawAppFee = flwData?.app_fee;
  const rawSettled = flwData?.amount_settled;
  const hasAppFee = rawAppFee !== void 0 && rawAppFee !== null && Number.isFinite(Number(rawAppFee)) && Number(rawAppFee) >= 0;
  const hasSettled = rawSettled !== void 0 && rawSettled !== null && Number.isFinite(Number(rawSettled)) && Number(rawSettled) >= 0;
  const rawSettledKobo = hasSettled ? nairaToKobo(rawSettled) : null;
  const amountSettledKobo = rawSettledKobo !== null && rawSettledKobo >= 0 && rawSettledKobo <= grossKobo ? rawSettledKobo : null;
  let appFeeKobo;
  if (hasAppFee && Number(rawAppFee) > 0) {
    appFeeKobo = Math.min(grossKobo, nairaToKobo(rawAppFee));
  } else if (amountSettledKobo !== null) {
    appFeeKobo = Math.max(0, grossKobo - amountSettledKobo);
  } else {
    appFeeKobo = Math.min(
      grossKobo,
      estimateFlutterwaveLocalFeeKobo(
        grossKobo,
        settings.default_flw_fee_bps,
        settings.default_vat_bps
      )
    );
  }
  const netKobo = amountSettledKobo !== null ? amountSettledKobo : Math.max(0, grossKobo - appFeeKobo);
  const card = flwData?.card;
  const meta = flwData?.meta || {};
  const fpSource = card?.first_6digits && card?.last_4digits ? `card:${card.first_6digits}:${card.last_4digits}:${card.issuer || ""}` : meta?.originatoraccountnumber ? `bank:${meta.originatoraccountnumber}:${meta.bankname || ""}` : null;
  return {
    appFeeKobo,
    amountSettledKobo,
    netKobo,
    paymentType: typeof flwData?.payment_type === "string" ? flwData.payment_type : null,
    paymentFingerprintHash: hashPrivacySignal(fpSource)
  };
}
function escapeCsvCell(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
async function getReferralSettingsServer() {
  const sb = getSupabaseAdmin();
  if (!sb) return { ...DEFAULT_REFERRAL_SETTINGS };
  try {
    const { data, error } = await sb.from("referral_settings").select("*").eq("id", 1).maybeSingle();
    if (!error && data) {
      return {
        referrals_enabled: Boolean(data.referrals_enabled),
        commission_rate_bps: Number(data.commission_rate_bps ?? DEFAULT_REFERRAL_SETTINGS.commission_rate_bps),
        commission_base: data.commission_base === "gross" ? "gross" : "net",
        commission_mode: data.commission_mode === "first_payment" || data.commission_mode === "lifetime" ? data.commission_mode : "months",
        commission_months: Number(data.commission_months ?? 3),
        hold_days: Number(data.hold_days ?? 14),
        min_payout_kobo: Number(data.min_payout_kobo ?? 1e5),
        referred_user_reward_days: Number(data.referred_user_reward_days ?? 3),
        late_code_window_days: Number(data.late_code_window_days ?? 7),
        payout_fee_payer: data.payout_fee_payer === "platform" ? "platform" : "ambassador",
        rounding_mode: data.rounding_mode === "floor" ? "floor" : "half_up",
        default_flw_fee_bps: Number(data.default_flw_fee_bps ?? 200),
        default_vat_bps: Number(data.default_vat_bps ?? 750),
        updated_at: data.updated_at
      };
    }
  } catch (err) {
    console.warn("[referrals] Failed to read referral_settings:", err);
  }
  return { ...DEFAULT_REFERRAL_SETTINGS };
}
async function ensureUserReferralCode(userId) {
  const sb = getSupabaseAdmin();
  if (!sb || !userId) {
    return { standardCode: null, vanityCode: null, activeShareCode: null };
  }
  const { data: codes } = await sb.from("referral_codes").select("id, code, is_vanity, is_active").eq("user_id", userId).order("is_vanity", { ascending: false });
  let standard = (codes || []).find((c) => !c.is_vanity && c.is_active)?.code || null;
  const vanity = (codes || []).find((c) => c.is_vanity && c.is_active)?.code || null;
  if (!standard) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateSafeReferralCode(8);
      const { data: inserted, error } = await sb.from("referral_codes").insert({
        user_id: userId,
        code: candidate,
        is_vanity: false,
        is_active: true
      }).select("code").maybeSingle();
      if (!error && inserted?.code) {
        standard = inserted.code;
        break;
      }
      if (error?.code === "23505") {
        const { data: retry } = await sb.from("referral_codes").select("code").eq("user_id", userId).eq("is_vanity", false).maybeSingle();
        if (retry?.code) {
          standard = retry.code;
          break;
        }
      }
    }
  }
  return {
    standardCode: standard,
    vanityCode: vanity,
    activeShareCode: vanity || standard
  };
}
async function resolveSupabaseProfileId(user) {
  const sb = getSupabaseAdmin();
  if (!sb) return null;
  if (user.uid && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.uid)) {
    const { data } = await sb.from("profiles").select("id").eq("id", user.uid).maybeSingle();
    if (data?.id) return data.id;
  }
  if (user.email) {
    const { data } = await sb.from("profiles").select("id").ilike("email", user.email.trim()).maybeSingle();
    if (data?.id) return data.id;
  }
  return null;
}
async function writeReferralAuditLog(entry) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await sb.from("referral_audit_log").insert({
      actor_user_id: entry.actorUserId || null,
      actor_role: entry.actorRole || "system",
      action: entry.action,
      entity_type: entry.entityType,
      entity_id: entry.entityId || null,
      old_values: entry.oldValues || null,
      new_values: entry.newValues || null,
      reason: entry.reason || null
    });
  } catch (err) {
    console.warn("[referrals] audit log write skipped:", err);
  }
}
async function logReferralRejection(entry) {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  try {
    await sb.from("referral_rejections").insert({
      attempted_user_id: entry.attemptedUserId || null,
      attempted_code: entry.attemptedCode.slice(0, 64),
      reason: entry.reason,
      ip_hash: entry.ipHash || null,
      device_fingerprint_hash: entry.deviceHash || null,
      metadata: entry.metadata || {}
    });
  } catch (err) {
    console.warn("[referrals] rejection log skipped:", err);
  }
}
function isUserAdmin(user) {
  if (!user) return false;
  const adminEmail2 = (process.env.ADMIN_EMAIL || "ibrahimfaruqolamilekan4@gmail.com").toLowerCase();
  return user.role === "admin" || Boolean(user.email) && String(user.email).toLowerCase() === adminEmail2;
}

// backend/payments/verify.ts
async function handler20(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const user = await requireAuth(req, res);
  if (!user) return;
  try {
    const body = await readJson(req);
    const { transaction_id, tx_ref, plan_code = "premium_monthly" } = body;
    if (!transaction_id) {
      return sendJson(res, 400, { error: "Transaction ID is required." });
    }
    const txIdStr = String(transaction_id).trim();
    const flwSecretKey = getFlutterwaveSecretKey();
    const hasValidKey = isValidFlutterwaveKey(flwSecretKey);
    const allowMock = isUnverifiedTestModeAllowed();
    const plan = await getPlanByCode(plan_code);
    if (!plan || !plan.is_active) {
      return sendJson(res, 400, { error: "Selected plan is not currently available." });
    }
    let isVerified = false;
    let verifiedAmount = 0;
    let verifiedCurrency = "NGN";
    let verifiedTxRef = tx_ref || "";
    let flwRef = null;
    let flwPayloadData = null;
    if (hasValidKey) {
      const flwRes = await fetch(
        `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txIdStr)}/verify`,
        {
          headers: {
            Authorization: `Bearer ${flwSecretKey}`,
            "Content-Type": "application/json"
          }
        }
      );
      if (!flwRes.ok) {
        const errData = await flwRes.json().catch(() => ({}));
        return sendJson(res, 400, {
          error: errData.message || "Unable to verify transaction with Flutterwave."
        });
      }
      const flwData = await flwRes.json();
      if (flwData?.status !== "success" || flwData?.data?.status !== "successful") {
        return sendJson(res, 400, {
          error: "Transaction was not successful or has been cancelled."
        });
      }
      verifiedAmount = Number(flwData?.data?.amount || 0);
      verifiedCurrency = (flwData?.data?.currency || "NGN").toUpperCase();
      verifiedTxRef = flwData?.data?.tx_ref || verifiedTxRef;
      flwRef = flwData?.data?.flw_ref || null;
      flwPayloadData = flwData?.data || null;
      isVerified = true;
    } else if (allowMock) {
      console.warn("[Payments] Non-production ALLOW_UNVERIFIED_TEST_PAYMENTS mock verification used.");
      isVerified = Boolean(txIdStr);
      verifiedAmount = plan.amount;
      verifiedCurrency = plan.currency || "NGN";
    } else {
      console.error("[Payments] FLW_SECRET_KEY is missing or placeholder; refusing unverified payment verification.");
      return sendJson(res, 503, {
        error: "Payment verification gateway is not configured on the server."
      });
    }
    if (!isVerified) {
      return sendJson(res, 400, { error: "Payment verification failed." });
    }
    if (verifiedCurrency !== (plan.currency || "NGN").toUpperCase()) {
      return sendJson(res, 400, {
        error: `Currency mismatch: expected ${plan.currency}, received ${verifiedCurrency}.`
      });
    }
    if (verifiedAmount < plan.amount) {
      return sendJson(res, 400, {
        error: `Underpayment detected: received \u20A6${verifiedAmount}, required \u20A6${plan.amount}.`
      });
    }
    const finalTxRef = verifiedTxRef || `qf-card-${Date.now()}-${user.uid.slice(0, 8)}`;
    const existing = await getPaymentByTxRef(finalTxRef);
    const finalStatus = verifiedAmount > plan.amount ? "overpaid" : "successful";
    if (existing && (existing.status === "successful" || existing.status === "overpaid")) {
      return sendJson(res, 200, {
        ok: true,
        success: true,
        isPremium: true,
        alreadyProcessed: true,
        amount: verifiedAmount,
        plan: plan.code,
        message: "Premium membership is already active for this payment."
      });
    }
    if (!existing) {
      await createPaymentRecord({
        user_id: user.uid,
        plan_code: plan.code,
        amount: plan.amount,
        currency: plan.currency || "NGN",
        tx_ref: finalTxRef,
        method: "card",
        status: "pending",
        flw_id: txIdStr,
        flw_ref: flwRef,
        expiry_date: new Date(Date.now() + 60 * 60 * 1e3).toISOString(),
        metadata: {
          verified_amount: verifiedAmount,
          verified_at: (/* @__PURE__ */ new Date()).toISOString()
        }
      });
    }
    const verifiedByApi = hasValidKey;
    const feeDetails = extractFlutterwaveFeeAndSettlement(
      flwPayloadData,
      nairaToKobo(verifiedAmount),
      await getReferralSettingsServer()
    );
    const outcome = await completeVerifiedPaymentAndCommission({
      txRef: finalTxRef,
      finalStatus,
      flwId: txIdStr,
      flwRef,
      amountPaid: verifiedAmount,
      appFeeKobo: feeDetails.appFeeKobo,
      amountSettledKobo: feeDetails.amountSettledKobo,
      flwPaymentType: feeDetails.paymentType,
      paymentFingerprintHash: feeDetails.paymentFingerprintHash,
      durationDays: plan.duration_days,
      verifiedByFlwApi: verifiedByApi,
      userId: user.uid,
      userEmail: user.email,
      planCode: plan.code
    });
    return sendJson(res, 200, {
      ok: true,
      success: true,
      isPremium: outcome.isPremium,
      expiresAt: outcome.expiresAt,
      bonusDaysGranted: outcome.bonusDaysGranted,
      amount: verifiedAmount,
      plan: plan.code,
      message: "Premium membership activated successfully!"
    });
  } catch (err) {
    console.error("[Payments] Verify error:", err);
    return sendJson(res, 500, {
      error: err?.message || "Payment verification failed. Please contact support."
    });
  }
}

// backend/payments/webhook.ts
init_lib();
import crypto7 from "node:crypto";
function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto7.timingSafeEqual(bufA, bufB);
}
async function handler21(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const secretHash = getFlutterwaveWebhookHash();
  const signature = String(req.headers["verif-hash"] || "").trim();
  const allowUnsignedLocal = isUnverifiedTestModeAllowed() && process.env.ALLOW_UNSIGNED_WEBHOOK_LOCAL === "true";
  if (!secretHash && !allowUnsignedLocal) {
    console.error("[flw-webhook] FLW_WEBHOOK_HASH is missing; rejecting webhook.");
    return sendJson(res, 500, { error: "Webhook verification secret is not configured." });
  }
  if (secretHash && (!signature || !safeEqual(signature, secretHash))) {
    console.warn("[flw-webhook] Signature mismatch received");
    return sendJson(res, 401, { error: "Invalid webhook signature hash." });
  }
  const flwSecretKey = getFlutterwaveSecretKey();
  const hasValidKey = isValidFlutterwaveKey(flwSecretKey);
  const allowMock = isUnverifiedTestModeAllowed();
  try {
    const payload = await readJson(req);
    const event = String(payload?.event || "").toLowerCase();
    const data = payload?.data;
    if (!data) {
      return sendJson(res, 200, { received: true, ignored: true });
    }
    if (event.includes("refund") || event.includes("chargeback") || String(data.status || "").toLowerCase() === "refunded") {
      const txRef2 = String(data.tx_ref || data.transaction_ref || "").trim();
      const txId2 = String(data.id || data.TransactionId || "").trim();
      if (!txRef2 && !txId2) {
        return sendJson(res, 200, { received: true, ignored: true, warning: "No tx_ref in refund webhook" });
      }
      if (!hasValidKey && !allowMock) {
        console.error("[flw-webhook] FLW_SECRET_KEY missing; refusing unverified refund webhook.");
        return sendJson(res, 503, { error: "Payment verification key not configured." });
      }
      let resolvedTxRef = txRef2;
      let refundConfirmed = allowMock && !hasValidKey;
      if (hasValidKey) {
        const verifyUrl = txId2 ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txId2)}/verify` : `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(txRef2)}`;
        const verifyRes = await fetch(verifyUrl, {
          headers: {
            Authorization: `Bearer ${flwSecretKey}`,
            "Content-Type": "application/json"
          }
        });
        if (!verifyRes.ok) {
          console.warn(`[flw-webhook] Could not API-verify refund event for tx_ref=${txRef2 || txId2}`);
          return sendJson(res, 502, { error: "Could not verify refund event with Flutterwave API." });
        }
        const verifyData = await verifyRes.json();
        const verifiedObj = verifyData?.data;
        const verifiedRef = String(verifiedObj?.tx_ref || txRef2).trim();
        const verifiedStatusLower = String(verifiedObj?.status || "").toLowerCase();
        if (!verifiedObj || txRef2 && verifiedRef && verifiedRef !== txRef2) {
          return sendJson(res, 400, { error: "Refund webhook tx_ref mismatch." });
        }
        resolvedTxRef = verifiedRef || txRef2;
        if (["refunded", "chargeback", "reversed", "cancelled", "failed"].includes(verifiedStatusLower)) {
          refundConfirmed = true;
        } else if (verifiedObj?.id || txId2) {
          const checkRefundUrl = `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(
            String(verifiedObj?.id || txId2)
          )}/refunds`;
          const refundRes = await fetch(checkRefundUrl, {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              "Content-Type": "application/json"
            }
          }).catch(() => null);
          if (refundRes && refundRes.ok) {
            const refundJson = await refundRes.json().catch(() => ({}));
            const list = Array.isArray(refundJson?.data) ? refundJson.data : refundJson?.data ? [refundJson.data] : [];
            refundConfirmed = list.some(
              (r) => ["completed", "successful", "processed", "refunded"].includes(String(r?.status || "").toLowerCase())
            );
          }
        }
      }
      if (!refundConfirmed || !resolvedTxRef) {
        console.warn(`[flw-webhook] Refund/chargeback not confirmed by Flutterwave API for tx_ref=${txRef2 || txId2}`);
        return sendJson(res, 409, { error: "Refund or chargeback not confirmed with Flutterwave API." });
      }
      const reversalStatus = event.includes("chargeback") ? "chargeback" : "refunded";
      const reason = event || "flutterwave_refund_webhook";
      const result = await reversePaymentCommissionByTxRef(resolvedTxRef, reversalStatus, reason);
      return sendJson(res, 200, { received: true, reversed: result.reversed, status: reversalStatus });
    }
    if (event !== "charge.completed") {
      return sendJson(res, 200, { received: true, ignored: true });
    }
    const txId = String(data.id || "");
    const txRef = String(data.tx_ref || "");
    const customerEmail = data.customer?.email || "";
    if (!txRef) {
      return sendJson(res, 200, { received: true, warning: "No tx_ref in webhook" });
    }
    const payment = await getPaymentByTxRef(txRef);
    if (!payment) {
      console.warn(`[flw-webhook] Payment row not found for tx_ref: ${txRef}`);
      return sendJson(res, 200, { received: true, warning: "Payment not found" });
    }
    if (payment.status === "successful" || payment.status === "overpaid") {
      return sendJson(res, 200, { received: true, message: "Payment already processed" });
    }
    if (!hasValidKey && !allowMock) {
      console.error("[flw-webhook] FLW_SECRET_KEY missing; refusing unverified webhook.");
      return sendJson(res, 503, { error: "Payment verification key not configured." });
    }
    let verifiedByApi = false;
    let verifiedStatus = String(data.status || "");
    let verifiedAmount = Number(data.amount) || 0;
    let verifiedCurrency = (data.currency || "NGN").toUpperCase();
    let flwRef = data.flw_ref || null;
    let verifiedTxRef = txRef;
    let flwVerifyPayload = data;
    if (hasValidKey && txId) {
      try {
        const verifyRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(txId)}/verify`,
          {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              "Content-Type": "application/json"
            }
          }
        );
        if (verifyRes.ok) {
          const verifyData = await verifyRes.json();
          if (verifyData?.status === "success" && verifyData?.data) {
            verifiedByApi = true;
            flwVerifyPayload = verifyData.data;
            verifiedStatus = String(verifyData.data.status || "");
            verifiedAmount = Number(verifyData.data.amount);
            verifiedCurrency = (verifyData.data.currency || "NGN").toUpperCase();
            flwRef = verifyData.data.flw_ref || flwRef;
            verifiedTxRef = String(verifyData.data.tx_ref || txRef);
          }
        }
      } catch (err) {
        console.warn("[flw-webhook] Flutterwave server verification call error:", err);
      }
    }
    if (hasValidKey && !verifiedByApi) {
      console.warn(`[flw-webhook] Refusing unverified webhook payload for tx_ref=${txRef}`);
      return sendJson(res, 502, { error: "Could not verify transaction with Flutterwave API. Will retry." });
    }
    if (verifiedTxRef !== txRef) {
      console.warn(`[flw-webhook] tx_ref mismatch: webhook=${txRef}, verify=${verifiedTxRef}`);
      return sendJson(res, 400, { error: "Transaction reference mismatch." });
    }
    if (verifiedStatus !== "successful") {
      await updatePaymentStatus(txRef, {
        status: "failed",
        flw_id: txId,
        flw_ref: flwRef,
        amount_paid: verifiedAmount
      });
      return sendJson(res, 200, { received: true, status: "failed" });
    }
    if (verifiedCurrency !== (payment.currency || "NGN").toUpperCase()) {
      await updatePaymentStatus(txRef, {
        status: "failed",
        flw_id: txId,
        flw_ref: flwRef,
        metadata: { ...payment.metadata, currencyMismatch: verifiedCurrency }
      });
      return sendJson(res, 200, { received: true, error: "Currency mismatch" });
    }
    const requiredAmount = payment.amount;
    if (verifiedAmount < requiredAmount) {
      await updatePaymentStatus(txRef, {
        status: "underpaid",
        flw_id: txId,
        flw_ref: flwRef,
        amount_paid: verifiedAmount,
        metadata: {
          ...payment.metadata,
          underpayment: true,
          shortfall: requiredAmount - verifiedAmount
        }
      });
      console.warn(`[flw-webhook] Underpayment on ${txRef}: received \u20A6${verifiedAmount}, required \u20A6${requiredAmount}`);
      return sendJson(res, 200, { received: true, status: "underpaid" });
    }
    const isOverpaid = verifiedAmount > requiredAmount;
    const finalStatus = isOverpaid ? "overpaid" : "successful";
    const settings = await getReferralSettingsServer();
    const feeDetails = extractFlutterwaveFeeAndSettlement(
      flwVerifyPayload,
      nairaToKobo(verifiedAmount),
      settings
    );
    const plan = await getPlanByCode(payment.plan_code);
    const durationDays = plan?.duration_days || 30;
    const outcome = await completeVerifiedPaymentAndCommission({
      txRef,
      finalStatus,
      flwId: txId,
      flwRef,
      amountPaid: verifiedAmount,
      appFeeKobo: feeDetails.appFeeKobo,
      amountSettledKobo: feeDetails.amountSettledKobo,
      flwPaymentType: feeDetails.paymentType,
      paymentFingerprintHash: feeDetails.paymentFingerprintHash,
      durationDays,
      verifiedByFlwApi: verifiedByApi,
      userId: payment.user_id,
      userEmail: customerEmail,
      planCode: payment.plan_code,
      metadata: {
        ...payment.metadata,
        overpayment: isOverpaid,
        excess: isOverpaid ? verifiedAmount - requiredAmount : 0
      }
    });
    return sendJson(res, 200, {
      received: true,
      activated: true,
      status: finalStatus,
      already_processed: outcome.alreadyProcessed,
      commission_created: outcome.commissionCreated
    });
  } catch (err) {
    console.error("[flw-webhook] Error processing webhook:", err);
    return sendJson(res, 500, { error: "Webhook processing failed." });
  }
}

// backend/payments/create-virtual-account.ts
init_lib();
async function handler22(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const user = await requireAuth(req, res);
  if (!user) return;
  try {
    const body = await readJson(req).catch(() => ({}));
    const planCode = body.plan_code || (body.plan === "monthly" ? "premium_monthly" : "premium_monthly");
    const plan = await getPlanByCode(planCode);
    if (!plan || !plan.is_active) {
      return sendJson(res, 400, { error: "Selected plan is not currently available." });
    }
    const userId = user.uid || user.id;
    const existingPayment = await getUnexpiredPendingPayment(userId, plan.code);
    if (existingPayment && existingPayment.account_number && existingPayment.expiry_date) {
      const remainingSeconds = Math.max(
        0,
        Math.floor((new Date(existingPayment.expiry_date).getTime() - Date.now()) / 1e3)
      );
      if (remainingSeconds > 300 && !existingPayment.account_number.startsWith("99")) {
        return sendJson(res, 200, {
          success: true,
          reused: true,
          bankName: existingPayment.bank_name || "Flutterwave Partner Bank",
          accountNumber: existingPayment.account_number,
          accountName: existingPayment.account_name || "Nooraya Premium Recitation",
          amount: existingPayment.amount,
          currency: existingPayment.currency || "NGN",
          txRef: existingPayment.tx_ref,
          expiresAt: existingPayment.expiry_date,
          expiresInSeconds: remainingSeconds,
          plan: {
            code: plan.code,
            name_en: plan.name_en,
            duration_days: plan.duration_days
          }
        });
      }
    }
    const recentCount = await countRecentPaymentsByUser(userId);
    if (recentCount >= 5) {
      return sendJson(res, 429, {
        error: "Too many pending payment requests. Please complete your existing bank transfer or wait a few minutes."
      });
    }
    const txRef = `qf-bt-${Date.now()}-${userId.slice(0, 8)}`;
    const flwSecretKey = getFlutterwaveSecretKey();
    const expiryMinutes = 60;
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1e3).toISOString();
    const userEmail = user.email && user.email.includes("@") ? user.email.trim() : `${userId.slice(0, 8)}@nooraya.app`;
    const userFullName = (user.displayName || user.email?.split("@")[0] || "Nooraya Seeker").trim();
    let bankName = "";
    let accountNumber = "";
    let accountName = "";
    let flwRef = null;
    let flwId = null;
    let flwErrorMessage = null;
    const hostHeader = req.headers.host || "localhost:3000";
    const proto = req.headers["x-forwarded-proto"] || (hostHeader.startsWith("localhost") ? "http" : "https");
    const origin = `${proto}://${hostHeader}`;
    if (flwSecretKey) {
      try {
        const flwRes = await fetch("https://api.flutterwave.com/v3/charges?type=bank_transfer", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${flwSecretKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            amount: plan.amount,
            currency: plan.currency || "NGN",
            email: userEmail,
            tx_ref: txRef,
            fullname: userFullName,
            is_permanent: false
          })
        });
        const flwData = await flwRes.json().catch(() => ({}));
        if (flwRes.ok && (flwData?.status === "success" || flwData?.status === "pending")) {
          const auth = flwData?.meta?.authorization || flwData?.data?.meta?.authorization || flwData?.data;
          const candidateAccount = auth?.transfer_account || auth?.account_number || auth?.accountnumber || flwData?.data?.account_number || flwData?.data?.transfer_account;
          if (candidateAccount) {
            accountNumber = String(candidateAccount).trim();
            bankName = auth?.transfer_bank || auth?.bank_name || auth?.bankname || flwData?.data?.bank_name || "Wema Bank / Flutterwave";
            accountName = auth?.account_name || auth?.transfer_account_name || flwData?.data?.account_name || `Nooraya / ${userFullName}`;
            flwRef = flwData?.data?.flw_ref || auth?.flw_ref || null;
            flwId = flwData?.data?.id ? String(flwData.data.id) : null;
          } else {
            flwErrorMessage = flwData?.message || "Flutterwave response did not contain virtual account details.";
          }
        } else {
          flwErrorMessage = flwData?.message || `Flutterwave API returned status ${flwRes.status}`;
        }
      } catch (err) {
        flwErrorMessage = err?.message || "Network error reaching Flutterwave API.";
      }
    } else {
      flwErrorMessage = "Flutterwave Secret Key is not configured in Vercel environment variables (add FLW_SECRET_KEY or FLUTTERWAVE_SECRET_KEY).";
    }
    if (accountNumber && bankName) {
      await createPaymentRecord({
        user_id: userId,
        plan_code: plan.code,
        amount: plan.amount,
        currency: plan.currency || "NGN",
        tx_ref: txRef,
        method: "bank_transfer",
        status: "pending",
        bank_name: bankName,
        account_number: accountNumber,
        account_name: accountName,
        expiry_date: expiresAt,
        flw_ref: flwRef,
        flw_id: flwId,
        metadata: {
          plan_name: plan.name_en,
          duration_days: plan.duration_days,
          user_email: user.email
        }
      });
      return sendJson(res, 200, {
        success: true,
        bankName,
        accountNumber,
        accountName,
        amount: plan.amount,
        currency: plan.currency || "NGN",
        txRef,
        expiresAt,
        expiresInSeconds: expiryMinutes * 60,
        plan: {
          code: plan.code,
          name_en: plan.name_en,
          duration_days: plan.duration_days
        }
      });
    }
    console.error("[Payments Admin Alert] Dynamic virtual account generation failed:", {
      error: flwErrorMessage,
      user_email: user.email,
      txRef,
      plan_code: plan.code
    });
    let fallbackCheckoutUrl = null;
    if (flwSecretKey) {
      try {
        const redirectUrl = `${origin}/premium?status=successful&tx_ref=${encodeURIComponent(txRef)}&plan_code=${encodeURIComponent(plan.code)}`;
        const fallbackRes = await fetch("https://api.flutterwave.com/v3/payments", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${flwSecretKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            tx_ref: txRef,
            amount: plan.amount,
            currency: plan.currency || "NGN",
            redirect_url: redirectUrl,
            customer: {
              email: userEmail,
              name: userFullName
            },
            customizations: {
              title: "Nooraya Quranic Sanctuary",
              description: `${plan.name_en} (${plan.amount} ${plan.currency})`,
              logo: `${origin}/icon.svg`
            }
          })
        });
        const fallbackData = await fallbackRes.json().catch(() => ({}));
        if (fallbackRes.ok && fallbackData?.data?.link) {
          fallbackCheckoutUrl = fallbackData.data.link;
          await createPaymentRecord({
            user_id: userId,
            plan_code: plan.code,
            amount: plan.amount,
            currency: plan.currency || "NGN",
            tx_ref: txRef,
            method: "hosted_checkout",
            status: "pending",
            metadata: {
              plan_name: plan.name_en,
              duration_days: plan.duration_days,
              user_email: user.email,
              fallback_from: "bank_transfer"
            }
          });
        }
      } catch (fbErr) {
        console.warn("[Payments] Hosted checkout fallback generation notice:", fbErr);
      }
    }
    return sendJson(res, 200, {
      success: false,
      error: "Direct virtual bank account generation is temporarily unavailable. Please proceed using Flutterwave multi-channel checkout.",
      detailedError: flwErrorMessage,
      fallbackCheckoutUrl,
      txRef,
      amount: plan.amount,
      currency: plan.currency || "NGN",
      plan: {
        code: plan.code,
        name_en: plan.name_en,
        duration_days: plan.duration_days
      }
    });
  } catch (err) {
    console.error("[Payments] Create virtual account error:", err);
    return sendJson(res, 500, { error: "Failed to process payment request" });
  }
}

// backend/payments/create-hosted-checkout.ts
init_lib();
async function handler23(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const user = await requireAuth(req, res);
  if (!user) return;
  try {
    const body = await readJson(req).catch(() => ({}));
    const planCode = body.plan_code || (body.plan === "monthly" ? "premium_monthly" : "premium_monthly");
    const plan = await getPlanByCode(planCode);
    if (!plan || !plan.is_active) {
      return sendJson(res, 400, { error: "Selected plan is not currently available." });
    }
    const userId = user.uid || user.id;
    const txRef = `qf-ch-${Date.now()}-${userId.slice(0, 8)}`;
    const flwSecretKey = getFlutterwaveSecretKey();
    if (!flwSecretKey) {
      console.error("[Payments] Hosted checkout failed: Flutterwave secret key is not configured in environment variables.");
      return sendJson(res, 500, {
        error: "Payment gateway configuration error. Please ensure FLW_SECRET_KEY or FLUTTERWAVE_SECRET_KEY is configured in Vercel."
      });
    }
    const userEmail = user.email && user.email.includes("@") ? user.email.trim() : `${userId.slice(0, 8)}@nooraya.app`;
    const userFullName = (user.displayName || user.email?.split("@")[0] || "Nooraya Seeker").trim();
    const hostHeader = req.headers.host || "localhost:3000";
    const proto = req.headers["x-forwarded-proto"] || (hostHeader.startsWith("localhost") ? "http" : "https");
    const origin = `${proto}://${hostHeader}`;
    const redirectUrl = body.redirect_url || `${origin}/premium?status=successful&tx_ref=${encodeURIComponent(txRef)}&plan_code=${encodeURIComponent(plan.code)}`;
    const flwRes = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${flwSecretKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        tx_ref: txRef,
        amount: plan.amount,
        currency: plan.currency || "NGN",
        redirect_url: redirectUrl,
        customer: {
          email: userEmail,
          name: userFullName
        },
        customizations: {
          title: "Nooraya Quranic Sanctuary",
          description: `${plan.name_en} Subscription (${plan.duration_days} days)`,
          logo: `${origin}/icon.svg`
        }
      })
    });
    const flwData = await flwRes.json().catch(() => ({}));
    if (!flwRes.ok || flwData?.status !== "success" || !flwData?.data?.link) {
      const errMsg = flwData?.message || `Flutterwave API returned status ${flwRes.status}`;
      console.error("[Payments] Flutterwave hosted payment creation failed:", {
        status: flwRes.status,
        message: errMsg,
        txRef,
        planCode: plan.code
      });
      return sendJson(res, 400, {
        error: errMsg || "Unable to generate Flutterwave checkout link."
      });
    }
    const checkoutUrl = flwData.data.link;
    await createPaymentRecord({
      user_id: userId,
      plan_code: plan.code,
      amount: plan.amount,
      currency: plan.currency || "NGN",
      tx_ref: txRef,
      method: "hosted_checkout",
      status: "pending",
      metadata: {
        plan_name: plan.name_en,
        duration_days: plan.duration_days,
        user_email: user.email,
        checkout_url: checkoutUrl
      }
    });
    return sendJson(res, 200, {
      success: true,
      checkoutUrl,
      txRef,
      amount: plan.amount,
      currency: plan.currency || "NGN",
      plan: {
        code: plan.code,
        name_en: plan.name_en,
        duration_days: plan.duration_days
      }
    });
  } catch (err) {
    console.error("[Payments] Create hosted checkout error:", err);
    return sendJson(res, 500, { error: "Failed to initialize payment gateway" });
  }
}

// backend/payments/check-transfer-status.ts
init_lib();
async function handler24(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const user = await requireAuth(req, res);
  if (!user) return;
  try {
    const parsedUrl = new URL(req.url || "", "http://localhost");
    const txRef = parsedUrl.searchParams.get("tx_ref");
    if (!txRef) {
      return sendJson(res, 400, { error: "tx_ref query param is required" });
    }
    const payment = await getPaymentByTxRef(txRef);
    if (!payment) {
      return sendJson(res, 404, { error: "Payment transaction not found" });
    }
    if (payment.status === "successful" || payment.status === "overpaid") {
      return sendJson(res, 200, {
        status: "successful",
        isPremium: true,
        amount: payment.amount,
        paidAt: payment.paid_at,
        txRef: payment.tx_ref
      });
    }
    const flwSecretKey = getFlutterwaveSecretKey();
    const hasValidKey = isValidFlutterwaveKey(flwSecretKey);
    const allowMock = isUnverifiedTestModeAllowed();
    if (!hasValidKey && !allowMock) {
      return sendJson(res, 503, { error: "Payment verification gateway is not configured on the server." });
    }
    let isSuccess = false;
    let flwTxId = void 0;
    let flwRef = void 0;
    let amountPaid = 0;
    let verifiedByApi = false;
    let flwPayloadData = null;
    if (hasValidKey) {
      try {
        const flwRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(txRef)}`,
          {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              "Content-Type": "application/json"
            }
          }
        );
        if (flwRes.ok) {
          const flwData = await flwRes.json();
          if (flwData?.status === "success" && flwData?.data?.status === "successful") {
            const data = flwData.data;
            if ((data.currency || "NGN").toUpperCase() === (payment.currency || "NGN").toUpperCase()) {
              amountPaid = Number(data.amount);
              flwTxId = String(data.id || "");
              flwRef = data.flw_ref;
              flwPayloadData = data;
              verifiedByApi = true;
              isSuccess = true;
            }
          }
        }
      } catch (err) {
        console.warn("[Payments] Flutterwave check status call error:", err);
      }
    }
    const forceSimulate = parsedUrl.searchParams.get("simulate") === "true";
    if (!isSuccess && !hasValidKey && allowMock && forceSimulate) {
      isSuccess = true;
      amountPaid = payment.amount;
    }
    if (isSuccess) {
      const requiredAmount = payment.amount;
      if (amountPaid < requiredAmount) {
        await updatePaymentStatus(txRef, {
          status: "underpaid",
          flw_id: flwTxId,
          flw_ref: flwRef,
          amount_paid: amountPaid
        });
        return sendJson(res, 200, {
          status: "underpaid",
          isPremium: false,
          message: `Received \u20A6${amountPaid}, but required amount is \u20A6${requiredAmount}.`
        });
      }
      const finalStatus = amountPaid > requiredAmount ? "overpaid" : "successful";
      const plan = await getPlanByCode(payment.plan_code);
      const durationDays = plan?.duration_days || 30;
      const feeDetails = extractFlutterwaveFeeAndSettlement(
        flwPayloadData,
        nairaToKobo(amountPaid),
        await getReferralSettingsServer()
      );
      const outcome = await completeVerifiedPaymentAndCommission({
        txRef,
        finalStatus,
        flwId: flwTxId,
        flwRef: flwRef || null,
        amountPaid,
        appFeeKobo: feeDetails.appFeeKobo,
        amountSettledKobo: feeDetails.amountSettledKobo,
        flwPaymentType: feeDetails.paymentType,
        paymentFingerprintHash: feeDetails.paymentFingerprintHash,
        durationDays,
        verifiedByFlwApi: verifiedByApi,
        userId: payment.user_id,
        userEmail: user.email,
        planCode: payment.plan_code
      });
      return sendJson(res, 200, {
        status: "successful",
        isPremium: outcome.isPremium,
        expiresAt: outcome.expiresAt,
        bonusDaysGranted: outcome.bonusDaysGranted,
        amountPaid
      });
    }
    return sendJson(res, 200, {
      status: payment.status || "pending",
      isPremium: false,
      message: "Transfer not yet confirmed. Inter-bank transfers typically take 30\u201390 seconds to clear."
    });
  } catch (err) {
    console.error("[Payments] Check transfer status error:", err);
    return sendJson(res, 500, { error: "Failed to verify transfer status" });
  }
}

// backend/admin/supabase-backgrounds.ts
init_lib();
var handler25 = async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    await ensureBackgroundsTable().catch(() => {
    });
    if (req.method === "GET") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      const byId = /* @__PURE__ */ new Map();
      const sb = getSupabaseAdmin();
      if (sb) {
        try {
          const { data, error } = await sb.from("backgrounds").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
          if (!error && Array.isArray(data)) {
            for (const row of data) {
              byId.set(row.id, row);
            }
          }
        } catch (e) {
          console.warn("Supabase admin GET backgrounds notice:", e);
        }
      }
      try {
        const result = await q(`
          SELECT id, name_en, name_ar, category, video_url, video_url_720p, video_url_480p, poster_url,
                 size_bytes, duration_seconds, renditions, storage_paths, attribution,
                 source_url, creator, license_name, license_url, date_checked, attribution_required,
                 sort_order, is_active, is_draft, is_premium, created_at
          FROM backgrounds
          ORDER BY sort_order ASC, created_at DESC
        `);
        for (const row of result.rows || []) {
          if (!byId.has(row.id)) {
            byId.set(row.id, row);
          } else {
            byId.set(row.id, { ...byId.get(row.id), ...row });
          }
        }
      } catch (e) {
        console.warn("Local/Postgres admin GET backgrounds notice:", e);
      }
      const backgrounds = Array.from(byId.values()).sort((a, b) => {
        const sa = Number(a.sort_order ?? 0);
        const sbOrder = Number(b.sort_order ?? 0);
        if (sa !== sbOrder) return sa - sbOrder;
        return String(b.created_at || "").localeCompare(String(a.created_at || ""));
      });
      return sendJson(res, 200, { backgrounds });
    }
    if (req.method === "POST") {
      const body = await readJsonLarge(req);
      const action = body.action || "add";
      if (action === "add") {
        const id = body.id || `bg_${Date.now()}`;
        const name_en = String(body.name_en || "").trim();
        const name_ar = body.name_ar ? String(body.name_ar).trim() : null;
        const category = String(body.category || "nature").trim().toLowerCase();
        const video_url = String(body.video_url || "").trim();
        const video_url_720p = body.video_url_720p ? String(body.video_url_720p).trim() : video_url;
        const video_url_480p = body.video_url_480p ? String(body.video_url_480p).trim() : null;
        const poster_url = body.poster_url ? String(body.poster_url).trim() : null;
        const size_bytes = Number(body.size_bytes || 0);
        const duration_seconds = Number(body.duration_seconds || 0);
        const renditions = Array.isArray(body.renditions) ? body.renditions : [];
        const storage_paths = Array.isArray(body.storage_paths) ? body.storage_paths : [];
        const attribution = body.attribution ? String(body.attribution).trim() : null;
        const source_url = body.source_url ? String(body.source_url).trim() : null;
        const creator = body.creator ? String(body.creator).trim() : null;
        const license_name = body.license_name ? String(body.license_name).trim() : null;
        const license_url = body.license_url ? String(body.license_url).trim() : null;
        const date_checked = body.date_checked ? String(body.date_checked).trim() : null;
        const attribution_required = Boolean(body.attribution_required);
        const sort_order = Number(body.sort_order || 0);
        const is_active = body.is_active !== void 0 ? Boolean(body.is_active) : true;
        const is_draft = body.is_draft !== void 0 ? Boolean(body.is_draft) : false;
        const is_premium = Boolean(body.is_premium);
        if (!name_en || !video_url) {
          return sendJson(res, 400, { error: "Video name and video URL are required." });
        }
        let savedToSupabase = false;
        let savedToDatabase = false;
        let lastSaveError = "";
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            const fullPayload = {
              id,
              name_en,
              name_ar,
              category,
              video_url,
              video_url_720p,
              video_url_480p,
              poster_url,
              size_bytes,
              duration_seconds,
              renditions,
              storage_paths,
              attribution,
              source_url,
              creator,
              license_name,
              license_url,
              date_checked,
              attribution_required,
              sort_order,
              is_active,
              is_draft,
              is_premium
            };
            let { error: sbErr } = await sb.from("backgrounds").upsert(fullPayload, { onConflict: "id" });
            if (sbErr && sbErr.message?.includes("column")) {
              const {
                source_url: _su,
                creator: _cr,
                license_name: _ln,
                license_url: _lu,
                date_checked: _dc,
                attribution_required: _ar,
                ...corePayload
              } = fullPayload;
              const retry = await sb.from("backgrounds").upsert(corePayload, { onConflict: "id" });
              sbErr = retry.error;
            }
            if (!sbErr) {
              savedToSupabase = true;
            } else {
              lastSaveError = `Supabase error: ${sbErr.message}`;
              console.warn("Supabase service role backgrounds upsert warning:", sbErr.message);
            }
          } catch (e) {
            lastSaveError = e?.message || "Supabase write exception";
            console.warn("Supabase service role write exception:", e);
          }
        }
        try {
          await q(
            `INSERT INTO backgrounds (
               id, name_en, name_ar, category, video_url, video_url_720p, video_url_480p,
               poster_url, size_bytes, duration_seconds, renditions, storage_paths,
               attribution, sort_order, is_active, is_draft, is_premium,
               source_url, creator, license_name, license_url, date_checked, attribution_required,
               created_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, now())
             ON CONFLICT (id) DO UPDATE SET
               name_en = EXCLUDED.name_en,
               name_ar = EXCLUDED.name_ar,
               category = EXCLUDED.category,
               video_url = EXCLUDED.video_url,
               video_url_720p = EXCLUDED.video_url_720p,
               video_url_480p = EXCLUDED.video_url_480p,
               poster_url = EXCLUDED.poster_url,
               size_bytes = EXCLUDED.size_bytes,
               duration_seconds = EXCLUDED.duration_seconds,
               renditions = EXCLUDED.renditions,
               storage_paths = EXCLUDED.storage_paths,
               attribution = EXCLUDED.attribution,
               sort_order = EXCLUDED.sort_order,
               is_active = EXCLUDED.is_active,
               is_draft = EXCLUDED.is_draft,
               is_premium = EXCLUDED.is_premium,
               source_url = EXCLUDED.source_url,
               creator = EXCLUDED.creator,
               license_name = EXCLUDED.license_name,
               license_url = EXCLUDED.license_url,
               date_checked = EXCLUDED.date_checked,
               attribution_required = EXCLUDED.attribution_required`,
            [
              id,
              name_en,
              name_ar,
              category,
              video_url,
              video_url_720p,
              video_url_480p,
              poster_url,
              size_bytes,
              duration_seconds,
              JSON.stringify(renditions),
              JSON.stringify(storage_paths),
              attribution,
              sort_order,
              is_active,
              is_draft,
              is_premium,
              source_url,
              creator,
              license_name,
              license_url,
              date_checked,
              attribution_required
            ]
          );
          savedToDatabase = true;
        } catch (dbErr) {
          lastSaveError = dbErr?.message || String(dbErr);
          console.warn("Database backgrounds write notice:", dbErr);
        }
        if (!savedToSupabase && !savedToDatabase) {
          return sendJson(res, 500, {
            error: `Upload worked, but saving the database row failed: ${lastSaveError || "permission or schema error"}`
          });
        }
        const version = await bumpBackgroundsVersion();
        return sendJson(res, 201, {
          ok: true,
          version,
          background: {
            id,
            name_en,
            name_ar,
            category,
            video_url,
            video_url_720p,
            video_url_480p,
            poster_url,
            size_bytes,
            duration_seconds,
            renditions,
            storage_paths,
            attribution,
            source_url,
            creator,
            license_name,
            license_url,
            date_checked,
            attribution_required,
            sort_order,
            is_active,
            is_draft,
            is_premium,
            created_at: (/* @__PURE__ */ new Date()).toISOString()
          }
        });
      }
      if (action === "update") {
        const id = String(body.id || "");
        if (!id) return sendJson(res, 400, { error: "ID is required" });
        const name_en = body.name_en !== void 0 ? String(body.name_en).trim() : void 0;
        const name_ar = body.name_ar !== void 0 ? body.name_ar ? String(body.name_ar).trim() : null : void 0;
        const category = body.category !== void 0 ? String(body.category).trim().toLowerCase() : void 0;
        const video_url = body.video_url !== void 0 ? String(body.video_url).trim() : void 0;
        const video_url_720p = body.video_url_720p !== void 0 ? String(body.video_url_720p).trim() : void 0;
        const video_url_480p = body.video_url_480p !== void 0 ? body.video_url_480p ? String(body.video_url_480p).trim() : null : void 0;
        const poster_url = body.poster_url !== void 0 ? body.poster_url ? String(body.poster_url).trim() : null : void 0;
        const size_bytes = body.size_bytes !== void 0 ? Number(body.size_bytes) : void 0;
        const duration_seconds = body.duration_seconds !== void 0 ? Number(body.duration_seconds) : void 0;
        const renditions = body.renditions !== void 0 ? Array.isArray(body.renditions) ? body.renditions : [] : void 0;
        const storage_paths = body.storage_paths !== void 0 ? Array.isArray(body.storage_paths) ? body.storage_paths : [] : void 0;
        const attribution = body.attribution !== void 0 ? body.attribution ? String(body.attribution).trim() : null : void 0;
        const source_url = body.source_url !== void 0 ? body.source_url ? String(body.source_url).trim() : null : void 0;
        const creator = body.creator !== void 0 ? body.creator ? String(body.creator).trim() : null : void 0;
        const license_name = body.license_name !== void 0 ? body.license_name ? String(body.license_name).trim() : null : void 0;
        const license_url = body.license_url !== void 0 ? body.license_url ? String(body.license_url).trim() : null : void 0;
        const date_checked = body.date_checked !== void 0 ? body.date_checked ? String(body.date_checked).trim() : null : void 0;
        const attribution_required = body.attribution_required !== void 0 ? Boolean(body.attribution_required) : void 0;
        const sort_order = body.sort_order !== void 0 ? Number(body.sort_order) : void 0;
        const is_active = body.is_active !== void 0 ? Boolean(body.is_active) : void 0;
        const is_draft = body.is_draft !== void 0 ? Boolean(body.is_draft) : void 0;
        const is_premium = body.is_premium !== void 0 ? Boolean(body.is_premium) : void 0;
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            const updatePayload = {};
            if (name_en !== void 0) updatePayload.name_en = name_en;
            if (name_ar !== void 0) updatePayload.name_ar = name_ar;
            if (category !== void 0) updatePayload.category = category;
            if (video_url !== void 0) updatePayload.video_url = video_url;
            if (video_url_720p !== void 0) updatePayload.video_url_720p = video_url_720p;
            if (video_url_480p !== void 0) updatePayload.video_url_480p = video_url_480p;
            if (poster_url !== void 0) updatePayload.poster_url = poster_url;
            if (size_bytes !== void 0) updatePayload.size_bytes = size_bytes;
            if (duration_seconds !== void 0) updatePayload.duration_seconds = duration_seconds;
            if (renditions !== void 0) updatePayload.renditions = renditions;
            if (storage_paths !== void 0) updatePayload.storage_paths = storage_paths;
            if (attribution !== void 0) updatePayload.attribution = attribution;
            if (source_url !== void 0) updatePayload.source_url = source_url;
            if (creator !== void 0) updatePayload.creator = creator;
            if (license_name !== void 0) updatePayload.license_name = license_name;
            if (license_url !== void 0) updatePayload.license_url = license_url;
            if (date_checked !== void 0) updatePayload.date_checked = date_checked;
            if (attribution_required !== void 0) updatePayload.attribution_required = attribution_required;
            if (sort_order !== void 0) updatePayload.sort_order = sort_order;
            if (is_active !== void 0) updatePayload.is_active = is_active;
            if (is_draft !== void 0) updatePayload.is_draft = is_draft;
            if (is_premium !== void 0) updatePayload.is_premium = is_premium;
            await sb.from("backgrounds").update(updatePayload).eq("id", id);
          } catch (e) {
            console.warn("Supabase admin backgrounds update notice:", e);
          }
        }
        try {
          await q(
            `UPDATE backgrounds
             SET name_en = COALESCE($2, name_en),
                 name_ar = COALESCE($3, name_ar),
                 category = COALESCE($4, category),
                 video_url = COALESCE($5, video_url),
                 video_url_720p = COALESCE($6, video_url_720p),
                 video_url_480p = COALESCE($7, video_url_480p),
                 poster_url = COALESCE($8, poster_url),
                 size_bytes = COALESCE($9, size_bytes),
                 duration_seconds = COALESCE($10, duration_seconds),
                 renditions = COALESCE($11::jsonb, renditions),
                 storage_paths = COALESCE($12::jsonb, storage_paths),
                 attribution = COALESCE($13, attribution),
                 sort_order = COALESCE($14, sort_order),
                 is_active = COALESCE($15, is_active),
                 is_draft = COALESCE($16, is_draft),
                 is_premium = COALESCE($17, is_premium),
                 source_url = COALESCE($18, source_url),
                 creator = COALESCE($19, creator),
                 license_name = COALESCE($20, license_name),
                 license_url = COALESCE($21, license_url),
                 date_checked = COALESCE($22, date_checked),
                 attribution_required = COALESCE($23, attribution_required)
             WHERE id = $1`,
            [
              id,
              name_en,
              name_ar,
              category,
              video_url,
              video_url_720p,
              video_url_480p,
              poster_url,
              size_bytes,
              duration_seconds,
              renditions ? JSON.stringify(renditions) : null,
              storage_paths ? JSON.stringify(storage_paths) : null,
              attribution,
              sort_order,
              is_active,
              is_draft,
              is_premium,
              source_url,
              creator,
              license_name,
              license_url,
              date_checked,
              attribution_required
            ]
          );
        } catch (dbErr) {
          console.warn("Database backgrounds update notice:", dbErr);
        }
        const version = await bumpBackgroundsVersion();
        return sendJson(res, 200, { ok: true, version });
      }
      if (action === "reorder") {
        const order = Array.isArray(body.order) ? body.order : [];
        const sb = getSupabaseAdmin();
        for (const item of order) {
          if (!item?.id) continue;
          const sortVal = Number(item.sort_order ?? 0);
          if (sb) {
            try {
              await sb.from("backgrounds").update({ sort_order: sortVal }).eq("id", item.id);
            } catch {
            }
          }
          try {
            await q(
              `UPDATE backgrounds
               SET name_en = COALESCE($2, name_en),
                   sort_order = COALESCE($14, sort_order)
               WHERE id = $1`,
              [
                item.id,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                null,
                null,
                void 0,
                sortVal,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0,
                void 0
              ]
            );
          } catch {
          }
        }
        const version = await bumpBackgroundsVersion();
        return sendJson(res, 200, { ok: true, version });
      }
      if (action === "signed-upload-url") {
        const path4 = String(body.path || "").replace(/^\/+/, "");
        if (!path4) return sendJson(res, 400, { error: "Path is required" });
        const sb = getSupabaseAdmin();
        const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
        if (sb && supabaseUrl) {
          try {
            const { data, error } = await sb.storage.from("ambient-backgrounds").createSignedUploadUrl(path4);
            if (!error && data?.signedUrl) {
              const publicUrl = `${supabaseUrl}/storage/v1/object/public/ambient-backgrounds/${path4}`;
              return sendJson(res, 200, {
                ok: true,
                signedUrl: data.signedUrl,
                token: data.token,
                publicUrl
              });
            }
          } catch (e) {
            console.warn("createSignedUploadUrl error:", e?.message);
          }
        }
        const fallbackPublicUrl = supabaseUrl ? `${supabaseUrl}/storage/v1/object/public/ambient-backgrounds/${path4}` : `/api/media/${path4.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        return sendJson(res, 200, { ok: false, fallbackPublicUrl });
      }
      if (action === "upload") {
        const path4 = String(body.path || "").replace(/^\/+/, "");
        const contentType = String(body.contentType || "video/mp4");
        const base64Data = String(body.data || "");
        if (!path4 || !base64Data) return sendJson(res, 400, { error: "Path and data are required" });
        const buffer = Buffer.from(base64Data, "base64");
        const sb = getSupabaseAdmin();
        const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
        if (sb && supabaseUrl) {
          try {
            const { error } = await sb.storage.from("ambient-backgrounds").upload(path4, buffer, {
              contentType,
              upsert: true,
              cacheControl: "31536000"
            });
            if (!error) {
              const publicUrl = `${supabaseUrl}/storage/v1/object/public/ambient-backgrounds/${path4}`;
              return sendJson(res, 200, { ok: true, publicUrl });
            }
            console.warn("Supabase service role upload error:", error);
          } catch (e) {
            console.warn("Upload exception:", e);
          }
        }
        const mediaId = `bgmedia_${Date.now()}_${path4.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-36)}`;
        const dataUrl = `data:${contentType};base64,${base64Data}`;
        await q(
          "INSERT INTO global_media (id, kind, mime_type, data_url) VALUES ($1, $2, $3, $4)",
          [mediaId, contentType.startsWith("image/") ? "image" : "video", contentType, dataUrl]
        );
        return sendJson(res, 200, { ok: true, publicUrl: `/api/media/${mediaId}` });
      }
      if (action === "delete") {
        const id = String(body.id || "");
        if (!id) return sendJson(res, 400, { error: "ID is required" });
        let paths = [];
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            const { data: existingRow } = await sb.from("backgrounds").select("storage_paths").eq("id", id).maybeSingle();
            if (Array.isArray(existingRow?.storage_paths)) {
              paths = existingRow.storage_paths;
            }
            await sb.from("backgrounds").delete().eq("id", id);
            if (paths.length > 0) {
              await sb.storage.from("ambient-backgrounds").remove(paths.map((p) => p.replace(/^\/+/, "")));
            }
          } catch (e) {
            console.warn("Supabase delete background notice:", e);
          }
        }
        try {
          const existing = await q("SELECT storage_paths FROM backgrounds WHERE id = $1", [id]);
          await q("DELETE FROM backgrounds WHERE id = $1", [id]);
          if (paths.length === 0 && Array.isArray(existing.rows?.[0]?.storage_paths)) {
            paths = existing.rows[0].storage_paths;
          }
        } catch (dbErr) {
          console.warn("Database delete background notice:", dbErr);
        }
        const version = await bumpBackgroundsVersion();
        return sendJson(res, 200, { ok: true, version, deleted_storage_paths: paths });
      }
      if (action === "seed-approved-nasa") {
        const targetId = body.id ? String(body.id) : null;
        const scenes = targetId ? APPROVED_NASA_BACKGROUNDS.filter((b) => b.id === targetId) : APPROVED_NASA_BACKGROUNDS;
        const sb = getSupabaseAdmin();
        for (const nb of scenes) {
          if (sb) {
            try {
              await sb.from("backgrounds").upsert(nb, { onConflict: "id" });
            } catch {
            }
          }
          try {
            await q(
              `INSERT INTO backgrounds (
                 id, name_en, name_ar, category, video_url, video_url_720p, video_url_480p,
                 poster_url, size_bytes, duration_seconds, renditions, storage_paths,
                 attribution, sort_order, is_active, is_draft, is_premium,
                 source_url, creator, license_name, license_url, date_checked, attribution_required,
                 created_at
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, now())
               ON CONFLICT (id) DO UPDATE SET
                 is_active = true,
                 is_draft = false,
                 video_url = EXCLUDED.video_url,
                 video_url_720p = EXCLUDED.video_url_720p,
                 video_url_480p = EXCLUDED.video_url_480p,
                 poster_url = EXCLUDED.poster_url,
                 source_url = EXCLUDED.source_url,
                 creator = EXCLUDED.creator,
                 license_name = EXCLUDED.license_name,
                 license_url = EXCLUDED.license_url,
                 date_checked = EXCLUDED.date_checked`,
              [
                nb.id,
                nb.name_en,
                nb.name_ar,
                nb.category,
                nb.video_url,
                nb.video_url_720p,
                nb.video_url_480p,
                nb.poster_url,
                nb.size_bytes,
                nb.duration_seconds,
                JSON.stringify(nb.renditions || []),
                JSON.stringify(nb.storage_paths || []),
                nb.attribution,
                nb.sort_order,
                true,
                false,
                nb.is_premium,
                nb.source_url,
                nb.creator,
                nb.license_name,
                nb.license_url,
                nb.date_checked,
                nb.attribution_required
              ]
            );
          } catch {
          }
        }
        const version = await bumpBackgroundsVersion();
        return sendJson(res, 200, { ok: true, count: scenes.length, version });
      }
      return sendJson(res, 400, { error: "Unknown action" });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("Admin backgrounds error:", err);
    return sendJson(res, 500, { error: err?.message || "Server error" });
  }
};
var supabase_backgrounds_default = handler25;

// backend/adhan-voices.ts
init_lib();
var OFFICIAL_MUEZZIN_SLOTS = [
  {
    id: "nabawi-khashuqji",
    muezzin_name_en: "Sheikh Abdul-Rahman bin Abdul-Ilah Khashuqji",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0639\u0628\u062F \u0627\u0644\u0631\u062D\u0645\u0646 \u0628\u0646 \u0639\u0628\u062F \u0627\u0644\u0625\u0644\u0647 \u062E\u0627\u0634\u0642\u062C\u064A",
    title_en: "Chief Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 267,
    size_bytes: 2467917,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) broadcast recording (270s Standard / 267s Fajr). Admin can also upload a custom recording at any time.",
    source_url: "https://archive.org/details/azan-madinah",
    official_verified: true,
    is_default: true,
    is_active: true,
    sort_order: 1
  },
  {
    id: "nabawi-isam-bukhari",
    muezzin_name_en: "Sheikh Isam bin Husain Bukhari",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0639\u0635\u0627\u0645 \u0628\u0646 \u062D\u0633\u064A\u0646 \u0628\u062E\u0627\u0631\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 267,
    size_bytes: 2467917,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (270s Standard / 267s Fajr).",
    source_url: "https://archive.org/details/azan-madinah",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 2
  },
  {
    id: "nabawi-saud-bukhari",
    muezzin_name_en: "Sheikh Saud bin Abdul-Aziz Bukhari",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0633\u0639\u0648\u062F \u0628\u0646 \u0639\u0628\u062F \u0627\u0644\u0639\u0632\u064A\u0632 \u0628\u062E\u0627\u0631\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 267,
    size_bytes: 1068223,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi Fajr Adhan by Sheikh Saud bin Abdul-Aziz Bukhari (267s) & Madinah Standard Adhan (270s).",
    source_url: "https://archive.org/details/athan_saoud_Bukhari_fajr",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 3
  },
  {
    id: "nabawi-hakeem",
    muezzin_name_en: "Sheikh Muhammad bin Majid Hakeem",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0645\u062D\u0645\u062F \u0628\u0646 \u0645\u0627\u062C\u062F \u062D\u0643\u064A\u0645",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-surayhee.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-sunbul.mp3",
    duration_seconds: 210,
    fajr_duration_seconds: 304,
    size_bytes: 2519386,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (210s Standard / 304s Fajr).",
    source_url: "https://archive.org/details/MadinahAsrAdhan2913SheikhSurayhi",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 4
  },
  {
    id: "nabawi-hunainy",
    muezzin_name_en: "Sheikh Abdullah bin Muhammad Al-Hunainy",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0639\u0628\u062F \u0627\u0644\u0644\u0647 \u0628\u0646 \u0645\u062D\u0645\u062F \u0627\u0644\u062D\u0646\u064A\u0646\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-sunbul.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 304,
    size_bytes: 2467917,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (270s Standard / 304s Fajr).",
    source_url: "https://archive.org/details/31813MadinahFajrAdhanSheikhSunbul",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 5
  },
  {
    id: "nabawi-surayhee",
    muezzin_name_en: "Sheikh Abdul-Majeed bin Abdul-Ilah Al-Surayhee",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0639\u0628\u062F \u0627\u0644\u0645\u062C\u064A\u062F \u0628\u0646 \u0639\u0628\u062F \u0627\u0644\u0625\u0644\u0647 \u0627\u0644\u0633\u0631\u064A\u062D\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-surayhee.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 210,
    fajr_duration_seconds: 267,
    size_bytes: 2519386,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi Adhan by Sheikh Abdul-Majeed bin Abdul-Ilah Al-Surayhee (210s Standard / 267s Fajr).",
    source_url: "https://archive.org/details/MadinahAsrAdhan2913SheikhSurayhi",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 6
  },
  {
    id: "nabawi-ansari",
    muezzin_name_en: "Sheikh Ahmed bin Muhammad Al-Ansari",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0623\u062D\u0645\u062F \u0628\u0646 \u0645\u062D\u0645\u062F \u0627\u0644\u0623\u0646\u0635\u0627\u0631\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 267,
    size_bytes: 2467917,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (270s Standard / 267s Fajr).",
    source_url: "https://archive.org/details/azan-madinah",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 7
  },
  {
    id: "nabawi-katib",
    muezzin_name_en: "Sheikh Adil bin Sa\u2019eed Katib",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0639\u0627\u062F\u0644 \u0628\u0646 \u0633\u0639\u064A\u062F \u0643\u0627\u062A\u0628",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-surayhee.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-sunbul.mp3",
    duration_seconds: 210,
    fajr_duration_seconds: 304,
    size_bytes: 2519386,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (210s Standard / 304s Fajr).",
    source_url: "https://archive.org/details/MadinahAsrAdhan2913SheikhSurayhi",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 8
  },
  {
    id: "nabawi-shareef",
    muezzin_name_en: "Sheikh Anas bin Sami Shareef",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0623\u0646\u0633 \u0628\u0646 \u0633\u0627\u0645\u064A \u0634\u0631\u064A\u0641",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-standard.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-bukhari.mp3",
    duration_seconds: 270,
    fajr_duration_seconds: 267,
    size_bytes: 2467917,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (270s Standard / 267s Fajr).",
    source_url: "https://archive.org/details/azan-madinah",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 9
  },
  {
    id: "nabawi-afifi",
    muezzin_name_en: "Sheikh Ahmed bin Abdullah Al-Afifi",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0623\u062D\u0645\u062F \u0628\u0646 \u0639\u0628\u062F \u0627\u0644\u0644\u0647 \u0627\u0644\u0639\u0641\u064A\u0641\u064A",
    title_en: "Muezzin of the Prophet\u2019s Mosque (Madinah)",
    mosque_en: "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
    audio_url: "/audio/adhan/madinah-surayhee.mp3",
    fajr_audio_url: "/audio/adhan/madinah-fajr-sunbul.mp3",
    duration_seconds: 210,
    fajr_duration_seconds: 304,
    size_bytes: 2519386,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Al-Masjid an-Nabawi (Madinah) Adhan recording (210s Standard / 304s Fajr).",
    source_url: "https://archive.org/details/MadinahAsrAdhan2913SheikhSurayhi",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 10
  },
  {
    id: "alafasy-kuwait",
    muezzin_name_en: "Sheikh Mishary Rashid Alafasy",
    muezzin_name_ar: "\u0627\u0644\u0634\u064A\u062E \u0645\u0634\u0627\u0631\u064A \u0628\u0646 \u0631\u0627\u0634\u062F \u0627\u0644\u0639\u0641\u0627\u0633\u064A",
    title_en: "Adhan of the Grand Mosque of Kuwait (Standard & Fajr)",
    mosque_en: "Al-Masjid Al-Kabir (Grand Mosque, Kuwait)",
    mosque_ar: "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0643\u0628\u064A\u0631 \u0628\u0627\u0644\u0643\u0648\u064A\u062A",
    audio_url: "/audio/adhan/alafasy-standard.mp3",
    fajr_audio_url: "/audio/adhan/alafasy-fajr.mp3",
    duration_seconds: 188,
    fajr_duration_seconds: 215,
    size_bytes: 3057947,
    storage_paths: [],
    license_status: "verified_licensed",
    license_notes: "Authentic Adhan by Sheikh Mishary Rashid Alafasy \u2014 Maqam Hejaz Standard (188s) & Fajr with As-salatu khayrun min an-nawm (215s).",
    source_url: "https://archive.org/details/azan-alafasy",
    official_verified: true,
    is_default: false,
    is_active: true,
    sort_order: 11
  }
];
var seededOfficialSlotsOnce = false;
async function ensureAdhanVoicesTable() {
  await q(`
    CREATE TABLE IF NOT EXISTS adhan_voices (
      id                    TEXT PRIMARY KEY,
      muezzin_name_en       TEXT NOT NULL,
      muezzin_name_ar       TEXT,
      title_en              TEXT NOT NULL,
      mosque_en             TEXT DEFAULT 'Al-Masjid an-Nabawi (Prophet''s Mosque, Madinah)',
      mosque_ar             TEXT DEFAULT '\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641',
      audio_url             TEXT,
      fajr_audio_url        TEXT,
      notification_clip_url TEXT,
      fajr_notification_clip_url TEXT,
      duration_seconds      NUMERIC DEFAULT 0,
      fajr_duration_seconds NUMERIC DEFAULT 0,
      size_bytes            BIGINT DEFAULT 0,
      storage_paths         JSONB DEFAULT '[]'::jsonb,
      license_status        TEXT NOT NULL DEFAULT 'verified_licensed',
      license_notes         TEXT,
      source_url            TEXT,
      attribution           TEXT,
      official_verified     BOOLEAN DEFAULT true,
      is_default            BOOLEAN DEFAULT false,
      is_active             BOOLEAN DEFAULT true,
      is_premium            BOOLEAN DEFAULT false,
      sort_order            INT DEFAULT 0,
      created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`
    CREATE TABLE IF NOT EXISTS adhan_voices_meta (
      id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      version BIGINT NOT NULL DEFAULT 1,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`
    INSERT INTO adhan_voices_meta (id, version, updated_at)
    VALUES (1, 1, now())
    ON CONFLICT (id) DO NOTHING
  `).catch(() => {
  });
  await q(`
    CREATE INDEX IF NOT EXISTS idx_adhan_voices_active_sort ON adhan_voices (is_active, sort_order ASC, created_at DESC)
  `).catch(() => {
  });
  if (!seededOfficialSlotsOnce) {
    seededOfficialSlotsOnce = true;
    const sb = getSupabaseAdmin();
    for (const slot of OFFICIAL_MUEZZIN_SLOTS) {
      await q(
        `INSERT INTO adhan_voices (
           id, muezzin_name_en, muezzin_name_ar, title_en, mosque_en, mosque_ar,
           audio_url, fajr_audio_url, duration_seconds, fajr_duration_seconds,
           size_bytes, storage_paths, license_status, license_notes, source_url,
           official_verified, is_default, is_active, sort_order, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, now(), now())
         ON CONFLICT (id) DO UPDATE SET
           audio_url = COALESCE(NULLIF(adhan_voices.audio_url, ''), EXCLUDED.audio_url),
           fajr_audio_url = COALESCE(NULLIF(adhan_voices.fajr_audio_url, ''), EXCLUDED.fajr_audio_url),
           duration_seconds = CASE WHEN COALESCE(adhan_voices.duration_seconds, 0) = 0 THEN EXCLUDED.duration_seconds ELSE adhan_voices.duration_seconds END,
           fajr_duration_seconds = CASE WHEN COALESCE(adhan_voices.fajr_duration_seconds, 0) = 0 THEN EXCLUDED.fajr_duration_seconds ELSE adhan_voices.fajr_duration_seconds END,
           license_status = CASE WHEN adhan_voices.license_status = 'upload_when_licensed' THEN EXCLUDED.license_status ELSE adhan_voices.license_status END`,
        [
          slot.id,
          slot.muezzin_name_en,
          slot.muezzin_name_ar,
          slot.title_en,
          slot.mosque_en,
          slot.mosque_ar,
          slot.audio_url,
          slot.fajr_audio_url,
          slot.duration_seconds,
          slot.fajr_duration_seconds,
          slot.size_bytes,
          JSON.stringify(slot.storage_paths),
          slot.license_status,
          slot.license_notes,
          slot.source_url,
          slot.official_verified,
          slot.is_default,
          slot.is_active,
          slot.sort_order
        ]
      ).catch(() => {
      });
      if (sb) {
        try {
          const { data: existingRow } = await sb.from("adhan_voices").select("id, audio_url, fajr_audio_url").eq("id", slot.id).maybeSingle();
          if (!existingRow) {
            await sb.from("adhan_voices").upsert(slot, { onConflict: "id" });
          } else if (!existingRow.audio_url || !existingRow.fajr_audio_url) {
            await sb.from("adhan_voices").update({
              audio_url: existingRow.audio_url || slot.audio_url,
              fajr_audio_url: existingRow.fajr_audio_url || slot.fajr_audio_url,
              duration_seconds: slot.duration_seconds,
              fajr_duration_seconds: slot.fajr_duration_seconds,
              size_bytes: slot.size_bytes,
              license_status: "verified_licensed",
              license_notes: slot.license_notes,
              source_url: slot.source_url
            }).eq("id", slot.id);
          }
        } catch {
        }
      }
    }
  }
}
async function bumpAdhanVoicesVersion() {
  let nextVersion = Date.now();
  try {
    const res = await q(
      `UPDATE adhan_voices_meta SET version = version + 1, updated_at = now() WHERE id = 1 RETURNING version`
    );
    if (res.rows?.[0]?.version) {
      nextVersion = Number(res.rows[0].version);
    }
  } catch {
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data: curr } = await sb.from("adhan_voices_meta").select("version").eq("id", 1).maybeSingle();
      const v = Number(curr?.version || 1) + 1;
      nextVersion = Math.max(nextVersion, v);
      await sb.from("adhan_voices_meta").upsert(
        { id: 1, version: v, updated_at: (/* @__PURE__ */ new Date()).toISOString() },
        { onConflict: "id" }
      );
    } catch {
    }
  }
  return nextVersion;
}
function mergeSlotWithRow(slot, row) {
  if (!slot) return row;
  return {
    ...slot,
    ...row,
    audio_url: row.audio_url || slot.audio_url,
    fajr_audio_url: row.fajr_audio_url || slot.fajr_audio_url,
    duration_seconds: Number(row.duration_seconds) > 0 ? Number(row.duration_seconds) : slot.duration_seconds,
    fajr_duration_seconds: Number(row.fajr_duration_seconds) > 0 ? Number(row.fajr_duration_seconds) : slot.fajr_duration_seconds,
    size_bytes: Number(row.size_bytes) > 0 ? Number(row.size_bytes) : slot.size_bytes,
    license_status: row.license_status === "upload_when_licensed" && (row.audio_url || slot.audio_url) ? "verified_licensed" : row.license_status || slot.license_status
  };
}
async function getActiveAdhanVoicesAndVersion(includeInactive = false) {
  await ensureAdhanVoicesTable().catch(() => {
  });
  const byId = /* @__PURE__ */ new Map();
  const hiddenIds = /* @__PURE__ */ new Set();
  for (const slot of OFFICIAL_MUEZZIN_SLOTS) {
    byId.set(slot.id, { ...slot, created_at: (/* @__PURE__ */ new Date()).toISOString() });
  }
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb.from("adhan_voices").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          if (!includeInactive && row.is_active === false) {
            hiddenIds.add(row.id);
            byId.delete(row.id);
          } else {
            const slot = byId.get(row.id);
            byId.set(row.id, mergeSlotWithRow(slot, row));
          }
        }
      }
    } catch (e) {
      console.warn("Supabase adhan_voices query fallback:", e);
    }
  }
  try {
    const result = await q(`
      SELECT *
      FROM adhan_voices
      ORDER BY sort_order ASC, created_at DESC
    `);
    for (const row of result.rows || []) {
      if (!includeInactive && row.is_active === false) {
        hiddenIds.add(row.id);
        byId.delete(row.id);
      } else if (!hiddenIds.has(row.id)) {
        const existing = byId.get(row.id);
        byId.set(row.id, mergeSlotWithRow(existing, row));
      }
    }
  } catch (e) {
    console.warn("Local/Postgres adhan_voices query notice:", e);
  }
  if (Array.isArray(serverStore.adhanVoices)) {
    for (const row of serverStore.adhanVoices) {
      if (!row?.id) continue;
      if (!includeInactive && row.is_active === false) {
        hiddenIds.add(row.id);
        byId.delete(row.id);
      } else if (!hiddenIds.has(row.id)) {
        const existing = byId.get(row.id);
        byId.set(row.id, mergeSlotWithRow(existing, row));
      }
    }
  }
  const voices = Array.from(byId.values()).sort((a, b) => {
    const sa = Number(a.sort_order ?? 0);
    const sbOrder = Number(b.sort_order ?? 0);
    if (sa !== sbOrder) return sa - sbOrder;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
  let version = 1;
  let updated_at = (/* @__PURE__ */ new Date()).toISOString();
  try {
    const metaRes = await q(
      `SELECT version, updated_at FROM adhan_voices_meta WHERE id = 1`
    );
    if (metaRes.rows?.[0]) {
      version = Number(metaRes.rows[0].version || 1);
      updated_at = metaRes.rows[0].updated_at || updated_at;
    }
  } catch {
  }
  if (sb) {
    try {
      const { data: meta } = await sb.from("adhan_voices_meta").select("version, updated_at").eq("id", 1).maybeSingle();
      if (meta?.version && Number(meta.version) > version) {
        version = Number(meta.version);
        updated_at = meta.updated_at || updated_at;
      }
    } catch {
    }
  }
  return { voices, version, updated_at };
}
var handler26 = async (req, res) => {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    const { voices, version, updated_at } = await getActiveAdhanVoicesAndVersion(false);
    const urlObj = new URL(req.url || "/api/adhan-voices", "http://localhost");
    if (urlObj.searchParams.get("version_only") === "1") {
      return sendJson(res, 200, {
        version,
        count: voices.length,
        updated_at
      });
    }
    return sendJson(res, 200, {
      voices,
      version,
      updated_at
    });
  } catch (err) {
    console.error("Failed to load adhan voices:", err);
    return sendJson(res, 500, { error: "Failed to load adhan voices" });
  }
};
var adhan_voices_default = handler26;

// backend/admin/adhan-voices.ts
init_lib();
var handler27 = async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    await ensureAdhanVoicesTable().catch(() => {
    });
    if (req.method === "GET") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      const { voices, version, updated_at } = await getActiveAdhanVoicesAndVersion(true);
      return sendJson(res, 200, { voices, version, updated_at });
    }
    if (req.method === "POST") {
      const body = await readJsonLarge(req);
      const action = body.action || "add";
      if (action === "add" || action === "update") {
        const id = String(body.id || `adhan_${Date.now()}`).trim();
        const muezzin_name_en = body.muezzin_name_en !== void 0 ? String(body.muezzin_name_en).trim() : void 0;
        const muezzin_name_ar = body.muezzin_name_ar !== void 0 ? body.muezzin_name_ar ? String(body.muezzin_name_ar).trim() : null : void 0;
        const title_en = body.title_en !== void 0 ? String(body.title_en).trim() : void 0;
        const mosque_en = body.mosque_en !== void 0 ? String(body.mosque_en).trim() : void 0;
        const mosque_ar = body.mosque_ar !== void 0 ? body.mosque_ar ? String(body.mosque_ar).trim() : null : void 0;
        const audio_url = body.audio_url !== void 0 ? body.audio_url ? String(body.audio_url).trim() : null : void 0;
        const fajr_audio_url = body.fajr_audio_url !== void 0 ? body.fajr_audio_url ? String(body.fajr_audio_url).trim() : null : void 0;
        const notification_clip_url = body.notification_clip_url !== void 0 ? body.notification_clip_url ? String(body.notification_clip_url).trim() : null : void 0;
        const fajr_notification_clip_url = body.fajr_notification_clip_url !== void 0 ? body.fajr_notification_clip_url ? String(body.fajr_notification_clip_url).trim() : null : void 0;
        const duration_seconds = body.duration_seconds !== void 0 ? Number(body.duration_seconds || 0) : void 0;
        const fajr_duration_seconds = body.fajr_duration_seconds !== void 0 ? Number(body.fajr_duration_seconds || 0) : void 0;
        const size_bytes = body.size_bytes !== void 0 ? Number(body.size_bytes || 0) : void 0;
        const storage_paths = body.storage_paths !== void 0 ? Array.isArray(body.storage_paths) ? body.storage_paths : [] : void 0;
        const license_status = body.license_status !== void 0 ? String(body.license_status) : void 0;
        const license_notes = body.license_notes !== void 0 ? body.license_notes ? String(body.license_notes).trim() : null : void 0;
        const source_url = body.source_url !== void 0 ? body.source_url ? String(body.source_url).trim() : null : void 0;
        const attribution = body.attribution !== void 0 ? body.attribution ? String(body.attribution).trim() : null : void 0;
        const official_verified = body.official_verified !== void 0 ? Boolean(body.official_verified) : void 0;
        const is_default = body.is_default !== void 0 ? Boolean(body.is_default) : void 0;
        const is_active = body.is_active !== void 0 ? Boolean(body.is_active) : void 0;
        const is_premium = body.is_premium !== void 0 ? Boolean(body.is_premium) : void 0;
        const sort_order = body.sort_order !== void 0 ? Number(body.sort_order) : void 0;
        if (action === "add" && !muezzin_name_en) {
          return sendJson(res, 400, { error: "Muezzin name (English) is required." });
        }
        const sb = getSupabaseAdmin();
        const seedMatch = OFFICIAL_MUEZZIN_SLOTS.find((s) => s.id === id);
        let existingRow = seedMatch ? { ...seedMatch } : null;
        try {
          const existingRes = await q(`SELECT * FROM adhan_voices WHERE id = $1`, [id]);
          if (existingRes.rows?.[0]) {
            existingRow = { ...existingRow, ...existingRes.rows[0] };
          }
        } catch {
        }
        if (sb && !existingRow) {
          try {
            const { data } = await sb.from("adhan_voices").select("*").eq("id", id).maybeSingle();
            if (data) existingRow = data;
          } catch {
          }
        }
        const finalAudioUrl = audio_url !== void 0 ? audio_url : existingRow?.audio_url ?? null;
        const finalFajrAudioUrl = fajr_audio_url !== void 0 ? fajr_audio_url : existingRow?.fajr_audio_url ?? null;
        const finalLicenseStatus = license_status !== void 0 ? license_status : finalAudioUrl || finalFajrAudioUrl ? "admin_uploaded" : existingRow?.license_status || "upload_when_licensed";
        const merged = {
          id,
          muezzin_name_en: muezzin_name_en ?? existingRow?.muezzin_name_en ?? "Muezzin",
          muezzin_name_ar: muezzin_name_ar !== void 0 ? muezzin_name_ar : existingRow?.muezzin_name_ar ?? null,
          title_en: title_en ?? existingRow?.title_en ?? "Adhan Recording",
          mosque_en: mosque_en ?? existingRow?.mosque_en ?? "Al-Masjid an-Nabawi (Prophet\u2019s Mosque, Madinah)",
          mosque_ar: mosque_ar !== void 0 ? mosque_ar : existingRow?.mosque_ar ?? "\u0627\u0644\u0645\u0633\u062C\u062F \u0627\u0644\u0646\u0628\u0648\u064A \u0627\u0644\u0634\u0631\u064A\u0641",
          audio_url: finalAudioUrl,
          fajr_audio_url: finalFajrAudioUrl,
          notification_clip_url: notification_clip_url !== void 0 ? notification_clip_url : existingRow?.notification_clip_url ?? null,
          fajr_notification_clip_url: fajr_notification_clip_url !== void 0 ? fajr_notification_clip_url : existingRow?.fajr_notification_clip_url ?? null,
          duration_seconds: duration_seconds ?? Number(existingRow?.duration_seconds || 0),
          fajr_duration_seconds: fajr_duration_seconds ?? Number(existingRow?.fajr_duration_seconds || 0),
          size_bytes: size_bytes ?? Number(existingRow?.size_bytes || 0),
          storage_paths: storage_paths ?? (Array.isArray(existingRow?.storage_paths) ? existingRow.storage_paths : []),
          license_status: finalLicenseStatus,
          license_notes: license_notes !== void 0 ? license_notes : existingRow?.license_notes ?? null,
          source_url: source_url !== void 0 ? source_url : existingRow?.source_url ?? null,
          attribution: attribution !== void 0 ? attribution : existingRow?.attribution ?? null,
          official_verified: official_verified ?? Boolean(existingRow?.official_verified ?? false),
          is_default: is_default ?? Boolean(existingRow?.is_default ?? false),
          is_active: is_active ?? Boolean(existingRow?.is_active ?? true),
          is_premium: is_premium ?? Boolean(existingRow?.is_premium ?? false),
          sort_order: sort_order ?? Number(existingRow?.sort_order ?? 20),
          updated_at: (/* @__PURE__ */ new Date()).toISOString()
        };
        if (merged.is_default) {
          await q(`UPDATE adhan_voices SET is_default = false WHERE id != $1`, [id]).catch(() => {
          });
          if (sb) {
            try {
              await sb.from("adhan_voices").update({ is_default: false }).neq("id", id);
            } catch {
            }
          }
        }
        let savedToSupabase = false;
        let savedToDb = false;
        if (sb) {
          try {
            const { error } = await sb.from("adhan_voices").upsert(merged, { onConflict: "id" });
            if (!error) savedToSupabase = true;
          } catch (e) {
            console.warn("Supabase adhan_voices upsert notice:", e);
          }
        }
        try {
          await q(
            `INSERT INTO adhan_voices (
               id, muezzin_name_en, muezzin_name_ar, title_en, mosque_en, mosque_ar,
               audio_url, fajr_audio_url, duration_seconds, fajr_duration_seconds,
               size_bytes, storage_paths, license_status, license_notes, source_url,
               official_verified, is_default, is_active, sort_order, created_at, updated_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, now(), now())
             ON CONFLICT (id) DO UPDATE SET
               muezzin_name_en = EXCLUDED.muezzin_name_en,
               muezzin_name_ar = EXCLUDED.muezzin_name_ar,
               title_en = EXCLUDED.title_en,
               mosque_en = EXCLUDED.mosque_en,
               mosque_ar = EXCLUDED.mosque_ar,
               audio_url = EXCLUDED.audio_url,
               fajr_audio_url = EXCLUDED.fajr_audio_url,
               duration_seconds = EXCLUDED.duration_seconds,
               fajr_duration_seconds = EXCLUDED.fajr_duration_seconds,
               size_bytes = EXCLUDED.size_bytes,
               storage_paths = EXCLUDED.storage_paths,
               license_status = EXCLUDED.license_status,
               license_notes = EXCLUDED.license_notes,
               source_url = EXCLUDED.source_url,
               official_verified = EXCLUDED.official_verified,
               is_default = EXCLUDED.is_default,
               is_active = EXCLUDED.is_active,
               sort_order = EXCLUDED.sort_order,
               updated_at = now()`,
            [
              merged.id,
              merged.muezzin_name_en,
              merged.muezzin_name_ar,
              merged.title_en,
              merged.mosque_en,
              merged.mosque_ar,
              merged.audio_url,
              merged.fajr_audio_url,
              merged.duration_seconds,
              merged.fajr_duration_seconds,
              merged.size_bytes,
              JSON.stringify(merged.storage_paths),
              merged.license_status,
              merged.license_notes,
              merged.source_url,
              merged.official_verified,
              merged.is_default,
              merged.is_active,
              merged.sort_order
            ]
          );
          savedToDb = true;
        } catch (e) {
          console.warn("Database adhan_voices upsert notice:", e);
        }
        if (!Array.isArray(serverStore.adhanVoices)) {
          serverStore.adhanVoices = [];
        }
        if (merged.is_default) {
          for (const v of serverStore.adhanVoices) {
            if (v.id !== id) v.is_default = false;
          }
        }
        const storeIdx = serverStore.adhanVoices.findIndex((v) => v.id === id);
        if (storeIdx >= 0) {
          serverStore.adhanVoices[storeIdx] = { ...serverStore.adhanVoices[storeIdx], ...merged };
        } else {
          serverStore.adhanVoices.push(merged);
        }
        await saveStore().catch(() => {
        });
        const version = await bumpAdhanVoicesVersion();
        return sendJson(res, 200, { ok: true, version, voice: merged });
      }
      if (action === "set-default") {
        const id = String(body.id || "").trim();
        if (!id) return sendJson(res, 400, { error: "Voice ID is required" });
        await q(`UPDATE adhan_voices SET is_default = (id = $1), updated_at = now()`, [id]).catch(() => {
        });
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            await sb.from("adhan_voices").update({ is_default: false }).neq("id", id);
            await sb.from("adhan_voices").update({ is_default: true, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", id);
          } catch {
          }
        }
        const version = await bumpAdhanVoicesVersion();
        return sendJson(res, 200, { ok: true, version });
      }
      if (action === "reorder") {
        const order = Array.isArray(body.order) ? body.order : [];
        const sb = getSupabaseAdmin();
        for (const item of order) {
          if (!item?.id) continue;
          const sortVal = Number(item.sort_order ?? 0);
          await q(`UPDATE adhan_voices SET sort_order = $2, updated_at = now() WHERE id = $1`, [item.id, sortVal]).catch(
            () => {
            }
          );
          if (sb) {
            try {
              await sb.from("adhan_voices").update({ sort_order: sortVal }).eq("id", item.id);
            } catch {
            }
          }
        }
        const version = await bumpAdhanVoicesVersion();
        return sendJson(res, 200, { ok: true, version });
      }
      if (action === "delete") {
        const id = String(body.id || "").trim();
        if (!id) return sendJson(res, 400, { error: "Voice ID is required" });
        let paths = [];
        const sb = getSupabaseAdmin();
        if (sb) {
          try {
            const { data: existing } = await sb.from("adhan_voices").select("storage_paths").eq("id", id).maybeSingle();
            if (Array.isArray(existing?.storage_paths)) {
              paths = existing.storage_paths;
            }
            const isOfficialSeed2 = OFFICIAL_MUEZZIN_SLOTS.some((s) => s.id === id);
            if (isOfficialSeed2) {
              await sb.from("adhan_voices").update({
                audio_url: null,
                fajr_audio_url: null,
                duration_seconds: 0,
                fajr_duration_seconds: 0,
                size_bytes: 0,
                storage_paths: [],
                license_status: "upload_when_licensed",
                updated_at: (/* @__PURE__ */ new Date()).toISOString()
              }).eq("id", id);
            } else {
              await sb.from("adhan_voices").delete().eq("id", id);
            }
            if (paths.length > 0) {
              await sb.storage.from("ambient-backgrounds").remove(paths.map((p) => p.replace(/^\/+/, "")));
            }
          } catch (e) {
            console.warn("Supabase delete adhan_voices notice:", e);
          }
        }
        const isOfficialSeed = OFFICIAL_MUEZZIN_SLOTS.some((s) => s.id === id);
        if (isOfficialSeed) {
          await q(
            `UPDATE adhan_voices
             SET audio_url = NULL,
                 fajr_audio_url = NULL,
                 duration_seconds = 0,
                 fajr_duration_seconds = 0,
                 size_bytes = 0,
                 storage_paths = '[]'::jsonb,
                 license_status = 'upload_when_licensed',
                 updated_at = now()
             WHERE id = $1`,
            [id]
          ).catch(() => {
          });
        } else {
          await q(`DELETE FROM adhan_voices WHERE id = $1`, [id]).catch(() => {
          });
        }
        const version = await bumpAdhanVoicesVersion();
        return sendJson(res, 200, { ok: true, version });
      }
      if (action === "signed-upload-url") {
        const path4 = String(body.path || "").replace(/^\/+/, "");
        if (!path4) return sendJson(res, 400, { error: "Path is required" });
        const sb = getSupabaseAdmin();
        const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
        if (sb && supabaseUrl) {
          try {
            const { data, error } = await sb.storage.from("ambient-backgrounds").createSignedUploadUrl(path4);
            if (!error && data?.signedUrl) {
              const publicUrl = `${supabaseUrl}/storage/v1/object/public/ambient-backgrounds/${path4}`;
              return sendJson(res, 200, {
                ok: true,
                signedUrl: data.signedUrl,
                token: data.token,
                publicUrl
              });
            }
          } catch (e) {
            console.warn("Adhan createSignedUploadUrl notice:", e?.message);
          }
        }
        return sendJson(res, 200, { ok: false });
      }
      if (action === "upload") {
        const path4 = String(body.path || "").replace(/^\/+/, "");
        const contentType = String(body.contentType || "audio/mpeg");
        const base64Data = String(body.data || "");
        if (!path4 || !base64Data) return sendJson(res, 400, { error: "Path and data are required" });
        const buffer = Buffer.from(base64Data, "base64");
        const sb = getSupabaseAdmin();
        const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/+$/, "");
        if (sb && supabaseUrl) {
          try {
            const { error } = await sb.storage.from("ambient-backgrounds").upload(path4, buffer, {
              contentType,
              upsert: true,
              cacheControl: "31536000"
            });
            if (!error) {
              const publicUrl = `${supabaseUrl}/storage/v1/object/public/ambient-backgrounds/${path4}`;
              return sendJson(res, 200, { ok: true, publicUrl });
            }
          } catch (e) {
            console.warn("Supabase adhan audio upload fallback:", e);
          }
        }
        const mediaId = `adhan_${Date.now()}_${path4.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-36)}`;
        const dataUrl = `data:${contentType};base64,${base64Data}`;
        await q("INSERT INTO global_media (id, kind, mime_type, data_url) VALUES ($1, $2, $3, $4)", [
          mediaId,
          "audio",
          contentType,
          dataUrl
        ]);
        return sendJson(res, 200, { ok: true, publicUrl: `/api/media/${mediaId}` });
      }
      if (action === "seed-official-slots") {
        const sb = getSupabaseAdmin();
        for (const slot of OFFICIAL_MUEZZIN_SLOTS) {
          await q(
            `INSERT INTO adhan_voices (
               id, muezzin_name_en, muezzin_name_ar, title_en, mosque_en, mosque_ar,
               audio_url, fajr_audio_url, duration_seconds, fajr_duration_seconds,
               size_bytes, storage_paths, license_status, license_notes, source_url,
               official_verified, is_default, is_active, sort_order, created_at, updated_at
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, now(), now())
             ON CONFLICT (id) DO NOTHING`,
            [
              slot.id,
              slot.muezzin_name_en,
              slot.muezzin_name_ar,
              slot.title_en,
              slot.mosque_en,
              slot.mosque_ar,
              slot.audio_url,
              slot.fajr_audio_url,
              slot.duration_seconds,
              slot.fajr_duration_seconds,
              slot.size_bytes,
              JSON.stringify(slot.storage_paths),
              slot.license_status,
              slot.license_notes,
              slot.source_url,
              slot.official_verified,
              slot.is_default,
              slot.is_active,
              slot.sort_order
            ]
          ).catch(() => {
          });
          if (sb) {
            try {
              await sb.from("adhan_voices").upsert(slot, { onConflict: "id", ignoreDuplicates: true });
            } catch {
            }
          }
        }
        const version = await bumpAdhanVoicesVersion();
        return sendJson(res, 200, { ok: true, count: OFFICIAL_MUEZZIN_SLOTS.length, version });
      }
      return sendJson(res, 400, { error: "Unknown action" });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("Admin adhan-voices error:", err);
    return sendJson(res, 500, { error: err?.message || "Server error" });
  }
};
var adhan_voices_default2 = handler27;

// backend/push.ts
init_lib();
import crypto8 from "node:crypto";
import {
  Coordinates,
  CalculationMethod,
  PrayerTimes,
  Madhab,
  HighLatitudeRule
} from "adhan";
function base64UrlEncode(buf) {
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlDecode(str) {
  const clean = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = clean.length % 4 === 0 ? "" : "=".repeat(4 - clean.length % 4);
  return Buffer.from(clean + pad, "base64");
}
var cachedVapidKeys = null;
async function ensurePushTables() {
  await q(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id                      TEXT PRIMARY KEY,
      user_id                 TEXT,
      endpoint                TEXT NOT NULL UNIQUE,
      p256dh                  TEXT NOT NULL,
      auth                    TEXT NOT NULL,
      user_agent              TEXT,
      platform                TEXT DEFAULT 'web',
      city_name               TEXT NOT NULL DEFAULT 'Makkah',
      country                 TEXT DEFAULT 'Saudi Arabia',
      latitude                DOUBLE PRECISION NOT NULL,
      longitude               DOUBLE PRECISION NOT NULL,
      timezone                TEXT NOT NULL DEFAULT 'Asia/Riyadh',
      calculation_method      TEXT NOT NULL DEFAULT 'UmmAlQura',
      madhab                  TEXT NOT NULL DEFAULT 'shafi',
      high_latitude_rule      TEXT NOT NULL DEFAULT 'MiddleOfTheNight',
      adjustments             JSONB NOT NULL DEFAULT '{"fajr":0,"sunrise":0,"dhuhr":0,"asr":0,"maghrib":0,"isha":0}'::jsonb,
      prayer_reminders        JSONB NOT NULL DEFAULT '{"fajr":true,"sunrise":false,"dhuhr":true,"asr":true,"maghrib":true,"isha":true}'::jsonb,
      prayer_adhan_modes      JSONB NOT NULL DEFAULT '{"fajr":"full","sunrise":"silent","dhuhr":"full","asr":"full","maghrib":"full","isha":"full"}'::jsonb,
      reminder_minutes_before INT NOT NULL DEFAULT 0,
      active_adhan_voice_id   TEXT DEFAULT 'nabawi-khashuqji',
      use_fajr_adhan          BOOLEAN NOT NULL DEFAULT true,
      is_active               BOOLEAN NOT NULL DEFAULT true,
      last_sent_prayer_key    TEXT,
      last_sent_at            TIMESTAMPTZ,
      last_status             TEXT,
      failure_count           INT NOT NULL DEFAULT 0,
      created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`
    CREATE TABLE IF NOT EXISTS push_vapid_config (
      id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      public_key TEXT NOT NULL,
      private_key TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `).catch(() => {
  });
  await q(`
    CREATE TABLE IF NOT EXISTS push_delivery_logs (
      id TEXT PRIMARY KEY,
      subscription_id TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      fire_key TEXT NOT NULL,
      prayer_key TEXT NOT NULL,
      scheduled_for TIMESTAMPTZ NOT NULL,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      status TEXT NOT NULL DEFAULT 'queued',
      http_status INT,
      attempts INT NOT NULL DEFAULT 1,
      error_message TEXT,
      CONSTRAINT uq_push_delivery_sub_fire_key UNIQUE (subscription_id, fire_key)
    )
  `).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS prayer_voices JSONB NOT NULL DEFAULT '{}'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS prayer_reminder_offsets JSONB NOT NULL DEFAULT '{}'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS prayer_volumes JSONB NOT NULL DEFAULT '{}'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS prayer_vibrate JSONB NOT NULL DEFAULT '{"fajr":true,"sunrise":false,"dhuhr":true,"asr":true,"maghrib":true,"isha":true}'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS azkar_reminders JSONB NOT NULL DEFAULT '{"morning":true,"evening":true}'::jsonb`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS is_24_hour BOOLEAN NOT NULL DEFAULT false`).catch(() => {
  });
  await q(`ALTER TABLE push_subscriptions ADD COLUMN IF NOT EXISTS last_error TEXT`).catch(() => {
  });
}
async function getVapidKeys() {
  if (cachedVapidKeys) return cachedVapidKeys;
  const envPub = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || "").trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:admin@nooraya.app").trim();
  if (envPub && envPriv && !envPub.startsWith("Bxxxxx")) {
    cachedVapidKeys = {
      publicKey: envPub,
      privateKey: envPriv,
      subject,
      configuredViaEnv: true
    };
    return cachedVapidKeys;
  }
  await ensurePushTables().catch(() => {
  });
  try {
    const existing = await q(
      `SELECT public_key, private_key FROM push_vapid_config WHERE id = 1`
    );
    if (existing.rows?.[0]?.public_key && existing.rows?.[0]?.private_key) {
      cachedVapidKeys = {
        publicKey: existing.rows[0].public_key,
        privateKey: existing.rows[0].private_key,
        subject,
        configuredViaEnv: false
      };
      return cachedVapidKeys;
    }
  } catch {
  }
  const ecdh = crypto8.createECDH("prime256v1");
  ecdh.generateKeys();
  const pubKey = base64UrlEncode(ecdh.getPublicKey());
  const privKey = base64UrlEncode(ecdh.getPrivateKey());
  try {
    await q(
      `INSERT INTO push_vapid_config (id, public_key, private_key, created_at)
       VALUES (1, $1, $2, now())
       ON CONFLICT (id) DO NOTHING`,
      [pubKey, privKey]
    );
  } catch {
  }
  cachedVapidKeys = {
    publicKey: pubKey,
    privateKey: privKey,
    subject,
    configuredViaEnv: false
  };
  return cachedVapidKeys;
}
function createVapidAuthHeader(endpoint, vapid) {
  const url = new URL(endpoint);
  const audience = `${url.protocol}//${url.host}`;
  const exp = Math.floor(Date.now() / 1e3) + 12 * 3600;
  const header = { typ: "JWT", alg: "ES256" };
  const payload = {
    aud: audience,
    exp,
    sub: vapid.subject
  };
  const unsignedToken = `${base64UrlEncode(Buffer.from(JSON.stringify(header)))}.${base64UrlEncode(
    Buffer.from(JSON.stringify(payload))
  )}`;
  const pubBytes = base64UrlDecode(vapid.publicKey);
  const x = base64UrlEncode(pubBytes.subarray(1, 33));
  const y = base64UrlEncode(pubBytes.subarray(33, 65));
  const d = vapid.privateKey;
  const privateKeyObj = crypto8.createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x,
      y,
      d
    },
    format: "jwk"
  });
  const signer = crypto8.createSign("SHA256");
  signer.update(unsignedToken);
  signer.end();
  const signature = signer.sign({ key: privateKeyObj, dsaEncoding: "ieee-p1363" });
  const jwt = `${unsignedToken}.${base64UrlEncode(signature)}`;
  return {
    authorization: `vapid t=${jwt}, k=${vapid.publicKey}`,
    cryptoKey: `p256ecdsa=${vapid.publicKey}`
  };
}
function encryptWebPushPayload(payloadText, userPublicKeyB64, userAuthB64) {
  const clientPublicKey = base64UrlDecode(userPublicKeyB64);
  const userAuth = base64UrlDecode(userAuthB64);
  const serverEcdh = crypto8.createECDH("prime256v1");
  serverEcdh.generateKeys();
  const serverPublicKey = serverEcdh.getPublicKey();
  const sharedSecret = serverEcdh.computeSecret(clientPublicKey);
  const salt = crypto8.randomBytes(16);
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "ascii"),
    clientPublicKey,
    serverPublicKey
  ]);
  const ikm = Buffer.from(crypto8.hkdfSync("sha256", sharedSecret, userAuth, keyInfo, 32));
  const cekInfo = Buffer.from("Content-Encoding: aes128gcm\0", "ascii");
  const nonceInfo = Buffer.from("Content-Encoding: nonce\0", "ascii");
  const cek = Buffer.from(crypto8.hkdfSync("sha256", ikm, salt, cekInfo, 16));
  const nonce = Buffer.from(crypto8.hkdfSync("sha256", ikm, salt, nonceInfo, 12));
  const plaintext = Buffer.concat([Buffer.from(payloadText, "utf8"), Buffer.from([2])]);
  const cipher = crypto8.createCipheriv("aes-128-gcm", cek, nonce);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
  const rsBuf = Buffer.alloc(4);
  rsBuf.writeUInt32BE(4096, 0);
  const idLenBuf = Buffer.from([serverPublicKey.length]);
  return Buffer.concat([salt, rsBuf, idLenBuf, serverPublicKey, encrypted]);
}
var LATE_DELIVERY_THRESHOLD_MS = 10 * 60 * 1e3;
var PUSH_DEFAULT_TTL_SECONDS = 1800;
var MAX_CONSECUTIVE_PUSH_FAILURES = 5;
function formatTimeInTimezone(date, timezone = "UTC", is24Hour = false) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "UTC",
      hour: is24Hour ? "2-digit" : "numeric",
      minute: "2-digit",
      hour12: !is24Hour
    }).format(date);
  } catch {
    return date.toISOString().slice(11, 16);
  }
}
function shouldRetryPushStatus(status) {
  return status === 429 || status === 408 || status >= 500 || status === 0;
}
async function sendWebPushNotification(sub2, payloadObj, options) {
  const maxAttempts = Math.max(1, Math.min(3, options?.maxAttempts ?? 3));
  const ttlSeconds = Math.max(60, Math.min(3600, options?.ttlSeconds ?? PUSH_DEFAULT_TTL_SECONDS));
  const baseRetryDelayMs = options?.retryDelayMs ?? 400;
  let lastResult = {
    ok: false,
    status: 500,
    expired: false,
    attempts: 1,
    error: "Push delivery not attempted"
  };
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const vapid = await getVapidKeys();
      const { authorization } = createVapidAuthHeader(sub2.endpoint, vapid);
      const bodyBuffer = encryptWebPushPayload(JSON.stringify(payloadObj), sub2.p256dh, sub2.auth);
      const res = await fetch(sub2.endpoint, {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Encoding": "aes128gcm",
          "Content-Type": "application/octet-stream",
          TTL: String(ttlSeconds),
          Urgency: "high"
        },
        body: new Uint8Array(bodyBuffer)
      });
      const expired = res.status === 404 || res.status === 410;
      const ok = res.status >= 200 && res.status < 300;
      lastResult = {
        ok,
        status: res.status,
        expired,
        attempts: attempt,
        error: ok ? void 0 : `Push service returned HTTP ${res.status}`
      };
      if (ok || expired || !shouldRetryPushStatus(res.status)) {
        return lastResult;
      }
    } catch (err) {
      lastResult = {
        ok: false,
        status: 0,
        expired: false,
        attempts: attempt,
        error: err?.message || "Push network failure"
      };
    }
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, baseRetryDelayMs * attempt));
    }
  }
  return lastResult;
}
function getCalculationParamsServer(method, madhab = "shafi", highLatitudeRule = "MiddleOfTheNight") {
  let params;
  switch (method) {
    case "Egyptian":
      params = CalculationMethod.Egyptian();
      break;
    case "Karachi":
      params = CalculationMethod.Karachi();
      break;
    case "UmmAlQura":
      params = CalculationMethod.UmmAlQura();
      break;
    case "Dubai":
      params = CalculationMethod.Dubai();
      break;
    case "Qatar":
      params = CalculationMethod.Qatar();
      break;
    case "Kuwait":
      params = CalculationMethod.Kuwait();
      break;
    case "Singapore":
      params = CalculationMethod.Singapore();
      break;
    case "NorthAmerica":
      params = CalculationMethod.NorthAmerica();
      break;
    case "MoonsightingCommittee":
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case "Tehran":
      params = CalculationMethod.Tehran();
      break;
    case "Turkey":
      params = CalculationMethod.Turkey ? CalculationMethod.Turkey() : CalculationMethod.MuslimWorldLeague();
      break;
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }
  params.madhab = madhab === "hanafi" ? Madhab.Hanafi : Madhab.Shafi;
  if (highLatitudeRule === "SeventhOfTheNight") {
    params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
  } else if (highLatitudeRule === "TwilightAngle") {
    params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  } else {
    params.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
  }
  return params;
}
function resolveCalendarDateInTz(date, timezone) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "numeric",
      day: "numeric"
    }).formatToParts(date);
    const y = Number(parts.find((p) => p.type === "year")?.value);
    const m = Number(parts.find((p) => p.type === "month")?.value);
    const d = Number(parts.find((p) => p.type === "day")?.value);
    if (y && m && d) return new Date(y, m - 1, d, 12, 0, 0);
  } catch {
  }
  return date;
}
function computeSubscriberPrayerSchedule(sub2, now) {
  const coords = new Coordinates(Number(sub2.latitude || 21.4225), Number(sub2.longitude || 39.8262));
  const params = getCalculationParamsServer(
    sub2.calculation_method || "UmmAlQura",
    sub2.madhab || "shafi",
    sub2.high_latitude_rule || "MiddleOfTheNight"
  );
  const calDate = resolveCalendarDateInTz(now, sub2.timezone || "Asia/Riyadh");
  const pt = new PrayerTimes(coords, calDate, params);
  const adj = typeof sub2.adjustments === "object" && sub2.adjustments ? sub2.adjustments : {};
  const applyAdj = (d, mins = 0) => new Date(d.getTime() + Number(mins || 0) * 6e4);
  return {
    fajr: applyAdj(pt.fajr, adj.fajr),
    sunrise: applyAdj(pt.sunrise, adj.sunrise),
    dhuhr: applyAdj(pt.dhuhr, adj.dhuhr),
    asr: applyAdj(pt.asr, adj.asr),
    maghrib: applyAdj(pt.maghrib, adj.maghrib),
    isha: applyAdj(pt.isha, adj.isha)
  };
}
var PRAYER_LABELS = {
  fajr: { english: "Fajr", arabic: "\u0627\u0644\u0641\u062C\u0631" },
  sunrise: { english: "Sunrise", arabic: "\u0627\u0644\u0634\u0631\u0648\u0642" },
  dhuhr: { english: "Dhuhr", arabic: "\u0627\u0644\u0638\u0647\u0631" },
  asr: { english: "Asr", arabic: "\u0627\u0644\u0639\u0635\u0631" },
  maghrib: { english: "Maghrib", arabic: "\u0627\u0644\u0645\u063A\u0631\u0628" },
  isha: { english: "Isha", arabic: "\u0627\u0644\u0639\u0634\u0627\u0621" }
};
var handler28 = async (req, res) => {
  await ensurePushTables().catch(() => {
  });
  const urlObj = new URL(req.url || "/api/push", "http://localhost");
  const pathname = urlObj.pathname;
  if (req.method === "GET" && pathname === "/api/push/vapid-public-key") {
    const vapid = await getVapidKeys();
    return sendJson(res, 200, {
      publicKey: vapid.publicKey,
      configuredViaEnv: vapid.configuredViaEnv
    });
  }
  if (req.method === "GET" && pathname === "/api/push/diagnostics") {
    const endpoint = urlObj.searchParams.get("endpoint") || "";
    const vapid = await getVapidKeys();
    const sb = getSupabaseAdmin();
    let subscriptionRow = null;
    let totalActiveCount = 0;
    if (sb) {
      try {
        const { count } = await sb.from("push_subscriptions").select("*", { count: "exact", head: true }).eq("is_active", true);
        if (typeof count === "number") totalActiveCount = count;
        if (endpoint) {
          const { data } = await sb.from("push_subscriptions").select("*").eq("endpoint", endpoint).maybeSingle();
          if (data) subscriptionRow = data;
        }
      } catch {
      }
    }
    try {
      const countRes = await q(
        `SELECT COUNT(*)::int AS count FROM push_subscriptions WHERE is_active = true`
      );
      if (countRes.rows?.[0]?.count) {
        totalActiveCount = Math.max(totalActiveCount, Number(countRes.rows[0].count));
      }
      if (endpoint && !subscriptionRow) {
        const subRes = await q(`SELECT * FROM push_subscriptions WHERE endpoint = $1`, [endpoint]);
        if (subRes.rows?.[0]) subscriptionRow = subRes.rows[0];
      }
    } catch {
    }
    if (Array.isArray(serverStore.pushSubscriptions)) {
      const activeLocal = serverStore.pushSubscriptions.filter((r) => r.is_active !== false);
      totalActiveCount = Math.max(totalActiveCount, activeLocal.length);
      if (endpoint && !subscriptionRow) {
        subscriptionRow = serverStore.pushSubscriptions.find((r) => r.endpoint === endpoint) || null;
      }
    }
    let nextScheduledPrayer = null;
    const scheduleRow = subscriptionRow || (urlObj.searchParams.get("latitude") ? {
      latitude: Number(urlObj.searchParams.get("latitude")),
      longitude: Number(urlObj.searchParams.get("longitude")),
      timezone: urlObj.searchParams.get("timezone") || "Asia/Riyadh",
      calculation_method: urlObj.searchParams.get("method") || "UmmAlQura",
      madhab: "shafi",
      high_latitude_rule: "MiddleOfTheNight",
      reminder_minutes_before: 0,
      prayer_reminders: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true }
    } : null);
    if (scheduleRow) {
      const now = /* @__PURE__ */ new Date();
      const schedule = computeSubscriberPrayerSchedule(scheduleRow, now);
      const reminders = scheduleRow.prayer_reminders || {};
      const minsBefore = Number(scheduleRow.reminder_minutes_before || 0);
      for (const key of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) {
        if (reminders[key] === false) continue;
        const pTime = schedule[key];
        const triggerTime = new Date(pTime.getTime() - minsBefore * 6e4);
        if (triggerTime.getTime() > now.getTime()) {
          nextScheduledPrayer = {
            key,
            english: PRAYER_LABELS[key].english,
            timeIso: triggerTime.toISOString(),
            minutesBefore: minsBefore
          };
          break;
        }
      }
      if (!nextScheduledPrayer) {
        const tomorrow = new Date(now.getTime() + 864e5);
        const tomorrowSchedule = computeSubscriberPrayerSchedule(scheduleRow, tomorrow);
        for (const key of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) {
          if (reminders[key] === false) continue;
          const pTime = tomorrowSchedule[key];
          const triggerTime = new Date(pTime.getTime() - minsBefore * 6e4);
          nextScheduledPrayer = {
            key,
            english: PRAYER_LABELS[key].english,
            timeIso: triggerTime.toISOString(),
            minutesBefore: minsBefore
          };
          break;
        }
      }
      const azkarPrefs = sub.azkar_reminders || { morning: true, evening: true };
      const azkarSlots = [
        {
          key: "azkar_morning",
          enabled: azkarPrefs.morning !== false,
          baseTime: schedule.fajr,
          offsetMin: 15,
          title: `Morning Adhkar (\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0635\u0628\u0627\u062D) \u2022 ${sub.city_name}`,
          body: "Begin your day with remembrance, gratitude & protection. Tap to recite your Morning Azkar.",
          url: "/dashboard/azkar?tab=morning"
        },
        {
          key: "azkar_evening",
          enabled: azkarPrefs.evening !== false,
          baseTime: schedule.asr,
          offsetMin: 15,
          title: `Evening Adhkar (\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0645\u0633\u0627\u0621) \u2022 ${sub.city_name}`,
          body: "Time for your evening remembrance & peace before sunset. Tap to recite your Evening Azkar.",
          url: "/dashboard/azkar?tab=evening"
        }
      ];
      for (const slot of azkarSlots) {
        if (!slot.enabled || !slot.baseTime || isNaN(slot.baseTime.getTime())) continue;
        const targetMs = slot.baseTime.getTime() + slot.offsetMin * 6e4;
        const diffMs = nowMs - targetMs;
        if (diffMs < -3e4 || diffMs > 9e4) continue;
        const fireKey = `${dateKey}:${slot.key}`;
        const subId = String(sub.id || crypto8.createHash("sha256").update(sub.endpoint).digest("hex").slice(0, 24));
        let claimedSlot = true;
        if (sb) {
          try {
            const { error: logErr } = await sb.from("push_delivery_logs").insert({
              subscription_id: subId,
              endpoint: sub.endpoint,
              fire_key: fireKey,
              prayer_key: slot.key,
              scheduled_for: new Date(targetMs).toISOString(),
              status: "sending"
            });
            if (logErr && String(logErr.code || "").includes("23505")) claimedSlot = false;
          } catch {
          }
        } else {
          try {
            const ins = await q(
              `INSERT INTO push_delivery_logs (id, subscription_id, endpoint, fire_key, prayer_key, scheduled_for, status)
               VALUES ($1, $2, $3, $4, $5, $6, 'sending')
               ON CONFLICT (subscription_id, fire_key) DO NOTHING
               RETURNING id`,
              [`plog_${crypto8.randomBytes(8).toString("hex")}`, subId, sub.endpoint, fireKey, slot.key, new Date(targetMs).toISOString()]
            );
            if (ins.rows && ins.rows.length === 0) claimedSlot = false;
          } catch {
          }
        }
        if (!claimedSlot) {
          deduplicated++;
          continue;
        }
        const pushRes = await sendWebPushNotification(sub, {
          title: slot.title,
          body: slot.body,
          prayerKey: slot.key,
          prayerNameEn: slot.key === "azkar_morning" ? "Morning Azkar" : "Evening Azkar",
          prayerNameAr: slot.key === "azkar_morning" ? "\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0635\u0628\u0627\u062D" : "\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0645\u0633\u0627\u0621",
          prayerTimeIso: new Date(targetMs).toISOString(),
          cityName: sub.city_name,
          isAzkar: true,
          vibrate: true,
          url: slot.url,
          tag: `azkar-${fireKey}`,
          sentAt: now.toISOString()
        });
        if (pushRes.ok) sent++;
        else failed++;
        break;
      }
    }
    return sendJson(res, 200, {
      vapidPublicKeyReady: Boolean(vapid.publicKey),
      configuredViaEnv: vapid.configuredViaEnv,
      totalActiveSubscriptions: totalActiveCount,
      schedulerEngine: "Supabase pg_cron (* * * * *) + /api/push/dispatch",
      subscription: subscriptionRow ? {
        id: subscriptionRow.id,
        cityName: subscriptionRow.city_name,
        timezone: subscriptionRow.timezone,
        method: subscriptionRow.calculation_method,
        reminderMinutesBefore: subscriptionRow.reminder_minutes_before,
        isActive: subscriptionRow.is_active,
        lastSentPrayerKey: subscriptionRow.last_sent_prayer_key,
        lastSentAt: subscriptionRow.last_sent_at,
        lastStatus: subscriptionRow.last_status,
        updatedAt: subscriptionRow.updated_at
      } : null,
      nextScheduledPrayer
    });
  }
  if (req.method === "POST" && pathname === "/api/push/subscribe") {
    const body = await readJson(req);
    const sub2 = body.subscription || {};
    const endpoint = String(sub2.endpoint || body.endpoint || "").trim();
    const p256dh = String(sub2.keys?.p256dh || body.p256dh || "").trim();
    const auth = String(sub2.keys?.auth || body.auth || "").trim();
    if (!endpoint || !p256dh || !auth) {
      return sendJson(res, 400, { error: "Valid PushSubscription (endpoint, p256dh, auth) is required." });
    }
    const user = await getAuthUser(req).catch(() => null);
    const id = `push_${crypto8.createHash("sha256").update(endpoint).digest("hex").slice(0, 24)}`;
    const record = {
      id,
      user_id: user?.uid || null,
      endpoint,
      p256dh,
      auth,
      user_agent: String(body.userAgent || req.headers["user-agent"] || "").slice(0, 250),
      platform: String(body.platform || "web"),
      city_name: String(body.cityName || "Makkah"),
      country: String(body.country || "Saudi Arabia"),
      latitude: Number(body.latitude ?? 21.422487),
      longitude: Number(body.longitude ?? 39.826206),
      timezone: String(body.timezone || "Asia/Riyadh"),
      calculation_method: String(body.method || "UmmAlQura"),
      madhab: String(body.madhab || "shafi"),
      high_latitude_rule: String(body.highLatitudeRule || "MiddleOfTheNight"),
      adjustments: body.adjustments || { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
      prayer_reminders: body.prayerReminders || {
        fajr: true,
        sunrise: false,
        dhuhr: true,
        asr: true,
        maghrib: true,
        isha: true
      },
      prayer_adhan_modes: body.prayerAdhanModes || {
        fajr: "full",
        sunrise: "silent",
        dhuhr: "full",
        asr: "full",
        maghrib: "full",
        isha: "full"
      },
      prayer_voices: body.prayerVoices || {},
      prayer_reminder_offsets: body.prayerReminderOffsets || {},
      prayer_volumes: body.prayerVolumes || {},
      prayer_vibrate: body.prayerVibrate || {
        fajr: true,
        sunrise: false,
        dhuhr: true,
        asr: true,
        maghrib: true,
        isha: true
      },
      azkar_reminders: body.azkarReminders || { morning: true, evening: true },
      is_24_hour: Boolean(body.is24Hour),
      reminder_minutes_before: Number(body.reminderMinutesBefore || 0),
      active_adhan_voice_id: String(body.activeAdhanVoiceId || "nabawi-khashuqji"),
      use_fajr_adhan: body.useFajrAdhan !== false,
      is_active: true,
      failure_count: 0,
      updated_at: (/* @__PURE__ */ new Date()).toISOString()
    };
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("push_subscriptions").upsert(record, { onConflict: "endpoint" });
      } catch (e) {
        console.warn("Supabase push_subscriptions upsert notice:", e);
      }
    }
    try {
      await q(
        `INSERT INTO push_subscriptions (
           id, user_id, endpoint, p256dh, auth, user_agent, platform,
           city_name, country, latitude, longitude, timezone,
           calculation_method, madhab, high_latitude_rule,
           adjustments, prayer_reminders, prayer_adhan_modes,
           prayer_voices, prayer_reminder_offsets, prayer_volumes, prayer_vibrate, azkar_reminders, is_24_hour,
           reminder_minutes_before, active_adhan_voice_id, use_fajr_adhan,
           is_active, failure_count, created_at, updated_at
         )
         VALUES (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11, $12,
           $13, $14, $15,
           $16::jsonb, $17::jsonb, $18::jsonb,
           $19::jsonb, $20::jsonb, $21::jsonb, $22::jsonb, $23::jsonb, $24,
           $25, $26, $27,
           true, 0, now(), now()
         )
         ON CONFLICT (endpoint) DO UPDATE SET
           user_id = COALESCE(EXCLUDED.user_id, push_subscriptions.user_id),
           p256dh = EXCLUDED.p256dh,
           auth = EXCLUDED.auth,
           user_agent = EXCLUDED.user_agent,
           platform = EXCLUDED.platform,
           city_name = EXCLUDED.city_name,
           country = EXCLUDED.country,
           latitude = EXCLUDED.latitude,
           longitude = EXCLUDED.longitude,
           timezone = EXCLUDED.timezone,
           calculation_method = EXCLUDED.calculation_method,
           madhab = EXCLUDED.madhab,
           high_latitude_rule = EXCLUDED.high_latitude_rule,
           adjustments = EXCLUDED.adjustments,
           prayer_reminders = EXCLUDED.prayer_reminders,
           prayer_adhan_modes = EXCLUDED.prayer_adhan_modes,
           prayer_voices = EXCLUDED.prayer_voices,
           prayer_reminder_offsets = EXCLUDED.prayer_reminder_offsets,
           prayer_volumes = EXCLUDED.prayer_volumes,
           prayer_vibrate = EXCLUDED.prayer_vibrate,
           azkar_reminders = EXCLUDED.azkar_reminders,
           is_24_hour = EXCLUDED.is_24_hour,
           reminder_minutes_before = EXCLUDED.reminder_minutes_before,
           active_adhan_voice_id = EXCLUDED.active_adhan_voice_id,
           use_fajr_adhan = EXCLUDED.use_fajr_adhan,
           is_active = true,
           failure_count = 0,
           updated_at = now()`,
        [
          record.id,
          record.user_id,
          record.endpoint,
          record.p256dh,
          record.auth,
          record.user_agent,
          record.platform,
          record.city_name,
          record.country,
          record.latitude,
          record.longitude,
          record.timezone,
          record.calculation_method,
          record.madhab,
          record.high_latitude_rule,
          JSON.stringify(record.adjustments),
          JSON.stringify(record.prayer_reminders),
          JSON.stringify(record.prayer_adhan_modes),
          JSON.stringify(record.prayer_voices),
          JSON.stringify(record.prayer_reminder_offsets),
          JSON.stringify(record.prayer_volumes),
          JSON.stringify(record.prayer_vibrate),
          JSON.stringify(record.azkar_reminders),
          record.is_24_hour,
          record.reminder_minutes_before,
          record.active_adhan_voice_id,
          record.use_fajr_adhan
        ]
      );
    } catch (e) {
      console.warn("Database push_subscriptions upsert notice:", e);
    }
    if (!Array.isArray(serverStore.pushSubscriptions)) {
      serverStore.pushSubscriptions = [];
    }
    const existingIdx = serverStore.pushSubscriptions.findIndex((r) => r.endpoint === endpoint);
    if (existingIdx >= 0) {
      serverStore.pushSubscriptions[existingIdx] = { ...serverStore.pushSubscriptions[existingIdx], ...record };
    } else {
      serverStore.pushSubscriptions.push(record);
    }
    await saveStore().catch(() => {
    });
    return sendJson(res, 200, { ok: true, id: record.id });
  }
  if (req.method === "POST" && pathname === "/api/push/unsubscribe") {
    const body = await readJson(req);
    const endpoint = String(body.endpoint || "").trim();
    if (!endpoint) return sendJson(res, 400, { error: "Endpoint is required" });
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
      } catch {
      }
    }
    await q(`DELETE FROM push_subscriptions WHERE endpoint = $1`, [endpoint]).catch(() => {
    });
    if (Array.isArray(serverStore.pushSubscriptions)) {
      serverStore.pushSubscriptions = serverStore.pushSubscriptions.filter((r) => r.endpoint !== endpoint);
      await saveStore().catch(() => {
      });
    }
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === "POST" && pathname === "/api/push/test") {
    const body = await readJson(req);
    const sub2 = body.subscription || {};
    const endpoint = String(sub2.endpoint || body.endpoint || "").trim();
    let p256dh = String(sub2.keys?.p256dh || body.p256dh || "").trim();
    let auth = String(sub2.keys?.auth || body.auth || "").trim();
    const cityName = String(body.cityName || "your city");
    const delaySeconds = Math.max(0, Math.min(15, Math.floor(Number(body.delaySeconds || 0))));
    const simulateLate = Boolean(body.simulateLate);
    const testPrayerKey = String(body.prayerKey || "dhuhr").toLowerCase();
    const prayerLabel = PRAYER_LABELS[testPrayerKey] || PRAYER_LABELS.dhuhr;
    if (endpoint && (!p256dh || !auth)) {
      const dbRes = await q(`SELECT p256dh, auth FROM push_subscriptions WHERE endpoint = $1`, [endpoint]).catch(
        () => ({ rows: [] })
      );
      if (dbRes.rows?.[0]) {
        p256dh = dbRes.rows[0].p256dh;
        auth = dbRes.rows[0].auth;
      }
    }
    if (!endpoint || !p256dh || !auth) {
      return sendJson(res, 400, {
        error: "No active push subscription keys found. Enable background notifications first."
      });
    }
    if (delaySeconds > 0) {
      await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1e3));
    }
    const now = /* @__PURE__ */ new Date();
    const effectivePrayerDate = simulateLate ? new Date(now.getTime() - 20 * 6e4) : now;
    const prayerTimeFormatted = formatTimeInTimezone(
      effectivePrayerDate,
      String(body.timezone || "UTC"),
      Boolean(body.is24Hour)
    );
    const payload = {
      title: delaySeconds > 0 ? `Nooraya ${delaySeconds}s Closed-App Test \u2022 \u062D\u064A \u0639\u0644\u0649 \u0627\u0644\u0635\u0644\u0627\u0629` : "Nooraya Prayer Notification Test \u2022 \u062D\u064A \u0639\u0644\u0649 \u0627\u0644\u0635\u0644\u0627\u0629",
      body: `Closed-app Web Push is active for ${cityName}. Tap to open Nooraya and listen to the real Muezzin Adhan.`,
      prayerKey: testPrayerKey,
      prayerNameEn: prayerLabel.english,
      prayerNameAr: prayerLabel.arabic,
      prayerTimeIso: effectivePrayerDate.toISOString(),
      prayerTimeFormatted,
      lateThresholdMs: LATE_DELIVERY_THRESHOLD_MS,
      isTest: !simulateLate,
      simulateLate,
      vibrate: true,
      url: `/dashboard/prayer-times?playAdhan=${encodeURIComponent(testPrayerKey)}&prayerTime=${encodeURIComponent(prayerTimeFormatted)}`,
      tag: `nooraya-test-${Date.now()}`,
      sentAt: now.toISOString()
    };
    const pushRes = await sendWebPushNotification({ endpoint, p256dh, auth }, payload, {
      ttlSeconds: 300
    });
    const statusLabel = pushRes.ok ? `delivered_${pushRes.status}` : `error_${pushRes.status}`;
    await q(
      `UPDATE push_subscriptions
       SET last_sent_at = now(),
           last_status = $2,
           last_error = $3,
           failure_count = CASE WHEN $4 THEN 0 ELSE failure_count + 1 END,
           is_active = CASE WHEN $5 THEN false ELSE is_active END,
           updated_at = now()
       WHERE endpoint = $1`,
      [endpoint, statusLabel, pushRes.error || null, pushRes.ok, pushRes.expired]
    ).catch(() => {
    });
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        await sb.from("push_subscriptions").update({
          last_sent_at: now.toISOString(),
          last_status: statusLabel,
          last_error: pushRes.error || null,
          ...pushRes.ok ? { failure_count: 0 } : {},
          ...pushRes.expired ? { is_active: false } : {},
          updated_at: now.toISOString()
        }).eq("endpoint", endpoint);
      } catch {
      }
    }
    if (!pushRes.ok) {
      return sendJson(res, 502, {
        ok: false,
        status: pushRes.status,
        expired: pushRes.expired,
        attempts: pushRes.attempts,
        error: pushRes.error || "Push delivery failed."
      });
    }
    return sendJson(res, 200, {
      ok: true,
      status: pushRes.status,
      attempts: pushRes.attempts,
      delaySeconds,
      sentAt: payload.sentAt
    });
  }
  if ((req.method === "POST" || req.method === "GET") && pathname === "/api/push/dispatch") {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    if (cronSecret && cronSecret !== "change-me-cron-secret") {
      const authHeader = String(req.headers.authorization || "");
      if (authHeader !== `Bearer ${cronSecret}`) {
        return sendJson(res, 401, { error: "Unauthorized cron invocation" });
      }
    }
    const byEndpoint = /* @__PURE__ */ new Map();
    const sb = getSupabaseAdmin();
    if (sb) {
      try {
        const { data } = await sb.from("push_subscriptions").select("*").eq("is_active", true);
        if (Array.isArray(data)) {
          for (const row of data) {
            if (row.endpoint) byEndpoint.set(row.endpoint, row);
          }
        }
      } catch {
      }
    }
    try {
      const dbRes = await q(`SELECT * FROM push_subscriptions WHERE is_active = true`);
      for (const row of dbRes.rows || []) {
        if (row.endpoint && !byEndpoint.has(row.endpoint)) {
          byEndpoint.set(row.endpoint, row);
        }
      }
    } catch {
    }
    if (Array.isArray(serverStore.pushSubscriptions)) {
      for (const row of serverStore.pushSubscriptions) {
        if (row.endpoint && row.is_active !== false && !byEndpoint.has(row.endpoint)) {
          byEndpoint.set(row.endpoint, row);
        }
      }
    }
    const now = /* @__PURE__ */ new Date();
    const nowMs2 = now.getTime();
    let checked = 0;
    let sent2 = 0;
    let deduplicated2 = 0;
    let failed2 = 0;
    let expiredDeactivated = 0;
    for (const sub2 of byEndpoint.values()) {
      checked++;
      const schedule = computeSubscriberPrayerSchedule(sub2, now);
      const reminders = sub2.prayer_reminders || {};
      const perPrayerOffsets = sub2.prayer_reminder_offsets || {};
      const perPrayerVibrate = sub2.prayer_vibrate || {};
      const defaultMinsBefore = Number(sub2.reminder_minutes_before || 0);
      const timezone = sub2.timezone || "Asia/Riyadh";
      const is24Hour = Boolean(sub2.is_24_hour);
      let dateKey2 = now.toISOString().slice(0, 10);
      try {
        dateKey2 = new Intl.DateTimeFormat("en-CA", {
          timeZone: timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        }).format(now);
      } catch {
      }
      for (const key of ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"]) {
        if (reminders[key] === false) continue;
        const pTime = schedule[key];
        if (!pTime || isNaN(pTime.getTime())) continue;
        const minsBefore = typeof perPrayerOffsets[key] === "number" && !Number.isNaN(perPrayerOffsets[key]) ? Number(perPrayerOffsets[key]) : defaultMinsBefore;
        const offsetMs = minsBefore * 6e4;
        const targetMs = pTime.getTime() - offsetMs;
        const diffMs = nowMs2 - targetMs;
        if (diffMs >= -3e4 && diffMs <= 9e4) {
          const fireKey = `${dateKey2}:${key}:${minsBefore}`;
          if (sub2.last_sent_prayer_key === fireKey) {
            deduplicated2++;
            continue;
          }
          let claimedSlot = true;
          const subId = String(sub2.id || crypto8.createHash("sha256").update(sub2.endpoint).digest("hex").slice(0, 24));
          if (sb) {
            try {
              const { error: logErr } = await sb.from("push_delivery_logs").insert({
                subscription_id: subId,
                endpoint: sub2.endpoint,
                fire_key: fireKey,
                prayer_key: key,
                scheduled_for: pTime.toISOString(),
                status: "sending"
              });
              if (logErr && String(logErr.code || "").includes("23505")) {
                claimedSlot = false;
              }
            } catch {
            }
          } else {
            try {
              const ins = await q(
                `INSERT INTO push_delivery_logs (id, subscription_id, endpoint, fire_key, prayer_key, scheduled_for, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'sending')
                 ON CONFLICT (subscription_id, fire_key) DO NOTHING
                 RETURNING id`,
                [`plog_${crypto8.randomBytes(8).toString("hex")}`, subId, sub2.endpoint, fireKey, key, pTime.toISOString()]
              );
              if (ins.rows && ins.rows.length === 0) {
                claimedSlot = false;
              }
            } catch {
            }
          }
          if (!claimedSlot) {
            deduplicated2++;
            continue;
          }
          const label = PRAYER_LABELS[key];
          const prayerTimeFormatted = formatTimeInTimezone(pTime, timezone, is24Hour);
          const vibrateEnabled = perPrayerVibrate[key] !== false;
          const title = minsBefore > 0 ? `${label.english} (${label.arabic}) in ${minsBefore} min \u2022 ${sub2.city_name}` : `It is time for ${label.english} (${label.arabic}) \u2022 ${sub2.city_name}`;
          const bodyText = key === "fajr" ? `${prayerTimeFormatted} \u2022 As-salatu khayrun min an-nawm (\u0627\u0644\u0635\u0644\u0627\u0629 \u062E\u064A\u0631 \u0645\u0646 \u0627\u0644\u0646\u0648\u0645) \u2014 Tap to listen to the Fajr Adhan.` : `${prayerTimeFormatted} \u2022 Hayya \u2019ala-s-Salah (\u062D\u064A \u0639\u0644\u0649 \u0627\u0644\u0635\u0644\u0627\u0629) \u2014 Tap to open Nooraya and listen to the Adhan.`;
          const pushRes = await sendWebPushNotification(sub2, {
            title,
            body: bodyText,
            prayerKey: key,
            prayerNameEn: label.english,
            prayerNameAr: label.arabic,
            prayerTimeIso: pTime.toISOString(),
            prayerTimeFormatted,
            lateThresholdMs: LATE_DELIVERY_THRESHOLD_MS,
            cityName: sub2.city_name,
            vibrate: vibrateEnabled,
            isTest: false,
            url: `/dashboard/prayer-times?playAdhan=${key}&prayerTime=${encodeURIComponent(prayerTimeFormatted)}`,
            tag: `adhan-${fireKey}`,
            sentAt: now.toISOString()
          });
          const nextFailureCount = pushRes.ok ? 0 : Number(sub2.failure_count || 0) + 1;
          const shouldDeactivate = pushRes.expired || nextFailureCount >= MAX_CONSECUTIVE_PUSH_FAILURES;
          if (pushRes.ok) {
            sent2++;
          } else {
            failed2++;
          }
          if (shouldDeactivate) {
            expiredDeactivated++;
          }
          const statusLabel = pushRes.ok ? `delivered_${pushRes.status}` : `error_${pushRes.status}`;
          await q(
            `UPDATE push_subscriptions
             SET last_sent_prayer_key = CASE WHEN $5 THEN $2 ELSE last_sent_prayer_key END,
                 last_sent_at = now(),
                 last_status = $3,
                 last_error = $6,
                 failure_count = $7,
                 is_active = CASE WHEN $4 THEN false ELSE is_active END,
                 updated_at = now()
             WHERE endpoint = $1`,
            [sub2.endpoint, fireKey, statusLabel, shouldDeactivate, pushRes.ok, pushRes.error || null, nextFailureCount]
          ).catch(() => {
          });
          await q(
            `UPDATE push_delivery_logs
             SET status = $3, http_status = $4, attempts = $5, error_message = $6
             WHERE subscription_id = $1 AND fire_key = $2`,
            [subId, fireKey, statusLabel, pushRes.status, pushRes.attempts, pushRes.error || null]
          ).catch(() => {
          });
          if (sb) {
            try {
              await sb.from("push_subscriptions").update({
                ...pushRes.ok ? { last_sent_prayer_key: fireKey } : {},
                last_sent_at: now.toISOString(),
                last_status: statusLabel,
                last_error: pushRes.error || null,
                failure_count: nextFailureCount,
                ...shouldDeactivate ? { is_active: false } : {},
                updated_at: now.toISOString()
              }).eq("endpoint", sub2.endpoint);
              await sb.from("push_delivery_logs").update({
                status: statusLabel,
                http_status: pushRes.status,
                attempts: pushRes.attempts,
                error_message: pushRes.error || null
              }).eq("subscription_id", subId).eq("fire_key", fireKey);
            } catch {
            }
          }
          break;
        }
      }
      const azkarPrefs = sub2.azkar_reminders || { morning: true, evening: true };
      const azkarSlots = [
        {
          key: "azkar_morning",
          enabled: azkarPrefs.morning !== false,
          baseTime: schedule.fajr,
          offsetMin: 15,
          title: `Morning Adhkar (\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0635\u0628\u0627\u062D) \u2022 ${sub2.city_name}`,
          body: "Begin your day with remembrance, gratitude & protection. Tap to recite your Morning Azkar.",
          url: "/dashboard/azkar?tab=morning"
        },
        {
          key: "azkar_evening",
          enabled: azkarPrefs.evening !== false,
          baseTime: schedule.asr,
          offsetMin: 15,
          title: `Evening Adhkar (\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0645\u0633\u0627\u0621) \u2022 ${sub2.city_name}`,
          body: "Time for your evening remembrance & peace before sunset. Tap to recite your Evening Azkar.",
          url: "/dashboard/azkar?tab=evening"
        }
      ];
      for (const slot of azkarSlots) {
        if (!slot.enabled || !slot.baseTime || isNaN(slot.baseTime.getTime())) continue;
        const targetMs = slot.baseTime.getTime() + slot.offsetMin * 6e4;
        const diffMs = nowMs2 - targetMs;
        if (diffMs < -3e4 || diffMs > 9e4) continue;
        const fireKey = `${dateKey2}:${slot.key}`;
        const subId = String(sub2.id || crypto8.createHash("sha256").update(sub2.endpoint).digest("hex").slice(0, 24));
        let claimedSlot = true;
        if (sb) {
          try {
            const { error: logErr } = await sb.from("push_delivery_logs").insert({
              subscription_id: subId,
              endpoint: sub2.endpoint,
              fire_key: fireKey,
              prayer_key: slot.key,
              scheduled_for: new Date(targetMs).toISOString(),
              status: "sending"
            });
            if (logErr && String(logErr.code || "").includes("23505")) claimedSlot = false;
          } catch {
          }
        } else {
          try {
            const ins = await q(
              `INSERT INTO push_delivery_logs (id, subscription_id, endpoint, fire_key, prayer_key, scheduled_for, status)
               VALUES ($1, $2, $3, $4, $5, $6, 'sending')
               ON CONFLICT (subscription_id, fire_key) DO NOTHING
               RETURNING id`,
              [`plog_${crypto8.randomBytes(8).toString("hex")}`, subId, sub2.endpoint, fireKey, slot.key, new Date(targetMs).toISOString()]
            );
            if (ins.rows && ins.rows.length === 0) claimedSlot = false;
          } catch {
          }
        }
        if (!claimedSlot) {
          deduplicated2++;
          continue;
        }
        const pushRes = await sendWebPushNotification(sub2, {
          title: slot.title,
          body: slot.body,
          prayerKey: slot.key,
          prayerNameEn: slot.key === "azkar_morning" ? "Morning Azkar" : "Evening Azkar",
          prayerNameAr: slot.key === "azkar_morning" ? "\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0635\u0628\u0627\u062D" : "\u0623\u0630\u0643\u0627\u0631 \u0627\u0644\u0645\u0633\u0627\u0621",
          prayerTimeIso: new Date(targetMs).toISOString(),
          cityName: sub2.city_name,
          isAzkar: true,
          vibrate: true,
          url: slot.url,
          tag: `azkar-${fireKey}`,
          sentAt: now.toISOString()
        });
        if (pushRes.ok) sent2++;
        else failed2++;
        break;
      }
    }
    return sendJson(res, 200, {
      ok: true,
      checked,
      sent: sent2,
      deduplicated: deduplicated2,
      failed: failed2,
      expiredDeactivated,
      dispatchedAt: now.toISOString()
    });
  }
  return sendJson(res, 404, { error: "Unknown push route" });
};
var push_default = handler28;

// backend/plans.ts
init_lib();
async function handler29(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  try {
    const plans = await getActivePlans();
    return sendJson(res, 200, { ok: true, plans });
  } catch (err) {
    console.error("[plans] Error fetching plans:", err);
    return sendJson(res, 500, { error: "Failed to retrieve plans" });
  }
}

// backend/admin/plans.ts
init_lib();
async function handler30(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const url = new URL(req.url || "", "http://localhost");
  const path4 = url.pathname;
  if (req.method === "GET") {
    if (path4.includes("logs")) {
      const logs = await getPlanPriceLogs();
      return sendJson(res, 200, { ok: true, logs });
    }
    const plans = await getActivePlans();
    return sendJson(res, 200, { ok: true, plans });
  }
  if (req.method === "POST") {
    try {
      const body = await readJson(req);
      const { code, amount, duration_days, is_active, name_en } = body;
      if (!code) {
        return sendJson(res, 400, { error: "Plan code is required" });
      }
      const result = await updatePlanAdmin(
        code,
        {
          amount: amount !== void 0 ? Number(amount) : void 0,
          duration_days: duration_days !== void 0 ? Number(duration_days) : void 0,
          is_active: is_active !== void 0 ? Boolean(is_active) : void 0,
          name_en
        },
        admin.email || admin.uid
      );
      if (!result.ok) {
        return sendJson(res, 400, { error: result.error || "Failed to update plan" });
      }
      return sendJson(res, 200, { ok: true, plan: result.plan });
    } catch (err) {
      console.error("[admin/plans] Error:", err);
      return sendJson(res, 500, { error: err?.message || "Server error" });
    }
  }
  return sendJson(res, 405, { error: "Method not allowed" });
}

// backend/admin/payments.ts
init_lib();
async function handler31(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const url = new URL(req.url || "", "http://localhost");
  if (req.method === "GET") {
    const search = url.searchParams.get("search") || "";
    const status = url.searchParams.get("status") || "all";
    const page = parseInt(url.searchParams.get("page") || "1", 10);
    const pageSize = parseInt(url.searchParams.get("pageSize") || "20", 10);
    const result = await listPaymentsAdmin({ search, status, page, pageSize });
    return sendJson(res, 200, { ok: true, ...result });
  }
  if (req.method === "POST") {
    try {
      const body = await readJson(req);
      const { action, tx_ref } = body;
      if (action === "reverify" && tx_ref) {
        const payment = await getPaymentByTxRef(tx_ref);
        if (!payment) {
          return sendJson(res, 404, { error: "Payment record not found" });
        }
        const flwSecretKey = getFlutterwaveSecretKey();
        if (!flwSecretKey || flwSecretKey.includes("placeholder")) {
          return sendJson(res, 400, {
            error: "Flutterwave secret key is not configured for live verification."
          });
        }
        const flwRes = await fetch(
          `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(tx_ref)}`,
          {
            headers: {
              Authorization: `Bearer ${flwSecretKey}`,
              "Content-Type": "application/json"
            }
          }
        );
        if (!flwRes.ok) {
          const errData = await flwRes.json().catch(() => ({}));
          return sendJson(res, 400, {
            error: errData.message || "Flutterwave was unable to verify reference."
          });
        }
        const flwData = await flwRes.json();
        if (flwData?.status === "success" && flwData?.data?.status === "successful") {
          const data = flwData.data;
          const amountPaid = Number(data.amount);
          const flwTxId = String(data.id || "");
          const flwRef = data.flw_ref;
          const requiredAmount = payment.amount;
          if (amountPaid < requiredAmount) {
            await updatePaymentStatus(tx_ref, {
              status: "underpaid",
              flw_id: flwTxId,
              flw_ref: flwRef,
              amount_paid: amountPaid
            });
            return sendJson(res, 200, {
              ok: false,
              status: "underpaid",
              message: `Underpayment detected: received \u20A6${amountPaid}, required \u20A6${requiredAmount}.`
            });
          }
          const finalStatus = amountPaid > requiredAmount ? "overpaid" : "successful";
          const plan = await getPlanByCode(payment.plan_code);
          const durationDays = plan?.duration_days || 30;
          const feeDetails = extractFlutterwaveFeeAndSettlement(
            data,
            nairaToKobo(amountPaid),
            await getReferralSettingsServer()
          );
          await completeVerifiedPaymentAndCommission({
            txRef: tx_ref,
            finalStatus,
            flwId: flwTxId,
            flwRef,
            amountPaid,
            appFeeKobo: feeDetails.appFeeKobo,
            amountSettledKobo: feeDetails.amountSettledKobo,
            flwPaymentType: feeDetails.paymentType,
            paymentFingerprintHash: feeDetails.paymentFingerprintHash,
            durationDays,
            verifiedByFlwApi: true,
            userId: payment.user_id,
            userEmail: payment.user_email || "",
            planCode: payment.plan_code
          });
          return sendJson(res, 200, {
            ok: true,
            status: finalStatus,
            message: "Transaction successfully verified and user premium activated!"
          });
        }
        return sendJson(res, 200, {
          ok: false,
          status: flwData?.data?.status || "pending",
          message: "Transaction is not marked successful in Flutterwave."
        });
      }
      if (action === "reconcile") {
        const flwSecretKey = getFlutterwaveSecretKey();
        if (!flwSecretKey || flwSecretKey.includes("placeholder")) {
          return sendJson(res, 400, {
            error: "Flutterwave secret key is not configured for live reconciliation."
          });
        }
        const { rows } = await q(
          `SELECT * FROM payments 
           WHERE status = 'pending' AND created_at > now() - interval '24 hours' 
           ORDER BY created_at DESC LIMIT 50`
        ).catch(() => ({ rows: [] }));
        let checked = 0;
        let activated = 0;
        for (const p of rows || []) {
          checked++;
          try {
            const flwRes = await fetch(
              `https://api.flutterwave.com/v3/transactions/verify-by-reference?tx_ref=${encodeURIComponent(p.tx_ref)}`,
              {
                headers: {
                  Authorization: `Bearer ${flwSecretKey}`,
                  "Content-Type": "application/json"
                }
              }
            );
            if (flwRes.ok) {
              const flwData = await flwRes.json();
              if (flwData?.status === "success" && flwData?.data?.status === "successful") {
                const data = flwData.data;
                const amountPaid = Number(data.amount);
                if (amountPaid < p.amount) {
                  await updatePaymentStatus(p.tx_ref, {
                    status: "underpaid",
                    flw_id: String(data.id || ""),
                    flw_ref: data.flw_ref,
                    amount_paid: amountPaid
                  });
                  continue;
                }
                const finalStatus = amountPaid > p.amount ? "overpaid" : "successful";
                const plan = await getPlanByCode(p.plan_code);
                const feeDetails = extractFlutterwaveFeeAndSettlement(
                  data,
                  nairaToKobo(amountPaid),
                  await getReferralSettingsServer()
                );
                await completeVerifiedPaymentAndCommission({
                  txRef: p.tx_ref,
                  finalStatus,
                  flwId: String(data.id || ""),
                  flwRef: data.flw_ref,
                  amountPaid,
                  appFeeKobo: feeDetails.appFeeKobo,
                  amountSettledKobo: feeDetails.amountSettledKobo,
                  flwPaymentType: feeDetails.paymentType,
                  paymentFingerprintHash: feeDetails.paymentFingerprintHash,
                  durationDays: plan?.duration_days || 30,
                  verifiedByFlwApi: true,
                  userId: p.user_id,
                  userEmail: "",
                  planCode: p.plan_code
                });
                activated++;
              }
            }
          } catch (e) {
            console.warn(`[reconcile] Error checking ${p.tx_ref}:`, e);
          }
        }
        return sendJson(res, 200, {
          ok: true,
          checked,
          activated,
          message: `Reconciliation completed: ${checked} checked, ${activated} activated.`
        });
      }
      return sendJson(res, 400, { error: "Unknown action" });
    } catch (err) {
      console.error("[admin/payments] Error:", err);
      return sendJson(res, 500, { error: err?.message || "Server error" });
    }
  }
  return sendJson(res, 405, { error: "Method not allowed" });
}

// backend/admin/payments-diagnostics.ts
init_lib();
async function handler32(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const info = getFlutterwaveEnvInfo();
  const secretKey = getFlutterwaveSecretKey();
  let apiStatus = "Not Tested";
  let apiError = null;
  const warnings = [...info.warnings];
  if (secretKey) {
    try {
      const testRes = await fetch("https://api.flutterwave.com/v3/banks/NG", {
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json"
        }
      });
      if (testRes.ok) {
        apiStatus = `SUCCESS: Connected and authenticated with Flutterwave API (${info.secretMode} Mode)`;
      } else {
        const errJson = await testRes.json().catch(() => ({}));
        apiStatus = `FAILED: HTTP ${testRes.status} ${testRes.statusText}`;
        apiError = errJson?.message || "Authentication rejected by Flutterwave API. Verify your secret key is active.";
        warnings.push(`API Verification Failed: ${apiError}`);
      }
    } catch (netErr) {
      apiStatus = "NETWORK_ERROR";
      apiError = netErr?.message || "Unable to reach https://api.flutterwave.com";
      warnings.push(`Network error: ${apiError}`);
    }
  }
  return sendJson(res, 200, {
    ok: true,
    diagnostic: {
      secretKey: {
        present: info.hasSecret,
        variableDetected: info.secretKeyName,
        mode: info.secretMode,
        prefixType: info.hasSecret ? `${info.secretMode} secret key present (${info.secretPrefix})` : "Missing"
      },
      publicKey: {
        present: info.hasPublic,
        variableDetected: info.publicKeyName,
        mode: info.publicMode,
        prefixType: info.hasPublic ? `${info.publicMode} public key present (${info.publicPrefix})` : "Not set (Browser uses server-side checkout)"
      },
      webhookHash: {
        present: info.hasWebhookHash,
        status: info.hasWebhookHash ? "Configured" : "Missing"
      },
      flutterwaveApiConnection: {
        status: apiStatus,
        error: apiError
      },
      warnings,
      isReadyForTransactions: info.hasSecret && warnings.length === 0
    }
  });
}

// backend/referrals.ts
init_lib();
function sanitizePublicSettings(s) {
  return {
    referrals_enabled: s.referrals_enabled,
    commission_rate_bps: s.commission_rate_bps,
    commission_base: s.commission_base,
    commission_mode: s.commission_mode,
    commission_months: s.commission_months,
    hold_days: s.hold_days,
    min_payout_kobo: s.min_payout_kobo,
    referred_user_reward_days: s.referred_user_reward_days,
    late_code_window_days: s.late_code_window_days,
    payout_fee_payer: s.payout_fee_payer,
    rounding_mode: s.rounding_mode
  };
}
function maskFirstNameInitial(fullName) {
  const cleaned = (fullName || "").trim();
  if (!cleaned) return "Member";
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2 && parts[1].length > 0) {
    return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
  }
  return parts[0];
}
async function handler33(req, res) {
  const urlPath = (req.url || "").split("?")[0];
  const sub2 = urlPath.replace(/^\/api\/referrals\/?/, "");
  const sb = getSupabaseAdmin();
  try {
    if (sub2 === "config" && req.method === "GET") {
      const settings = await getReferralSettingsServer();
      const user = await getAuthUser(req).catch(() => null);
      return sendJson(res, 200, {
        ok: true,
        config: sanitizePublicSettings(settings),
        is_admin_preview: isUserAdmin(user)
      });
    }
    if (sub2 === "validate" && req.method === "POST") {
      const body = await readJson(req).catch(() => ({}));
      const code = normalizeReferralCode(body.code);
      const deviceHash = hashPrivacySignal(body.deviceId);
      const ipHash = getClientIpHash(req);
      const authUser = await getAuthUser(req).catch(() => null);
      const profileId = authUser ? await resolveSupabaseProfileId(authUser) : null;
      const settings = await getReferralSettingsServer();
      if (!settings.referrals_enabled && !isUserAdmin(authUser)) {
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "feature_disabled",
          message: "The referral program is not active yet."
        });
      }
      if (!code || !isValidReferralCodeFormat(code)) {
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "invalid_format",
          message: "Please enter a valid referral code (letters and numbers, e.g. K7MP4Q2X or MSSN-LOKOJA)."
        });
      }
      if (!sb) {
        return sendJson(res, 503, { ok: false, error: "Database unavailable. Please try again." });
      }
      const { data: codeRow } = await sb.from("referral_codes").select("id, user_id, code, is_active, is_vanity").ilike("code", code).maybeSingle();
      if (!codeRow) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "not_found", ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "not_found",
          message: "We could not find that referral code. Double-check the spelling and try again."
        });
      }
      if (!codeRow.is_active) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "inactive_code", ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "inactive_code",
          message: "That referral code is no longer active."
        });
      }
      if (profileId && codeRow.user_id === profileId) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "self_referral", ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "self_referral",
          message: "You cannot use your own referral code."
        });
      }
      const { data: ambRow } = await sb.from("ambassadors").select("status, organization_name").eq("user_id", codeRow.user_id).maybeSingle();
      if (ambRow?.status === "suspended") {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "ambassador_suspended", ipHash, deviceHash });
        return sendJson(res, 200, {
          ok: true,
          valid: false,
          reason: "ambassador_suspended",
          message: "This ambassador code is temporarily suspended."
        });
      }
      const { data: refProfile } = await sb.from("profiles").select("full_name").eq("id", codeRow.user_id).maybeSingle();
      const label = ambRow?.organization_name || maskFirstNameInitial(refProfile?.full_name);
      const rewardDays = settings.referred_user_reward_days;
      return sendJson(res, 200, {
        ok: true,
        valid: true,
        code: codeRow.code,
        referrer_label: label,
        reward_days: rewardDays,
        message: rewardDays > 0 ? `Valid code from ${label}! You'll get +${rewardDays} extra Premium days on your first paid month.` : `Valid code from ${label}!`
      });
    }
    if (sub2 === "me" && req.method === "GET") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) {
        return sendJson(res, 404, { error: "Profile record not found in Supabase." });
      }
      const settings = await getReferralSettingsServer();
      const codes = await ensureUserReferralCode(profileId);
      try {
        await sb.rpc("release_matured_commissions");
      } catch {
      }
      const [
        { data: profile },
        { data: ambassador },
        { data: referredBy },
        { data: referrals },
        { data: commissions },
        { data: payouts },
        { count: paidPaymentsCount }
      ] = await Promise.all([
        sb.from("profiles").select("id, created_at, full_name, is_premium").eq("id", profileId).maybeSingle(),
        sb.from("ambassadors").select("*").eq("user_id", profileId).maybeSingle(),
        sb.from("referrals").select("code_used, attribution_source, created_at, first_paid_at, reward_days_granted").eq("referred_user_id", profileId).maybeSingle(),
        sb.from("referrals").select("id, referred_user_id, code_used, created_at, first_paid_at, profiles:referred_user_id(full_name)").eq("referrer_user_id", profileId).order("created_at", { ascending: false }).limit(100),
        sb.from("commissions").select("id, referral_id, plan_code, gross_amount_kobo, processor_fee_kobo, net_amount_kobo, base_type, base_amount_kobo, rate_bps, commission_amount_kobo, payment_sequence, status, available_at, paid_at, reversed_at, payout_id, created_at").eq("referrer_user_id", profileId).order("created_at", { ascending: false }).limit(100),
        sb.from("payouts").select("*").eq("ambassador_user_id", profileId).order("requested_at", { ascending: false }).limit(50),
        sb.from("payments").select("*", { count: "exact", head: true }).eq("user_id", profileId).in("status", ["successful", "overpaid"])
      ]);
      const commRows = Array.isArray(commissions) ? commissions : [];
      const pendingKobo = commRows.filter((c) => c.status === "pending").reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0);
      const availableUnassignedKobo = commRows.filter((c) => c.status === "available" && !c.payout_id).reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0);
      const availableInPayoutKobo = commRows.filter((c) => c.status === "available" && Boolean(c.payout_id)).reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0);
      const paidKobo = commRows.filter((c) => c.status === "paid").reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0);
      const reversedKobo = commRows.filter((c) => c.status === "reversed").reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0);
      const safeReferrals = (referrals || []).map((r) => {
        const refComms = commRows.filter((c) => c.referral_id === r.id);
        return {
          id: r.id,
          display_label: maskFirstNameInitial(r.profiles?.full_name),
          signed_up_at: r.created_at,
          has_paid: Boolean(r.first_paid_at),
          first_paid_at: r.first_paid_at,
          code_used: r.code_used,
          total_commission_kobo: refComms.filter((c) => c.status !== "reversed").reduce((acc, c) => acc + Number(c.commission_amount_kobo || 0), 0)
        };
      });
      const createdAtMs = profile?.created_at ? new Date(profile.created_at).getTime() : Date.now();
      const daysSinceSignup = (Date.now() - createdAtMs) / (1e3 * 60 * 60 * 24);
      const canAddLateCode = !referredBy && (paidPaymentsCount || 0) === 0 && daysSinceSignup <= settings.late_code_window_days;
      const effectiveRateBps = ambassador?.status === "approved" && ambassador.commission_rate_bps_override !== null ? Number(ambassador.commission_rate_bps_override) : settings.commission_rate_bps;
      return sendJson(res, 200, {
        ok: true,
        config: {
          ...sanitizePublicSettings(settings),
          effective_rate_bps: effectiveRateBps
        },
        code: codes.activeShareCode,
        standard_code: codes.standardCode,
        vanity_code: codes.vanityCode,
        referred_by: referredBy || null,
        can_add_late_code: canAddLateCode,
        late_code_days_left: Math.max(0, Math.ceil(settings.late_code_window_days - daysSinceSignup)),
        ambassador: ambassador || null,
        stats: {
          total_signups: safeReferrals.length,
          paying_users: safeReferrals.filter((r) => r.has_paid).length,
          pending_kobo: pendingKobo,
          available_kobo: availableUnassignedKobo,
          processing_payout_kobo: availableInPayoutKobo,
          paid_kobo: paidKobo,
          reversed_kobo: reversedKobo,
          can_request_payout: settings.referrals_enabled && availableUnassignedKobo >= settings.min_payout_kobo && ambassador?.status !== "suspended"
        },
        referrals: safeReferrals,
        commissions: commRows,
        payouts: payouts || []
      });
    }
    if (sub2 === "attribute" && req.method === "POST") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const body = await readJson(req).catch(() => ({}));
      const code = normalizeReferralCode(body.code);
      const rawSource = String(body.source || "typed");
      const source = ["link", "typed", "google_oauth", "late_add"].includes(rawSource) ? rawSource : "typed";
      const deviceHash = hashPrivacySignal(body.deviceId);
      const ipHash = getClientIpHash(req);
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) {
        return sendJson(res, 404, { error: "Account profile not ready yet. Please try again." });
      }
      const settings = await getReferralSettingsServer();
      if (!settings.referrals_enabled && !isUserAdmin(user)) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "feature_disabled", ipHash, deviceHash });
        return sendJson(res, 400, { error: "The referral program is currently turned off." });
      }
      if (!code || !isValidReferralCodeFormat(code)) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "invalid_format", ipHash, deviceHash });
        return sendJson(res, 400, { error: "Invalid referral code format." });
      }
      const { data: existingRef } = await sb.from("referrals").select("id, code_used").eq("referred_user_id", profileId).maybeSingle();
      if (existingRef) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "already_referred", ipHash, deviceHash });
        return sendJson(res, 409, { error: `Your account is already linked to referral code ${existingRef.code_used}.` });
      }
      const [{ count: paidCount }, { data: profile }] = await Promise.all([
        sb.from("payments").select("*", { count: "exact", head: true }).eq("user_id", profileId).in("status", ["successful", "overpaid"]),
        sb.from("profiles").select("created_at").eq("id", profileId).maybeSingle()
      ]);
      if ((paidCount || 0) > 0) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "already_paid", ipHash, deviceHash });
        return sendJson(res, 400, { error: "Referral codes can only be added before your first Premium payment." });
      }
      const createdMs = profile?.created_at ? new Date(profile.created_at).getTime() : 0;
      const ageMs = createdMs ? Math.max(0, Date.now() - createdMs) : Number.POSITIVE_INFINITY;
      const IN_FLIGHT_SIGNUP_WINDOW_MS = 15 * 60 * 1e3;
      const lateWindowMs = Math.max(0, settings.late_code_window_days) * 24 * 60 * 60 * 1e3;
      const allowedWindowMs = Math.max(IN_FLIGHT_SIGNUP_WINDOW_MS, lateWindowMs);
      if (ageMs > allowedWindowMs) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "window_expired", ipHash, deviceHash });
        return sendJson(res, 400, {
          error: `Referral codes can only be added within ${settings.late_code_window_days} days of creating your account.`
        });
      }
      const effectiveSource = ageMs > IN_FLIGHT_SIGNUP_WINDOW_MS ? "late_add" : source;
      const { data: codeRow } = await sb.from("referral_codes").select("id, user_id, code, is_active").ilike("code", code).maybeSingle();
      if (!codeRow) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "not_found", ipHash, deviceHash });
        return sendJson(res, 404, { error: "That referral code does not exist." });
      }
      if (!codeRow.is_active) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "inactive_code", ipHash, deviceHash });
        return sendJson(res, 400, { error: "That referral code is no longer active." });
      }
      if (codeRow.user_id === profileId) {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "self_referral", ipHash, deviceHash });
        return sendJson(res, 400, { error: "You cannot refer yourself." });
      }
      const { data: ambRow } = await sb.from("ambassadors").select("status").eq("user_id", codeRow.user_id).maybeSingle();
      if (ambRow?.status === "suspended") {
        await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "ambassador_suspended", ipHash, deviceHash });
        return sendJson(res, 400, { error: "That ambassador code is currently suspended." });
      }
      if (deviceHash) {
        const { data: sameDevReferrer } = await sb.from("referrals").select("id").eq("referred_user_id", codeRow.user_id).eq("device_fingerprint_hash", deviceHash).maybeSingle();
        if (sameDevReferrer) {
          await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "multi_account_suspected", ipHash, deviceHash });
          return sendJson(res, 400, { error: "This referral code could not be applied from the same device." });
        }
      }
      const { data: inserted, error: insErr } = await sb.from("referrals").insert({
        referred_user_id: profileId,
        referrer_user_id: codeRow.user_id,
        referral_code_id: codeRow.id,
        code_used: codeRow.code,
        attribution_source: effectiveSource,
        device_fingerprint_hash: deviceHash,
        ip_hash: ipHash
      }).select("id, code_used, attribution_source, locked_at").single();
      if (insErr) {
        if (insErr.code === "23505") {
          await logReferralRejection({ attemptedUserId: profileId, attemptedCode: code, reason: "already_referred", ipHash, deviceHash });
          return sendJson(res, 409, { error: "Your account already has a referral code applied." });
        }
        throw insErr;
      }
      if (ipHash) {
        const since24h = new Date(Date.now() - 24 * 60 * 60 * 1e3).toISOString();
        const { count } = await sb.from("referrals").select("*", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since24h);
        if ((count || 0) >= 4) {
          await sb.from("referral_fraud_flags").insert({
            referral_id: inserted.id,
            referrer_user_id: codeRow.user_id,
            referred_user_id: profileId,
            flag_type: "ip_burst",
            severity: "medium",
            details: { count_24h: count, note: "Multiple signups from same IP within 24h" }
          });
        }
      }
      if (deviceHash) {
        const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1e3).toISOString();
        const { count } = await sb.from("referrals").select("*", { count: "exact", head: true }).eq("device_fingerprint_hash", deviceHash).gte("created_at", since7d);
        if ((count || 0) >= 3) {
          await sb.from("referral_fraud_flags").insert({
            referral_id: inserted.id,
            referrer_user_id: codeRow.user_id,
            referred_user_id: profileId,
            flag_type: "device_burst",
            severity: "high",
            details: { count_7d: count, note: "Multiple signups from same device within 7 days" }
          });
        }
      }
      await writeReferralAuditLog({
        actorUserId: profileId,
        actorRole: "user",
        action: "referral_attributed",
        entityType: "referral",
        entityId: inserted.id,
        newValues: { code_used: inserted.code_used, source }
      });
      return sendJson(res, 200, {
        ok: true,
        referral: inserted,
        reward_days: settings.referred_user_reward_days,
        message: settings.referred_user_reward_days > 0 ? `Referral code ${inserted.code_used} applied! You will receive +${settings.referred_user_reward_days} extra Premium days on your first paid month.` : `Referral code ${inserted.code_used} applied!`
      });
    }
    if (sub2 === "apply-ambassador" && req.method === "POST") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const body = await readJson(req).catch(() => ({}));
      const organizationName = String(body.organization_name || "").trim().slice(0, 120);
      const branchCode = String(body.branch_code || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40) || null;
      const termsAccepted = Boolean(body.terms_accepted);
      const termsVersion = String(body.terms_version || "2026-12-draft-v1").slice(0, 40);
      const donationOptIn = Boolean(body.donation_opt_in);
      const donationTarget = String(body.donation_target || "").trim().slice(0, 120) || null;
      if (!termsAccepted) {
        return sendJson(res, 400, { error: "Please accept the Ambassador Terms to apply." });
      }
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: "Profile not found." });
      const { data: existing } = await sb.from("ambassadors").select("*").eq("user_id", profileId).maybeSingle();
      if (existing) {
        const { data: updated, error: error2 } = await sb.from("ambassadors").update({
          organization_name: organizationName || existing.organization_name,
          branch_code: branchCode || existing.branch_code,
          donation_opt_in: donationOptIn,
          donation_target: donationTarget,
          terms_version: termsVersion,
          terms_accepted_at: existing.terms_accepted_at || (/* @__PURE__ */ new Date()).toISOString()
        }).eq("user_id", profileId).select("*").single();
        if (error2) throw error2;
        return sendJson(res, 200, { ok: true, ambassador: updated, message: "Ambassador profile updated." });
      }
      const { data: created, error } = await sb.from("ambassadors").insert({
        user_id: profileId,
        organization_name: organizationName || null,
        branch_code: branchCode,
        status: "pending",
        donation_opt_in: donationOptIn,
        donation_target: donationTarget,
        terms_version: termsVersion,
        terms_accepted_at: (/* @__PURE__ */ new Date()).toISOString()
      }).select("*").single();
      if (error) throw error;
      await writeReferralAuditLog({
        actorUserId: profileId,
        actorRole: "user",
        action: "ambassador_applied",
        entityType: "ambassador",
        entityId: created.id,
        newValues: { organization_name: organizationName, branch_code: branchCode }
      });
      return sendJson(res, 201, {
        ok: true,
        ambassador: created,
        message: "Application submitted! An admin will review and approve your ambassador status shortly."
      });
    }
    if (sub2 === "update-bank" && req.method === "POST") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const body = await readJson(req).catch(() => ({}));
      const bankCode = String(body.bank_code || "").trim().slice(0, 20) || null;
      const bankName = String(body.bank_name || "").trim().slice(0, 100);
      const accountNumber = String(body.account_number || "").replace(/\D/g, "").slice(0, 15);
      const accountName = String(body.account_name || "").trim().slice(0, 120);
      const donationOptIn = Boolean(body.donation_opt_in);
      const donationTarget = String(body.donation_target || "").trim().slice(0, 120) || null;
      if (!donationOptIn && (!bankName || accountNumber.length < 10 || !accountName)) {
        return sendJson(res, 400, { error: "Please provide your bank name, 10-digit account number, and account name." });
      }
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: "Profile not found." });
      const { data: existing } = await sb.from("ambassadors").select("id").eq("user_id", profileId).maybeSingle();
      const payload = {
        payout_bank_code: bankCode,
        payout_bank_name: bankName || null,
        payout_account_number: accountNumber || null,
        payout_account_name: accountName || null,
        donation_opt_in: donationOptIn,
        donation_target: donationTarget
      };
      const query = existing ? sb.from("ambassadors").update(payload).eq("user_id", profileId).select("*").single() : sb.from("ambassadors").insert({ user_id: profileId, status: "pending", ...payload }).select("*").single();
      const { data, error } = await query;
      if (error) throw error;
      return sendJson(res, 200, { ok: true, ambassador: data, message: "Payout preferences saved." });
    }
    if (sub2 === "payout-request" && req.method === "POST") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const body = await readJson(req).catch(() => ({}));
      const profileId = await resolveSupabaseProfileId(user);
      if (!profileId) return sendJson(res, 404, { error: "Profile not found." });
      const { data, error } = await sb.rpc("request_ambassador_payout", {
        p_user_id: profileId,
        p_is_donation: Boolean(body.is_donation),
        p_donation_target: body.donation_target ? String(body.donation_target).trim().slice(0, 120) : null
      });
      if (error) {
        console.error("[referrals/payout-request] RPC error:", error);
        return sendJson(res, 500, { error: error.message || "Failed to request payout." });
      }
      if (!data?.ok) {
        return sendJson(res, 400, { error: data?.error || "Payout request could not be completed." });
      }
      return sendJson(res, 200, {
        ok: true,
        payout: data,
        message: "Payout request submitted! It will appear in admin for bank transfer approval."
      });
    }
    if (sub2 === "branches" && req.method === "GET") {
      const user = await requireAuth(req, res);
      if (!user) return;
      if (!sb) return sendJson(res, 503, { error: "Database unavailable." });
      const { data, error } = await sb.rpc("get_branch_leaderboard");
      if (error) {
        return sendJson(res, 200, { ok: true, branches: [] });
      }
      return sendJson(res, 200, { ok: true, branches: data || [] });
    }
    return sendJson(res, 404, { error: "Unknown referral endpoint" });
  } catch (err) {
    console.error("[referrals] Error:", err);
    return sendJson(res, 500, { error: err?.message || "Internal referral server error" });
  }
}

// backend/admin/referrals.ts
init_lib();
async function handler34(req, res) {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const sb = getSupabaseAdmin();
  if (!sb) {
    return sendJson(res, 503, { error: "Supabase admin client is not configured." });
  }
  const parsedUrl = new URL(req.url || "", "http://localhost");
  const path4 = parsedUrl.pathname;
  const adminProfileId = await resolveSupabaseProfileId(admin);
  try {
    if (path4.endsWith("/export-payouts-csv") && req.method === "GET") {
      const ALLOWED_PAYOUT_STATUSES = /* @__PURE__ */ new Set(["all", "requested", "approved", "paid", "rejected", "cancelled"]);
      const rawStatus = (parsedUrl.searchParams.get("status") || "approved").trim().toLowerCase();
      if (!ALLOWED_PAYOUT_STATUSES.has(rawStatus)) {
        return sendJson(res, 400, {
          error: "Invalid status filter. Allowed values: requested, approved, paid, rejected, cancelled, all."
        });
      }
      const statusFilter = rawStatus;
      let query = sb.from("payouts").select("*, profiles:ambassador_user_id(full_name, email)").order("requested_at", { ascending: false });
      if (statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      }
      const { data, error } = await query.limit(500);
      if (error) throw error;
      const header = [
        "payout_id",
        "status",
        "ambassador_name",
        "ambassador_email",
        "is_donation",
        "donation_target",
        "bank_name",
        "bank_code",
        "account_number",
        "account_name",
        "gross_amount_ngn",
        "transfer_fee_ngn",
        "net_payout_ngn",
        "requested_at",
        "transfer_reference"
      ];
      const lines = [header.join(",")];
      for (const row of data || []) {
        lines.push(
          [
            row.id,
            row.status,
            row.profiles?.full_name || "",
            row.profiles?.email || "",
            row.is_donation ? "YES" : "NO",
            row.donation_target || "",
            row.bank_name || "",
            row.bank_code || "",
            row.account_number || "",
            row.account_name || "",
            (Number(row.amount_kobo || 0) / 100).toFixed(2),
            (Number(row.transfer_fee_kobo || 0) / 100).toFixed(2),
            (Number(row.net_payout_kobo || 0) / 100).toFixed(2),
            row.requested_at || "",
            row.transfer_reference || ""
          ].map(escapeCsvCell).join(",")
        );
      }
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="nooraya-payouts-${statusFilter}-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.csv"`);
      res.end(lines.join("\n"));
      return;
    }
    if (req.method === "GET") {
      const search = (parsedUrl.searchParams.get("search") || "").trim().toLowerCase();
      const status = parsedUrl.searchParams.get("status") || "all";
      const [
        settings,
        { data: ambassadors },
        { data: referrals },
        { data: commissions },
        { data: payouts },
        { data: fraudFlags },
        { data: rejections },
        { data: auditLogs }
      ] = await Promise.all([
        getReferralSettingsServer(),
        sb.from("ambassadors").select("*, profiles:user_id(full_name, email)").order("created_at", { ascending: false }).limit(200),
        sb.from("referrals").select("*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)").order("created_at", { ascending: false }).limit(200),
        sb.from("commissions").select("*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)").order("created_at", { ascending: false }).limit(200),
        sb.from("payouts").select("*, profiles:ambassador_user_id(full_name, email)").order("requested_at", { ascending: false }).limit(200),
        sb.from("referral_fraud_flags").select("*, referrer:referrer_user_id(full_name, email), referred:referred_user_id(full_name, email)").order("created_at", { ascending: false }).limit(200),
        sb.from("referral_rejections").select("*").order("created_at", { ascending: false }).limit(100),
        sb.from("referral_audit_log").select("*").order("created_at", { ascending: false }).limit(150)
      ]);
      const matchSearch = (row) => {
        if (!search) return true;
        return JSON.stringify(row).toLowerCase().includes(search);
      };
      const commList = (commissions || []).filter(
        (c) => (status === "all" || c.status === status) && matchSearch(c)
      );
      const refList = (referrals || []).filter(matchSearch);
      const ambList = (ambassadors || []).filter(
        (a) => (status === "all" || a.status === status) && matchSearch(a)
      );
      const payoutList = (payouts || []).filter(
        (p) => (status === "all" || p.status === status) && matchSearch(p)
      );
      const allComms = commissions || [];
      const summary = {
        total_referrals: (referrals || []).length,
        paying_referrals: (referrals || []).filter((r) => r.first_paid_at).length,
        pending_ambassadors: (ambassadors || []).filter((a) => a.status === "pending").length,
        pending_payouts: (payouts || []).filter((p) => p.status === "requested").length,
        open_fraud_flags: (fraudFlags || []).filter((f) => f.status === "open").length,
        commissions_pending_kobo: allComms.filter((c) => c.status === "pending").reduce((s, c) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_available_kobo: allComms.filter((c) => c.status === "available").reduce((s, c) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_paid_kobo: allComms.filter((c) => c.status === "paid").reduce((s, c) => s + Number(c.commission_amount_kobo || 0), 0),
        commissions_reversed_kobo: allComms.filter((c) => c.status === "reversed").reduce((s, c) => s + Number(c.commission_amount_kobo || 0), 0),
        recent_paid_referrals_7d: (referrals || []).filter(
          (r) => r.first_paid_at && Date.now() - new Date(r.first_paid_at).getTime() <= 7 * 24 * 60 * 60 * 1e3
        ).length
      };
      return sendJson(res, 200, {
        ok: true,
        settings,
        summary,
        ambassadors: ambList,
        referrals: refList,
        commissions: commList,
        payouts: payoutList,
        fraud_flags: fraudFlags || [],
        rejections: rejections || [],
        audit_logs: auditLogs || []
      });
    }
    if (req.method === "POST") {
      const body = await readJson(req).catch(() => ({}));
      const action = String(body.action || "");
      if (action === "update_settings") {
        const update = { updated_by: adminProfileId, updated_at: (/* @__PURE__ */ new Date()).toISOString() };
        if (typeof body.referrals_enabled === "boolean") update.referrals_enabled = body.referrals_enabled;
        if (body.commission_rate_bps !== void 0) {
          const bps = Math.round(Number(body.commission_rate_bps));
          if (bps < 0 || bps > 5e3) return sendJson(res, 400, { error: "Commission rate must be between 0% and 50%." });
          update.commission_rate_bps = bps;
        }
        if (body.commission_base === "gross" || body.commission_base === "net") {
          update.commission_base = body.commission_base;
        }
        if (["first_payment", "months", "lifetime"].includes(body.commission_mode)) {
          update.commission_mode = body.commission_mode;
        }
        if (body.commission_months !== void 0) {
          update.commission_months = Math.min(120, Math.max(1, Math.round(Number(body.commission_months))));
        }
        if (body.hold_days !== void 0) {
          update.hold_days = Math.min(180, Math.max(0, Math.round(Number(body.hold_days))));
        }
        if (body.min_payout_kobo !== void 0) {
          update.min_payout_kobo = Math.max(0, Math.round(Number(body.min_payout_kobo)));
        }
        if (body.referred_user_reward_days !== void 0) {
          update.referred_user_reward_days = Math.min(90, Math.max(0, Math.round(Number(body.referred_user_reward_days))));
        }
        if (body.late_code_window_days !== void 0) {
          update.late_code_window_days = Math.min(90, Math.max(0, Math.round(Number(body.late_code_window_days))));
        }
        if (body.payout_fee_payer === "ambassador" || body.payout_fee_payer === "platform") {
          update.payout_fee_payer = body.payout_fee_payer;
        }
        if (body.rounding_mode === "half_up" || body.rounding_mode === "floor") {
          update.rounding_mode = body.rounding_mode;
        }
        const { data, error } = await sb.from("referral_settings").update(update).eq("id", 1).select("*").single();
        if (error) throw error;
        return sendJson(res, 200, { ok: true, settings: data, message: "Referral rules saved (applies to new payments)." });
      }
      if (action === "update_ambassador") {
        const ambassadorId = String(body.ambassador_id || "");
        if (!ambassadorId) return sendJson(res, 400, { error: "ambassador_id is required." });
        const { data: existing } = await sb.from("ambassadors").select("*").eq("id", ambassadorId).maybeSingle();
        if (!existing) return sendJson(res, 404, { error: "Ambassador not found." });
        const updates = { updated_at: (/* @__PURE__ */ new Date()).toISOString() };
        if (["pending", "approved", "suspended"].includes(body.status)) {
          updates.status = body.status;
          if (body.status === "approved") {
            updates.approved_by = adminProfileId;
            updates.approved_at = (/* @__PURE__ */ new Date()).toISOString();
            updates.suspended_reason = null;
          } else if (body.status === "suspended") {
            updates.suspended_reason = String(body.reason || "Suspended by admin").slice(0, 200);
          }
        }
        if (body.commission_rate_bps_override !== void 0) {
          if (body.commission_rate_bps_override === null || body.commission_rate_bps_override === "") {
            updates.commission_rate_bps_override = null;
          } else {
            const bps = Math.round(Number(body.commission_rate_bps_override));
            if (bps < 0 || bps > 5e3) return sendJson(res, 400, { error: "Override rate must be between 0% and 50%." });
            updates.commission_rate_bps_override = bps;
          }
        }
        if (body.vanity_code !== void 0) {
          const vanity = normalizeReferralCode(body.vanity_code);
          if (!vanity) {
            await sb.from("referral_codes").update({ is_active: false }).eq("user_id", existing.user_id).eq("is_vanity", true);
            updates.vanity_code = null;
          } else {
            if (!isValidReferralCodeFormat(vanity)) {
              return sendJson(res, 400, { error: "Vanity code must be 4\u201332 uppercase letters, digits, or hyphens (e.g. MSSN-LOKOJA)." });
            }
            const { data: taken } = await sb.from("referral_codes").select("id, user_id, is_active, is_vanity").ilike("code", vanity).maybeSingle();
            if (taken && taken.user_id !== existing.user_id) {
              return sendJson(res, 409, { error: `Vanity code ${vanity} is already taken.` });
            }
            await sb.from("referral_codes").update({ is_active: false }).eq("user_id", existing.user_id).eq("is_vanity", true).neq("code", vanity);
            if (taken) {
              if (!taken.is_active) {
                const { error: reactivateErr } = await sb.from("referral_codes").update({ is_active: true }).eq("id", taken.id);
                if (reactivateErr) throw reactivateErr;
              }
            } else {
              const { error: insertCodeErr } = await sb.from("referral_codes").insert({
                user_id: existing.user_id,
                code: vanity,
                is_vanity: true,
                is_active: true,
                created_by: adminProfileId
              });
              if (insertCodeErr) {
                if (insertCodeErr.code === "23505") {
                  return sendJson(res, 409, { error: `Vanity code ${vanity} is already taken.` });
                }
                throw insertCodeErr;
              }
            }
            updates.vanity_code = vanity;
          }
        }
        const { data: updated, error } = await sb.from("ambassadors").update(updates).eq("id", ambassadorId).select("*").single();
        if (error) throw error;
        await writeReferralAuditLog({
          actorUserId: adminProfileId,
          actorRole: "admin",
          action: "ambassador_updated",
          entityType: "ambassador",
          entityId: ambassadorId,
          oldValues: { status: existing.status, vanity_code: existing.vanity_code, override: existing.commission_rate_bps_override },
          newValues: updates
        });
        return sendJson(res, 200, { ok: true, ambassador: updated, message: "Ambassador updated." });
      }
      if (action === "release_matured") {
        const { data: count, error } = await sb.rpc("release_matured_commissions");
        if (error) throw error;
        return sendJson(res, 200, {
          ok: true,
          released_count: Number(count || 0),
          message: `Released ${count || 0} matured commission(s) to available balance.`
        });
      }
      if (action === "reverse_commission") {
        const paymentId = String(body.payment_id || "");
        const reason = String(body.reason || "manual_admin_reversal").slice(0, 200);
        if (!paymentId) return sendJson(res, 400, { error: "payment_id is required." });
        const { data, error } = await sb.rpc("reverse_payment_commission", {
          p_payment_id: paymentId,
          p_new_payment_status: "refunded",
          p_reason: reason
        });
        if (error) throw error;
        return sendJson(res, 200, { ok: true, result: data, message: "Commission reversal processed." });
      }
      if (action === "payout_action") {
        const payoutId = String(body.payout_id || "");
        const payoutAction = String(body.payout_action || "");
        const transferRef = String(body.transfer_reference || "").trim().slice(0, 120);
        const notes = String(body.admin_notes || "").trim().slice(0, 240);
        const { data: payout } = await sb.from("payouts").select("*").eq("id", payoutId).maybeSingle();
        if (!payout) return sendJson(res, 404, { error: "Payout not found." });
        const verifyLinkedCommissions = async () => {
          const { data: linked, error: linkErr } = await sb.from("commissions").select("id, status, commission_amount_kobo").eq("payout_id", payoutId);
          if (linkErr) throw linkErr;
          const rows = linked || [];
          const availableRows = rows.filter((c) => c.status === "available");
          const availableSumKobo = availableRows.reduce(
            (sum, c) => sum + Number(c.commission_amount_kobo || 0),
            0
          );
          const hasInvalidLinked = rows.some((c) => c.status !== "available");
          return {
            matches: !hasInvalidLinked && availableSumKobo > 0 && availableSumKobo === Number(payout.amount_kobo),
            availableSumKobo
          };
        };
        if (payoutAction === "approve") {
          if (payout.status !== "requested") return sendJson(res, 400, { error: "Only requested payouts can be approved." });
          const check = await verifyLinkedCommissions();
          if (!check.matches) {
            return sendJson(res, 409, {
              error: `Linked available commissions (\u20A6${(check.availableSumKobo / 100).toFixed(2)}) no longer match this payout request (\u20A6${(Number(payout.amount_kobo) / 100).toFixed(2)}). Reject this stale payout so the ambassador can request the updated balance.`
            });
          }
          const { data, error } = await sb.from("payouts").update({
            status: "approved",
            approved_by: adminProfileId,
            approved_at: (/* @__PURE__ */ new Date()).toISOString(),
            admin_notes: notes || payout.admin_notes,
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }).eq("id", payoutId).select("*").single();
          if (error) throw error;
          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: "admin",
            action: "payout_approved",
            entityType: "payout",
            entityId: payoutId,
            newValues: { status: "approved" }
          });
          return sendJson(res, 200, { ok: true, payout: data, message: "Payout approved. Ready for bank transfer CSV export." });
        }
        if (payoutAction === "mark_paid") {
          if (!["requested", "approved"].includes(payout.status)) {
            return sendJson(res, 400, { error: "Only requested or approved payouts can be marked paid." });
          }
          if (!payout.is_donation && !transferRef) {
            return sendJson(res, 400, { error: "Please enter the bank transfer reference before marking paid." });
          }
          const check = await verifyLinkedCommissions();
          if (!check.matches) {
            return sendJson(res, 409, {
              error: `Cannot mark paid: available linked commissions (\u20A6${(check.availableSumKobo / 100).toFixed(2)}) do not match payout amount (\u20A6${(Number(payout.amount_kobo) / 100).toFixed(2)}), likely due to a reversed commission. Reject this payout instead.`
            });
          }
          const nowIso = (/* @__PURE__ */ new Date()).toISOString();
          const { data, error } = await sb.from("payouts").update({
            status: "paid",
            transfer_reference: transferRef || "DONATION-INTERNAL",
            paid_by: adminProfileId,
            paid_at: nowIso,
            admin_notes: notes || payout.admin_notes,
            updated_at: nowIso
          }).eq("id", payoutId).select("*").single();
          if (error) throw error;
          await sb.from("commissions").update({ status: "paid", paid_at: nowIso, updated_at: nowIso }).eq("payout_id", payoutId).eq("status", "available");
          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: "admin",
            action: "payout_marked_paid",
            entityType: "payout",
            entityId: payoutId,
            newValues: { status: "paid", transfer_reference: transferRef || "DONATION-INTERNAL" }
          });
          return sendJson(res, 200, { ok: true, payout: data, message: "Payout marked as paid." });
        }
        if (payoutAction === "reject") {
          if (!["requested", "approved"].includes(payout.status)) {
            return sendJson(res, 400, { error: "Only requested or approved payouts can be rejected." });
          }
          const { data, error } = await sb.from("payouts").update({
            status: "rejected",
            admin_notes: notes || "Rejected by admin",
            updated_at: (/* @__PURE__ */ new Date()).toISOString()
          }).eq("id", payoutId).select("*").single();
          if (error) throw error;
          await sb.from("commissions").update({ payout_id: null, updated_at: (/* @__PURE__ */ new Date()).toISOString() }).eq("payout_id", payoutId).eq("status", "available");
          await writeReferralAuditLog({
            actorUserId: adminProfileId,
            actorRole: "admin",
            action: "payout_rejected",
            entityType: "payout",
            entityId: payoutId,
            newValues: { status: "rejected", reason: notes }
          });
          return sendJson(res, 200, { ok: true, payout: data, message: "Payout rejected and commissions returned to available balance." });
        }
        return sendJson(res, 400, { error: "Invalid payout_action." });
      }
      if (action === "resolve_fraud_flag") {
        const flagId = String(body.flag_id || "");
        const newStatus = ["reviewed", "dismissed", "confirmed"].includes(body.status) ? body.status : "reviewed";
        const { data, error } = await sb.from("referral_fraud_flags").update({
          status: newStatus,
          reviewed_by: adminProfileId,
          reviewed_at: (/* @__PURE__ */ new Date()).toISOString()
        }).eq("id", flagId).select("*").single();
        if (error) throw error;
        await writeReferralAuditLog({
          actorUserId: adminProfileId,
          actorRole: "admin",
          action: "fraud_flag_resolved",
          entityType: "referral_fraud_flag",
          entityId: flagId,
          newValues: { status: newStatus }
        });
        return sendJson(res, 200, { ok: true, flag: data });
      }
      return sendJson(res, 400, { error: "Unknown admin referral action." });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error("[admin/referrals] Error:", err);
    return sendJson(res, 500, { error: err?.message || "Admin referral server error" });
  }
}

// backend/diag.ts
init_lib();
var rateLimitMap = /* @__PURE__ */ new Map();
var RATE_LIMIT_MAX = 5;
var RATE_LIMIT_WINDOW_MS = 10 * 60 * 1e3;
var recentReports = [];
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string") return xff.split(",")[0].trim();
  if (Array.isArray(xff) && xff.length > 0) return xff[0];
  return req.socket?.remoteAddress || "unknown";
}
async function diagHandler(req, res) {
  if (req.method === "GET") {
    const flwInfo = getFlutterwaveEnvInfo();
    sendJson(res, 200, {
      ok: true,
      count: recentReports.length,
      reports: recentReports.slice(0, 20),
      paymentGateway: {
        configured: flwInfo.hasSecret,
        mode: flwInfo.secretMode,
        secretVar: flwInfo.secretKeyName,
        publicVar: flwInfo.publicKeyName,
        hasWebhookHash: flwInfo.hasWebhookHash,
        warnings: flwInfo.warnings
      }
    });
    return;
  }
  if (req.method !== "POST") {
    sendJson(res, 405, { error: "Method not allowed" });
    return;
  }
  const ip = getClientIp(req);
  const now = Date.now();
  const bucket = rateLimitMap.get(ip);
  if (bucket && now < bucket.resetAt) {
    if (bucket.count >= RATE_LIMIT_MAX) {
      sendJson(res, 429, {
        error: "Rate limit exceeded. Maximum 5 diagnostic reports per 10 minutes."
      });
      return;
    }
    bucket.count += 1;
  } else {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
  }
  let body = {};
  try {
    body = await readJson(req) || {};
  } catch {
    sendJson(res, 400, { error: "Invalid JSON payload" });
    return;
  }
  const reportId = `diag_${now}_${Math.random().toString(36).slice(2, 8)}`;
  const events = Array.isArray(body.events) ? body.events.slice(0, 250) : [];
  const entry = {
    reportId,
    createdAt: new Date(now).toISOString(),
    buildVersion: String(body.buildVersion || "unknown").slice(0, 64),
    note: String(body.note || "").slice(0, 500),
    userAgent: String(body.userAgent || req.headers["user-agent"] || "").slice(0, 300),
    standalone: Boolean(body.standalone),
    viewport: body.viewport || null,
    videoSnapshot: body.videoSnapshot || null,
    eventCount: events.length,
    events
  };
  recentReports.unshift(entry);
  if (recentReports.length > 50) {
    recentReports.length = 50;
  }
  try {
    const pool2 = await getPool();
    if (pool2) {
      await pool2.query(`
        CREATE TABLE IF NOT EXISTS diagnostic_reports (
          report_id TEXT PRIMARY KEY,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          build_version TEXT,
          note TEXT,
          user_agent TEXT,
          standalone BOOLEAN DEFAULT FALSE,
          payload JSONB NOT NULL
        );
      `);
      await pool2.query(
        `INSERT INTO diagnostic_reports (report_id, build_version, note, user_agent, standalone, payload)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          reportId,
          entry.buildVersion,
          entry.note,
          entry.userAgent,
          entry.standalone,
          JSON.stringify({
            viewport: entry.viewport,
            videoSnapshot: entry.videoSnapshot,
            events: entry.events
          })
        ]
      );
    }
  } catch (dbErr) {
    console.warn("[diag] DB persistence note:", dbErr?.message || dbErr);
  }
  sendJson(res, 200, {
    ok: true,
    reportId,
    storedEvents: events.length
  });
}

// backend/index.ts
init_lib();
var routes = [
  [/^\/api\/auth\/signup$/, signup_default],
  [/^\/api\/auth\/login$/, login_default],
  [/^\/api\/auth\/logout$/, logout_default],
  [/^\/api\/auth\/me$/, me_default],
  [/^\/api\/me\/preferences$/, preferences_default],
  [/^\/api\/me\/premium-status$/, premium_status_default],
  [/^\/api\/me\/payments$/, handler7],
  [/^\/api\/me\/reciters$/, reciters_default],
  [/^\/api\/me\/reciters\/[^/]+$/, id_default],
  [/^\/api\/admin\/overview$/, overview_default],
  [/^\/api\/admin\/reciters$/, reciters_default2],
  [/^\/api\/admin\/role$/, role_default],
  [/^\/api\/admin\/ambient$/, ambient_default],
  [/^\/api\/admin\/media$/, media_default],
  [/^\/api\/media\/[^/]+$/, id_default2],
  [/^\/api\/health$/, handler16],
  [/^\/api\/reciters$/, reciters_default3],
  [/^\/api\/ambient$/, ambient_default2],
  [/^\/api\/plans$/, handler29],
  [/^\/api\/admin\/plans(\/.*)?$/, handler30],
  [/^\/api\/admin\/plan-price-logs$/, handler30],
  [/^\/api\/admin\/payments\/diagnostics$/, handler32],
  [/^\/api\/admin\/payments$/, handler31],
  [/^\/api\/admin\/reconcile-payments$/, handler31],
  [/^\/api\/payments\/verify-flutterwave$/, handler20],
  [/^\/api\/webhooks\/flutterwave$/, handler21],
  [/^\/api\/payments\/create-virtual-account$/, handler22],
  [/^\/api\/payments\/create-hosted-checkout$/, handler23],
  [/^\/api\/payments\/check-transfer-status$/, handler24],
  [/^\/api\/backgrounds$/, backgrounds_default],
  [/^\/api\/admin\/supabase-backgrounds$/, supabase_backgrounds_default],
  [/^\/api\/adhan-voices$/, adhan_voices_default],
  [/^\/api\/admin\/adhan-voices$/, adhan_voices_default2],
  [/^\/api\/referrals(\/.*)?$/, handler33],
  [/^\/api\/admin\/referrals(\/.*)?$/, handler34],
  [/^\/api\/push(\/.*)?$/, push_default],
  [/^\/api\/diag$/, diagHandler],
  [/^\/api\/media(\/.*)?$/, mediaHandler]
];
var handler35 = async (req, res) => {
  const url = (req.url || "").split("?")[0];
  const match = routes.find(([pattern]) => pattern.test(url));
  if (!match) {
    return sendJson(res, 404, { error: "Unknown API route" });
  }
  try {
    await match[1](req, res);
  } catch (err) {
    console.error("[api] Unhandled error:", err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: "Internal server error" });
    }
  }
};
var index_default = handler35;
export {
  index_default as default
};
