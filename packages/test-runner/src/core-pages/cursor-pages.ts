/**
 * Every page of a cursor-paged Core read. `read` makes one call with the cursor to continue from (`null` for the
 * first) and returns the call's payload; `pageOf` picks the page record out of it (the record that holds `hasMore`
 * and `nextCursor`). The read ends when Core reports no more, and never at a count of pages. A cursor Core already
 * gave in this read (the same one again, or a cycle of any length) is a list that loops, and is thrown as one
 * (t1131 finding 22), not read for ever and not mistaken for the end.
 */
export async function readCursorPages(read: (cursor: string | null) => Promise<unknown>, pageOf: (payload: unknown) => Record<string, unknown> | undefined): Promise<Record<string, unknown>[]> {
  const pages: Record<string, unknown>[] = [];
  let cursor: string | null = null;
  const given = new Set<string>();
  for (;;) {
    const page = pageOf(await read(cursor));
    if (!page) return pages;
    pages.push(page);
    const next = typeof page.nextCursor === "string" && page.nextCursor ? page.nextCursor : null;
    if (page.hasMore === false || next === null) return pages;
    if (given.has(next)) throw new Error("Core's list does not end: it gave a cursor it had already given in this read, so the list loops.");
    given.add(next);
    cursor = next;
  }
}
