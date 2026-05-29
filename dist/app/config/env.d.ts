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
export declare const envVers: IEnv;
export {};
//# sourceMappingURL=env.d.ts.map