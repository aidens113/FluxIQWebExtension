/**
 * A fetch for the SDK's `panel-session` credential from Node, which has no cookie jar: it adds the session cookie and the
 * server's own origin (the panel's same-origin check) to every request.
 */
export function panelSessionFetch(origin: string, sessionCookie: string, base: typeof fetch = fetch): typeof fetch {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("cookie", sessionCookie);
    headers.set("origin", origin);
    return base(input, { ...init, headers });
  };
}
