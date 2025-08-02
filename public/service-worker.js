// Service Worker for Grocery Budget PWA

const CACHE_VERSION = 'v2';
const CACHE_NAME = `grocery-budget-${CACHE_VERSION}`;
const DATA_CACHE_NAME = `grocery-budget-data-${CACHE_VERSION}`;

// Assets to cache immediately
const STATIC_CACHE_URLS = [
  '/',
  '/login',
  '/register',
  '/dashboard',
  '/budgets',
  '/items',
  '/tips',
  '/export',
  '/css/style.css',
  '/css/dashboard-modern.css',
  '/js/app.js',
  '/manifest.json',
  '/offline.html'
];

// API routes to cache
const API_CACHE_URLS = [
  '/api/categories',
  '/api/budgets/active',
  '/api/tips/seasonal'
];

// Install event
self.addEventListener('install', event => {
  console.log('[ServiceWorker] Install');
  
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then(cache => {
        console.log('[ServiceWorker] Caching static assets');
        return cache.addAll(STATIC_CACHE_URLS);
      }),
      caches.open(DATA_CACHE_NAME).then(cache => {
        console.log('[ServiceWorker] Caching API responses');
        return Promise.all(
          API_CACHE_URLS.map(url => 
            fetch(url).then(response => cache.put(url, response)).catch(() => {})
          )
        );
      })
    ])
  );
  
  // Force the waiting service worker to become the active service worker
  self.skipWaiting();
});

// Fetch event
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle API requests
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiRequest(request));
    return;
  }

  // Handle static assets
  event.respondWith(handleStaticRequest(request));
});

// Handle API requests with network-first strategy
async function handleApiRequest(request) {
  const cache = await caches.open(DATA_CACHE_NAME);
  
  try {
    // Try network first
    const networkResponse = await fetch(request);
    
    // Cache successful responses
    if (networkResponse.status === 200) {
      cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    // Network failed, try cache
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // Return error response
    return new Response(JSON.stringify({
      success: false,
      offline: true,
      message: 'You are offline. Data may not be up to date.'
    }), {
      status: 503,
      statusText: 'Service Unavailable',
      headers: new Headers({ 'Content-Type': 'application/json' })
    });
  }
}

// Handle static assets with cache-first strategy
async function handleStaticRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cachedResponse = await cache.match(request);
  
  if (cachedResponse) {
    // Update cache in background
    event.waitUntil(updateCache(request, cache));
    return cachedResponse;
  }
  
  try {
    const networkResponse = await fetch(request);
    cache.put(request, networkResponse.clone());
    return networkResponse;
  } catch (error) {
    // Return offline page for navigation requests
    if (request.mode === 'navigate') {
      return cache.match('/offline.html');
    }
    
    // Return placeholder for images
    if (request.destination === 'image') {
      return cache.match('/images/offline-placeholder.png');
    }
    
    throw error;
  }
}

// Update cache in background
async function updateCache(request, cache) {
  try {
    const networkResponse = await fetch(request);
    cache.put(request, networkResponse);
  } catch (error) {
    // Silent fail - cache update not critical
  }
}

// Activate event
self.addEventListener('activate', event => {
  console.log('[ServiceWorker] Activate');
  
  const cacheWhitelist = [CACHE_NAME, DATA_CACHE_NAME];

  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (!cacheWhitelist.includes(cacheName)) {
            console.log('[ServiceWorker] Removing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  
  // Take control of all pages
  self.clients.claim();
});

// Background sync for offline data
self.addEventListener('sync', event => {
  console.log('[ServiceWorker] Sync event:', event.tag);
  
  if (event.tag === 'sync-items') {
    event.waitUntil(syncPendingItems());
  } else if (event.tag === 'sync-budgets') {
    event.waitUntil(syncPendingBudgets());
  } else if (event.tag.startsWith('sync-')) {
    event.waitUntil(syncData(event.tag));
  }
});

// Sync pending items
async function syncPendingItems() {
  const pendingItems = await getPendingData('pending-items');
  
  for (const item of pendingItems) {
    try {
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${item.token}`
        },
        body: JSON.stringify(item.data)
      });

      if (response.ok) {
        await removePendingData('pending-items', item.id);
        await notifyClients('sync-success', { type: 'item', id: item.id });
      } else {
        await updatePendingStatus('pending-items', item.id, 'failed');
      }
    } catch (error) {
      console.error('[ServiceWorker] Sync failed for item:', item.id);
      await updatePendingStatus('pending-items', item.id, 'error');
    }
  }
}

// Sync pending budgets
async function syncPendingBudgets() {
  const pendingBudgets = await getPendingData('pending-budgets');
  
  for (const budget of pendingBudgets) {
    try {
      const response = await fetch('/api/budgets', {
        method: budget.method || 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${budget.token}`
        },
        body: JSON.stringify(budget.data)
      });

      if (response.ok) {
        await removePendingData('pending-budgets', budget.id);
        await notifyClients('sync-success', { type: 'budget', id: budget.id });
      }
    } catch (error) {
      console.error('[ServiceWorker] Sync failed for budget:', budget.id);
    }
  }
}

// Generic sync function
async function syncData(tag) {
  const [, type] = tag.split('-');
  const pendingData = await getPendingData(`pending-${type}`);
  
  if (pendingData.length > 0) {
    await notifyClients('sync-started', { type, count: pendingData.length });
  }
}

// Message event for client communication
self.addEventListener('message', event => {
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'QUEUE_SYNC') {
    queueOfflineData(event.data.payload);
  }
});

// Queue offline data
async function queueOfflineData(data) {
  const { type, payload, token } = data;
  const storeName = `pending-${type}`;
  
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  
  await store.add({
    data: payload,
    token,
    timestamp: Date.now(),
    status: 'pending'
  });
  
  // Register sync
  if ('sync' in self.registration) {
    await self.registration.sync.register(`sync-${type}`);
  }
}

// Get pending data from IndexedDB
async function getPendingData(storeName) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  return store.getAll();
}

// Remove pending data
async function removePendingData(storeName, id) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  await store.delete(id);
}

// Update pending status
async function updatePendingStatus(storeName, id, status) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  const record = await store.get(id);
  
  if (record) {
    record.status = status;
    record.lastAttempt = Date.now();
    await store.put(record);
  }
}

// Notify all clients
async function notifyClients(type, data) {
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({ type, data });
  });
}

// Push notification support
self.addEventListener('push', event => {
  const options = {
    body: event.data ? event.data.text() : 'Budget Alert',
    icon: '/images/icon-192x192.png',
    badge: '/images/badge-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'view',
        title: 'View',
        icon: '/images/view-icon.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/images/close-icon.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('Grocery Budget Alert', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
  event.notification.close();

  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow('/dashboard')
    );
  }
});

// Open IndexedDB
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('GroceryBudgetDB', 2);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = event => {
      const db = event.target.result;
      
      // Create object stores for offline data
      const stores = ['pending-items', 'pending-budgets', 'offline-cache'];
      
      stores.forEach(storeName => {
        if (!db.objectStoreNames.contains(storeName)) {
          const store = db.createObjectStore(storeName, { 
            keyPath: 'id', 
            autoIncrement: true 
          });
          
          // Add indexes
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
      });
    };
  });
}