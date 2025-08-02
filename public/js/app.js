// Main application JavaScript

// Check authentication status
function checkAuth() {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  
  if (!token || !user) {
    // Redirect to login if not authenticated
    if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
      window.location.href = '/login';
    }
    return false;
  }
  
  return true;
}

// Logout function
async function logout() {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('token')
      }
    });
  } catch (error) {
    console.error('Logout error:', error);
  }
  
  // Clear local storage
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  
  // Redirect to login
  window.location.href = '/login';
}

// Format currency
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP'
  }).format(amount);
}

// Format date
function formatDate(date) {
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

// Show toast notification
function showToast(message, type = 'info') {
  const toastHtml = `
    <div class="toast align-items-center border-0 shadow-lg" role="alert">
      <div class="d-flex">
        <div class="toast-body">
          ${getToastIcon(type)}
          <span class="ms-2">${message}</span>
        </div>
        <button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    </div>
  `;
  
  const toastContainer = document.getElementById('toastContainer') || createToastContainer();
  toastContainer.insertAdjacentHTML('beforeend', toastHtml);
  
  const toastElement = toastContainer.lastElementChild;
  toastElement.classList.add(`toast-${type}`);
  
  const toast = new bootstrap.Toast(toastElement, {
    autohide: true,
    delay: 5000
  });
  toast.show();
}

function getToastIcon(type) {
  const icons = {
    success: '<i class="bi bi-check-circle-fill text-success"></i>',
    error: '<i class="bi bi-x-circle-fill text-danger"></i>',
    warning: '<i class="bi bi-exclamation-triangle-fill text-warning"></i>',
    info: '<i class="bi bi-info-circle-fill text-info"></i>'
  };
  return icons[type] || icons.info;
}

function createToastContainer() {
  const container = document.createElement('div');
  container.id = 'toastContainer';
  container.className = 'toast-container position-fixed bottom-0 end-0 p-3';
  document.body.appendChild(container);
  return container;
}

// API helper function
async function apiCall(url, options = {}) {
  const token = localStorage.getItem('token');
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    }
  };
  
  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers
    }
  };
  
  try {
    const response = await fetch(url, mergedOptions);
    const data = await response.json();
    
    if (response.status === 401) {
      // Unauthorized - redirect to login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return;
    }
    
    return data;
  } catch (error) {
    console.error('API call error:', error);
    throw error;
  }
}

// Service Worker Registration for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then(registration => {
        console.log('ServiceWorker registered:', registration);
        
        // Check for updates periodically
        setInterval(() => {
          registration.update();
        }, 60000); // Check every minute
        
        // Handle updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New content is available
              showToast('New version available! Refresh to update.', 'info');
            }
          });
        });
      })
      .catch(error => {
        console.log('ServiceWorker registration failed:', error);
      });
  });
  
  // Handle service worker messages
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data.type === 'sync-status') {
      updateSyncStatus(event.data.status);
    }
  });
}

// Install PWA prompt
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  
  // Show install button
  const installButton = document.getElementById('installButton');
  if (installButton) {
    installButton.style.display = 'block';
    installButton.addEventListener('click', () => {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
          console.log('User accepted the install prompt');
        }
        deferredPrompt = null;
      });
    });
  }
});

// Update sync status in UI
function updateSyncStatus(status) {
  const syncIndicator = document.getElementById('syncIndicator');
  if (!syncIndicator) return;
  
  if (status.inProgress) {
    syncIndicator.innerHTML = '<i class="bi bi-arrow-repeat sync-icon"></i> Syncing';
    syncIndicator.parentElement.classList.remove('text-success', 'text-warning');
    syncIndicator.parentElement.classList.add('text-primary');
  } else if (status.pending > 0) {
    syncIndicator.innerHTML = `<i class="bi bi-cloud-arrow-up"></i> ${status.pending} pending`;
    syncIndicator.parentElement.classList.remove('text-success', 'text-primary');
    syncIndicator.parentElement.classList.add('text-warning');
  } else {
    syncIndicator.innerHTML = '<i class="bi bi-cloud-check-fill"></i> Synced';
    syncIndicator.parentElement.classList.remove('text-warning', 'text-primary');
    syncIndicator.parentElement.classList.add('text-success');
  }
}

// Handle smooth scrolling for anchor links
document.addEventListener('click', (e) => {
  if (e.target.tagName === 'A' && e.target.getAttribute('href').startsWith('#')) {
    e.preventDefault();
    const target = document.querySelector(e.target.getAttribute('href'));
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
});

// Add loading state to buttons
function setButtonLoading(button, loading = true) {
  if (loading) {
    button.disabled = true;
    button.dataset.originalText = button.innerHTML;
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Loading...';
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.originalText || button.innerHTML;
  }
}

// Update offline indicator
function updateOfflineIndicator() {
  const indicator = document.getElementById('offlineIndicator');
  if (!indicator) return;
  
  if (!navigator.onLine) {
    indicator.classList.remove('d-none');
  } else {
    indicator.classList.add('d-none');
  }
}

// Monitor connection status
window.addEventListener('online', () => {
  updateOfflineIndicator();
  showToast('Back online!', 'success');
  // Trigger sync
  if (window.syncManager) {
    window.syncManager.syncAll();
  }
});

window.addEventListener('offline', () => {
  updateOfflineIndicator();
  showToast('You are offline. Changes will sync when reconnected.', 'warning');
});

// Initialize offline-first data management
async function initOfflineData() {
  // Load scripts if not already loaded
  if (!window.groceryDB) {
    await loadScript('/js/db.js');
  }
  if (!window.syncManager) {
    await loadScript('/js/sync.js');
  }
  
  // Initialize sync manager
  if (window.syncManager) {
    // Listen for sync events
    window.syncManager.on('sync-complete', (status) => {
      updateSyncStatus(status);
    });
    
    window.syncManager.on('item-queued', (data) => {
      showToast('Item queued for sync', 'info');
    });
  }
}

// Load script dynamically
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  // Check authentication for protected pages
  const publicPages = ['/login', '/register', '/', '/about'];
  if (!publicPages.includes(window.location.pathname)) {
    checkAuth();
  }
  
  // Add active class to current nav item
  const currentPath = window.location.pathname;
  document.querySelectorAll('.navbar-nav .nav-link').forEach(link => {
    if (link.getAttribute('href') === currentPath) {
      link.classList.add('active');
    }
  });
  
  // Initialize tooltips
  const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
  tooltipTriggerList.map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
  
  // Initialize popovers
  const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'));
  popoverTriggerList.map(popoverTriggerEl => new bootstrap.Popover(popoverTriggerEl));
  
  // Initialize offline functionality
  initOfflineData();
  
  // Update offline indicator
  updateOfflineIndicator();
  
  // Add sync button to navbar if authenticated
  if (localStorage.getItem('token')) {
    addSyncButton();
  }
});

// Add sync button to navbar
function addSyncButton() {
  // Sync button is now in the Pug template
  updateSyncStatus({ inProgress: false, pending: 0 });
}

// Manual sync trigger
async function manualSync() {
  if (!window.syncManager) {
    showToast('Sync manager not available', 'error');
    return;
  }
  
  const button = document.getElementById('syncButton');
  const originalContent = button.innerHTML;
  
  button.disabled = true;
  button.innerHTML = '<i class="bi bi-arrow-repeat spin"></i> Syncing...';
  
  try {
    await window.syncManager.syncAll();
  } catch (error) {
    showToast('Sync failed', 'error');
  } finally {
    button.disabled = false;
    button.innerHTML = originalContent;
  }
}