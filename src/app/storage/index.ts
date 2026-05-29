/**
 * Storage subsystem entry point.
 *
 * Instantiates the configured provider once (singleton) and re-exports it.
 * All application code imports from here — never from a concrete provider
 * file directly — so the provider can be swapped without touching callers.
 *
 * Supported values for STORAGE_PROVIDER:
 *   local  (default) — files written to UPLOAD_DIR on the server filesystem
 *   azure            — Azure Blob Storage (see azure.provider.stub.ts)
 */

import path from "path";
import { LocalStorageProvider, LocalMulterStorage } from "./local.provider";
import multer from "multer";

// ── resolve configuration from environment ────────────────────────────────────
const PROVIDER      = (process.env.STORAGE_PROVIDER ?? "local").toLowerCase();
const UPLOAD_DIR    = path.resolve(process.env.UPLOAD_DIR ?? "./uploads");
const PUBLIC_URL    = (process.env.PUBLIC_URL ?? "http://localhost:4500").replace(/\/$/, "");
const MAX_BYTES     = (parseInt(process.env.MAX_UPLOAD_SIZE_MB ?? "1024", 10) || 1024) * 1024 * 1024;
const MIN_FREE_GB   = parseFloat(process.env.MIN_FREE_DISK_GB ?? "5");

// ── create provider singleton ─────────────────────────────────────────────────
let _provider: LocalStorageProvider;

if (PROVIDER === "azure") {
  // Import lazily so the app doesn't crash when Azure packages aren't installed
  throw new Error(
    "STORAGE_PROVIDER=azure is not yet implemented. " +
    "See src/app/storage/azure.provider.stub.ts for the migration guide.",
  );
} else {
  _provider = new LocalStorageProvider({ baseDir: UPLOAD_DIR, publicUrl: PUBLIC_URL, maxBytes: MAX_BYTES });
}

/** The active storage provider instance. */
export const storageProvider = _provider;

/** Configured upload directory (absolute path). Exported for app.ts static serving. */
export { UPLOAD_DIR, MIN_FREE_GB };

/**
 * Pre-configured Multer instance using the active storage provider.
 * Drop-in replacement for the old `multerUpload` from multer.config.ts.
 *
 * Usage (unchanged in controllers/routes):
 *   multerUpload.fields([{ name: "thumbnail", maxCount: 1 }, ...])
 *   multerUpload.single("avatarUrl")
 */
export const multerUpload = multer({
  storage: new LocalMulterStorage(_provider),
  limits: { fileSize: MAX_BYTES },
  fileFilter(_req, file, cb) {
    const ALLOWED = new Set([
      "image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp",
      "video/mp4", "video/mpeg", "video/webm", "video/quicktime",
      "audio/mpeg", "audio/mp3", "audio/wav", "audio/ogg",
      "application/pdf",
      "application/zip", "application/x-zip-compressed", "application/octet-stream",
      "text/plain", "text/html",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ]);
    if (ALLOWED.has(file.mimetype)) return cb(null, true);
    cb(new Error(`File type "${file.mimetype}" is not allowed`));
  },
});

export * from "./storage.interface";
export * from "./disk.monitor";
