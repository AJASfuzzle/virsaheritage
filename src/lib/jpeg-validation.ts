const FRAME_MARKERS = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7,
  0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function readUint16(bytes: Uint8Array, offset: number): number | null {
  const high = bytes[offset];
  const low = bytes[offset + 1];
  return high === undefined || low === undefined ? null : (high << 8) | low;
}

/** Validate JPEG marker structure, frame dimensions, scan data, and final EOI. */
export function isJpegPayload(bytes: Uint8Array): boolean {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;

  let offset = 2;
  let hasFrame = false;
  let hasScan = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return false;
    while (bytes[offset] === 0xff) offset++;

    const marker = bytes[offset];
    if (marker === undefined) return false;
    offset++;

    if (marker === 0xd9) return hasFrame && hasScan && offset === bytes.length;
    if (marker === 0xd8 || marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7)) return false;
    if (marker === 0x01) continue;

    const segmentLength = readUint16(bytes, offset);
    if (segmentLength === null || segmentLength < 2 || offset + segmentLength > bytes.length) return false;

    if (FRAME_MARKERS.has(marker)) {
      const height = readUint16(bytes, offset + 3);
      const width = readUint16(bytes, offset + 5);
      if (segmentLength < 8 || height === null || width === null || height === 0 || width === 0) return false;
      hasFrame = true;
    }

    const isScan = marker === 0xda;
    if (isScan && (!hasFrame || segmentLength < 6)) return false;
    offset += segmentLength;
    if (!isScan) continue;

    hasScan = true;
    let hasEntropyData = false;
    let foundNextMarker = false;
    while (offset < bytes.length) {
      if (bytes[offset] !== 0xff) {
        hasEntropyData = true;
        offset++;
        continue;
      }

      const markerStart = offset;
      while (bytes[offset] === 0xff) offset++;
      const scanMarker = bytes[offset];
      if (scanMarker === undefined) return false;
      if (scanMarker === 0x00 || (scanMarker >= 0xd0 && scanMarker <= 0xd7)) {
        hasEntropyData = true;
        offset++;
        continue;
      }
      if (!hasEntropyData) return false;
      if (scanMarker === 0xd9) return offset + 1 === bytes.length;

      offset = markerStart;
      foundNextMarker = true;
      break;
    }
    if (!foundNextMarker) return false;
  }

  return false;
}