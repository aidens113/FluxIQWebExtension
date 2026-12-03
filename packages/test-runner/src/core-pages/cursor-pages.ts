/**
 * Every page of a cursor-paged Core read. `read` makes one call with the cursor to continue from (`null` for the
 * first) and returns the call's payload; `pageOf` picks the page record out of it (the record that holds `hasMore`
 * and `nextCursor`). The read ends when Core reports no more, or when the cursor did not advance (a loop); never at
 * a count of pages.
 */
export async function readCursorPages(read: (cursor: string | null) => Promise<unknown>, pageOf: (payload: unknown) => Record<string, unknown> | undefined): Promise<Record<string, unknown>[]> {
  const pages: Record<string, unknown>[] = [];
  let cursor: string | null = null;
  for (;;) {
    const page = pageOf(await read(cursor));
    if (!page) return pages;
    pages.push(page);
    const next = typeof page.nextCursor === "string" && page.nextCursor ? page.nextCursor : null;
    if (page.hasMore === false || next === null || next === cursor) return pages;
    cursor = next;
  }
}
