/**
 * Storage Provider Interface
 *
 * Every storage backend (local disk, Azure Blob, S3, etc.) must implement
 * IStorageProvider.  The rest of the application only ever talks to this
 * interface, so swapping the provider requires zero changes outside this
 * directory.
 *
 * MIGRATION ROADMAP  ──────────────────────────────────────────────────────
 *
 *  Phase 1 (current): LocalStorageProvider
 *    Files are written to UPLOAD_DIR on the server disk and served via
 *    Express static middleware.  Works offline, no external dependencies.
 *
 *  Phase 2 (future): AzureBlobStorageProvider
 *    Steps to migrate:
 *    1. npm install @azure/storage-blob
 *    2. Copy azure.provider.stub.ts → azure.provider.ts and implement.
 *    3. Set STORAGE_PROVIDER=azure + AZURE_* env vars.
 *    4. Run the one-off migration script (scripts/migrate-to-azure.ts) to
 *       copy existing uploads/ files into Blob Storage.
 *    5. Update PUBLIC_URL to your CDN / Blob endpoint.
 *    6. Remove the express.static('/uploads') middleware from app.ts.
 *
 *  Components that WILL change in Phase 2:
 *    - STORAGE_PROVIDER env var
 *    - AzureBlobStorageProvider implementation (new file)
 *    - storage/index.ts factory condition (one line)
 *    - PUBLIC_URL env var
 *    - app.ts: remove express.static('/uploads')
 *
 *  Components that WON'T change in Phase 2:
 *    - IStorageProvider interface (this file)
 *    - multer.config.ts (uses provider via interface)
 *    - All controllers (use req.files the same way)
 *    - All models (store url strings the same way)
 *    - scormUnzip.ts / importZipCourse.ts
 *    - Frontend (receives URLs the same way)
 * ─────────────────────────────────────────────────────────────────────────
 */

/** Result returned after a successful upload. */
export interface UploadResult {
  /** Public URL — what gets stored in MongoDB and returned to clients. */
  url: string;
  /** Unique filename on disk (no directory part). */
  filename: string;
  /** Original client-provided filename. */
  originalName: string;
  /** File size in bytes. */
  size: number;
  /** MIME type detected by Multer. */
  mimeType: string;
  /** Logical category subfolder: videos | audio | documents | images | scorm | avatars | thumbnails */
  category: StorageCategory;
  /**
   * Physical path on disk (LocalProvider) or blob name (AzureProvider).
   * Used internally for deletion — do NOT expose to clients.
   */
  storagePath: string;
}

export type StorageCategory =
  | "videos"
  | "audio"
  | "documents"
  | "images"
  | "scorm"
  | "avatars"
  | "thumbnails";

/** Every storage provider must implement this interface. */
export interface IStorageProvider {
  /**
   * Upload a file and return metadata including the public URL.
   * This is called from within the Multer storage engine.
   */
  save(
    stream: NodeJS.ReadableStream,
    originalName: string,
    mimeType: string,
    category: StorageCategory,
  ): Promise<UploadResult>;

  /**
   * Permanently delete a file.
   * @param storagePath - the value stored in UploadResult.storagePath
   */
  delete(storagePath: string): Promise<void>;

  /** Build the public URL for an already-stored file (used by the SCORM extractor). */
  buildUrl(category: StorageCategory, filename: string): string;
}
