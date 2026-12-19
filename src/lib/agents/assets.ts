import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readFile } from 'node:fs/promises';
import { assetRoot, bucketFor } from './http';

// Callers pass a fixed filename or an exact match from the public manifest.
export async function readAsset(file: string) {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers')
    return readFile(process.cwd() + '/build/agents' + file, 'utf8');
  const assets = getCloudflareContext().env.ASSETS;
  if (!assets) throw new Error('Missing Workers ASSETS binding');
  const key = bucketFor(file);
  const response = await assets.fetch('http://assets.local/' + assetRoot + key);
  if (!response.ok) throw new Error('Missing agent asset ' + file);
  if (key === file) return response.text();
  const pages = await response.json<Record<string, string>>();
  if (!Object.hasOwn(pages, file)) throw new Error('Missing document ' + file);
  return pages[file];
}
