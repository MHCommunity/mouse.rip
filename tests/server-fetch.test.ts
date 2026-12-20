import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(import.meta.dir, '..');

describe('server code runs on Cloudflare Workers', () => {
  test("no server fetch asks for redirect: 'error', which Workers refuse", () => {
    // workerd throws "Invalid redirect value, must be one of "follow" or "manual"" before the request is sent, so
    // the fetch fails on every call in production while it works under Node. Use 'manual' and check for a 3xx.
    const offenders: string[] = [];
    for (const dir of ['src/app', 'src/lib']) {
      const files = fs.readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' }) as string[];
      for (const file of files) {
        if (!/\.(?:ts|tsx)$/.test(file)) continue;
        const source = fs.readFileSync(path.join(ROOT, dir, file), 'utf8');
        // A client component's fetch runs in the browser, where 'error' is allowed.
        if (/^\s*['"]use client['"]/.test(source)) continue;
        if (/redirect\s*:\s*['"`]error['"`]/.test(source)) offenders.push(path.join(dir, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});
