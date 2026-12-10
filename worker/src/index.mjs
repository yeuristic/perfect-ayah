const AUDIO_CDN_BASE = 'https://verses.quran.foundation/';
const CACHE_CONTROL_HEADER = 'public, max-age=86400, s-maxage=86400';

const CURATED_RECITERS = {
  'husary-muallim': 12,
  'hani-rifai': 5,
  alafasy: 7,
  minshawi: 9,
  abdulbaset: 2,
};

const ENVIRONMENTS = {
  production: {
    authUrl: 'https://oauth2.quran.foundation/oauth2/token',
    apiBase: 'https://apis.quran.foundation',
  },
  prelive: {
    authUrl: 'https://prelive-oauth2.quran.foundation/oauth2/token',
    apiBase: 'https://apis-prelive.quran.foundation',
  },
};

/**
 * Isolate-local OAuth2 token cache keyed by `${qfEnv}:${requestedScope}`.
 * @type {Map<string, { token: string, effectiveScope: string, expiresAtMs: number }>}
 */
const tokenCache = new Map();

function getEnvironmentConfig(env) {
  const qfEnv = String(env.QF_ENV || 'production').trim().toLowerCase() === 'prelive'
    ? 'prelive'
    : 'production';
  return { qfEnv, ...ENVIRONMENTS[qfEnv] };
}

function resolveCorsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept',
    Vary: 'Origin',
  };

  if (!origin) {
    return headers;
  }

  const allowedList = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let isAllowed = allowedList.includes(origin);
  if (!isAllowed) {
    try {
      const parsed = new URL(origin);
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
      ) {
        isAllowed = true;
      }
    } catch {
      isAllowed = false;
    }
  }

  if (isAllowed) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function jsonResponse(body, status, corsHeaders, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders,
      ...extraHeaders,
    },
  });
}

function parseSurahNumber(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 && num <= 114 ? num : null;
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

async function requestQfToken(env, authUrl, scope) {
  const clientId = String(env.QF_CLIENT_ID || '').trim();
  const clientSecret = String(env.QF_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    const err = new Error('Missing QF_CLIENT_ID or QF_CLIENT_SECRET');
    err.statusCode = 500;
    throw err;
  }

  const basicAuth = btoa(`${clientId}:${clientSecret}`);
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    scope,
  });

  const response = await fetch(authUrl, {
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
    // Non-JSON upstream error body
  }

  return { ok: response.ok, status: response.status, text, json };
}

async function getAccessToken(env, requestedScope, forceRefresh = false) {
  const { qfEnv, authUrl } = getEnvironmentConfig(env);
  const cacheKey = `${qfEnv}:${requestedScope}`;
  const cached = tokenCache.get(cacheKey);

  if (!forceRefresh && cached && Date.now() < cached.expiresAtMs - 120_000) {
    return cached.token;
  }

  let effectiveScope = cached?.effectiveScope || requestedScope;
  let res = await requestQfToken(env, authUrl, effectiveScope);

  if (
    !res.ok &&
    res.status === 400 &&
    effectiveScope !== 'content' &&
    res.text.toLowerCase().includes('invalid_scope')
  ) {
    effectiveScope = 'content';
    res = await requestQfToken(env, authUrl, effectiveScope);
  }

  if (!res.ok || !res.json?.access_token) {
    const err = new Error(`QF OAuth2 token failed (${res.status})`);
    err.statusCode = 502;
    throw err;
  }

  const expiresInSec = Number(res.json.expires_in) || 3600;
  tokenCache.set(cacheKey, {
    token: res.json.access_token,
    effectiveScope,
    expiresAtMs: Date.now() + expiresInSec * 1000,
  });

  return res.json.access_token;
}

async function fetchQfJson(env, path, scope) {
  const { apiBase } = getEnvironmentConfig(env);
  const clientId = String(env.QF_CLIENT_ID || '').trim();
  const url = `${apiBase}${path}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const token = await getAccessToken(env, scope, attempt > 1);
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'x-auth-token': token,
        'x-client-id': clientId,
        Accept: 'application/json',
      },
    });

    if (response.status === 401 && attempt === 1) {
      continue;
    }

    if (!response.ok) {
      const err = new Error(`Upstream QF API error (${response.status})`);
      err.statusCode = response.status === 429 ? 429 : 502;
      throw err;
    }

    return response.json();
  }

  const err = new Error('Upstream QF API authentication failed');
  err.statusCode = 502;
  throw err;
}

const ARABIC_BASE_LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u0671]/;

function countArabicWordTokens(text) {
  const count = String(text ?? '')
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0 && ARABIC_BASE_LETTER_RE.test(token)).length;
  return count > 0 ? count : 1;
}

async function handleGetSurahText(env, surahNumber) {
  const baseQuery = `language=en&words=true&word_fields=text_qpc_hafs&fields=text_qpc_hafs&per_page=50`;
  const firstPage = await fetchQfJson(
    env,
    `/content/api/v4/verses/by_chapter/${surahNumber}?${baseQuery}&page=1`,
    'content.quran.read'
  );

  let rawVerses = Array.isArray(firstPage?.verses) ? firstPage.verses : [];
  const totalPages = Number(firstPage?.pagination?.total_pages) || 1;
  if (totalPages > 1) {
    const restPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) => i + 2).map((page) =>
        fetchQfJson(
          env,
          `/content/api/v4/verses/by_chapter/${surahNumber}?${baseQuery}&page=${page}`,
          'content.quran.read'
        )
      )
    );
    for (const pageData of restPages) {
      if (Array.isArray(pageData?.verses)) {
        rawVerses = rawVerses.concat(pageData.verses);
      }
    }
  }

  const verses = rawVerses
    .map((v) => {
      const verseKey = String(v?.verse_key ?? '');
      const parts = verseKey.split(':');
      const ayah = Number(parts[1]);
      const words = Array.isArray(v?.words) ? v.words : [];
      const fromWords = words
        .filter((w) => w?.char_type_name !== 'end')
        .map((w) => String(w?.text_qpc_hafs ?? w?.text ?? '').trim())
        .filter(Boolean)
        .join(' ');
      const textUthmani =
        fromWords ||
        String(v?.text_qpc_hafs ?? '')
          .trim()
          .replace(/[\s\u06DD\u0660-\u0669\uFC00-\uFD4F\uFD3E\uFD3F]+$/u, '')
          .trim();
      const wordTranslations = words
        .filter((w) => w?.char_type_name === 'word')
        .map((w) => {
          const text = String(w?.translation?.text ?? '').trim();
          const span = countArabicWordTokens(w?.text_qpc_hafs ?? w?.text);
          return span > 1 ? { text, span } : { text };
        });
      return { ayah, verseKey, textUthmani, wordTranslations };
    })
    .filter((v) => Number.isInteger(v.ayah) && v.ayah >= 1 && v.textUthmani.length > 0)
    .sort((a, b) => a.ayah - b.ayah);

  if (verses.length === 0) {
    const err = new Error(`No verses returned for Surah ${surahNumber}`);
    err.statusCode = 502;
    throw err;
  }

  return {
    surah: surahNumber,
    source: 'quran.foundation',
    script: 'qpc_hafs',
    verses,
  };
}

async function handleGetRecitation(env, qariId, surahNumber) {
  const recitationId = CURATED_RECITERS[qariId];
  const ayahUrlMap = new Map();
  let page = 1;

  while (true) {
    const data = await fetchQfJson(
      env,
      `/content/api/v4/quran/recitations/${recitationId}?chapter_number=${surahNumber}&page=${page}`,
      'content.audio.read'
    );

    const files = Array.isArray(data?.audio_files) ? data.audio_files : [];
    for (const file of files) {
      const verseKey = String(file?.verse_key ?? '');
      const [sStr, aStr] = verseKey.split(':');
      const sNum = Number(sStr);
      const aNum = Number(aStr);
      if (sNum !== surahNumber || !Number.isInteger(aNum) || aNum < 1) {
        continue;
      }
      const normalized = normalizeAudioUrl(file?.url);
      if (normalized) {
        ayahUrlMap.set(aNum, normalized);
      }
    }

    const nextPage = data?.pagination?.next_page;
    if (!nextPage || nextPage <= page) {
      break;
    }
    page = nextPage;
  }

  const maxAyah = Math.max(0, ...ayahUrlMap.keys());
  if (maxAyah === 0) {
    const err = new Error(`No recitation audio returned for ${qariId} Surah ${surahNumber}`);
    err.statusCode = 502;
    throw err;
  }

  const urls = [];
  for (let a = 1; a <= maxAyah; a++) {
    urls.push(ayahUrlMap.get(a) ?? '');
  }

  return {
    surah: surahNumber,
    qariId,
    recitationId,
    source: 'quran.foundation',
    urls,
  };
}

export default {
  async fetch(request, env, ctx) {
    const corsHeaders = resolveCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    if (pathname === '/health') {
      const { qfEnv } = getEnvironmentConfig(env);
      return jsonResponse(
        { ok: true, env: qfEnv, service: 'perfect-ayah-qf-proxy' },
        200,
        corsHeaders,
        { 'Cache-Control': 'no-store' }
      );
    }

    const surahMatch = pathname.match(/^\/api\/quran\/surah\/([^/]+)$/);
    const recMatch = pathname.match(/^\/api\/quran\/recitations\/([^/]+)\/surah\/([^/]+)$/);

    if (!surahMatch && !recMatch) {
      return jsonResponse({ error: 'Not found' }, 404, corsHeaders);
    }

    let surahNumber = null;
    let qariId = null;

    if (surahMatch) {
      surahNumber = parseSurahNumber(surahMatch[1]);
      if (!surahNumber) {
        return jsonResponse({ error: 'Invalid surah number (expected 1-114)' }, 400, corsHeaders);
      }
    } else if (recMatch) {
      qariId = recMatch[1];
      if (!Object.prototype.hasOwnProperty.call(CURATED_RECITERS, qariId)) {
        return jsonResponse({ error: `Unknown qariId "${qariId}"` }, 400, corsHeaders);
      }
      surahNumber = parseSurahNumber(recMatch[2]);
      if (!surahNumber) {
        return jsonResponse({ error: 'Invalid surah number (expected 1-114)' }, 400, corsHeaders);
      }
    }

    const cache = typeof caches !== 'undefined' ? caches.default : null;
    const cacheUrl = new URL(url.toString());
    if (surahMatch) {
      cacheUrl.searchParams.set('cache_v', '3');
    }
    const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });
    if (cache) {
      const cachedRes = await cache.match(cacheKey);
      if (cachedRes) {
        const clonedHeaders = new Headers(cachedRes.headers);
        for (const [k, v] of Object.entries(corsHeaders)) {
          clonedHeaders.set(k, v);
        }
        return new Response(cachedRes.body, {
          status: cachedRes.status,
          headers: clonedHeaders,
        });
      }
    }

    try {
      const payload = surahMatch
        ? await handleGetSurahText(env, surahNumber)
        : await handleGetRecitation(env, qariId, surahNumber);

      const response = jsonResponse(payload, 200, corsHeaders, {
        'Cache-Control': CACHE_CONTROL_HEADER,
      });

      if (cache && ctx?.waitUntil) {
        ctx.waitUntil(cache.put(cacheKey, response.clone()));
      }

      return response;
    } catch (err) {
      const status = Number(err?.statusCode) || 500;
      const message = err instanceof Error ? err.message : 'Internal proxy error';
      return jsonResponse({ error: message }, status, corsHeaders, {
        'Cache-Control': 'no-store',
      });
    }
  },
};
