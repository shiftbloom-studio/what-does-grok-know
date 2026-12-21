// @vitest-environment node
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MAX_EXPORT_SIZE, readZipExport } from "@/lib/upload/read-zip-export";

interface TestFile {
  name: string;
  data: string | Uint8Array;
  store?: boolean;
  encrypted?: boolean;
  /** Size written into the ZIP instead of the real one. */
  claimedSize?: number;
}

function zip(files: TestFile[]): Blob {
  const parts: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;

  for (const f of files) {
    const name = Buffer.from(f.name);
    const raw = Buffer.from(f.data as Uint8Array);
    const packed = f.store ? raw : deflateRawSync(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(f.encrypted ? 1 : 0, 8);
    central.writeUInt16LE(f.store ? 0 : 8, 10);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(f.claimedSize ?? raw.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);

    parts.push(local, name, packed);
    directory.push(central, name);
    offset += local.length + name.length + packed.length;
  }

  const dir = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return new Blob([Buffer.concat([...parts, dir, end])]);
}

const chats = JSON.stringify({ conversations: [{ conversation: { title: "Grüße 🌱" } }] });

describe("readZipExport", () => {
  it.each([true, false])(
    "finds the conversations among other files (stored: %s)",
    async (store) => {
      const file = zip([
        { name: "export/billing.json", data: JSON.stringify({ filler: "x".repeat(5000) }) },
        { name: "export/list.json", data: `[${"1,".repeat(5000)}1]` },
        { name: "export/picture.png", data: new Uint8Array(9000) },
        { name: "__MACOSX/export/._chats.json", data: chats },
        { name: "export/chats.json", data: chats, store },
      ]);
      expect(await readZipExport(file)).toBe(chats);
    },
  );

  it("prefers xAI's own file over a larger look-alike", async () => {
    const lookalike = JSON.stringify({ conversations: [], filler: "x".repeat(5000) });
    const file = zip([
      { name: "assets/old-copy.json", data: lookalike },
      { name: "export/prod-grok-backend.json", data: chats },
    ]);
    expect(await readZipExport(file)).toBe(chats);
  });

  it("says so when no conversations are inside", async () => {
    const file = zip([{ name: "billing.json", data: '{"invoices":[]}' }]);
    await expect(readZipExport(file)).rejects.toMatchObject({ reason: "missing" });
  });

  it("reports damaged archives", async () => {
    const whole = zip([{ name: "grok.json", data: chats }]);
    const bytes = new Uint8Array(await whole.arrayBuffer());
    const garbled = bytes.slice().fill(0xff, 30 + "grok.json".length, 60);

    for (const file of [
      new Blob([]),
      new Blob(["not a zip"]),
      whole.slice(0, whole.size - 30),
      whole.slice(20),
      new Blob([garbled]),
    ]) {
      await expect(readZipExport(file)).rejects.toMatchObject({ reason: "broken" });
    }
  });

  it("points to unpacking by hand for encrypted archives", async () => {
    const file = zip([{ name: "grok.json", data: chats, encrypted: true }]);
    await expect(readZipExport(file)).rejects.toMatchObject({ reason: "unsupported" });
  });

  it("refuses a file that unpacks past the limit, whatever size it claims", async () => {
    const bomb = new Uint8Array(MAX_EXPORT_SIZE + 1).fill(0x20);
    for (const claimedSize of [undefined, 100]) {
      const file = zip([{ name: "grok.json", data: bomb, claimedSize }]);
      expect(file.size).toBeLessThan(1024 * 1024);
      await expect(readZipExport(file)).rejects.toMatchObject({ reason: "tooLarge" });
    }
  }, 30_000);
});
