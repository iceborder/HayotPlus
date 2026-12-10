export const staticDemo = import.meta.env.VITE_HAYOTPLUS_STATIC_DEMO === '1';

export async function sessionApi(path, method = 'GET', body, headers = {}) {
  if (staticDemo && path.startsWith('/api/')) throw new Error('static-demo');
  if (method !== 'GET') {
    const csrf = document.cookie.split('; ').find(cookie => cookie.startsWith('csrftoken='));
    if (csrf) headers['X-CSRFToken'] = csrf.slice('csrftoken='.length);
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(path, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw Object.assign(new Error(String(response.status)), { code: problem?.errors });
  }
  return response.status === 204 ? null : response.json();
}
