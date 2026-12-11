export const guideRoutes = ['/air/sources', '/accessibility', '/help'];
export const authRoutes = ['/login', '/register'];
export const routes = ['/', '/air', '/alerts', '/today', '/geomagnetic', '/sos', ...guideRoutes, ...authRoutes];

export function cleanPath(path) {
  return path.replace(/\/+$/, '') || '/';
}

export function pageFromUrl(url) {
  const path = cleanPath(url.pathname);
  if (path === '/account/accessibility') return '/accessibility';
  if (path === '/account' && new URLSearchParams(url.search).get('tab') === 'alerts') return '/alerts';
  if (['/account', '/doctors', '/appointments'].includes(path)) return '/today';
  return path;
}
