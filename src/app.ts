import express, { Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { notFound } from "./app/utils/notFoundRoute";
import { moduleRoute } from "./app/route/route";
import { globalErrorhandler } from "./app/middleware/global.error.handler";
import passport from "./app/config/pasport.config";
import { stripeWebhook } from "./app/module/CourseEnroll/enroll.controller";
import { UPLOAD_DIR, MIN_FREE_GB, logDiskUsage, logUploadDirSize, assertSufficientDisk } from "./app/storage/index";

export const app = express();

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://travisjerovetz-frontend.vercel.app",
  "http://20.236.245.21:3000",
  "http://20.236.245.21",
  "http://learning.awcompaniesinc.com",
  "https://learning.awcompaniesinc.com",
];

const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, Postman) and all listed origins
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // In development also allow any localhost port
      if (origin.startsWith("http://localhost:")) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "stripe-signature"],
  optionsSuccessStatus: 200,
};

app.use(cors(corsOptions));
// Explicitly handle all preflight OPTIONS requests before any route or middleware
// Express 5 requires a regex or named param — bare "*" is invalid in path-to-regexp v8
app.options(/.*/, cors(corsOptions));

// ── Static file serving ───────────────────────────────────────────────────────
// Serve uploaded assets at  GET /uploads/<category>/<filename>
// Files are cached for 1 day in production; no-store in development.
const isDev = (process.env.DEV_ENVIRONMENT ?? "development") === "development";
app.use(
  "/uploads",
  express.static(UPLOAD_DIR, {
    maxAge: isDev ? 0 : "1d",
    etag: true,
    dotfiles: "deny",       // never serve hidden files
    index: false,           // disable directory listings
    fallthrough: false,     // return 404 for missing files instead of passing to next()
  }),
);

// ── Startup storage health check ──────────────────────────────────────────────
try {
  assertSufficientDisk(UPLOAD_DIR, MIN_FREE_GB);
  logDiskUsage(UPLOAD_DIR);
  logUploadDirSize(UPLOAD_DIR);
} catch (err: any) {
  console.error("[storage] CRITICAL DISK ERROR:", err.message);
  // Don't crash — let the app start and serve existing requests, but operators
  // should be alerted immediately (check logs / PM2 / Azure Monitor).
}

app.post(
  "/v1/enrolCourse/stripe/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);
app.post(
  "/api/v1/enrolCourse/stripe/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook,
);

// app.use(express.json());
// app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ limit: "100mb", extended: true }));
app.use(passport.initialize());
app.use(cookieParser());

// Module Route
moduleRoute.forEach((item) => {
  app.use(`/v1${item.path}`, item.routes);
  app.use(`/api/v1${item.path}`, item.routes);
});

app.get("/", (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Server runing success",
  });
});

app.use(globalErrorhandler);
app.use(notFound);
