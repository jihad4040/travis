import dotEnv from "dotenv";

dotEnv.config();

interface IEnv {
  MONGO_URI: string;
  PORT: string;
  DEV_ENVIRONMENT: string;
  ACCESS_SECRATE: string;
  REFRESH_SECRATE: string;
  ADMIN: {
    ADMIN_EMAIL: string;
    ADMIN_PASSWORD: string;
    ADMIN_NAME: string;
  };
  /**
   * Local file storage — active when STORAGE_PROVIDER=local (default).
   *
   * Required env vars:
   *   STORAGE_PROVIDER   = "local"                       (default)
   *   UPLOAD_DIR         = "./uploads"                   (or absolute path on Windows: D:\LMS\uploads)
   *   PUBLIC_URL         = "http://localhost:4500"        (scheme+host that clients use to reach files)
   *   MAX_UPLOAD_SIZE_MB = 1024                           (per-file limit, default 1 GB)
   *   MIN_FREE_DISK_GB   = 5                              (warn when disk falls below this)
   *
   * Azure migration (future):
   *   STORAGE_PROVIDER              = "azure"
   *   AZURE_STORAGE_CONNECTION_STRING = DefaultEndpointsProtocol=https;AccountName=...
   *   AZURE_STORAGE_CONTAINER       = lms-uploads
   *   PUBLIC_URL                    = https://<account>.blob.core.windows.net/lms-uploads
   *   (remove UPLOAD_DIR and MIN_FREE_DISK_GB — no longer needed)
   */
  STORAGE: {
    PROVIDER: string;
    UPLOAD_DIR: string;
    PUBLIC_URL: string;
    MAX_UPLOAD_SIZE_MB: number;
    MIN_FREE_DISK_GB: number;
  };
  CLOUDINARY: {
    CLOUDINARY_API_SECRATE: string;
    CLOUDINARY_API_KEY: string;
    CLOUDINARY_CLOUD_NAME: string;
  };
  EMAIL_SENDER: {
    SMTP_HOST: string;
    SMTP_PORT: string;
    SMTP_PASS: string;
    SMTP_USER: string;
    SMTP_FROM: string;
  };
  MICROSOFT: {
    MICROSOFT_REDIRECT_URL: string;
    CLIENT_ID: string;
    CLIENT_SECRATE: string;
    TENANT: string;
  };
  STRIPE: {
    SECRET_KEY: string | undefined;
    WEBHOOK_SECRET: string | undefined;
    SUCCESS_URL: string;
    CANCEL_URL: string;
  };
}

const envChecker = (): IEnv => {
  const requiredEnv: string[] = [
    "MONGO_URI",
    "PORT",
    "DEV_ENVIRONMENT",
    "ACCESS_SECRATE",
    "REFRESH_SECRATE",
    "CLOUDINARY_API_SECRATE",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
    "ADMIN_NAME",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_PASS",
    "SMTP_USER",
    "MICROSOFT_REDIRECT_URL",
    "CLIENT_ID",
    "CLIENT_SECRATE",
  ];

  requiredEnv.forEach((key) => {
    if (!process.env[key]) {
      throw new Error(`Required env messing : ${key}`);
    }
  });

  return {
    MONGO_URI: process.env.MONGO_URI as string,
    PORT: process.env.PORT as string,
    DEV_ENVIRONMENT: process.env.DEV_ENVIRONMENT as string,
    REFRESH_SECRATE: process.env.REFRESH_SECRATE as string,
    ACCESS_SECRATE: process.env.ACCESS_SECRATE as string,
    STORAGE: {
      PROVIDER:           process.env.STORAGE_PROVIDER   ?? "local",
      UPLOAD_DIR:         process.env.UPLOAD_DIR         ?? "./uploads",
      PUBLIC_URL:         (process.env.PUBLIC_URL         ?? "http://localhost:4500").replace(/\/$/, ""),
      MAX_UPLOAD_SIZE_MB: parseInt(process.env.MAX_UPLOAD_SIZE_MB ?? "1024", 10) || 1024,
      MIN_FREE_DISK_GB:   parseFloat(process.env.MIN_FREE_DISK_GB  ?? "5")       || 5,
    },
    CLOUDINARY: {
      CLOUDINARY_API_SECRATE: process.env.CLOUDINARY_API_SECRATE as string,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY as string,
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME as string,
    },
    ADMIN: {
      ADMIN_EMAIL: process.env.ADMIN_EMAIL as string,
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD as string,
      ADMIN_NAME: process.env.ADMIN_NAME as string,
    },
    EMAIL_SENDER: {
      SMTP_HOST: process.env.SMTP_HOST as string,
      SMTP_PORT: process.env.SMTP_PORT as string,
      SMTP_PASS: process.env.SMTP_PASS as string,
      SMTP_USER: process.env.SMTP_USER as string,
      SMTP_FROM:
        (process.env.SMTP_FROM as string) ||
        (process.env.SMTP_FORM as string) ||
        (process.env.SMTP_USER as string),
    },
    MICROSOFT: {
      MICROSOFT_REDIRECT_URL: process.env.MICROSOFT_REDIRECT_URL as string,
      CLIENT_ID: process.env.CLIENT_ID as string,
      CLIENT_SECRATE: process.env.CLIENT_SECRATE as string,
      TENANT: (process.env.MICROSOFT_TENANT as string) || "common",
    },
    STRIPE: {
      // Support both correct spelling (STRIPE_SECRET_KEY) and the legacy typo (STRIPE_SECRATE_KEY)
      SECRET_KEY: process.env.STRIPE_SECRET_KEY || process.env.STRIPE_SECRATE_KEY,
      WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRATE,
      SUCCESS_URL:
        process.env.STRIPE_SUCCESS_URL ||
        `${process.env.FRONTEND_URL || "http://localhost:5173"}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      CANCEL_URL:
        process.env.STRIPE_CANCEL_URL ||
        `${process.env.FRONTEND_URL || "http://localhost:5173"}/payment/cancel`,
    },
  };
};

export const envVers = envChecker();
