import { db, STOCK_PATHS } from './firebase-config.js';
import {
    ref,
    onValue,
    set,
    remove,
    get
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

function pathFor(moduleKey) {
    return STOCK_PATHS[moduleKey];
}

function snapshotToArray(snapshot) {
    const val = snapshot.val();
    if (!val) return [];
    return Object.values(val).filter(Boolean);
}

/** Live listener — calls onData whenever Firebase data changes */
export function subscribeStock(moduleKey, onData, onError) {
    const dbRef = ref(db, pathFor(moduleKey));
    return onValue(
        dbRef,
        (snapshot) => {
            const items = snapshotToArray(snapshot);
            items.sort((a, b) => new Date(a.date) - new Date(b.date) || (a.id - b.id));
            onData(items);
        },
        (err) => {
            console.error('Firebase listen error:', err);
            if (onError) onError(err);
        }
    );
}

export async function saveEntry(moduleKey, entry) {
    await set(ref(db, `${pathFor(moduleKey)}/${entry.id}`), entry);
}

export async function deleteEntryById(moduleKey, id) {
    await remove(ref(db, `${pathFor(moduleKey)}/${id}`));
}

export async function clearAllStock(moduleKey) {
    await set(ref(db, pathFor(moduleKey)), null);
}

export async function replaceAllStock(moduleKey, entries) {
    const payload = {};
    entries.forEach((e) => { payload[e.id] = e; });
    await set(ref(db, pathFor(moduleKey)), payload);
}

/** One-time: move localStorage data to Firebase if cloud is empty */
export async function migrateLocalStorageIfNeeded(moduleKey, localStorageKey, sampleData) {
    const dbRef = ref(db, pathFor(moduleKey));
    const snapshot = await get(dbRef);
    const existing = snapshotToArray(snapshot);

    if (existing.length > 0) return existing;

    let local = [];
    try {
        const raw = localStorage.getItem(localStorageKey);
        if (raw) local = JSON.parse(raw);
    } catch (_) { /* ignore */ }

    const toUpload = local.length > 0 ? local : sampleData;
    if (toUpload.length > 0) {
        await replaceAllStock(moduleKey, toUpload);
        if (local.length > 0) {
            localStorage.removeItem(localStorageKey);
        }
    }
    return toUpload;
}

export function setSyncStatus(elementId, state, message) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const styles = {
        loading: 'bg-amber-100 text-amber-800 border-amber-200',
        connected: 'bg-green-100 text-green-800 border-green-200',
        error: 'bg-red-100 text-red-800 border-red-200'
    };
    el.className = `inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border ${styles[state] || styles.loading}`;
    const icons = {
        loading: 'fa-spinner fa-spin',
        connected: 'fa-cloud',
        error: 'fa-cloud-slash'
    };
    el.innerHTML = `<i class="fas ${icons[state] || icons.loading}"></i><span>${message}</span>`;
}
