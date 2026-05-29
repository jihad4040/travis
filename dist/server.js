"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const env_1 = require("./app/config/env");
const app_1 = require("./app");
const seedAdmin_1 = require("./app/config/seedAdmin");
require("dotenv/config");
let server;
const boostServer = async () => {
    try {
        await mongoose_1.default.connect(env_1.envVers.MONGO_URI);
        console.log("MongoDb Connected Successfully");
        await (0, seedAdmin_1.seedAdmin)();
        server = app_1.app.listen(Number(env_1.envVers.PORT), "0.0.0.0", () => {
            console.log("Server runing successfully");
            console.log(`http://localhost:${env_1.envVers.PORT}`);
        });
    }
    catch (error) {
        console.log("Mongoose Connection Error", error.message);
    }
};
(async () => {
    await boostServer();
})();
process.on("SIGTERM", () => {
    console.log("Sigterm singnal detected... Server shuting down.");
    if (server) {
        server.close(() => {
            process.exit(0);
        });
    }
    process.exit(0);
});
process.on("SIGINT", () => {
    console.log("Sigint signal detected... Server shuting doen.");
    if (server) {
        server.close(() => {
            process.exit(0);
        });
    }
    process.exit(0);
});
process.on("uncaughtException", (error) => {
    console.error("Uncaught Exception:", error);
    const cloudinaryError = error?.error || error;
    // Check if this is a Cloudinary upload error (e.g. file size too large or upload failures)
    const isCloudinaryError = cloudinaryError &&
        (cloudinaryError.http_code === 400 ||
            cloudinaryError.http_code === 404 ||
            cloudinaryError.http_code === 499 ||
            cloudinaryError.name === "TimeoutError" ||
            (cloudinaryError.message && cloudinaryError.message.includes("cloudinary")) ||
            (cloudinaryError.message && cloudinaryError.message.includes("File size too large")) ||
            (cloudinaryError.message && cloudinaryError.message.includes("Request Timeout")));
    if (isCloudinaryError) {
        console.warn("⚠️ Safe to ignore: Uncaught exception from Cloudinary upload. Keeping server alive.");
        return;
    }
    console.log("UncaughtException detected... Server shutting down.");
    if (server) {
        server.close(() => {
            process.exit(0);
        });
    }
    else {
        process.exit(0);
    }
});
process.on("unhandledRejection", (reason, promise) => {
    console.error("Unhandled Rejection at:", promise, "reason:", reason);
    const cloudinaryError = reason?.error || reason;
    // Check if this is a Cloudinary upload error (e.g. file size too large or upload failures)
    const isCloudinaryError = cloudinaryError &&
        (cloudinaryError.http_code === 400 ||
            cloudinaryError.http_code === 404 ||
            cloudinaryError.http_code === 499 ||
            cloudinaryError.name === "TimeoutError" ||
            (cloudinaryError.message && cloudinaryError.message.includes("cloudinary")) ||
            (cloudinaryError.message && cloudinaryError.message.includes("File size too large")) ||
            (cloudinaryError.message && cloudinaryError.message.includes("Request Timeout")));
    if (isCloudinaryError) {
        console.warn("⚠️ Safe to ignore: Unhandled rejection from Cloudinary upload. Keeping server alive.");
        return;
    }
    console.log("UnhandledRejection detected... Server shutting down.");
    if (server) {
        server.close(() => {
            process.exit(0);
        });
    }
    else {
        process.exit(0);
    }
});
//# sourceMappingURL=server.js.map