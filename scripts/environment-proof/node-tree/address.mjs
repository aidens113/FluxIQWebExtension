// An address as a reader needs it: relative on the page's own site, and past 120
// characters without its parameters, as today's lean view writes one. The whole
// address is the hidden `href`.

const LONGEST = 120;
const CUT = 100;

/** @returns {{ link?: string, href?: string }} */
export function addressAttributes(element, pageUrl) {
  const written = element.attributes.href?.trim();
  if (!written || !["a", "area"].includes(element.tag)) return {};
  if (/^(?:javascript|data|blob):/iu.test(written)) return {};
  if (!URL.canParse(written, pageUrl)) return { link: written };
  const url = new URL(written, pageUrl);
  return { link: displayAddress(written, url, new URL(pageUrl)), href: url.href };
}

function displayAddress(written, url, page) {
  if (url.origin === "null") return url.href.length <= LONGEST ? url.href : `${url.href.slice(0, CUT)}…`;
  const place = `${url.origin === page.origin ? "" : url.origin}${url.pathname}`;
  const whole = written.startsWith("#") ? written : `${place}${url.search}${url.hash}`;
  if (whole.length <= LONGEST) return whole;
  return `${place.length > LONGEST ? `${place.slice(0, CUT)}…` : place}${url.search || url.hash ? " [parameters left out]" : ""}`;
}
