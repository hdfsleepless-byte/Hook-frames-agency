export type AppRoute = 'home' | 'our-works' | 'collections';

export function parseRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/our-works') {
    return 'our-works';
  }
  if (normalized === '/collections') {
    return 'collections';
  }
  return 'home';
}

export function getRoutePath(route: AppRoute): string {
  if (route === 'our-works') return '/our-works';
  if (route === 'collections') return '/collections';
  return '/';
}
