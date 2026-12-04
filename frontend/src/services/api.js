
const BASE = 'http://localhost:5000/api';

export async function api(path, options = {}) {
  const token = localStorage.getItem('token');

  const requestBody = options.body;

  const body =
    requestBody && typeof requestBody !== 'string'
      ? JSON.stringify(requestBody)
      : requestBody;

  const res = await fetch(BASE + path, {
    ...options,
    body,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401) {
    localStorage.removeItem('token');
    window.location.href = '/login';
  }

  if (!res.ok) {
    throw new Error(data.message || 'Request failed');
  }

  return data;
}
