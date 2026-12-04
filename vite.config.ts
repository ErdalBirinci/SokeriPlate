import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const SW_PLACEHOLDER = '__BUILD_HASH__';

// One read of the release number for both consumers: status.json (the hub's
// chip) and the about block in the app. A bump in package.json reaches both.
const { version: appVersion } = JSON.parse(readFileSync('package.json', 'utf8')) as {
  version: string;
};

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? listFiles(path) : Promise.resolve([path]);
    }),
  );
  return nested.flat();
}

/**
 * The offline cache has to roll whenever anything a visitor can load changes,
 * and this used to be `sokeriplate-shell-v14`, a number edited by hand. Hashing
 * the build output makes a stale cache impossible: a different build produces a
 * different cache name, and the activate handler deletes the old one.
 */
function serviceWorkerCacheVersion(): Plugin {
  return {
    name: 'service-worker-cache-version',
    apply: 'build',
    async closeBundle() {
      const outDir = 'dist';
      const files = (await listFiles(outDir)).filter(
        (file) => !file.endsWith('sw.js') && !file.endsWith('.map'),
      );

      const hash = createHash('sha256');
      for (const file of files.sort()) {
        hash.update(relative(outDir, file).split('\\').join('/'));
        hash.update(await readFile(file));
      }

      const version = hash.digest('hex').slice(0, 12);
      const swPath = join(outDir, 'sw.js');
      const source = await readFile(swPath, 'utf8');

      if (!source.includes(SW_PLACEHOLDER)) {
        throw new Error(
          `dist/sw.js does not contain ${SW_PLACEHOLDER}, so the cache version cannot be set and returning visitors would keep the old cache.`,
        );
      }

      await writeFile(swPath, source.split(SW_PLACEHOLDER).join(version));
      console.log(`service worker cache name: sokeriplate-shell-${version}`);

      // Written after the hash, so it does not feed the cache name: the hub
      // fetches this to show which build a visitor is looking at.
      await writeFile(
        join(outDir, 'status.json'),
        `${JSON.stringify(
          {
            name: 'SokeriPlate',
            title: 'SokeriPlate',
            url: 'https://erdalbirinci.github.io/SokeriPlate/',
            version: appVersion,
          },
          null,
          2,
        )}\n`,
      );
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  // Project Pages: https://<user>.github.io/SokeriPlate/. The preview server
  // must use the built base path too, otherwise its hashed assets 404.
  base: command === 'build' || isPreview ? '/SokeriPlate/' : '/',
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [react(), serviceWorkerCacheVersion()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
}));
