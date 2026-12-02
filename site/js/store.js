// Persistent storage in IndexedDB (falls back to memory if the browser blocks it).
// Stores: campaigns (live state), saves (manual/auto slots), undo (per-turn snapshots),
//         worlds (custom worlds), characters (archived character templates).

import { clone } from "./state.js";

const DB_NAME = "eternal-realms";
const DB_VERSION = 1;
const STORES = {
  campaigns: { keyPath: "id" },
  saves: { keyPath: "id", index: "campaignId" },
  undo: { keyPath: "id", index: "campaignId" },
  worlds: { keyPath: "id" },
  characters: { keyPath: "id" },
};
export const UNDO_DEPTH = 30;

let dbp = null;
const memory = Object.fromEntries(Object.keys(STORES).map((k) => [k, new Map()]));
let useMemory = false;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    let req;
    try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch { useMemory = true; return resolve(null); }
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, cfg] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) {
          const s = db.createObjectStore(name, { keyPath: cfg.keyPath });
          if (cfg.index) s.createIndex(cfg.index, cfg.index);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { useMemory = true; resolve(null); };
    req.onblocked = () => { useMemory = true; resolve(null); };
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  if (!db || useMemory) return fn(null, memory[store]);
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s, null)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error("Storage aborted (is the disk full?)"));
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const put = (store, obj) => tx(store, "readwrite", (s, m) => (s ? reqP(s.put(obj)) : m.set(obj.id, clone(obj))));
export const get = (store, id) => tx(store, "readonly", (s, m) => (s ? reqP(s.get(id)) : clone(m.get(id))));
export const del = (store, id) => tx(store, "readwrite", (s, m) => (s ? reqP(s.delete(id)) : m.delete(id)));
export const all = (store) => tx(store, "readonly", (s, m) => (s ? reqP(s.getAll()) : [...m.values()].map(clone)));
export const byCampaign = (store, campaignId) => tx(store, "readonly", (s, m) =>
  s ? reqP(s.index("campaignId").getAll(campaignId)) : [...m.values()].filter((x) => x.campaignId === campaignId).map(clone));

export async function deleteCampaignEverything(id) {
  for (const store of ["saves", "undo"]) for (const x of await byCampaign(store, id)) await del(store, x.id);
  await del("campaigns", id);
}

export function isPersistent() { return !useMemory; }

export async function requestPersistence() {
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch {}
}
