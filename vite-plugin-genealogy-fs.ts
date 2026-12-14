import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';

interface GenealogyConfig {
  usersFile: string;
  surnamesFile: string;
  familiesDir: string;
  imagesDir: string;
}

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

function loadConfig(rootDir: string): {
  usersFile: string;
  surnamesFile: string;
  familiesDir: string;
  imagesDir: string;
  raw: GenealogyConfig;
} {
  const configPath = path.join(rootDir, 'genealogy.config.json');
  const defaults: GenealogyConfig = {
    usersFile: 'data/users.md',
    surnamesFile: 'data/surnames.md',
    familiesDir: 'data/families',
    imagesDir: 'data/images',
  };

  let raw = defaults;
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as Partial<GenealogyConfig>;
      raw = {
        usersFile: parsed.usersFile || defaults.usersFile,
        surnamesFile: parsed.surnamesFile || defaults.surnamesFile,
        familiesDir: parsed.familiesDir || defaults.familiesDir,
        imagesDir: parsed.imagesDir || defaults.imagesDir,
      };
    } catch {
      raw = defaults;
    }
  }

  return {
    usersFile: path.resolve(rootDir, raw.usersFile),
    surnamesFile: path.resolve(rootDir, raw.surnamesFile),
    familiesDir: path.resolve(rootDir, raw.familiesDir),
    imagesDir: path.resolve(rootDir, raw.imagesDir),
    raw,
  };
}

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf-8');
        resolve((text ? JSON.parse(text) : {}) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, data: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,64}$/.test(id);
}

function safeResolve(baseDir: string, ...segments: string[]): string | null {
  const resolvedBase = path.resolve(baseDir);
  const target = path.resolve(resolvedBase, ...segments);
  const rel = path.relative(resolvedBase, target);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    return null;
  }
  return target;
}

async function handleMarkdownFileEndpoint(
  req: IncomingMessage,
  res: ServerResponse,
  method: string,
  filePath: string
): Promise<boolean> {
  if (method === 'GET') {
    const content = fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf-8') : '';
    sendJson(res, 200, { content });
    return true;
  }
  if (method === 'PUT') {
    const body = await readJsonBody<{ content?: string }>(req);
    if (typeof body.content !== 'string') {
      sendJson(res, 400, { error: 'Missing content' });
      return true;
    }
    fs.writeFileSync(filePath, body.content, 'utf-8');
    sendJson(res, 200, { ok: true });
    return true;
  }
  return false;
}

function attachMiddleware(middlewares: Connect.Server, rootDir: string): void {
  middlewares.use(async (req, res, next) => {
    const rawUrl = req.url || '';
    const pathname = rawUrl.split('?')[0];
    const method = (req.method || 'GET').toUpperCase();

    const cfg = loadConfig(rootDir);
    fs.mkdirSync(path.dirname(cfg.usersFile), { recursive: true });
    fs.mkdirSync(path.dirname(cfg.surnamesFile), { recursive: true });
    fs.mkdirSync(cfg.familiesDir, { recursive: true });
    fs.mkdirSync(cfg.imagesDir, { recursive: true });

    try {
      // Serve images from configured imagesDir via /data/images/...
      if (pathname.startsWith('/data/images/') && method === 'GET') {
        const relImg = decodeURIComponent(pathname.slice('/data/images/'.length));
        const target = safeResolve(cfg.imagesDir, relImg);
        if (!target || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
          res.statusCode = 404;
          res.end('Image not found');
          return;
        }
        const ext = path.extname(target).toLowerCase();
        res.statusCode = 200;
        res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(target).pipe(res);
        return;
      }

      if (pathname === '/__api/config' && method === 'GET') {
        sendJson(res, 200, {
          ...cfg.raw,
          resolved: {
            usersFile: cfg.usersFile,
            surnamesFile: cfg.surnamesFile,
            familiesDir: cfg.familiesDir,
            imagesDir: cfg.imagesDir,
          },
        });
        return;
      }

      if (pathname === '/__api/users') {
        if (await handleMarkdownFileEndpoint(req, res, method, cfg.usersFile)) return;
      }

      if (pathname === '/__api/surnames') {
        if (await handleMarkdownFileEndpoint(req, res, method, cfg.surnamesFile)) return;
      }

      if (pathname === '/__api/families' && method === 'GET') {
        const entries = fs.readdirSync(cfg.familiesDir, { withFileTypes: true });
        const families = entries
          .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((entry) => {
            const id = entry.name.slice(0, -3);
            const content = fs.readFileSync(path.join(cfg.familiesDir, entry.name), 'utf-8');
            return { id, filename: entry.name, content };
          });
        sendJson(res, 200, { families });
        return;
      }

      if (pathname.startsWith('/__api/families/')) {
        const id = decodeURIComponent(pathname.slice('/__api/families/'.length));
        if (!isValidId(id)) {
          sendJson(res, 400, { error: 'Invalid family id (use a-z, A-Z, 0-9, _, -)' });
          return;
        }
        const target = safeResolve(cfg.familiesDir, `${id}.md`);
        if (!target) {
          sendJson(res, 400, { error: 'Invalid path' });
          return;
        }

        if (method === 'PUT') {
          const body = await readJsonBody<{ content?: string }>(req);
          if (typeof body.content !== 'string') {
            sendJson(res, 400, { error: 'Missing content' });
            return;
          }
          fs.writeFileSync(target, body.content, 'utf-8');
          const imgDir = safeResolve(cfg.imagesDir, id);
          if (imgDir) {
            fs.mkdirSync(imgDir, { recursive: true });
          }
          sendJson(res, 200, { ok: true, id, filename: `${id}.md` });
          return;
        }

        if (method === 'DELETE') {
          if (fs.existsSync(target)) {
            fs.unlinkSync(target);
          }
          sendJson(res, 200, { ok: true });
          return;
        }
      }

      if (pathname.startsWith('/__api/images/') && method === 'POST') {
        const familyId = decodeURIComponent(pathname.slice('/__api/images/'.length));
        if (!isValidId(familyId)) {
          sendJson(res, 400, { error: 'Invalid family id' });
          return;
        }
        const body = await readJsonBody<{ filename?: string; dataUrl?: string }>(req);
        if (!body.dataUrl || !body.filename) {
          sendJson(res, 400, { error: 'Missing filename or dataUrl' });
          return;
        }

        const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(body.dataUrl);
        if (!match) {
          sendJson(res, 400, { error: 'Invalid image dataUrl' });
          return;
        }

        const safeName = body.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
        const familyImgDir = safeResolve(cfg.imagesDir, familyId);
        const target = familyImgDir ? safeResolve(familyImgDir, safeName) : null;
        if (!familyImgDir || !target) {
          sendJson(res, 400, { error: 'Invalid image path' });
          return;
        }

        fs.mkdirSync(familyImgDir, { recursive: true });
        const buffer = Buffer.from(match[2], 'base64');
        fs.writeFileSync(target, buffer);

        const relPath = `images/${familyId}/${safeName}`;
        sendJson(res, 200, { ok: true, path: relPath, url: `/data/${relPath}` });
        return;
      }

      next();
    } catch (error) {
      sendJson(res, 500, {
        error: error instanceof Error ? error.message : 'Internal filesystem bridge error',
      });
    }
  });
}

export function genealogyFsPlugin(): Plugin {
  return {
    name: 'genealogy-fs-bridge',
    configureServer(server) {
      attachMiddleware(server.middlewares, server.config.root);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, server.config.root);
    },
  };
}
