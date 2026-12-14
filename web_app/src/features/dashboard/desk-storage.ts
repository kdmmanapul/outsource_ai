import type { VersionedDocumentStore } from "@outreach/database";

const DATABASE_NAME = "kodastra-client-desk-v1";
const STORE_NAME = "documents";
let connection: Promise<IDBDatabase> | undefined;
function database(): Promise<IDBDatabase> {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore(STORE_NAME);
      request.onerror = () => {
        connection = undefined;
        reject(
          new Error(
            "Browser storage is unavailable. Your changes have not been saved.",
          ),
        );
      };
      request.onblocked = () => {
        connection = undefined;
        reject(
          new Error(
            "Close other workspace tabs to finish opening browser storage.",
          ),
        );
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
    });
  return connection;
}
export const deskStorage: VersionedDocumentStore<unknown> = {
  async read() {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get("workspace");
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () =>
        reject(
          new Error(
            "Could not read browser storage. Existing data has not been changed.",
          ),
        );
    });
  },
  async write(expectedRevision, data) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get("workspace");
      let failure =
        "Could not save to browser storage. Export a backup and check available storage.";
      request.onsuccess = () => {
        const revision = request.result?.revision ?? 0;
        if (revision !== expectedRevision) {
          failure =
            "Another tab changed this workspace. Your changes were not saved. Close and reopen the form before retrying.";
          transaction.abort();
          return;
        }
        store.put({ revision: revision + 1, data }, "workspace");
      };
      transaction.oncomplete = () => {
        window.dispatchEvent(new Event("desk-saved"));
        resolve(expectedRevision + 1);
      };
      transaction.onabort = () => reject(new Error(failure));
      transaction.onerror = () => reject(new Error(failure));
    });
  },
};
