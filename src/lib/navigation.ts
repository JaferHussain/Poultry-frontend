// Client-side routing with the same API the components used from `next/navigation`:
// useRouter() (push / replace / refresh / back / forward / prefetch), usePathname() and useSearchParams().
// refresh() re-runs the page data request for the current URL (what Next's router.refresh() did for server data).
import { useMemo, useSyncExternalStore } from "react";

export type RouterLocation = { pathname: string; search: string; version: number };
type NavigateOptions = { scroll?: boolean };

class RouterStore {
  private listeners = new Set<() => void>();
  private snapshot: RouterLocation = { ...RouterStore.read(), version: 0 };

  constructor() {
    window.addEventListener("popstate", () => this.update(false));
  }

  private static read() {
    return { pathname: window.location.pathname, search: window.location.search };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  private update(bumpVersion: boolean) {
    this.snapshot = { ...RouterStore.read(), version: this.snapshot.version + (bumpVersion ? 1 : 0) };
    this.listeners.forEach(listener => listener());
  }

  navigate(href: string, replace: boolean, options?: NavigateOptions) {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) {
      if (replace) window.location.replace(url.href);
      else window.location.assign(url.href);
      return;
    }
    const target = url.pathname + url.search + url.hash;
    if (replace) window.history.replaceState(window.history.state, "", target);
    else window.history.pushState(window.history.state, "", target);
    this.update(false);
    if (options?.scroll !== false && !url.hash) window.scrollTo(0, 0);
  }

  refresh() {
    this.update(true);
  }
}

export const routerStore = new RouterStore();

export const router = {
  push: (href: string, options?: NavigateOptions) => routerStore.navigate(href, false, options),
  replace: (href: string, options?: NavigateOptions) => routerStore.navigate(href, true, options),
  refresh: () => routerStore.refresh(),
  back: () => window.history.back(),
  forward: () => window.history.forward(),
  prefetch: (_href: string) => undefined
};

export type AppRouter = typeof router;

export function useLocation(): RouterLocation {
  return useSyncExternalStore(routerStore.subscribe, routerStore.getSnapshot);
}

export function useRouter(): AppRouter {
  return router;
}

export function usePathname(): string {
  return useLocation().pathname;
}

export function useSearchParams(): URLSearchParams {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}
