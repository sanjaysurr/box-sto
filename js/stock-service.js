import { db, STOCK_PATHS } from './firebase-config.js';
import {
    ref,
    onValue,
    set,
    remove,
    get
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

export const DATABASE_URL = 'https://stock-19041-default-rtdb.europe-west1.firebasedatabase.app';

const LOCAL_KEYS = {
    box: 'boxStockData',
    board: 'boardStockData',
    reel: 'reelStockData'
};

function pathFor(moduleKey) {
    return STOCK_PATHS[moduleKey];
}

function snapshotToArray(snapshot) {
    const val = snapshot.val();
    if (!val) return [];
    return Object.values(val).filter(Boolean);
}

export function isPermissionError(err) {
    const code = err?.code || '';
    const msg = String(err?.message || err || '');
    return code === 'PERMISSION_DENIED' || msg.includes('Permission denied') || msg.includes('permission_denied');
}

export function getFirebaseHelpMessage(err) {
    if (isPermissionError(err)) {
        return 'Permission denied — open Firebase Console → Realtime Database → Rules and allow read/write on /stock (see FIREBASE_SETUP.md)';
    }
    if (err?.code === 'UNAVAILABLE') {
        return 'Database unavailable — check internet and that Realtime Database is enabled in Firebase Console';
    }
    return err?.message || 'Unknown Firebase error';
}

function loadLocal(moduleKey) {
    try {
        const raw = localStorage.getItem(LOCAL_KEYS[moduleKey]);
        if (!raw) return [];
        const items = JSON.parse(raw);
        items.sort((a, b) => new Date(a.date) - new Date(b.date) || (a.id - b.id));
        return items;
    } catch {
        return [];
    }
}

function saveLocal(moduleKey, items) {
    localStorage.setItem(LOCAL_KEYS[moduleKey], JSON.stringify(items));
}

/** Live listener — Firebase with localStorage fallback if rules block access */
export function subscribeStock(moduleKey, onData, onError) {
    const dbRef = ref(db, pathFor(moduleKey));
    let usingFallback = false;

    return onValue(
        dbRef,
        (snapshot) => {
            usingFallback = false;
            const items = snapshotToArray(snapshot);
            items.sort((a, b) => new Date(a.date) - new Date(b.date) || (a.id - b.id));
            onData(items, { source: 'firebase' });
        },
        (err) => {
            console.error('Firebase listen error:', err);
            if (!usingFallback) {
                usingFallback = true;
                const local = loadLocal(moduleKey);
                onData(local, { source: 'local', error: err });
            }
            if (onError) onError(err, getFirebaseHelpMessage(err));
        }
    );
}

export async function saveEntry(moduleKey, entry) {
    try {
        await set(ref(db, `${pathFor(moduleKey)}/${entry.id}`), entry);
        const local = loadLocal(moduleKey);
        const idx = local.findIndex((e) => e.id === entry.id);
        if (idx >= 0) local[idx] = entry;
        else local.push(entry);
        saveLocal(moduleKey, local);
    } catch (err) {
        if (isPermissionError(err)) {
            const local = loadLocal(moduleKey);
            local.push(entry);
            saveLocal(moduleKey, local);
            throw new Error(getFirebaseHelpMessage(err) + ' (saved locally only)');
        }
        throw err;
    }
}

export async function deleteEntryById(moduleKey, id) {
    try {
        await remove(ref(db, `${pathFor(moduleKey)}/${id}`));
    } catch (err) {
        if (!isPermissionError(err)) throw err;
    }
    const local = loadLocal(moduleKey).filter((e) => e.id !== id);
    saveLocal(moduleKey, local);
}

export async function clearAllStock(moduleKey) {
    try {
        await set(ref(db, pathFor(moduleKey)), null);
    } catch (err) {
        if (!isPermissionError(err)) throw err;
    }
    saveLocal(moduleKey, []);
}

export async function replaceAllStock(moduleKey, entries) {
    const payload = {};
    entries.forEach((e) => { payload[e.id] = e; });
    await set(ref(db, pathFor(moduleKey)), payload);
    saveLocal(moduleKey, entries);
}

export async function testFirebaseConnection() {
    try {
        await get(ref(db, 'stock'));
        return { ok: true, message: 'Connected to ' + DATABASE_URL };
    } catch (err) {
        return { ok: false, message: getFirebaseHelpMessage(err), error: err };
    }
}

/** One-time: move localStorage data to Firebase if cloud is empty */
export async function migrateLocalStorageIfNeeded(moduleKey, localStorageKey, sampleData) {
    const dbRef = ref(db, pathFor(moduleKey));

    try {
        const snapshot = await get(dbRef);
        const existing = snapshotToArray(snapshot);

        if (existing.length > 0) {
            saveLocal(moduleKey, existing);
            return existing;
        }

        let local = [];
        try {
            const raw = localStorage.getItem(localStorageKey);
            if (raw) local = JSON.parse(raw);
        } catch (_) { /* ignore */ }

        const toUpload = local.length > 0 ? local : sampleData;
        if (toUpload.length > 0) {
            await replaceAllStock(moduleKey, toUpload);
            if (local.length > 0) localStorage.removeItem(localStorageKey);
        }
        return toUpload;
    } catch (err) {
        if (isPermissionError(err)) {
            const local = loadLocal(moduleKey);
            if (local.length > 0) return local;
            if (sampleData.length > 0) {
                saveLocal(moduleKey, sampleData);
                return sampleData;
            }
            throw new Error(getFirebaseHelpMessage(err));
        }
        throw err;
    }
}

export function setSyncStatus(elementId, state, message) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const styles = {
        loading: 'bg-amber-100 text-amber-800 border-amber-200',
        connected: 'bg-green-100 text-green-800 border-green-200',
        offline: 'bg-orange-100 text-orange-800 border-orange-200',
        error: 'bg-red-100 text-red-800 border-red-200'
    };
    el.className = `inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border max-w-md ${styles[state] || styles.loading}`;
    const icons = {
        loading: 'fa-spinner fa-spin',
        connected: 'fa-cloud',
        offline: 'fa-hdd',
        error: 'fa-cloud-slash'
    };
    el.innerHTML = `<i class="fas ${icons[state] || icons.loading}"></i><span>${message}</span>`;
}

const BOARD_QUALITIES_PATH = 'stock/boardMeta/qualities';
const BOARD_QUALITIES_LOCAL = 'boardQualityList';

export async function loadBoardQualities() {
    let fromCloud = [];
    try {
        const snap = await get(ref(db, BOARD_QUALITIES_PATH));
        const val = snap.val();
        if (Array.isArray(val)) fromCloud = val;
        else if (val && typeof val === 'object') fromCloud = Object.values(val);
    } catch (_) { /* use local */ }

    let fromLocal = [];
    try {
        const raw = localStorage.getItem(BOARD_QUALITIES_LOCAL);
        if (raw) fromLocal = JSON.parse(raw);
    } catch (_) { /* ignore */ }

    const merged = [...new Set([...fromCloud, ...fromLocal].map((q) => String(q).trim()).filter(Boolean))];
    merged.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    return merged;
}

export async function saveBoardQuality(quality) {
    const q = String(quality || '').trim();
    if (!q) return;

    const list = await loadBoardQualities();
    if (list.some((x) => x.toLowerCase() === q.toLowerCase())) return;

    const updated = [...list, q];
    localStorage.setItem(BOARD_QUALITIES_LOCAL, JSON.stringify(updated));

    try {
        await set(ref(db, BOARD_QUALITIES_PATH), updated);
    } catch (err) {
        if (!isPermissionError(err)) throw err;
    }
}

export function subscribeBoardQualities(onData) {
    const dbRef = ref(db, BOARD_QUALITIES_PATH);
    return onValue(
        dbRef,
        async () => {
            const list = await loadBoardQualities();
            onData(list);
        },
        async () => {
            onData(await loadBoardQualities());
        }
    );
}
