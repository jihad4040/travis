"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const notFoundRoute_1 = require("./app/utils/notFoundRoute");
const route_1 = require("./app/route/route");
const global_error_handler_1 = require("./app/middleware/global.error.handler");
const pasport_config_1 = __importDefault(require("./app/config/pasport.config"));
const enroll_controller_1 = require("./app/module/CourseEnroll/enroll.controller");
const index_1 = require("./app/storage/index");
exports.app = (0, express_1.default)();
const allowedOrigins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "https://travisjerovetz-frontend.vercel.app",
    "http://20.236.245.21:3000",
    "http://20.236.245.21",
    "http://learning.awcompaniesinc.com",
    "https://learning.awcompaniesinc.com",
];
const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (mobile apps, curl, Postman) and all listed origins
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            // In development also allow any localhost port
            if (origin.startsWith("http://localhost:")) {
                callback(null, true);
            }
            else {
                callback(null, false);
            }
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "stripe-signature"],
    optionsSuccessStatus: 200,
};
exports.app.use((0, cors_1.default)(corsOptions));
// Explicitly handle all preflight OPTIONS requests before any route or middleware
// Express 5 requires a regex or named param — bare "*" is invalid in path-to-regexp v8
exports.app.options(/.*/, (0, cors_1.default)(corsOptions));
// ── Static file serving ───────────────────────────────────────────────────────
// Serve uploaded assets at  GET /uploads/<category>/<filename>
// Files are cached for 1 day in production; no-store in development.
const isDev = (process.env.DEV_ENVIRONMENT ?? "development") === "development";
exports.app.use("/uploads", express_1.default.static(index_1.UPLOAD_DIR, {
    maxAge: isDev ? 0 : "1d",
    etag: true,
    dotfiles: "deny", // never serve hidden files
    index: false, // disable directory listings
    fallthrough: false, // return 404 for missing files instead of passing to next()
}));
// ── Startup storage health check ──────────────────────────────────────────────
try {
    (0, index_1.assertSufficientDisk)(index_1.UPLOAD_DIR, index_1.MIN_FREE_GB);
    (0, index_1.logDiskUsage)(index_1.UPLOAD_DIR);
    (0, index_1.logUploadDirSize)(index_1.UPLOAD_DIR);
}
catch (err) {
    console.error("[storage] CRITICAL DISK ERROR:", err.message);
    // Don't crash — let the app start and serve existing requests, but operators
    // should be alerted immediately (check logs / PM2 / Azure Monitor).
}
exports.app.post("/v1/enrolCourse/stripe/webhook", express_1.default.raw({ type: "application/json" }), enroll_controller_1.stripeWebhook);
exports.app.post("/api/v1/enrolCourse/stripe/webhook", express_1.default.raw({ type: "application/json" }), enroll_controller_1.stripeWebhook);
// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
exports.app.use(express_1.default.json({ limit: "100mb" }));
exports.app.use(express_1.default.urlencoded({ limit: "100mb", extended: true }));
exports.app.use(pasport_config_1.default.initialize());
exports.app.use((0, cookie_parser_1.default)());
// Module Route
route_1.moduleRoute.forEach((item) => {
    exports.app.use(`/v1${item.path}`, item.routes);
    exports.app.use(`/api/v1${item.path}`, item.routes);
});
exports.app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Server runing success",
    });
});
exports.app.use(global_error_handler_1.globalErrorhandler);
exports.app.use(notFoundRoute_1.notFound);
//# sourceMappingURL=app.js.map