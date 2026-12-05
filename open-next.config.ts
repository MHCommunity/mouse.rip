import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import { withRegionalCache } from '@opennextjs/cloudflare/overrides/incremental-cache/regional-cache';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';
import type { IncrementalCache } from '@opennextjs/aws/types/overrides.js';
import { getPathFromRouteCacheKey } from '@opennextjs/aws/utils/routeCacheKey.js';

declare global {
  var __BUILD_TIMESTAMP_MS__: number;
}

const regionalCache = withRegionalCache(
  {
    name: 'regional-entity-pages',
    async get() {
      return null;
    },
    async set() {},
    async delete() {},
  },
  {
    mode: 'long-lived',
    defaultLongLivedTtlSec: 86400,
    shouldLazilyUpdateOnCacheHit: false,
  },
);

function isEntityPage(key: string): boolean {
  return /^\/?(?:items|mice)\/[^/]+$/.test(getPathFromRouteCacheKey(key));
}

function regionalKey(key: string): string {
  // Next's build ID is stable across data refreshes. The Worker build timestamp
  // keeps the regional cache separate for each release, including data-only builds.
  return `${globalThis.__BUILD_TIMESTAMP_MS__}/${key}`;
}

const incrementalCache: IncrementalCache = {
  // OpenNext uses this name to stage the prerendered entries as Worker assets.
  name: staticAssetsIncrementalCache.name,
  async get(key, cacheType) {
    const asset = await staticAssetsIncrementalCache.get(key, cacheType);
    return asset ?? (isEntityPage(key) ? regionalCache.get(regionalKey(key), cacheType) : null);
  },
  async set(key, value, cacheType) {
    if (isEntityPage(key)) await regionalCache.set(regionalKey(key), value, cacheType);
  },
  async delete(key) {
    if (isEntityPage(key)) await regionalCache.delete(regionalKey(key));
  },
};

export default defineCloudflareConfig({
  incrementalCache,
});
