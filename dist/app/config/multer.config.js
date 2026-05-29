"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.multerUpload = void 0;
/**
 * multer.config.ts — re-exports the active multerUpload instance from the
 * storage abstraction layer.  All routes/controllers import from here so
 * they require zero changes regardless of which storage provider is active.
 *
 * Storage provider is selected via STORAGE_PROVIDER env var (default: local).
 * See src/app/storage/index.ts for provider configuration and migration docs.
 */
var index_1 = require("../storage/index");
Object.defineProperty(exports, "multerUpload", { enumerable: true, get: function () { return index_1.multerUpload; } });
//# sourceMappingURL=multer.config.js.map