// IndexedDB wrapper for offline storage

class GroceryBudgetDB {
  constructor() {
    this.dbName = 'GroceryBudgetDB';
    this.version = 2;
    this.db = null;
  }

  // Initialize database
  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => {
        console.error('IndexedDB error:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('IndexedDB initialized');
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        this.createObjectStores(db, event.oldVersion);
      };
    });
  }

  // Create object stores
  createObjectStores(db, oldVersion) {
    // User data store
    if (!db.objectStoreNames.contains('user')) {
      const userStore = db.createObjectStore('user', { keyPath: 'id' });
      userStore.createIndex('username', 'username', { unique: true });
    }

    // Budgets store
    if (!db.objectStoreNames.contains('budgets')) {
      const budgetStore = db.createObjectStore('budgets', { keyPath: '_id' });
      budgetStore.createIndex('userId', 'userId', { unique: false });
      budgetStore.createIndex('isActive', 'isActive', { unique: false });
      budgetStore.createIndex('period', ['period.start', 'period.end'], { unique: false });
    }

    // Items store
    if (!db.objectStoreNames.contains('items')) {
      const itemStore = db.createObjectStore('items', { keyPath: '_id' });
      itemStore.createIndex('budgetId', 'budgetId', { unique: false });
      itemStore.createIndex('categoryId', 'categoryId', { unique: false });
      itemStore.createIndex('purchaseDate', 'purchaseDate', { unique: false });
      itemStore.createIndex('syncStatus', 'syncStatus', { unique: false });
    }

    // Categories store
    if (!db.objectStoreNames.contains('categories')) {
      const categoryStore = db.createObjectStore('categories', { keyPath: '_id' });
      categoryStore.createIndex('isSystem', 'isSystem', { unique: false });
    }

    // Tips store
    if (!db.objectStoreNames.contains('tips')) {
      const tipsStore = db.createObjectStore('tips', { keyPath: '_id' });
      tipsStore.createIndex('category', 'category', { unique: false });
      tipsStore.createIndex('triggerType', 'triggerType', { unique: false });
    }

    // Pending sync stores
    const pendingStores = ['pending-items', 'pending-budgets', 'pending-updates'];
    pendingStores.forEach(storeName => {
      if (!db.objectStoreNames.contains(storeName)) {
        const store = db.createObjectStore(storeName, {
          keyPath: 'id',
          autoIncrement: true
        });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('timestamp', 'timestamp', { unique: false });
        store.createIndex('retryCount', 'retryCount', { unique: false });
      }
    });

    // Sync metadata store
    if (!db.objectStoreNames.contains('sync-meta')) {
      const syncStore = db.createObjectStore('sync-meta', { keyPath: 'key' });
      syncStore.createIndex('lastSync', 'lastSync', { unique: false });
    }
  }

  // Get database instance
  async getDB() {
    if (!this.db) {
      await this.init();
    }
    return this.db;
  }

  // Generic CRUD operations
  async add(storeName, data) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.add(data);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async get(storeName, key) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAll(storeName, indexName, query) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    
    const source = indexName ? store.index(indexName) : store;
    const request = query ? source.getAll(query) : source.getAll();
    
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async update(storeName, data) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.put(data);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async delete(storeName, key) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.delete(key);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clear(storeName) {
    const db = await this.getDB();
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    
    return new Promise((resolve, reject) => {
      const request = store.clear();
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  // Specific methods for offline functionality
  async queueForSync(type, data) {
    const storeName = `pending-${type}`;
    const queueData = {
      data,
      timestamp: Date.now(),
      status: 'pending',
      retryCount: 0,
      token: localStorage.getItem('token')
    };
    
    const id = await this.add(storeName, queueData);
    
    // Request background sync if available
    if ('serviceWorker' in navigator && 'sync' in self.registration) {
      await self.registration.sync.register(`sync-${type}`);
    }
    
    return id;
  }

  async getPendingSync(type) {
    const storeName = `pending-${type}`;
    return await this.getAll(storeName, 'status', 'pending');
  }

  async markSynced(type, id) {
    const storeName = `pending-${type}`;
    await this.delete(storeName, id);
  }

  async updateSyncStatus(type, id, status, error = null) {
    const storeName = `pending-${type}`;
    const record = await this.get(storeName, id);
    
    if (record) {
      record.status = status;
      record.lastAttempt = Date.now();
      record.retryCount = (record.retryCount || 0) + 1;
      if (error) record.error = error;
      
      await this.update(storeName, record);
    }
  }

  // Cache management
  async cacheData(storeName, data) {
    // Add sync metadata
    if (Array.isArray(data)) {
      data = data.map(item => ({
        ...item,
        _syncedAt: Date.now(),
        _syncStatus: 'synced'
      }));
      
      // Clear old data and add new
      await this.clear(storeName);
      for (const item of data) {
        await this.add(storeName, item);
      }
    } else {
      data._syncedAt = Date.now();
      data._syncStatus = 'synced';
      await this.update(storeName, data);
    }
    
    // Update sync metadata
    await this.updateSyncMeta(storeName, Date.now());
  }

  async updateSyncMeta(storeName, timestamp) {
    const meta = {
      key: storeName,
      lastSync: timestamp,
      syncCount: (await this.getAll(storeName)).length
    };
    
    await this.update('sync-meta', meta);
  }

  async getSyncMeta(storeName) {
    return await this.get('sync-meta', storeName);
  }

  // Check if data needs refresh
  async needsRefresh(storeName, maxAge = 3600000) { // 1 hour default
    const meta = await this.getSyncMeta(storeName);
    if (!meta) return true;
    
    return Date.now() - meta.lastSync > maxAge;
  }

  // Get or fetch pattern for offline-first
  async getOrFetch(storeName, fetchFn, options = {}) {
    const { forceRefresh = false, maxAge = 3600000 } = options;
    
    // Check if we need to refresh
    const needsRefresh = forceRefresh || await this.needsRefresh(storeName, maxAge);
    
    // If online and needs refresh
    if (navigator.onLine && needsRefresh) {
      try {
        const freshData = await fetchFn();
        await this.cacheData(storeName, freshData);
        return { data: freshData, source: 'network' };
      } catch (error) {
        console.warn('Fetch failed, using cached data:', error);
      }
    }
    
    // Return cached data
    const cachedData = await this.getAll(storeName);
    return { data: cachedData, source: 'cache' };
  }

  // Cleanup old pending items
  async cleanupPending(maxRetries = 5) {
    const pendingStores = ['pending-items', 'pending-budgets', 'pending-updates'];
    
    for (const storeName of pendingStores) {
      const items = await this.getAll(storeName);
      
      for (const item of items) {
        if (item.retryCount >= maxRetries) {
          await this.delete(storeName, item.id);
        }
      }
    }
  }
}

// Create singleton instance
const db = new GroceryBudgetDB();

// Initialize on load
if (typeof window !== 'undefined') {
  window.groceryDB = db;
  db.init().catch(console.error);
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = db;
}