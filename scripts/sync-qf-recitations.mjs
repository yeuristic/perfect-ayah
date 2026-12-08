import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const outDir = resolve(rootDir, 'public/recitations');

const AUDIO_CDN_BASE = 'https://verses.quran.foundation/';

const RECITATION_BUNDLES = [
  { id: 'juz-1-5', startSurah: 1, endSurah: 4 },
  { id: 'juz-6-24', startSurah: 5, endSurah: 40 },
  { id: 'juz-25-30', startSurah: 41, endSurah: 114 },
];

const ENVIRONMENTS = {
  production: {
    authUrl: 'https://oauth2.quran.foundation/oauth2/token',
    apiBase: 'https://apis.quran.foundation',
    defaultSurahs: Array.from({ length: 114 }, (_, i) => i + 1),
  },
  prelive: {
    authUrl: 'https://prelive-oauth2.quran.foundation/oauth2/token',
    apiBase: 'https://apis-prelive.quran.foundation',
    defaultSurahs: [1, 2],
  },
};

/**
 * Loads `.env` and `.env.local` from workspace root without overriding
 * environment variables that were already provided in the shell.
 */
function loadDotEnvFiles() {
  for (const filename of ['.env', '.env.local']) {
    const filePath = resolve(rootDir, filename);
    if (!existsSync(filePath)) continue;

    const raw = readFileSync(filePath, 'utf8');
    for (const rawLine of raw.split('\n')) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx <= 0) continue;

      const key = line.slice(0, eqIdx).trim();
      let value = line.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      if (!(key in process.env) || process.env[key] === '') {
        process.env[key] = value;
      }
    }
  }
}

function parseCliArgs(argv) {
  let listReciters = false;
  let envOverride = null;
  let surahsArg = null;

  for (const arg of argv) {
    if (arg === '--list-reciters') {
      listReciters = true;
    } else if (arg.startsWith('--env=')) {
      envOverride = arg.slice('--env='.length).trim().toLowerCase();
    } else if (arg.startsWith('--surahs=')) {
      surahsArg = arg.slice('--surahs='.length).trim();
    }
  }

  return { listReciters, envOverride, surahsArg };
}

function parseSurahSelection(surahsArg, fallbackSurahs) {
  if (!surahsArg) return fallbackSurahs;

  const selected = new Set();
  for (const part of surahsArg.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    if (trimmed.includes('-')) {
      const [startStr, endStr] = trimmed.split('-');
      const start = Number(startStr);
      const end = Number(endStr);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > 114 || start > end) {
        throw new Error(`Invalid surah range "${trimmed}". Expected 1-114.`);
      }
      for (let s = start; s <= end; s++) selected.add(s);
    } else {
      const num = Number(trimmed);
      if (!Number.isInteger(num) || num < 1 || num > 114) {
        throw new Error(`Invalid surah number "${trimmed}". Expected 1-114.`);
      }
      selected.add(num);
    }
  }

  return Array.from(selected).sort((a, b) => a - b);
}

function sleep(ms) {
  return new Promise((res) => setTimeout(res, ms));
}

function normalizeLabel(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[`'’\-_.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAudioUrl(rawUrl) {
  const url = String(rawUrl ?? '').trim();
  if (!url) return '';
  if (url.startsWith('https://') || url.startsWith('http://')) {
    return url;
  }
  if (url.startsWith('//')) {
    return `https:${url}`;
  }
  const cleanPath = url.replace(/^\/+/, '');
  return `${AUDIO_CDN_BASE}${cleanPath}`;
}

function computeSharedDirectoryPrefix(urls) {
  const nonEmpty = urls.filter((u) => typeof u === 'string' && u.length > 0);
  if (nonEmpty.length === 0) return '';

  const first = nonEmpty[0];
  const lastSlash = first.lastIndexOf('/');
  if (lastSlash < 0) return '';

  const candidate = first.slice(0, lastSlash + 1);
  if (nonEmpty.every((u) => u.startsWith(candidate))) {
    return candidate;
  }
  return '';
}

class QuranFoundationClient {
  constructor({ clientId, clientSecret, authUrl, apiBase, forcedScope }) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.authUrl = authUrl;
    this.apiBase = apiBase;
    this.forcedScope = forcedScope || null;
    this.activeScope = forcedScope || 'content.audio.read';
    this.accessToken = null;
    this.expiresAtMs = 0;
  }

  async requestToken(scope) {
    const basicAuth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      scope,
    });

    const response = await fetch(this.authUrl, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // Leave null if non-JSON error body
    }

    return { ok: response.ok, status: response.status, text, json };
  }

  async getAccessToken(forceRefresh = false) {
    if (!forceRefresh && this.accessToken && Date.now() < this.expiresAtMs - 120_000) {
      return this.accessToken;
    }

    let res = await this.requestToken(this.activeScope);

    if (
      !res.ok &&
      res.status === 400 &&
      !this.forcedScope &&
      this.activeScope !== 'content' &&
      res.text.toLowerCase().includes('invalid_scope')
    ) {
      console.log('Scope "content.audio.read" rejected, retrying with legacy scope "content"...');
      this.activeScope = 'content';
      res = await this.requestToken(this.activeScope);
    }

    if (!res.ok || !res.json?.access_token) {
      throw new Error(`OAuth2 token request failed (${res.status}): ${res.text}`);
    }

    const expiresInSec = Number(res.json.expires_in) || 3600;
    this.accessToken = res.json.access_token;
    this.expiresAtMs = Date.now() + expiresInSec * 1000;
    return this.accessToken;
  }

  async getJson(path) {
    const url = `${this.apiBase}${path}`;
    const maxAttempts = 4;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const token = await this.getAccessToken(false);
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'x-auth-token': token,
          'x-client-id': this.clientId,
          Accept: 'application/json',
        },
      });

      if (response.status === 401 && attempt < maxAttempts) {
        await this.getAccessToken(true);
        continue;
      }

      if ((response.status === 429 || response.status >= 500) && attempt < maxAttempts) {
        const retryAfterHeader = response.headers.get('retry-after');
        const retryAfterSec = retryAfterHeader ? Number(retryAfterHeader) : 0;
        const backoffMs = retryAfterSec > 0 ? retryAfterSec * 1000 : attempt * 1200;
        await sleep(backoffMs);
        continue;
      }

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`GET ${path} failed (${response.status}): ${body}`);
      }

      return response.json();
    }

    throw new Error(`GET ${path} exceeded retry limit.`);
  }
}

const CURATED_RECITER_MATCHERS = [
  {
    slug: 'husary-muallim',
    envKey: 'QF_RECITER_HUSARY_MUALLIM',
    label: 'Mahmoud Khalil Al-Husary (Muallim)',
    match: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      const style = normalizeLabel(reciter.style);
      return (name.includes('husary') || name.includes('husari')) && style.includes('muallim');
    },
    fallbackMatch: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      const style = normalizeLabel(reciter.style);
      return (name.includes('husary') || name.includes('husari')) && !style.includes('mujawwad');
    },
  },
  {
    slug: 'hani-rifai',
    envKey: 'QF_RECITER_HANI_RIFAI',
    label: 'Hani ar-Rifai (Murattal)',
    match: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      return name.includes('hani') && name.includes('rifai');
    },
  },
  {
    slug: 'alafasy',
    envKey: 'QF_RECITER_ALAFASY',
    label: 'Mishari Rashid Alafasy (Murattal)',
    match: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      return name.includes('afasy') || name.includes('alafasy');
    },
  },
  {
    slug: 'minshawi',
    envKey: 'QF_RECITER_MINSHAWI',
    label: 'Mohamed Siddiq al-Minshawi (Murattal)',
    match: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      const style = normalizeLabel(reciter.style);
      return (
        (name.includes('minshawi') || name.includes('minshawy')) &&
        (style === '' || style.includes('murattal'))
      );
    },
  },
  {
    slug: 'abdulbaset',
    envKey: 'QF_RECITER_ABDULBASET',
    label: 'AbdulBaset AbdulSamad (Murattal)',
    match: (reciter) => {
      const name = normalizeLabel(reciter.reciter_name);
      const style = normalizeLabel(reciter.style);
      const isAbdulBaset =
        name.includes('abdulbaset') ||
        name.includes('abdul baset') ||
        name.includes('abdulbasit') ||
        name.includes('abdul basit');
      return isAbdulBaset && (style === '' || style.includes('murattal'));
    },
  },
];

function resolveCuratedReciters(recitations) {
  const resolved = {};

  for (const spec of CURATED_RECITER_MATCHERS) {
    const overrideId = process.env[spec.envKey];
    let match = null;

    if (overrideId) {
      const numericId = Number(overrideId);
      match = recitations.find((r) => Number(r.id) === numericId) ?? {
        id: numericId,
        reciter_name: spec.label,
        style: 'Override',
      };
    } else {
      match =
        recitations.find((r) => spec.match(r)) ??
        (spec.fallbackMatch ? recitations.find((r) => spec.fallbackMatch(r)) : null);
    }

    if (!match) {
      const available = recitations
        .map((r) => `  - id=${r.id}: ${r.reciter_name} (${r.style || 'Default'})`)
        .join('\n');
      throw new Error(
        `Could not match reciter "${spec.label}" (${spec.slug}).\n` +
          `Set ${spec.envKey}=<id> in .env using one of the IDs below:\n${available}`
      );
    }

    resolved[spec.slug] = {
      recitationId: Number(match.id),
      reciterName: match.reciter_name,
      style: match.style || 'Murattal',
    };
  }

  return resolved;
}

function buildOrderedSurahArray(ayahMap) {
  const maxAyah = Math.max(0, ...ayahMap.keys());
  const urls = [];
  for (let a = 1; a <= maxAyah; a++) {
    urls.push(ayahMap.get(a) ?? '');
  }
  return urls;
}

async function fetchAllSurahsForReciter(client, recitationId) {
  const surahAyahMaps = new Map();
  let page = 1;

  while (true) {
    const query = page === 1 ? '' : `?page=${page}`;
    const data = await client.getJson(`/content/api/v4/quran/recitations/${recitationId}${query}`);

    const files = Array.isArray(data?.audio_files) ? data.audio_files : [];
    for (const file of files) {
      const verseKey = String(file.verse_key ?? '');
      const [surahStr, ayahStr] = verseKey.split(':');
      const surahNum = Number(surahStr);
      const ayahNum = Number(ayahStr);
      if (!Number.isInteger(surahNum) || !Number.isInteger(ayahNum) || surahNum < 1 || ayahNum < 1) {
        continue;
      }

      const normalizedUrl = normalizeAudioUrl(file.url);
      if (!normalizedUrl) continue;

      if (!surahAyahMaps.has(surahNum)) {
        surahAyahMaps.set(surahNum, new Map());
      }
      surahAyahMaps.get(surahNum).set(ayahNum, normalizedUrl);
    }

    const nextPage = data?.pagination?.next_page;
    if (!nextPage || nextPage <= page) {
      break;
    }
    page = nextPage;
  }

  const result = new Map();
  for (const [surahNum, ayahMap] of surahAyahMaps.entries()) {
    result.set(surahNum, buildOrderedSurahArray(ayahMap));
  }
  return result;
}

async function fetchSurahUrlsForReciter(client, recitationId, surahNumber) {
  const ayahUrlMap = new Map();
  let page = 1;

  while (true) {
    const data = await client.getJson(
      `/content/api/v4/quran/recitations/${recitationId}?chapter_number=${surahNumber}&page=${page}`
    );

    const files = Array.isArray(data?.audio_files) ? data.audio_files : [];
    for (const file of files) {
      const verseKey = String(file.verse_key ?? '');
      const parts = verseKey.split(':');
      const ayahNum = Number(parts[1]);
      if (!Number.isInteger(ayahNum) || ayahNum < 1) continue;

      const normalizedUrl = normalizeAudioUrl(file.url);
      if (normalizedUrl) {
        ayahUrlMap.set(ayahNum, normalizedUrl);
      }
    }

    const nextPage = data?.pagination?.next_page;
    if (!nextPage || nextPage <= page) {
      break;
    }
    page = nextPage;
  }

  return buildOrderedSurahArray(ayahUrlMap);
}

async function main() {
  loadDotEnvFiles();
  const { listReciters, envOverride, surahsArg } = parseCliArgs(process.argv.slice(2));

  const clientId = process.env.QF_CLIENT_ID?.trim();
  const clientSecret = process.env.QF_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    console.error(
      [
        'Missing Quran Foundation API credentials (QF_CLIENT_ID / QF_CLIENT_SECRET).',
        '',
        'Setup steps:',
        '  1. Create an app at https://dev-console.quran.foundation/projects/new',
        '  2. Copy .env.example to .env and fill in QF_CLIENT_ID and QF_CLIENT_SECRET',
        '  3. Re-run: npm run sync:recitations',
      ].join('\n')
    );
    process.exit(1);
  }

  const envName = (envOverride || process.env.QF_ENV || 'production').trim().toLowerCase();
  const envConfig = ENVIRONMENTS[envName];
  if (!envConfig) {
    console.error(`Invalid QF_ENV "${envName}". Expected "production" or "prelive".`);
    process.exit(1);
  }

  const client = new QuranFoundationClient({
    clientId,
    clientSecret,
    authUrl: envConfig.authUrl,
    apiBase: envConfig.apiBase,
    forcedScope: process.env.QF_SCOPE?.trim(),
  });

  console.log(`Authenticating with Quran Foundation (${envName})...`);
  const recitationsPayload = await client.getJson('/content/api/v4/resources/recitations');
  const recitations = Array.isArray(recitationsPayload?.recitations)
    ? recitationsPayload.recitations
    : [];

  if (listReciters) {
    console.log(`Found ${recitations.length} ayah-by-ayah recitations:\n`);
    for (const r of recitations) {
      console.log(`  id=${String(r.id).padEnd(4)} | ${r.reciter_name} (${r.style || 'Default'})`);
    }
    return;
  }

  const resolvedReciters = resolveCuratedReciters(recitations);
  const reciterSlugs = Object.keys(resolvedReciters);
  console.log('Matched 5 curated Qaris:');
  for (const [slug, info] of Object.entries(resolvedReciters)) {
    console.log(`  - ${slug}: id=${info.recitationId} (${info.reciterName} · ${info.style})`);
  }

  const targetSurahs = parseSurahSelection(surahsArg, envConfig.defaultSurahs);
  const targetSurahSet = new Set(targetSurahs);

  /** @type {Record<string, Map<number, string[]>>} */
  const reciterSurahData = {};

  if (envName === 'production' && !surahsArg) {
    console.log('\nFetching full-Quran audio catalog per Qari (5 requests total)...');
    for (const slug of reciterSlugs) {
      const info = resolvedReciters[slug];
      console.log(`  Fetching ${slug} (id=${info.recitationId})...`);
      reciterSurahData[slug] = await fetchAllSurahsForReciter(client, info.recitationId);
    }
  } else {
    for (const slug of reciterSlugs) {
      reciterSurahData[slug] = new Map();
    }
    for (let i = 0; i < targetSurahs.length; i++) {
      const surahNumber = targetSurahs[i];
      console.log(`Syncing Surah ${surahNumber} (${i + 1}/${targetSurahs.length})...`);
      for (const slug of reciterSlugs) {
        const urls = await fetchSurahUrlsForReciter(
          client,
          resolvedReciters[slug].recitationId,
          surahNumber
        );
        reciterSurahData[slug].set(surahNumber, urls);
      }
    }
  }

  mkdirSync(outDir, { recursive: true });
  const bundleSummaries = [];

  for (const bundle of RECITATION_BUNDLES) {
    const bundleSurahNums = [];
    for (let s = bundle.startSurah; s <= bundle.endSurah; s++) {
      if (targetSurahSet.has(s)) bundleSurahNums.push(s);
    }
    if (bundleSurahNums.length === 0) continue;

    const baseUrls = {};
    const surahsPayload = {};
    let totalAyahCount = 0;

    for (const slug of reciterSlugs) {
      const allUrlsInBundle = [];
      for (const s of bundleSurahNums) {
        const list = reciterSurahData[slug].get(s) ?? [];
        allUrlsInBundle.push(...list);
      }
      baseUrls[slug] = computeSharedDirectoryPrefix(allUrlsInBundle);
    }

    for (const s of bundleSurahNums) {
      const entry = {};
      for (const slug of reciterSlugs) {
        const prefix = baseUrls[slug];
        const rawList = reciterSurahData[slug].get(s) ?? [];
        entry[slug] = prefix
          ? rawList.map((u) => (u.startsWith(prefix) ? u.slice(prefix.length) : u))
          : rawList;
      }
      totalAyahCount += (entry[reciterSlugs[0]] ?? []).length;
      surahsPayload[String(s)] = entry;
    }

    const bundleJson = JSON.stringify({
      bundle: bundle.id,
      surahRange: [bundle.startSurah, bundle.endSurah],
      baseUrls,
      surahs: surahsPayload,
    });

    const outPath = resolve(outDir, `${bundle.id}.json`);
    writeFileSync(outPath, bundleJson, 'utf8');
    const sizeKb = (Buffer.byteLength(bundleJson, 'utf8') / 1024).toFixed(1);
    console.log(
      `Wrote public/recitations/${bundle.id}.json (${bundleSurahNums.length} surahs, ${totalAyahCount} ayahs, ${sizeKb} KB)`
    );

    bundleSummaries.push({
      id: bundle.id,
      file: `/recitations/${bundle.id}.json`,
      surahRange: [bundle.startSurah, bundle.endSurah],
      surahCount: bundleSurahNums.length,
      ayahCount: totalAyahCount,
      bytes: Buffer.byteLength(bundleJson, 'utf8'),
    });
  }

  const manifestFile = resolve(outDir, 'manifest.json');
  writeFileSync(
    manifestFile,
    JSON.stringify(
      {
        environment: envName,
        syncedAt: new Date().toISOString(),
        bundles: bundleSummaries,
        reciters: resolvedReciters,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`\nDone! Wrote ${bundleSummaries.length} Juz bundle(s) and manifest.json to public/recitations/.`);
}

main().catch((err) => {
  console.error('\nRecitation sync failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
