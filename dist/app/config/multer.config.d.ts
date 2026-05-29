/**
 * multer.config.ts — re-exports the active multerUpload instance from the
 * storage abstraction layer.  All routes/controllers import from here so
 * they require zero changes regardless of which storage provider is active.
 *
 * Storage provider is selected via STORAGE_PROVIDER env var (default: local).
 * See src/app/storage/index.ts for provider configuration and migration docs.
 */
export { multerUpload } from "../storage/index";
//# sourceMappingURL=multer.config.d.ts.map