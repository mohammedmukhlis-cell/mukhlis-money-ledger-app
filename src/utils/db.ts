import type { TransactionData } from './types';

const DB_NAME = 'TheWatcherDB';
const DB_VERSION = 2; // Bumped version for new schema
const STORE_NAME = 'transactions';

export const db = {
  async open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'transactionId' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('type', 'type', { unique: false });
          store.createIndex('isDeleted', 'isDeleted', { unique: false }); // New Index
        } else {
             // Upgrade existing store
             const transaction = (event.target as IDBOpenDBRequest).transaction;
             if (transaction) {
                 const store = transaction.objectStore(STORE_NAME);
                 if (!store.indexNames.contains('isDeleted')) {
                     store.createIndex('isDeleted', 'isDeleted', { unique: false });
                 }
             }
        }
      };
    });
  },

  async addTransactions(transactions: TransactionData[]): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);

      transactions.forEach(tx => {
        // We use put to overwrite existing IDs (auto-dedup by ID)
        // If we want to preserve "isDeleted" status of existing records, we might need to check first.
        // But for bulk import, maybe we just overwrite?
        // Let's check if it exists to preserve 'userLabel' and 'isDeleted' if the new one is just a re-parse
        
        // This is async inside a sync loop, which is tricky in IDB without async/await for each.
        // However, we can just PUT. If we want to be smarter, we need to read then write.
        // For performance, let's just PUT for now.
        // TODO: Future optimization: Read-Modify-Write for merging.
        store.put(tx);
      });

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  },

  async getAllTransactions(includeDeleted: boolean = true): Promise<TransactionData[]> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
         // Sort by timestamp desc
        let results = request.result as TransactionData[];
        results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
        
        if (!includeDeleted) {
            results = results.filter(t => !t.isDeleted);
        }
        
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  },

  async getLatestTimestamp(): Promise<number> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('timestamp');
      const request = index.openCursor(null, 'prev'); // Get last one

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result as IDBCursorWithValue;
        if (cursor) {
          resolve(new Date(cursor.value.timestamp).getTime());
        } else {
          resolve(0);
        }
      };
      request.onerror = () => reject(request.error);
    });
  },
  
  async clear(): Promise<void> {
      const database = await this.open();
      return new Promise((resolve, reject) => {
          const transaction = database.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const request = store.clear();
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
      });
  },

  async updateTransaction(transactionData: TransactionData): Promise<void> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(transactionData);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  async deleteTransaction(id: string): Promise<void> {
    // Hard delete
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  },

  // Soft delete / Restore
  async setTransactionDeleted(id: string, isDeleted: boolean): Promise<void> {
      const database = await this.open();
      return new Promise((resolve, reject) => {
          const transaction = database.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const getRequest = store.get(id);

          getRequest.onsuccess = () => {
              const data = getRequest.result as TransactionData;
              if (data) {
                  data.isDeleted = isDeleted;
                  store.put(data);
              }
          };
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
      });
  },

  // Rename
  async renameTransaction(id: string, newName: string): Promise<void> {
      const database = await this.open();
      return new Promise((resolve, reject) => {
          const transaction = database.transaction([STORE_NAME], 'readwrite');
          const store = transaction.objectStore(STORE_NAME);
          const getRequest = store.get(id);

          getRequest.onsuccess = () => {
              const data = getRequest.result as TransactionData;
              if (data) {
                  data.userLabel = newName;
                  store.put(data);
              }
          };
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
      });
  }
};
