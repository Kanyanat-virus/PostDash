import Papa from 'papaparse';
import { getCachedCsv, putCachedCsv } from './csvCache';
import { getServiceGroup, normalizeServiceGroup } from '../utils/serviceGroup';

const CSV_URLS = [
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS3fF3Mc-CETdacthakabd8EjkrOEj7_SwCDmZxrnCj80Dan_bDMxrP7Nab0aQ_3dHYdu4JEEBS-TNA/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQLAx8xzeiNYWMOI5au_gHccAwykLyEJAgZIuU1kMROcH2Wr6qGGv39Xrw_qTHxVzBPEB4H-d6BvMmI/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRu0yqc-c6N2AlOlpk4sK28D0R32BJZHLf0I9igwhVeYC0mY2UHiXL0fqiDwArGFyip-Em3obO5n9Dq/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQf-hItwHtextTRQRD3NGvOPtsy2quskiRFg9ojjjZN-4MxbHCcZgfpjgjhkJrGTia3Vwfj33jQXRkv/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vTx5H72exk6-u92VNjsIdPaCdylSuV6Utkfcs7MUfP_QEfUhgwNq6o1ImjcEjEME4OkxTBnW3_Xw0Xu/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQvDSHHa4MkiOoRsJLQOm8YdMi68PdmA9kWyN1HiYKS_tE51bOEyTUHuvzZZF0lW7WMM1auSPiGhEPL/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vRBaXAAJDAsXM8pCuZ6mGhn8B-cHOmMbtDi1vgWkDJq6KVKeVAcG2KKUlLF0jPRDNct1LVAaTyB7qN6/pub?output=csv',
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS5DUXfJGnMTXD07HDMk6m_d7-zQdHytoWmEP9mXmq4wtgmnVI4sbXkv1x22rgeIyeqJcDgaSCKTRGF/pub?output=csv'
];

const META_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vSKWg-wsjpfz3jRh3kACjKRsB_k1hKa_bX4u-_TdBaozYutXa1LjgPwKyPAHZV1cd5yPMqWiWyMjblO/pub?output=csv';

// Turns the raw CSV texts into the rows the pages use.
const buildDashboardData = async (metaText, dataTexts) => {
  try {
    const metaPromise = new Promise((resolve) => {
        Papa.parse(metaText || '', {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
                const dict = {};
                results.data.forEach(row => {
                    const name = row['ชื่อบัญชี'];
                    if (name) {
                        dict[name] = {
                            contractEnd: row['วันสิ้นสุดสัญญา'] || '-',
                            serviceType: row['ประเภทบริการ'] || '-',
                            customerType: row['ประเภทลูกค้า'] || '-',
                            volumeCriteria: row['เกณฑ์ชิ้นงาน'] || '-'
                        };
                    }
                });
                resolve(dict);
            },
            error: (err) => {
                console.error("Error parsing metadata CSV:", err);
                resolve({});
            }
        });
    });

    const allDataPromises = dataTexts.map((text, i) => {
        return new Promise((resolve) => {
          Papa.parse(text || '', {
            header: true,
            skipEmptyLines: true,
            complete: (results) => {
              const parsePcs = (val) => {
                if(!val) return 0;
                if(typeof val === 'number') return val;
                return parseInt(val.toString().replace(/,/g, ''), 10) || 0;
              };
              const parseRev = (val) => {
                if(!val) return 0;
                if(typeof val === 'number') return val;
                return parseFloat(val.toString().trim().replace(/,/g, '')) || 0;
              };

              const data = results.data.map(row => {
                // ประเภทบริการ (ในประเทศ/ระหว่างประเทศ) ของแต่ละแถว มาจากคอลัมน์ "ประเภทบริการ"
                // ในไฟล์จังหวัด (VLOOKUP จาก Master Data) ถ้ายังว่างอยู่จะเดาจากชื่อบริการแทน
                const serviceGroup = normalizeServiceGroup(row['ประเภทบริการ'] ?? row['ประเภท']) || getServiceGroup(row['ชื่อบริการ']);
                return {
                  ...row,
                  'ประเภทบริการ': serviceGroup,
                  serviceGroup,
                  'ชิ้นงาน': parsePcs(row['ชิ้นงาน']),
                  'รายได้': parseRev(row['รายได้']),
                  'month': row['เดือน'] || 'Unknown',
                  'year': row['ปี'] || 'Unknown',
                  'date': row['วันที่'] || 'N/A',
                  'membership': row['ระดับสมาชิก'] || '-'
                };
              });
              resolve(data);
            },
            error: (err) => {
              console.error("Error parsing CSV:", CSV_URLS[i], err);
              resolve([]); // Prevent total failure if one province fails
            }
          });
        });
    });

    const [metaDict, ...allResults] = await Promise.all([metaPromise, ...allDataPromises]);
    const combinedData = allResults.flat();
    
    const finalData = combinedData.map(row => {
         const name = row['ชื่อบัญชี'];
         const meta = metaDict[name] || {};
         return {
             ...row,
             'วันสิ้นสุดสัญญา': meta.contractEnd || row['วันสิ้นสุดสัญญา'] || 'N/A',
             'ประเภทลูกค้า': meta.customerType || row['ประเภทลูกค้า'] || '-',
             'เกณฑ์ชิ้นงาน': meta.volumeCriteria || row['เกณฑ์ชิ้นงาน'] || '-',
             contractEnd: meta.contractEnd || row['วันสิ้นสุดสัญญา'] || 'N/A',
             customerType: meta.customerType || row['ประเภทลูกค้า'] || '-',
             volumeCriteria: meta.volumeCriteria || row['เกณฑ์ชิ้นงาน'] || '-',
             serviceType: row.serviceGroup,
             // ประเภทบริการระดับลูกค้า จากไฟล์ "ข้อมูล" (ใช้แสดงประเภทหลักของลูกค้า)
             customerServiceType: meta.serviceType || '-'
         };
    });
    
    return finalData;

  } catch (error) {
    console.error("Failed to load combined dashboard data", error);
    return [];
  }
};

// ---------------------------------------------------------------------------
// Loading: local cache first, Google Sheets in the background.
// ---------------------------------------------------------------------------

const ALL_URLS = [META_URL, ...CSV_URLS];

// Cheap content fingerprint (FNV-1a over the text plus its length), used to
// tell whether a freshly downloaded sheet differs from the cached one.
const fingerprint = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${text.length}:${(h >>> 0).toString(36)}`;
};

const downloadCsv = async (url) => {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
};

let networkPromise = null;

// Skip the background re-download when the cache was refreshed recently
// (reloads, several tabs). Google also caches published CSVs for minutes.
const FRESH_FOR_MS = 15 * 60 * 1000;
const LAST_SYNC_KEY = 'postdash-last-sync';

const getLastSync = () => {
  try { return Number(localStorage.getItem(LAST_SYNC_KEY)) || 0; } catch { return 0; }
};
const setLastSync = (time) => {
  try { localStorage.setItem(LAST_SYNC_KEY, String(time)); } catch { /* ignore */ }
};
const cacheIsFresh = () => Date.now() - getLastSync() < FRESH_FOR_MS;

// Downloads every sheet once and saves each to the cache as it arrives.
// Resolves to an array of { text, hash } (null for a sheet that failed).
const fetchAllFromNetwork = () => {
  if (!networkPromise) {
    networkPromise = Promise.all(ALL_URLS.map(async (url) => {
      try {
        const text = await downloadCsv(url);
        const hash = fingerprint(text);
        await putCachedCsv(url, text, hash);
        return { text, hash };
      } catch (err) {
        console.error('Error downloading CSV:', url, err);
        return null;
      }
    })).then((fresh) => {
      if (fresh.every(Boolean)) setLastSync(Date.now());
      return fresh;
    });
  }
  return networkPromise;
};

/**
 * Starts downloading the sheets right away (e.g. while the login page is
 * open) so the data is ready, or already cached, by the time it is needed.
 */
export const preloadDashboardData = () => {
  if (!cacheIsFresh()) fetchAllFromNetwork();
};

/**
 * Loads the dashboard rows.
 *
 * With a cached copy of every sheet it returns that copy at once
 * (fromCache: true) and checks Google Sheets in the background. When the
 * check finishes, onCheckDone({ changed }) is called; with changed: true the
 * new data is already in the cache, so calling loadDashboardData() again
 * returns it.
 *
 * Pass checkForUpdates: false to skip the background check (e.g. right after
 * applying an update that was just downloaded).
 *
 * Without a full cache it waits for the download (fromCache: false).
 *
 * Returns { data, savedAt, fromCache }.
 */
export const loadDashboardData = async ({ onCheckDone, checkForUpdates = true } = {}) => {
  let cached = await Promise.all(ALL_URLS.map(getCachedCsv));
  const hasFullCache = cached.every(c => c && typeof c.text === 'string');

  if (hasFullCache) {
    const savedAt = Math.min(...cached.map(c => c.savedAt || 0));
    const oldHashes = cached.map(c => c.hash);
    const data = await buildDashboardData(cached[0].text, cached.slice(1).map(c => c.text));
    cached = null; // let the raw text be garbage-collected

    if (checkForUpdates && cacheIsFresh() && !networkPromise) checkForUpdates = false;
    if (checkForUpdates) fetchAllFromNetwork().then((fresh) => {
      networkPromise = null;
      const changed = fresh.some((f, i) => f && f.hash !== oldHashes[i]);
      onCheckDone?.({ changed, failed: fresh.some(f => !f) });
    });

    return { data, savedAt, fromCache: true, checking: checkForUpdates };
  }

  const fresh = await fetchAllFromNetwork();
  networkPromise = null;
  // A sheet that failed to download falls back to its cached copy, if any.
  const texts = fresh.map((f, i) => f?.text ?? cached[i]?.text ?? '');
  cached = null;
  const data = await buildDashboardData(texts[0], texts.slice(1));
  return { data, savedAt: Date.now(), fromCache: false };
};

/** Kept for compatibility: loads the data without the background check. */
export const fetchDashboardData = async () => (await loadDashboardData()).data;
