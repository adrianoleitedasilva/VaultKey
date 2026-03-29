const API_BASE = 'http://localhost:3000/api';

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  handleMessage(message).then(sendResponse).catch((err) => {
    sendResponse({ error: err.message });
  });
  return true;
});

async function handleMessage({ type, payload }) {
  switch (type) {
    case 'LOGIN':
      return apiPost('/auth/login', payload);
    case 'REGISTER':
      return apiPost('/auth/register', payload);
    case 'LIST_CREDENTIALS':
      return apiGet('/credentials', payload.token);
    case 'CREATE_CREDENTIAL':
      return apiPost('/credentials', payload.data, payload.token);
    case 'UPDATE_CREDENTIAL':
      return apiPut(`/credentials/${payload.id}`, payload.data, payload.token);
    case 'DELETE_CREDENTIAL':
      return apiDelete(`/credentials/${payload.id}`, payload.token);
    case 'EXPORT_CREDENTIALS':
      return apiGet('/credentials/export', payload.token);
    case 'IMPORT_CREDENTIALS':
      return apiPost('/credentials/import', payload.items, payload.token);
    default:
      throw new Error(`Unknown message type: ${type}`);
  }
}

async function apiGet(path, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function apiPost(path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiPut(path, body, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function apiDelete(path, token) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.status === 204 ? { success: true } : res.json();
}
