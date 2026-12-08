import { DEFAULTS, MODEL_REGISTRY, REFERENCES } from '@tilawa/core';

export { createTilawa, prepareMicrophone } from '@tilawa/core/web';

export async function getDownloadedTiers(): Promise<Array<'lite' | 'full'>> {
  if (typeof caches === 'undefined') {
    return [];
  }

  try {
    const hasCache = await caches.has(DEFAULTS.cacheName);
    if (!hasCache) {
      return [];
    }

    const cache = await caches.open(DEFAULTS.cacheName);
    const downloaded: Array<'lite' | 'full'> = [];

    for (const tier of MODEL_REGISTRY.tiers) {
      if (tier.tier !== 'lite' && tier.tier !== 'full') continue;

      const modelKey = `${tier.id}@${tier.version}/${tier.manifest.file}`;
      const modelRes = await cache.match(`https://tilawa.models/${modelKey}`);
      if (!modelRes) continue;

      const modelLenHeader = modelRes.headers.get('content-length');
      if (modelLenHeader !== null && Number(modelLenHeader) !== tier.bytes) {
        continue;
      }

      const ref = REFERENCES[tier.manifest.inventory as keyof typeof REFERENCES];
      if (ref) {
        const refRes = await cache.match(`https://tilawa.models/${ref.path}`);
        if (!refRes) continue;

        const refLenHeader = refRes.headers.get('content-length');
        if (refLenHeader !== null && Number(refLenHeader) !== ref.bytes) {
          continue;
        }
      }

      downloaded.push(tier.tier);
    }

    return downloaded;
  } catch {
    return [];
  }
}
