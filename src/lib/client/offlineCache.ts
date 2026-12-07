"use client";

export interface OfflineCachedAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

export interface OfflineEmergencyDoc {
  id: string;
  title: string;
  documentNumber: string;
  ownerName: string;
  categoryName: string;
  physicalLocation: string;
  expiryDate: string | null;
  updatedAt: string;
  attachments: OfflineCachedAttachment[];
}

const DB_NAME = "arsipku-offline-db";
const STORE_NAME = "emergency-docs";
const DB_VERSION = 1;

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB tidak tersedia di browser ini."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveEmergencyDocsOffline(docs: OfflineEmergencyDoc[]): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.clear();
    for (const doc of docs) {
      store.put(doc);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function loadEmergencyDocsOffline(): Promise<OfflineEmergencyDoc[]> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const db = await openOfflineDb();
    const result = await new Promise<OfflineEmergencyDoc[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as OfflineEmergencyDoc[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return [];
  }
}

export async function clearOfflineEmergencyCache(): Promise<void> {
  if (typeof indexedDB !== "undefined") {
    try {
      const db = await openOfflineDb();
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch {
      // Abaikan kegagalan cleanup IndexedDB saat logout
    }
  }
  if (typeof caches !== "undefined") {
    try {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("arsipku-emergency"))
          .map((key) => caches.delete(key))
      );
    } catch {
      // Abaikan kegagalan Cache Storage cleanup
    }
  }
}
