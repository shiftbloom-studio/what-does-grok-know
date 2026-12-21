/** Most JSON the app takes in, whether loaded directly or unpacked from a ZIP. */
export const MAX_EXPORT_SIZE = 200 * 1024 * 1024; // 200 MB

/** Ceiling for everything unpacked while looking for the conversations file. */
const MAX_TOTAL_UNPACKED = 2 * MAX_EXPORT_SIZE;
const MAX_DIRECTORY_SIZE = 32 * 1024 * 1024;

const EOCD_SIZE = 22;
const ZIP64_LOCATOR_SIZE = 20;
const MAX_COMMENT_SIZE = 0xffff;

const MESSAGES = {
  broken:
    "This ZIP is damaged or was not downloaded completely. Download it from xAI again and drop the new file here.",
  missing:
    "There is no file with Grok conversations in this ZIP. Drop the archive from accounts.x.ai here the way you downloaded it.",
  tooLarge:
    "The conversations in this ZIP come to more than 200 MB once unpacked, and that is the limit here. An older, smaller export may still fit.",
  unsupported:
    "Your browser cannot open this kind of ZIP. Unzip it on your device and drop the JSON file with your conversations here.",
};

/** Carries a message that can be shown to the visitor as is. */
export class ZipExportError extends Error {
  readonly reason: keyof typeof MESSAGES;

  constructor(reason: keyof typeof MESSAGES) {
    super(MESSAGES[reason]);
    this.name = "ZipExportError";
    this.reason = reason;
  }
}

interface ZipEntry {
  name: string;
  encrypted: boolean;
  method: number;
  packedSize: number;
  size: number;
  headerOffset: number;
}

async function readRange(file: Blob, start: number, length: number): Promise<DataView> {
  if (start < 0 || length < 0 || start + length > file.size) throw new ZipExportError("broken");
  return new DataView(await file.slice(start, start + length).arrayBuffer());
}

/** Finds the central directory, the table of contents at the end of a ZIP. */
async function locateDirectory(file: Blob): Promise<{ offset: number; size: number }> {
  const tailSize = Math.min(file.size, EOCD_SIZE + MAX_COMMENT_SIZE + ZIP64_LOCATOR_SIZE);
  const tail = await readRange(file, file.size - tailSize, tailSize);

  for (let i = tailSize - EOCD_SIZE; i >= 0; i--) {
    if (tail.getUint32(i, true) !== 0x06054b50) continue;
    if (i + EOCD_SIZE + tail.getUint16(i + 20, true) > tailSize) continue;

    const locator = i - ZIP64_LOCATOR_SIZE;
    if (locator >= 0 && tail.getUint32(locator, true) === 0x07064b50) {
      const end = await readRange(file, Number(tail.getBigUint64(locator + 8, true)), 56);
      if (end.getUint32(0, true) !== 0x06064b50) throw new ZipExportError("broken");
      return {
        size: Number(end.getBigUint64(40, true)),
        offset: Number(end.getBigUint64(48, true)),
      };
    }
    return { size: tail.getUint32(i + 12, true), offset: tail.getUint32(i + 16, true) };
  }
  throw new ZipExportError("broken");
}

/** Archives over 4 GB keep their real sizes and offsets in an extra field. */
function applyZip64(entry: ZipEntry, dir: DataView, start: number, end: number) {
  for (let p = start; p + 4 <= end; ) {
    const length = dir.getUint16(p + 2, true);
    if (dir.getUint16(p, true) === 0x0001) {
      let value = p + 4;
      for (const key of ["size", "packedSize", "headerOffset"] as const) {
        if (entry[key] !== 0xffffffff) continue;
        entry[key] = Number(dir.getBigUint64(value, true));
        value += 8;
      }
      return;
    }
    p += 4 + length;
  }
}

async function listEntries(file: Blob): Promise<ZipEntry[]> {
  const { offset, size } = await locateDirectory(file);
  if (size > MAX_DIRECTORY_SIZE) throw new ZipExportError("unsupported");
  const dir = await readRange(file, offset, size);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];

  for (let p = 0; p < size; ) {
    if (dir.getUint32(p, true) !== 0x02014b50) throw new ZipExportError("broken");
    const nameEnd = p + 46 + dir.getUint16(p + 28, true);
    const extraEnd = nameEnd + dir.getUint16(p + 30, true);
    const entry: ZipEntry = {
      name: decoder.decode(new Uint8Array(dir.buffer, p + 46, nameEnd - p - 46)),
      encrypted: (dir.getUint16(p + 8, true) & 1) === 1,
      method: dir.getUint16(p + 10, true),
      packedSize: dir.getUint32(p + 20, true),
      size: dir.getUint32(p + 24, true),
      headerOffset: dir.getUint32(p + 42, true),
    };
    applyZip64(entry, dir, nameEnd, extraEnd);
    entries.push(entry);
    p = extraEnd + dir.getUint16(p + 32, true);
  }
  return entries;
}

/** JSON files in the order they are worth trying: xAI's own file name first, then by size. */
function findCandidates(entries: ZipEntry[]): ZipEntry[] {
  const looksLikeGrok = (e: ZipEntry) => Number(/grok[^/]*\.json$/i.test(e.name));
  return entries
    .filter((e) => /\.json$/i.test(e.name) && !/(^|\/)(__MACOSX\/|\._)/.test(e.name))
    .sort((a, b) => looksLikeGrok(b) - looksLikeGrok(a) || b.size - a.size);
}

function inflater() {
  try {
    return new DecompressionStream("deflate-raw");
  } catch {
    throw new ZipExportError("unsupported");
  }
}

/** Unpacks one entry as text. Returns null as soon as it turns out not to be a JSON object. */
async function unpackText(
  file: Blob,
  entry: ZipEntry,
  budget: { left: number },
): Promise<string | null> {
  const header = await readRange(file, entry.headerOffset, 30);
  if (header.getUint32(0, true) !== 0x04034b50) throw new ZipExportError("broken");
  const start = entry.headerOffset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  if (start + entry.packedSize > file.size) throw new ZipExportError("broken");

  const packed = file.slice(start, start + entry.packedSize).stream();
  const stream = entry.method === 0 ? packed : packed.pipeThrough(inflater());
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  let isObject = false;

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      // Count what really comes out: the sizes written in a ZIP can lie.
      size += value.byteLength;
      budget.left -= value.byteLength;
      if (size > MAX_EXPORT_SIZE || budget.left < 0) throw new ZipExportError("tooLarge");

      const chunk = decoder.decode(value, { stream: true });
      text += chunk;
      if (!isObject) {
        const first = chunk.trimStart()[0];
        if (first !== undefined && first !== "{") return null;
        isObject = first === "{";
      }
    }
  } finally {
    // Stops unpacking when leaving early; a stream that already failed rejects here too.
    reader.cancel().catch(() => {});
  }

  if (size !== entry.size) throw new ZipExportError("broken");
  return text + decoder.decode();
}

const CONVERSATIONS =
  /"conversations"\s*:\s*\[\s*(?:\]|\{\s*"(?:conversation|responses|share_link)"\s*:)/;

/**
 * Finds the conversations file in an xAI export and returns its text. Only the table of contents
 * and the JSON files are read, so pictures in the archive cost no memory.
 */
export async function readZipExport(file: Blob): Promise<string> {
  try {
    const budget = { left: MAX_TOTAL_UNPACKED };
    let skipped: ZipExportError | null = null;

    for (const entry of findCandidates(await listEntries(file))) {
      if (entry.size > MAX_EXPORT_SIZE) {
        skipped ??= new ZipExportError("tooLarge");
        continue;
      }
      if (entry.encrypted || (entry.method !== 0 && entry.method !== 8)) {
        skipped ??= new ZipExportError("unsupported");
        continue;
      }
      const text = await unpackText(file, entry, budget);
      if (text !== null && CONVERSATIONS.test(text)) return text;
    }
    throw skipped ?? new ZipExportError("missing");
  } catch (err) {
    if (err instanceof ZipExportError) throw err;
    // The file itself could not be read (moved, deleted, no permission).
    if (err instanceof DOMException) throw err;
    // Out-of-range offsets and invalid compressed data end up here.
    throw new ZipExportError("broken");
  }
}
