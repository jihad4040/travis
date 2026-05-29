import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Request } from "express";
import type { StorageEngine } from "multer";
import type { IStorageProvider, StorageCategory, UploadResult } from "./storage.interface";

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Derive the logical category from a MIME type. */
const categoryFromMime = (mime: string, fieldname: string): StorageCategory => {
  if (fieldname === "avatarUrl") return "avatars";
  if (fieldname === "thumbnail" || fieldname === "instructorProfile") return "thumbnails";
  if (mime.startsWith("video/")) return "videos";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("image/")) return "images";
  if (mime === "application/pdf") return "documents";
  if (
    mime === "application/zip" ||
    mime === "application/x-zip-compressed" ||
    mime === "application/octet-stream"
  ) return "scorm";
  return "documents";
};

/** Sanitise a filename: remove path separators and dangerous characters. */
const sanitise = (name: string): string =>
  path
    .basename(name)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 200);

/** Generate a collision-proof unique filename. */
const uniqueName = (originalName: string): string => {
  const id = crypto.randomBytes(12).toString("hex");
  const safe = sanitise(originalName);
  return `${id}-${safe}`;
};

/** Allowed MIME types — matches the existing security policy. */
const ALLOWED_MIME = new Set([
  "image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp",
  "video/mp4", "video/mpeg", "video/webm", "video/quicktime",
  "audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg",
  "application/pdf",
  "application/zip", "application/x-zip-compressed", "application/octet-stream",
  // text / document formats
  "text/plain", "text/html",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

// ─── LocalStorageProvider ────────────────────────────────────────────────────

export class LocalStorageProvider implements IStorageProvider {
  /** Absolute path to the root uploads directory. */
  readonly baseDir: string;
  /** Base URL used when constructing public file URLs. */
  readonly publicUrl: string;
  /** Per-file size limit in bytes. */
  readonly maxBytes: number;

  constructor(opts: { baseDir: string; publicUrl: string; maxBytes: number }) {
    this.baseDir = path.resolve(opts.baseDir);
    this.publicUrl = opts.publicUrl.replace(/\/$/, "");
    this.maxBytes = opts.maxBytes;
    this._ensureBaseDirs();
  }

  /** Pre-create all category subdirectories on startup. */
  private _ensureBaseDirs() {
    const cats: StorageCategory[] = [
      "videos", "audio", "documents", "images", "scorm", "avatars", "thumbnails",
    ];
    for (const cat of cats) {
      fs.mkdirSync(path.join(this.baseDir, cat), { recursive: true });
    }
  }

  /** Ensure a category directory exists (idempotent). */
  private _ensureDir(category: StorageCategory): string {
    const dir = path.join(this.baseDir, category);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  buildUrl(category: StorageCategory, filename: string): string {
    return `${this.publicUrl}/uploads/${category}/${filename}`;
  }

  async save(
    stream: NodeJS.ReadableStream,
    originalName: string,
    mimeType: string,
    category: StorageCategory,
  ): Promise<UploadResult> {
    const filename = uniqueName(originalName);
    const dir = this._ensureDir(category);
    const storagePath = path.join(dir, filename);
    const url = this.buildUrl(category, filename);

    return new Promise<UploadResult>((resolve, reject) => {
      const write = fs.createWriteStream(storagePath);
      let bytes = 0;

      stream.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > this.maxBytes) {
          write.destroy();
          fs.unlink(storagePath, () => {});
          reject(new Error(`File exceeds the ${this.maxBytes / 1024 / 1024} MB limit`));
        }
      });

      stream.on("error", (err) => {
        write.destroy();
        fs.unlink(storagePath, () => {});
        reject(err);
      });

      write.on("error", (err) => {
        fs.unlink(storagePath, () => {});
        reject(err);
      });

      write.on("finish", () => {
        resolve({ url, filename, originalName, size: bytes, mimeType, category, storagePath });
      });

      stream.pipe(write);
    });
  }

  async delete(storagePath: string): Promise<void> {
    await fs.promises.unlink(storagePath).catch((err) => {
      if (err.code !== "ENOENT") throw err; // ignore "file not found"
    });
  }
}

// ─── Custom Multer StorageEngine ─────────────────────────────────────────────

/**
 * Wraps LocalStorageProvider in a Multer StorageEngine so it plugs directly
 * into the existing multerUpload.fields([...]) middleware pattern.
 *
 * After a successful upload `file` has two extra properties:
 *   - `file.path`        → public URL (same contract as multer-storage-cloudinary)
 *   - `file.storagePath` → absolute disk path (used by file deletion + SCORM extraction)
 */
export class LocalMulterStorage implements StorageEngine {
  constructor(private provider: LocalStorageProvider) {}

  _handleFile(
    req: Request,
    file: Express.Multer.File,
    cb: (error?: Error | null, info?: Partial<Express.Multer.File>) => void,
  ) {
    const { mimetype, fieldname, originalname, stream } = file;

    if (!ALLOWED_MIME.has(mimetype)) {
      return cb(new Error(`File type "${mimetype}" is not allowed`));
    }

    const category = categoryFromMime(mimetype, fieldname);

    this.provider
      .save(stream, originalname, mimetype, category)
      .then((result) => {
        cb(null, {
          path: result.url,          // public URL — mirrors Cloudinary provider contract
          filename: result.filename,
          size: result.size,
          mimetype: result.mimeType,
          originalname: result.originalName,
          // Extra field for internal use (deletion, SCORM extraction)
          storagePath: result.storagePath,
        } as any);
      })
      .catch(cb);
  }

  _removeFile(
    _req: Request,
    file: Express.Multer.File & { storagePath?: string },
    cb: (error: Error | null) => void,
  ) {
    if (!file.storagePath) return cb(null);
    this.provider.delete(file.storagePath).then(() => cb(null)).catch(cb);
  }
}
