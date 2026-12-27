async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'requestFailed');
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function createOrder(payload) {
  const response = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseResponse(response);
}

export async function getOrders(token) {
  const response = await fetch('/api/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}

export async function updateOrderStatus(token, id, status) {
  const response = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  return parseResponse(response);
}

export async function getMyOrders(token) {
  const response = await fetch('/api/orders/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}

export async function getMyBookings(token) {
  const response = await fetch('/api/bookings/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseResponse(response);
}