function normalizePathname(pathname: string): string {
  if (pathname.length <= 1) return pathname || "/";
  const trimmed = pathname.replace(/\/+$/u, "");
  return trimmed === "" ? "/" : trimmed;
}

function normalizedQuery(searchParams: URLSearchParams): string {
  const sorted = Array.from(searchParams.entries()).sort(([ak, av], [bk, bv]) => {
    if (ak !== bk) return ak < bk ? -1 : 1;
    if (av !== bv) return av < bv ? -1 : 1;
    return 0;
  });
  return new URLSearchParams(sorted).toString();
}

/** Normalizes an http(s) URL by origin, trailing-slash-insensitive pathname, sorted query params, and optional SPA route hash. */
export function normalizeAddressKey(url: URL, options?: { keepRouteFragment?: boolean }): string {
  const query = normalizedQuery(url.searchParams);
  const routeFragment = options?.keepRouteFragment && (url.hash.startsWith("#/") || url.hash.startsWith("#!/")) ? url.hash : "";
  return `${url.origin}${normalizePathname(url.pathname)}${query === "" ? "" : `?${query}`}${routeFragment}`;
}
