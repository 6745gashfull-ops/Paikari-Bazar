export function buildAdminHeaders(token, extra = {}) {
  const headers = {
    'X-Requested-With': 'XMLHttpRequest',
    ...extra,
  };
  if (typeof token === 'string' && token.trim().length > 0) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}
