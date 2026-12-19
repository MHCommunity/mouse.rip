import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readFile } from 'node:fs/promises';
import { assetRoot } from './http';
// Only the manifest and an exact match from it ever reach the asset binding.
export async function readAsset(file: string) {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers')
    return readFile(process.cwd() + '/build/agents' + file, 'utf8');
  const assets = getCloudflareContext().env.ASSETS;
  if (!assets) throw new Error('Missing Workers ASSETS binding');
  const response = await assets.fetch('http://assets.local/' + assetRoot + file);
  if (!response.ok) throw new Error('Missing agent asset ' + file);
  return response.text();
}
