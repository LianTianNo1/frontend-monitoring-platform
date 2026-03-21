import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const [, , appName, distDir] = process.argv;

if (!appName || !distDir) {
  console.error('Usage: node scripts/upload-sourcemaps.mjs <appName> <distDir>');
  process.exit(1);
}

const apiBase = process.env.MONITOR_API_BASE_URL ?? 'http://localhost:3001/api';
const defaultReleaseByApp = {
  admin: '2026.03.21-admin',
  'demo-web': '2026.03.21-demo',
};
const release = process.env.MONITOR_RELEASE ?? defaultReleaseByApp[appName] ?? '2026.03.21';
const dist = process.env.MONITOR_RELEASE_DIST ?? appName;
const assetDir = join(process.cwd(), distDir, 'assets');
const strictUpload = process.env.MONITOR_STRICT_UPLOAD === 'true';

async function main() {
  let files = [];
  try {
    files = await readdir(assetDir);
  } catch {
    console.log(`[upload-sourcemaps] skip ${appName}, no assets dir`);
    return;
  }

  const mapFiles = files.filter((file) => file.endsWith('.map'));
  if (!mapFiles.length) {
    console.log(`[upload-sourcemaps] skip ${appName}, no .map files`);
    return;
  }

  for (const fileName of mapFiles) {
    const content = await readFile(join(assetDir, fileName), 'utf8');
    const response = await fetch(`${apiBase}/releases/sourcemaps`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: release,
        dist,
        fileName,
        content,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      const message = `upload failed for ${fileName}: ${response.status} ${text}`;
      if (strictUpload) {
        throw new Error(message);
      }

      console.warn(`[upload-sourcemaps] ${message}`);
      continue;
    }

    console.log(`[upload-sourcemaps] uploaded ${fileName}`);
  }
}

main().catch((error) => {
  if (strictUpload) {
    console.error(error);
    process.exit(1);
  }

  console.warn(`[upload-sourcemaps] skipped due to error: ${error.message}`);
});
