// API utility for consistent fetch configuration
window.apiCall = async function(url, options = {}) {
  const defaultOptions = {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  };

  // Add authorization header if token exists
  const token = localStorage.getItem('token');
  if (token && !url.includes('/auth/login') && !url.includes('/auth/register')) {
    defaultOptions.headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, { ...defaultOptions, ...options });
    
    // If unauthorized, redirect to login
    if (response.status === 401 && !url.includes('/auth/')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
      return;
    }
    
    return response;
  } catch (error) {
    console.error('API call error:', error);
    throw error;
  }
};

// Override global fetch to always include credentials
const originalFetch = window.fetch;
window.fetch = function(url, options = {}) {
  // Only modify requests to our API
  if (url.startsWith('/api/')) {
    options.credentials = 'include';
    
    // Add authorization header if token exists
    const token = localStorage.getItem('token');
    if (token && !url.includes('/auth/login') && !url.includes('/auth/register')) {
      options.headers = {
        ...options.headers,
        'Authorization': `Bearer ${token}`
      };
    }
  }
  
  return originalFetch(url, options);
};