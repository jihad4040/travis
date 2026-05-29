/**
 * Azure Blob Storage Provider — STUB
 *
 * This file documents the exact shape the Azure provider must implement.
 * When you are ready to migrate, follow these steps:
 *
 * ── Install ───────────────────────────────────────────────────────────────
 *   npm install @azure/storage-blob
 *
 * ── New env vars (add to .env) ────────────────────────────────────────────
 *   STORAGE_PROVIDER=azure
 *   AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=...
 *   AZURE_STORAGE_CONTAINER=lms-uploads
 *   PUBLIC_URL=https://<account>.blob.core.windows.net/lms-uploads
 *   # (or your Azure CDN URL if you put one in front)
 *
 * ── Env vars that STOP being used ────────────────────────────────────────
 *   UPLOAD_DIR   (local disk path — no longer needed)
 *   MIN_FREE_DISK_GB (no longer needed)
 *
 * ── app.ts change ────────────────────────────────────────────────────────
 *   Remove:  app.use("/uploads", express.static(UPLOAD_DIR));
 *   Files are served directly from Blob Storage / CDN.
 *
 * ── One-off migration script ─────────────────────────────────────────────
 *   Create scripts/migrate-to-azure.ts:
 *   1. Walk uploads/ directory recursively.
 *   2. For each file, upload to the matching Blob container path.
 *   3. Update every MongoDB document whose URLs start with OLD_PUBLIC_URL
 *      to use the new Azure URL.
 *   4. Verify, then delete the local uploads/ directory.
 *
 * ── Components that DON'T change ─────────────────────────────────────────
 *   storage.interface.ts     (this contract)
 *   multer.config.ts         (uses provider via interface)
 *   All controllers          (req.files identical shape)
 *   All Mongoose models      (URL strings stored identically)
 *   scormUnzip.ts            (calls provider.save / provider.buildUrl)
 *   importZipCourse.ts       (same)
 *   Frontend                 (receives URL strings, doesn't care where hosted)
 * ─────────────────────────────────────────────────────────────────────────
 */

import type { IStorageProvider, StorageCategory, UploadResult } from "./storage.interface";

/**
 * Uncomment and implement when you install @azure/storage-blob.
 *
 * import {
 *   BlobServiceClient,
 *   ContainerClient,
 *   StorageSharedKeyCredential,
 * } from "@azure/storage-blob";
 */

export class AzureBlobStorageProvider implements IStorageProvider {
  // private container: ContainerClient;

  constructor(_opts: {
    connectionString: string;
    containerName: string;
    publicUrl: string;
  }) {
    // const serviceClient = BlobServiceClient.fromConnectionString(opts.connectionString);
    // this.container = serviceClient.getContainerClient(opts.containerName);
    throw new Error(
      "AzureBlobStorageProvider is a stub. " +
      "Install @azure/storage-blob and implement this class before use. " +
      "See the comment at the top of azure.provider.stub.ts for instructions.",
    );
  }

  buildUrl(_category: StorageCategory, _filename: string): string {
    // return `${this.publicUrl}/${category}/${filename}`;
    throw new Error("not implemented");
  }

  async save(
    _stream: NodeJS.ReadableStream,
    _originalName: string,
    _mimeType: string,
    _category: StorageCategory,
  ): Promise<UploadResult> {
    /**
     * Implementation sketch:
     *
     * const filename = uniqueName(_originalName);
     * const blobName = `${_category}/${filename}`;
     * const blockBlob = this.container.getBlockBlobClient(blobName);
     * await blockBlob.uploadStream(_stream, undefined, undefined, {
     *   blobHTTPHeaders: { blobContentType: _mimeType },
     * });
     * return {
     *   url: this.buildUrl(_category, filename),
     *   filename,
     *   originalName: _originalName,
     *   size: 0,          // Azure SDK returns size after upload
     *   mimeType: _mimeType,
     *   category: _category,
     *   storagePath: blobName,   // blob name used for deletion
     * };
     */
    throw new Error("not implemented");
  }

  async delete(_storagePath: string): Promise<void> {
    /**
     * const blockBlob = this.container.getBlockBlobClient(_storagePath);
     * await blockBlob.deleteIfExists();
     */
    throw new Error("not implemented");
  }
}
