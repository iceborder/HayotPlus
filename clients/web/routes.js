export const guideRoutes = ['/air/sources', '/account/accessibility', '/help'];
export const routes = ['/', '/air', '/alerts', '/doctors', '/appointments', '/account', '/sos', ...guideRoutes];
const tabs = { '/alerts': 'alerts', '/doctors': 'doctors', '/appointments': 'appointments' };

export function cleanPath(path) {
  return path.replace(/\/+$/, '') || '/';
}

export function pageHref(page) {
  return tabs[page] ? '/account?tab=' + tabs[page] : page;
}

export function pageFromUrl(url) {
  const path = cleanPath(url.pathname);
  if (path === '/account') {
    const tab = new URLSearchParams(url.search).get('tab');
    return Object.keys(tabs).find(key => tabs[key] === tab) || path;
  }
  return path;
}
