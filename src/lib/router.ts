/** Tiny History-API router with clean URLs (Cloudflare Pages serves index.html for unknown paths). */
export interface Ctx {
  params: string[];
  query: URLSearchParams;
  path: string;
  /** True when only the query string changed (e.g. a trim switch) — pages can skip loading states. */
  samePath: boolean;
}
type Handler = (ctx: Ctx) => void | Promise<void>;
const routes: [RegExp, Handler][] = [];
let notFound: Handler = () => {};
let afterRender: (path: string) => void = () => {};
let renderSeq = 0;
let lastPath = '';

export const route = (re: RegExp, h: Handler) => routes.push([re, h]);
export const setNotFound = (h: Handler) => (notFound = h);
export const setAfterRender = (f: (path: string) => void) => (afterRender = f);
/** Lets async pages bail out if the user navigated away while data was loading. */
export const currentSeq = () => renderSeq;

export const render = async () => {
  const seq = ++renderSeq;
  const { pathname, search } = location;
  const path = pathname.replace(/\/+$/, '') || '/';
  const query = new URLSearchParams(search);
  const samePath = path === lastPath;
  lastPath = path;
  for (const [re, h] of routes) {
    const m = path.match(re);
    if (m) {
      await h({ params: m.slice(1).map((x) => decodeURIComponent(x ?? '')), query, path, samePath });
      if (seq === renderSeq) afterRender(path);
      return;
    }
  }
  await notFound({ params: [], query, path, samePath });
  if (seq === renderSeq) afterRender(path);
};

export const navigate = (to: string, replace = false) => {
  const url = new URL(to, location.origin);
  const same = url.pathname === location.pathname && url.search === location.search;
  if (replace || same) history.replaceState(null, '', url.pathname + url.search + url.hash);
  else history.pushState(null, '', url.pathname + url.search + url.hash);
  if (!same || replace) {
    if (!replace) window.scrollTo(0, 0);
    void render();
  }
};

export const startRouter = () => {
  addEventListener('popstate', () => void render());
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest('a');
    if (!a || a.target || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:')) return;
    const url = new URL(href, location.href);
    if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
    e.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });
  void render();
};
