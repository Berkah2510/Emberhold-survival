import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

type EntryKind = 'game' | 'app';

const baseDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fmt(n: number): string {
  return n.toLocaleString('en-US');
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function safeReadDir(path: string, label: string, issues: string[]): ReturnType<typeof readdirSync> {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    issues.push(`dossier: ${label} cannot be read`);
    return [];
  }
}

function collectRefusals(dir: string, root: EntryKind, caps: DossierCaps): string[] {
  const issues: string[] = [];
  const capValue = (key: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined =>
    (caps as unknown as Record<string, number | undefined>)[`${root}_${key}`];

  const rootDir = join(dir, root);
  const maxEntries = capValue('max_files') ?? Infinity;
  const maxTotalBytes = capValue('max_bytes') ?? Infinity;
  const maxPathBytes = capValue('path_max_bytes') ?? GAME_PATH_MAX_BYTES;

  if (!isDir(rootDir)) {
    issues.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  } else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    const topCounts = new Map<string, number>();
    let entryCount = 0;
    const pending: string[] = [''];

    while (pending.length > 0) {
      const rel = pending.pop()!;
      const abs = rel === '' ? rootDir : join(rootDir, rel);
      const shown = rel === '' ? `${root}/` : `${root}/${rel}/`;
      for (const entry of safeReadDir(abs, shown, issues)) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > maxPathBytes) {
          longPaths.push(`dossier cap: ${root}/${relPath} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPathBytes)})`);
        }
        entryCount++;
        const top = relPath.split('/')[0]!;
        const st = lstatSync(join(rootDir, relPath));
        if (st.isDirectory()) {
          directories.push(relPath);
          pending.push(relPath);
        } else if (st.isFile()) {
          files.push({ path: relPath, bytes: st.size });
        } else {
          issues.push(`dossier: ${root}/${relPath} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        }
        if (rel !== '') {
          topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
        }
      }
    }

    issues.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) {
      issues.push(`dossier cap: ... and ${fmt(longPaths.length - 5)} more paths under ${root}/ over ${fmt(maxPathBytes)} bytes`);
    }
    if (entryCount > maxEntries) {
      const heaviest = [...topCounts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([top, count]) => `${root}/${top}/ (${fmt(count)})`);
      issues.push(
        `dossier cap: ${root}/ has ${fmt(entryCount)} files and directories (max ${fmt(maxEntries)})${heaviest.length > 0 ? `; the most in ${heaviest.join(', ')}` : ''}`,
      );
    }

    const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
    if (totalBytes > maxTotalBytes) {
      const largest = [...files]
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 3)
        .map((file) => `${root}/${file.path} (${fmt(file.bytes)} bytes)`);
      issues.push(
        `dossier cap: ${root}/'s files come to ${fmt(totalBytes)} bytes (max ${fmt(maxTotalBytes)}); the largest: ${largest.join(', ')}`,
      );
    }

    const indexFile = files.find((file) => file.path === 'index.html');
    if (directories.includes('index.html')) {
      issues.push(`dossier: ${root}/index.html is a directory, not the page`);
    } else if (indexFile === undefined) {
      issues.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    } else if (indexFile.bytes > INDEX_HTML_MAX_BYTES) {
      issues.push(`dossier cap: ${root}/index.html is ${fmt(indexFile.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  if (!isDir(shotsDir)) {
    issues.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = safeReadDir(shotsDir, 'screenshots/', issues)
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();

    if (shots.length === 0) {
      issues.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    }
    if (shots.length > maxShots) {
      issues.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
    }

    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        issues.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const size = lstatSync(shotPath).size;
      if (size > maxShotBytes) {
        issues.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxShotBytes)})`);
      }
      const header = Buffer.alloc(8);
      const fd = openSync(shotPath, 'r');
      try {
        readSync(fd, header, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = header.equals(pngMagic);
      const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
      if (!isPng && !isJpeg) {
        issues.push(
          `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
        );
      }
    }
  }

  return issues;
}

function formatRefusal(dir: string, root: EntryKind, caps: DossierCaps, err: Error): string {
  let reasons: string[] = [];
  try {
    reasons = collectRefusals(dir, root, caps);
  } catch {
    // Ignore traversal errors here; the original dossier error below still reports the failure.
  }
  if (reasons.length === 0) {
    return `main.ts: no dossier.json written: ${err.message}`;
  }
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length === 1 ? '1 reason' : `${reasons.length} reasons`}):`,
    ...reasons.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(baseDir, 'game'), join(outputDir, 'game'), { recursive: true });

  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const screenshotsDir = join(baseDir, 'screenshots');
  if (existsSync(screenshotsDir)) {
    cpSync(screenshotsDir, join(outputDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = buildDossier(outputDir, dossierCaps);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(formatRefusal(outputDir, 'game', dossierCaps, err));
    process.exitCode = 1;
  }
}

main();
