const BASE = '/api/auth';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
  } catch {
    const error = new Error('network');
    error.code = 'network';
    throw error;
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const error = new Error(data.error || 'requestFailed');
    error.code = data.error || 'requestFailed';
    error.status = response.status;
    throw error;
  }

  return data;
}

export function register(name, email, password) {
  return request('/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function login(email, password) {
  return request('/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function requestPasswordReset(email) {
  return request('/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function validateResetToken(token) {
  return request(`/reset-password/${encodeURIComponent(token)}`, { method: 'GET' });
}

export function resetPassword(token, password) {
  return request('/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export function getProfile(sessionToken) {
  return request('/profile', {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
}

export function updateProfile(sessionToken, data) {
  return request('/profile', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${sessionToken}` },
    body: JSON.stringify(data),
  });
}