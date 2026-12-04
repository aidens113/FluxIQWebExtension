/** One request for a page of an offset-paged list. */
export type OffsetPageRequest = Readonly<{ limit: number; offset: number }>;

/** Core clamps a list page to its own size; asking for more reads no faster, and every read continues to the end. */
const OFFSET_PAGE = 100;

/**
 * Every entry of an offset-paged Core list (`list-flow-subflows`, `list-flow-runs`, `list-flow-adaptations`), a page
 * at a time. Core answers `{ [listKey]: [...], page: { total, limit, offset } }` (the entries may sit in the page
 * record instead); the read ends when the entries read reach `total`, when a page is empty, or, with no `total`, when
 * a page is short. Never at a count of pages.
 */
export async function readOffsetPages(listKey: string, read: (request: OffsetPageRequest) => Promise<unknown>): Promise<unknown[]> {
  const entries: unknown[] = [];
  for (let offset = 0; ; ) {
    const payload = await read({ limit: OFFSET_PAGE, offset });
    const body = isRecord(payload) ? payload : {};
    const page = isRecord(body.page) ? body.page : undefined;
    const listed = Array.isArray(body[listKey]) ? body[listKey] as unknown[] : Array.isArray(page?.[listKey]) ? page[listKey] as unknown[] : [];
    entries.push(...listed);
    offset += listed.length;
    const total = typeof page?.total === "number" ? page.total : typeof body.total === "number" ? body.total : undefined;
    if (listed.length === 0 || (total !== undefined ? offset >= total : listed.length < OFFSET_PAGE)) return entries;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
