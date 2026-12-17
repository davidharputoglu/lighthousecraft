/**
 * Small ZIP extractor with no external dependency (stored and deflate entries only).
 * Used for the official Bedrock Dedicated Server archive.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

export type ExtractOptions = {
  /** Return true to skip a file (relative path inside the archive). */
  skip?: (name: string) => boolean;
};

export function extractZip(zipPath: string, destDir: string, options: ExtractOptions = {}): string[] {
  const data = fs.readFileSync(zipPath);
  let eocd = -1;
  const minPos = Math.max(0, data.length - 65557);
  for (let i = data.length - 22; i >= minPos; i--) {
    if (data.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Archive ZIP invalide.");

  const totalEntries = data.readUInt16LE(eocd + 10);
  const centralOffset = data.readUInt32LE(eocd + 16);
  const root = path.resolve(destDir);
  const extracted: string[] = [];
  let offset = centralOffset;

  for (let index = 0; index < totalEntries; index++) {
    if (offset + 46 > data.length || data.readUInt32LE(offset) !== CENTRAL_SIGNATURE) {
      throw new Error("Archive ZIP illisible.");
    }
    const method = data.readUInt16LE(offset + 10);
    const compressedSize = data.readUInt32LE(offset + 20);
    const nameLength = data.readUInt16LE(offset + 28);
    const extraLength = data.readUInt16LE(offset + 30);
    const commentLength = data.readUInt16LE(offset + 32);
    const localOffset = data.readUInt32LE(offset + 42);
    const name = data.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    offset += 46 + nameLength + extraLength + commentLength;

    if (!name || name.endsWith("/") || name.endsWith("\\")) continue;
    const normalized = name.replace(/\\/g, "/");
    if (normalized.startsWith("/") || normalized.split("/").includes("..")) continue;
    if (options.skip?.(normalized)) continue;

    if (localOffset + 30 > data.length || data.readUInt32LE(localOffset) !== LOCAL_SIGNATURE) {
      throw new Error("Archive ZIP illisible.");
    }
    const localNameLength = data.readUInt16LE(localOffset + 26);
    const localExtraLength = data.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    if (start + compressedSize > data.length) throw new Error("Archive ZIP incomplète.");
    const compressed = data.subarray(start, start + compressedSize);

    let content: Buffer;
    if (method === 0) content = Buffer.from(compressed);
    else if (method === 8) content = zlib.inflateRawSync(compressed);
    else throw new Error(`Compression ZIP non prise en charge (méthode ${method}).`);

    const target = path.resolve(root, normalized);
    if (target !== root && !target.startsWith(root + path.sep)) continue;
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
    extracted.push(normalized);
  }
  return extracted;
}
