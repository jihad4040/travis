import mongoose from "mongoose";
import { Server } from "http";
import { envVers } from "./app/config/env";
import { app } from "./app";
import { seedAdmin } from "./app/config/seedAdmin";
import "dotenv/config";

let server: Server;

const boostServer = async () => {
  try {
    await mongoose.connect(envVers.MONGO_URI);
    console.log("MongoDb Connected Successfully");
    await seedAdmin();
    server = app.listen(Number(envVers.PORT), "0.0.0.0", () => {
      console.log("Server runing successfully");
      console.log(`http://localhost:${envVers.PORT}`);
    });
  } catch (error: any) {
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

process.on("uncaughtException", (error: any) => {
  console.error("Uncaught Exception:", error);

  const cloudinaryError = error?.error || error;

  // Check if this is a Cloudinary upload error (e.g. file size too large or upload failures)
  const isCloudinaryError =
    cloudinaryError &&
    (cloudinaryError.http_code === 400 ||
      cloudinaryError.http_code === 404 ||
      cloudinaryError.http_code === 499 ||
      cloudinaryError.name === "TimeoutError" ||
      (cloudinaryError.message && cloudinaryError.message.includes("cloudinary")) ||
      (cloudinaryError.message && cloudinaryError.message.includes("File size too large")) ||
      (cloudinaryError.message && cloudinaryError.message.includes("Request Timeout"))
    );

  if (isCloudinaryError) {
    console.warn("⚠️ Safe to ignore: Uncaught exception from Cloudinary upload. Keeping server alive.");
    return;
  }

  console.log("UncaughtException detected... Server shutting down.");
  if (server) {
    server.close(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});

process.on("unhandledRejection", (reason: any, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);

  const cloudinaryError = reason?.error || reason;

  // Check if this is a Cloudinary upload error (e.g. file size too large or upload failures)
  const isCloudinaryError =
    cloudinaryError &&
    (cloudinaryError.http_code === 400 ||
      cloudinaryError.http_code === 404 ||
      cloudinaryError.http_code === 499 ||
      cloudinaryError.name === "TimeoutError" ||
      (cloudinaryError.message && cloudinaryError.message.includes("cloudinary")) ||
      (cloudinaryError.message && cloudinaryError.message.includes("File size too large")) ||
      (cloudinaryError.message && cloudinaryError.message.includes("Request Timeout"))
    );

  if (isCloudinaryError) {
    console.warn("⚠️ Safe to ignore: Unhandled rejection from Cloudinary upload. Keeping server alive.");
    return;
  }

  console.log("UnhandledRejection detected... Server shutting down.");
  if (server) {
    server.close(() => {
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});
