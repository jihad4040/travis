import fs from "fs";
import path from "path";

const GB = 1024 ** 3;
const MB = 1024 ** 2;

export interface DiskStats {
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  freeGb: number;
  usedGb: number;
  usedPercent: number;
}

/**
 * Return disk usage stats for the filesystem that contains `targetPath`.
 * Uses fs.statfsSync (Node ≥19.6). Gracefully degrades on older Node versions.
 */
export const getDiskStats = (targetPath: string): DiskStats | null => {
  try {
    const stat = (fs as any).statfsSync(path.resolve(targetPath));
    const totalBytes: number = stat.blocks * stat.bsize;
    const freeBytes: number  = stat.bfree  * stat.bsize;
    const usedBytes = totalBytes - freeBytes;
    return {
      totalBytes,
      freeBytes,
      usedBytes,
      freeGb: freeBytes / GB,
      usedGb: usedBytes / GB,
      usedPercent: totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0,
    };
  } catch {
    return null; // statfsSync not available (<Node 19.6) or path error
  }
};

/** Log a human-readable disk usage summary to the console. */
export const logDiskUsage = (uploadDir: string): void => {
  const stats = getDiskStats(uploadDir);
  if (!stats) {
    console.log("[storage] Disk stats unavailable (requires Node ≥19.6)");
    return;
  }
  const bar = buildBar(stats.usedPercent);
  console.log(
    `[storage] Disk usage  ${bar}  ${stats.usedPercent.toFixed(1)}%  ` +
    `(${(stats.usedGb).toFixed(1)} GB used / ${(stats.totalBytes / GB).toFixed(1)} GB total · ` +
    `${stats.freeGb.toFixed(1)} GB free)`,
  );
};

/**
 * Warn if free disk space falls below the configured threshold.
 * Throws an AppError if below the CRITICAL level (10 % of threshold).
 */
export const assertSufficientDisk = (
  uploadDir: string,
  minFreeGb: number,
): void => {
  const stats = getDiskStats(uploadDir);
  if (!stats) return; // can't check — skip

  if (stats.freeGb < minFreeGb * 0.1) {
    throw new Error(
      `CRITICAL: Only ${stats.freeGb.toFixed(2)} GB free. ` +
      `Upload directory: ${uploadDir}. Minimum required: ${minFreeGb} GB.`,
    );
  }

  if (stats.freeGb < minFreeGb) {
    console.warn(
      `[storage] LOW DISK SPACE WARNING: ${stats.freeGb.toFixed(2)} GB free ` +
      `(threshold: ${minFreeGb} GB). Consider freeing disk space or expanding storage.`,
    );
  }
};

/** Walk uploadDir and compute the total size of stored files. */
export const computeUploadDirSize = (uploadDir: string): number => {
  let total = 0;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else {
        try { total += fs.statSync(full).size; } catch { /* skip locked files */ }
      }
    }
  };
  try { walk(path.resolve(uploadDir)); } catch { /* dir may not exist yet */ }
  return total;
};

/** Log the size of the uploads directory (call periodically or on startup). */
export const logUploadDirSize = (uploadDir: string): void => {
  const bytes = computeUploadDirSize(uploadDir);
  const gb = bytes / GB;
  const mb = bytes / MB;
  const label = gb >= 1 ? `${gb.toFixed(2)} GB` : `${mb.toFixed(1)} MB`;
  console.log(`[storage] Upload directory size: ${label} (${uploadDir})`);
};

const buildBar = (pct: number, width = 20): string => {
  const filled = Math.round((pct / 100) * width);
  return "[" + "█".repeat(filled) + "░".repeat(width - filled) + "]";
};
