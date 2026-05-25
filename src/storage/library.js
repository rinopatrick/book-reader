const DOC_STORE = "docs";
const META_STORE = "meta";

export async function readLibrary({ dbName, dbVersion, localStorageKey }) {
  const db = await openDb(dbName, dbVersion);
  const tx = db.transaction([DOC_STORE, META_STORE], "readonly");
  const done = txDone(tx);
  const docs = await reqValue(tx.objectStore(DOC_STORE).getAll());
  const activeId = await reqValue(tx.objectStore(META_STORE).get("activeId"));
  await done;
  db.close();

  if (docs.length || !localStorage.getItem(localStorageKey)) {
    return { docs, activeId: activeId || null, migratedCount: 0 };
  }

  const migrated = readLegacyLibrary(localStorageKey);
  if (migrated.docs.length) {
    await writeLibrary({ dbName, dbVersion, docs: migrated.docs, activeId: migrated.activeId });
    localStorage.removeItem(localStorageKey);
  }
  return { ...migrated, migratedCount: migrated.docs.length };
}

export async function writeLibrary({ dbName, dbVersion, docs, activeId }) {
  const db = await openDb(dbName, dbVersion);
  const tx = db.transaction([DOC_STORE, META_STORE], "readwrite");
  const done = txDone(tx);
  const docsStore = tx.objectStore(DOC_STORE);
  const existing = await reqValue(docsStore.getAllKeys());
  const nextIds = new Set(docs.map((doc) => doc.id));

  for (const key of existing) {
    if (!nextIds.has(key)) docsStore.delete(key);
  }
  for (const doc of docs) docsStore.put(doc);
  tx.objectStore(META_STORE).put(activeId || "", "activeId");

  await done;
  db.close();
}

function readLegacyLibrary(localStorageKey) {
  try {
    const parsed = JSON.parse(localStorage.getItem(localStorageKey) || "{}");
    return {
      docs: Array.isArray(parsed.docs) ? parsed.docs : [],
      activeId: parsed.activeId || parsed.docs?.[0]?.id || null
    };
  } catch {
    return { docs: [], activeId: null };
  }
}

function openDb(dbName, dbVersion) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, dbVersion);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOC_STORE)) {
        const docs = db.createObjectStore(DOC_STORE, { keyPath: "id" });
        docs.createIndex("lastOpened", "lastOpened");
      }
      if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqValue(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
