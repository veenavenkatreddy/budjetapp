// Sync Manager for offline data synchronization

class SyncManager {
  constructor() {
    this.db = window.groceryDB;
    this.syncInProgress = false;
    this.syncStatus = {
      items: { pending: 0, synced: 0, failed: 0 },
      budgets: { pending: 0, synced: 0, failed: 0 }
    };
    this.listeners = new Map();
    this.initEventListeners();
  }

  // Initialize event listeners
  initEventListeners() {
    // Online/Offline events
    window.addEventListener('online', () => this.onOnline());
    window.addEventListener('offline', () => this.onOffline());

    // Service worker messages
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', event => {
        this.handleServiceWorkerMessage(event.data);
      });
    }

    // Visibility change
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.onLine) {
        this.syncAll();
      }
    });
  }

  // Handle online event
  async onOnline() {
    console.log('[SyncManager] Device is online');
    this.notifyListeners('connection-changed', { online: true });
    
    // Show toast notification
    if (window.showToast) {
      window.showToast('Back online! Syncing data...', 'info');
    }
    
    // Start sync after a short delay
    setTimeout(() => this.syncAll(), 1000);
  }

  // Handle offline event
  onOffline() {
    console.log('[SyncManager] Device is offline');
    this.notifyListeners('connection-changed', { online: false });
    
    // Show toast notification
    if (window.showToast) {
      window.showToast('You are offline. Changes will sync when connection returns.', 'warning');
    }
  }

  // Handle service worker messages
  handleServiceWorkerMessage(data) {
    switch (data.type) {
      case 'sync-started':
        this.notifyListeners('sync-started', data.data);
        break;
      case 'sync-success':
        this.handleSyncSuccess(data.data);
        break;
      case 'sync-failed':
        this.handleSyncFailed(data.data);
        break;
      case 'sync-complete':
        this.notifyListeners('sync-complete', this.syncStatus);
        break;
    }
  }

  // Handle successful sync
  handleSyncSuccess(data) {
    const { type, id } = data;
    this.syncStatus[type].synced++;
    this.syncStatus[type].pending--;
    this.notifyListeners('item-synced', { type, id });
  }

  // Handle failed sync
  handleSyncFailed(data) {
    const { type, id, error } = data;
    this.syncStatus[type].failed++;
    this.syncStatus[type].pending--;
    this.notifyListeners('item-failed', { type, id, error });
  }

  // Queue item for sync
  async queueItem(itemData) {
    if (!navigator.onLine) {
      // Queue for later sync
      const id = await this.db.queueForSync('items', itemData);
      this.syncStatus.items.pending++;
      this.notifyListeners('item-queued', { type: 'items', id });
      return { success: true, queued: true, id };
    }

    // Try to sync immediately
    try {
      const response = await this.syncItemNow(itemData);
      return { success: true, queued: false, data: response };
    } catch (error) {
      // Queue on failure
      const id = await this.db.queueForSync('items', itemData);
      this.syncStatus.items.pending++;
      this.notifyListeners('item-queued', { type: 'items', id });
      return { success: true, queued: true, id };
    }
  }

  // Sync item immediately
  async syncItemNow(itemData) {
    const response = await fetch('/api/items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify(itemData)
    });

    if (!response.ok) {
      throw new Error('Sync failed');
    }

    return await response.json();
  }

  // Queue budget for sync
  async queueBudget(budgetData, method = 'POST') {
    if (!navigator.onLine) {
      const id = await this.db.queueForSync('budgets', { ...budgetData, method });
      this.syncStatus.budgets.pending++;
      this.notifyListeners('item-queued', { type: 'budgets', id });
      return { success: true, queued: true, id };
    }

    try {
      const response = await this.syncBudgetNow(budgetData, method);
      return { success: true, queued: false, data: response };
    } catch (error) {
      const id = await this.db.queueForSync('budgets', { ...budgetData, method });
      this.syncStatus.budgets.pending++;
      this.notifyListeners('item-queued', { type: 'budgets', id });
      return { success: true, queued: true, id };
    }
  }

  // Sync budget immediately
  async syncBudgetNow(budgetData, method) {
    const response = await fetch('/api/budgets', {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify(budgetData)
    });

    if (!response.ok) {
      throw new Error('Sync failed');
    }

    return await response.json();
  }

  // Sync all pending data
  async syncAll() {
    if (this.syncInProgress || !navigator.onLine) {
      return;
    }

    this.syncInProgress = true;
    this.notifyListeners('sync-started', { manual: true });

    try {
      // Get pending items
      const pendingItems = await this.db.getPendingSync('items');
      const pendingBudgets = await this.db.getPendingSync('budgets');

      this.syncStatus = {
        items: { pending: pendingItems.length, synced: 0, failed: 0 },
        budgets: { pending: pendingBudgets.length, synced: 0, failed: 0 }
      };

      // Sync items
      for (const item of pendingItems) {
        try {
          await this.syncItemNow(item.data);
          await this.db.markSynced('items', item.id);
          this.handleSyncSuccess({ type: 'items', id: item.id });
        } catch (error) {
          await this.db.updateSyncStatus('items', item.id, 'failed', error.message);
          this.handleSyncFailed({ type: 'items', id: item.id, error: error.message });
        }
      }

      // Sync budgets
      for (const budget of pendingBudgets) {
        try {
          await this.syncBudgetNow(budget.data, budget.method || 'POST');
          await this.db.markSynced('budgets', budget.id);
          this.handleSyncSuccess({ type: 'budgets', id: budget.id });
        } catch (error) {
          await this.db.updateSyncStatus('budgets', budget.id, 'failed', error.message);
          this.handleSyncFailed({ type: 'budgets', id: budget.id, error: error.message });
        }
      }

      // Cleanup old failed items
      await this.db.cleanupPending();

      this.notifyListeners('sync-complete', this.syncStatus);

      // Show summary
      const totalSynced = this.syncStatus.items.synced + this.syncStatus.budgets.synced;
      const totalFailed = this.syncStatus.items.failed + this.syncStatus.budgets.failed;

      if (totalSynced > 0 && totalFailed === 0) {
        window.showToast(`Successfully synced ${totalSynced} items`, 'success');
      } else if (totalFailed > 0) {
        window.showToast(`Synced ${totalSynced} items, ${totalFailed} failed`, 'warning');
      }

    } catch (error) {
      console.error('[SyncManager] Sync error:', error);
      this.notifyListeners('sync-error', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  // Get sync status
  getSyncStatus() {
    return {
      inProgress: this.syncInProgress,
      online: navigator.onLine,
      ...this.syncStatus
    };
  }

  // Add event listener
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  // Remove event listener
  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  // Notify listeners
  notifyListeners(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('[SyncManager] Listener error:', error);
        }
      });
    }
  }

  // Request notification permission
  async requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
    return Notification.permission === 'granted';
  }

  // Subscribe to push notifications
  async subscribeToPush() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(process.env.VAPID_PUBLIC_KEY)
      });

      // Send subscription to server
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(subscription)
      });

      return true;
    } catch (error) {
      console.error('[SyncManager] Push subscription error:', error);
      return false;
    }
  }

  // Convert VAPID key
  urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }
}

// Create singleton instance
const syncManager = new SyncManager();

// Make available globally
if (typeof window !== 'undefined') {
  window.syncManager = syncManager;
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = syncManager;
}