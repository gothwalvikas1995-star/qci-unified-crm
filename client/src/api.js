// api.js — thin fetch wrapper for the QCI CRM API
const BASE = '/api';
let token = localStorage.getItem('qci_token') || null;

export function setToken(t) { token = t; if (t) localStorage.setItem('qci_token', t); else localStorage.removeItem('qci_token'); }
export function getToken() { return token; }

async function req(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) { setToken(null); window.location.reload(); throw new Error('Unauthorized'); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
  return res.json();
}

export const api = {
  login: (email, password) => req('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => req('/me'),
  boards: () => req('/boards'),
  users: () => req('/users'),
  metrics: (board) => req('/metrics' + (board && board !== 'all' ? `?board=${board}` : '')),
  activities: () => req('/activities'),
  list: (entity, params = {}) => {
    const q = new URLSearchParams(params).toString();
    return req(`/${entity}${q ? '?' + q : ''}`);
  },
  get: (entity, id) => req(`/${entity}/${id}`),
  create: (entity, body) => req(`/${entity}`, { method: 'POST', body }),
  update: (entity, id, body) => req(`/${entity}/${id}`, { method: 'PATCH', body }),
  remove: (entity, id) => req(`/${entity}/${id}`, { method: 'DELETE' }),
};
