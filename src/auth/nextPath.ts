// Only paths inside the site: "//host" and "/\host" are read by browsers as another origin. The login page itself is
// no destination: a signed-in user sent there is sent on to next again, reloading it forever.
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!/^\/(?![/\\])/.test(value) || /[\\\u0000-\u001f]/.test(value)) {
    return "/";
  }
  return isLogInPage(value) ? "/" : value;
}

// Any spelling that lands on /ingresar: with a query or hash, a trailing slash or percent-encoded letters.
function isLogInPage(path: string) {
  const { pathname } = new URL(path, "http://site");
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    // A malformed escape is no route of ours.
  }
  return decoded.replace(/\/+$/, "") === "/ingresar";
}
