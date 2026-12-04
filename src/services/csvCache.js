// Local cache for the published Google Sheets CSVs.
//
// The sheets are large (about 1.9 million rows, ~175 MB of text in total) and
// Google takes 20-30 seconds to generate them, so every page load used to wait
// for that. We keep the last downloaded copy of each CSV in IndexedDB: reading
// it back takes well under a second, and the network copy is refreshed in the
// background.

const DB_NAME = 'postdash-cache';
const STORE = 'csv';
const DB_VERSION = 1;

let dbPromise = null;

const openDb = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      console.warn('IndexedDB unavailable, running without cache', err);
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      console.warn('IndexedDB open failed, running without cache', req.error);
      resolve(null);
    };
    req.onblocked = () => resolve(null);
  });
  return dbPromise;
};

/** Returns { text, hash, savedAt } for a URL, or null when it is not cached. */
export const getCachedCsv = async (url) => {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(url);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (err) {
      console.warn('Cache read failed', err);
      resolve(null);
    }
  });
};

export const putCachedCsv = async (url, text, hash) => {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ text, hash, savedAt: Date.now() }, url);
      tx.oncomplete = () => resolve();
      tx.onerror = () => {
        console.warn('Cache write failed', tx.error);
        resolve();
      };
      tx.onabort = () => resolve();
    } catch (err) {
      console.warn('Cache write failed', err);
      resolve();
    }
  });
};

export const clearCsvCache = async () => {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
};
