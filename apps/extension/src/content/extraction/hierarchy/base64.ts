/** One bounded transport part only; no spread can overflow a call stack for a large configured part. */
export function hierarchyBytesBase64(bytes: Uint8Array): string {
  const pieces: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 1_024) pieces.push(String.fromCharCode(...bytes.subarray(offset, offset + 1_024)));
  return btoa(pieces.join(""));
}
