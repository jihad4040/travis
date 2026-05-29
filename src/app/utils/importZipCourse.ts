/**
 * importZipAsCourse — extract a ZIP and produce a structured course skeleton.
 *
 * `source` can be a disk path or an http(s) URL (backward compatible with
 * legacy Cloudinary entries already stored in the database).
 */

import fs from "fs";
import path from "path";
import axios from "axios";
import AdmZip from "adm-zip";
import { Readable } from "stream";
import { storageProvider } from "../storage/index";
import type { StorageCategory } from "../storage/storage.interface";

// ── file classification ────────────────────────────────────────────────────────
const VIDEO_EXTS = new Set(["mp4","mov","avi","mkv","webm","flv","mpeg"]);
const AUDIO_EXTS = new Set(["mp3","wav","m4a","aac","ogg","wma"]);
const IMAGE_EXTS = new Set(["png","jpg","jpeg","webp","gif","svg"]);
const DOC_EXTS   = new Set(["pdf","txt","docx","pptx","doc","ppt","md"]);

const IGNORED = ["__MACOSX", ".DS_Store", "Thumbs.db", "desktop.ini"];

type LessonType = "video" | "audio" | "image" | "pdf" | "text";

const getExt = (filename: string) =>
  (filename.split(".").pop() ?? "").toLowerCase();

const isIgnored = (name: string) =>
  IGNORED.some((p) => name.includes(p)) ||
  name.split(/[\/\\]/).some((part) => part.startsWith("."));

interface FileClass {
  lessonType: LessonType;
  category: StorageCategory;
  mime: string;
}

const classify = (ext: string): FileClass | null => {
  if (VIDEO_EXTS.has(ext)) return { lessonType: "video",  category: "videos",    mime: "video/mp4" };
  if (AUDIO_EXTS.has(ext)) return { lessonType: "audio",  category: "audio",     mime: "audio/mpeg" };
  if (IMAGE_EXTS.has(ext)) return { lessonType: "image",  category: "images",    mime: "image/png" };
  if (ext === "pdf")        return { lessonType: "pdf",    category: "documents", mime: "application/pdf" };
  if (DOC_EXTS.has(ext))   return { lessonType: "text",   category: "documents", mime: "text/plain" };
  return null; // unsupported — skip
};

const toTitle = (filename: string): string =>
  filename
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

// ── zip loading ────────────────────────────────────────────────────────────────
const loadZip = async (source: string): Promise<Buffer> => {
  if (source.startsWith("http://") || source.startsWith("https://")) {
    const res = await axios.get<ArrayBuffer>(source, { responseType: "arraybuffer" });
    return Buffer.from(res.data);
  }
  return fs.readFileSync(path.resolve(source));
};

// ── public API ─────────────────────────────────────────────────────────────────

export interface ImportedLesson {
  lessonName: string;
  contentUrl: string;
  lessonType: LessonType;
  duration: number;
}

export interface ImportedModule {
  moduleName: string;
  lessons: ImportedLesson[];
}

/**
 * Extract all supported media/document files from a ZIP and group them into
 * course modules by file type.
 *
 * @param source       Disk path or URL of the ZIP file.
 * @param zipFilename  Original filename (used to derive the course title).
 */
export const importZipAsCourse = async (
  source: string,
  zipFilename: string,
): Promise<{ courseName: string; modules: ImportedModule[] }> => {
  const buffer = await loadZip(source);
  const zip = new AdmZip(buffer);

  // Filter + sort entries: videos → audio → docs → images
  const ORDER: Record<LessonType, number> = { video: 0, audio: 1, pdf: 2, text: 3, image: 4 };

  const entries = zip
    .getEntries()
    .filter((e) => {
      if (e.isDirectory) return false;
      if (isIgnored(e.entryName)) return false;
      const ext = getExt(e.entryName.split(/[\/\\]/).at(-1) ?? "");
      return classify(ext) !== null;
    })
    .sort((a, b) => {
      const ea = getExt(a.entryName);
      const eb = getExt(b.entryName);
      const ca = classify(ea)?.lessonType ?? "text";
      const cb = classify(eb)?.lessonType ?? "text";
      return ORDER[ca] - ORDER[cb] || a.entryName.localeCompare(b.entryName);
    });

  if (entries.length === 0) {
    throw new Error("ZIP contains no supported media files (video, audio, PDF, image, document).");
  }

  // Upload each file (max 5 concurrent)
  const CONCURRENCY = 5;
  const lessons: ImportedLesson[] = [];

  for (let i = 0; i < entries.length; i += CONCURRENCY) {
    const batch = entries.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (entry): Promise<ImportedLesson | null> => {
        const parts = entry.entryName.split(/[\/\\]/);
        const filename = parts[parts.length - 1] || entry.entryName;
        const ext = getExt(filename);
        const cls = classify(ext);
        if (!cls) return null; // skip unsupported types (filtered above, but guard for safety)

        const fileBuffer = entry.getData();
        const result = await storageProvider.save(
          Readable.from(fileBuffer),
          filename,
          cls.mime,
          cls.category,
        );
        return {
          lessonName: toTitle(filename),
          contentUrl: result.url,
          lessonType: cls.lessonType,
          duration:   0,
        };
      }),
    );
    lessons.push(...results.filter((l): l is ImportedLesson => l !== null));
  }

  // Group into modules by lesson type
  const groups: { "Video Lessons": ImportedLesson[]; "Audio Lessons": ImportedLesson[]; "Documents": ImportedLesson[]; "Images": ImportedLesson[] } = {
    "Video Lessons": [],
    "Audio Lessons": [],
    "Documents":     [],
    "Images":        [],
  };
  for (const l of lessons) {
    if (l.lessonType === "video") groups["Video Lessons"].push(l);
    else if (l.lessonType === "audio") groups["Audio Lessons"].push(l);
    else if (l.lessonType === "image") groups["Images"].push(l);
    else groups["Documents"].push(l);
  }

  const modules: ImportedModule[] = Object.entries(groups)
    .filter(([, ls]) => ls.length > 0)
    .map(([moduleName, ls]) => ({ moduleName, lessons: ls }));

  return {
    courseName: toTitle(zipFilename.replace(/\.zip$/i, "")),
    modules,
  };
};
