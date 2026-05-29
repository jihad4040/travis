/**
 * processScormZip — extracts a SCORM/ZIP package and stores each file using
 * the active storage provider.
 *
 * `source` can be:
 *   - An absolute/relative disk path  → file is read directly (fast, local)
 *   - A URL (http/https)              → file is downloaded first (backward
 *                                       compatible with legacy Cloudinary data)
 */

import fs from "fs";
import path from "path";
import axios from "axios";
import AdmZip from "adm-zip";
import { storageProvider } from "../storage/index";
import type { StorageCategory } from "../storage/storage.interface";
import { Readable } from "stream";

// ── helpers ───────────────────────────────────────────────────────────────────

const VIDEO_EXTS = new Set(["mp4","webm","ogg","mov","flv","avi","mkv","mpeg"]);
const AUDIO_EXTS = new Set(["mp3","wav","ogg","m4a","aac","wma"]);
const IMAGE_EXTS = new Set(["jpg","jpeg","png","gif","webp","svg","ico"]);

const IGNORED = ["__MACOSX", ".DS_Store", "Thumbs.db", "desktop.ini"];

const getExt = (filename: string) =>
  (filename.split(".").pop() ?? "").toLowerCase();

const isIgnored = (entryName: string) =>
  IGNORED.some((p) => entryName.includes(p)) ||
  entryName.split(/[\/\\]/).some((part) => part.startsWith("."));

const detectCategory = (ext: string): { category: StorageCategory; mime: string } => {
  if (VIDEO_EXTS.has(ext)) return { category: "videos",    mime: "video/mp4" };
  if (AUDIO_EXTS.has(ext)) return { category: "audio",     mime: "audio/mpeg" };
  if (IMAGE_EXTS.has(ext)) return { category: "images",    mime: "image/png" };
  if (ext === "pdf")        return { category: "documents", mime: "application/pdf" };
  if (ext === "html" || ext === "htm") return { category: "documents", mime: "text/html" };
  return { category: "documents", mime: "application/octet-stream" };
};

const labelType = (ext: string): string => {
  if (VIDEO_EXTS.has(ext)) return "video";
  if (AUDIO_EXTS.has(ext)) return "audio";
  if (IMAGE_EXTS.has(ext)) return "image";
  if (ext === "pdf")        return "pdf";
  if (ext === "html" || ext === "htm") return "html";
  return "other";
};

/** Fetch a ZIP from a URL into a Buffer. */
const fetchZip = async (url: string): Promise<Buffer> => {
  const res = await axios.get<ArrayBuffer>(url, { responseType: "arraybuffer" });
  return Buffer.from(res.data);
};

/** Read a ZIP from the local filesystem. */
const readZipFromDisk = (filePath: string): Buffer =>
  fs.readFileSync(path.resolve(filePath));

// ── main export ───────────────────────────────────────────────────────────────

export interface UnzippedFile {
  type: string;
  contentUrl: string;
}

/**
 * Extract a ZIP archive and store every file via the active storage provider.
 *
 * @param source   Disk path OR http(s) URL of the ZIP file.
 * @returns Array of { type, contentUrl } for every extracted file.
 */
export const processScormZip = async (source: string): Promise<UnzippedFile[]> => {
  // 1. Load the ZIP buffer
  let buffer: Buffer;
  if (source.startsWith("http://") || source.startsWith("https://")) {
    buffer = await fetchZip(source);
  } else {
    buffer = readZipFromDisk(source);
  }

  // 2. Parse entries
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries().filter((e) => {
    if (e.isDirectory) return false;
    if (isIgnored(e.entryName)) return false;
    return true;
  });

  if (entries.length === 0) return [];

  // 3. Upload each file (max 5 concurrent)
  const CONCURRENCY = 5;
  const results: UnzippedFile[] = [];

  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(async (entry) => {
        const parts = entry.entryName.split(/[\/\\]/);
        const filename = parts.at(-1) ?? entry.entryName;
        const ext = getExt(filename);
        const { category, mime } = detectCategory(ext);
        const type = labelType(ext);

        const fileBuffer = entry.getData();
        const readable = Readable.from(fileBuffer);

        const result = await storageProvider.save(readable, filename, mime, category);
        return { type, contentUrl: result.url } satisfies UnzippedFile;
      }),
    );
    results.push(...batchResults);
  }

  return results;
};
