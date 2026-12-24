// IndexNow helpers (no dependencies): read a sitemap, pick recent pages, keep
// only this site's addresses, and send them to the IndexNow API.
// Used by scripts/indexnow/indexnow.mjs; tested by lib.test.mjs (node --test).

export const HOST = 'www.rabbitaitv.com';
// Public by design: IndexNow checks that https://HOST/KEY.txt contains it.
export const KEY = 'c0a40e0ff6811e715f56089b1a79002e';
export const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
export const SITEMAP_URL = `https://${HOST}/sitemap.xml`;
export const ENDPOINT = 'https://api.indexnow.org/indexnow';
// IndexNow accepts up to 10,000 URLs per request.
export const MAX_URLS_PER_REQUEST = 10000;

const DAY_MS = 24 * 60 * 60 * 1000;

function decodeXml(text) {
    return text
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&')
        .trim();
}

function tag(block, name) {
    const m = block.match(new RegExp(`<(?:[\\w-]+:)?${name}>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'i'));
    return m ? decodeXml(m[1]) : null;
}

/**
 * Reads a sitemap. Returns { kind: 'urlset', entries: [{ loc, lastmod }] } or
 * { kind: 'index', sitemaps: [loc] } for a sitemap index. lastmod is the raw
 * string, or null when the entry has none.
 */
export function parseSitemap(xml) {
    if (/<(?:[\w-]+:)?sitemapindex[\s>]/i.test(xml)) {
        const sitemaps = [...xml.matchAll(/<(?:[\w-]+:)?sitemap>([\s\S]*?)<\/(?:[\w-]+:)?sitemap>/gi)]
            .map((m) => tag(m[1], 'loc'))
            .filter(Boolean);
        return { kind: 'index', sitemaps };
    }
    const entries = [...xml.matchAll(/<(?:[\w-]+:)?url>([\s\S]*?)<\/(?:[\w-]+:)?url>/gi)]
        .map((m) => ({ loc: tag(m[1], 'loc'), lastmod: tag(m[1], 'lastmod') }))
        .filter((e) => e.loc);
    return { kind: 'urlset', entries };
}

/** Parses a W3C date ("2026-12-22" or "2026-12-22T10:00:00+01:00"); NaN if invalid. */
export function parseLastmod(value) {
    if (!value) return NaN;
    const v = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return Date.parse(`${v}T00:00:00Z`);
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return Date.parse(v);
    return NaN;
}

/**
 * Entries whose lastmod falls within the last `days` calendar days (UTC),
 * today included: with days = 3 on Dec 24 it keeps Dec 21 → Dec 24.
 * Returns { recent, undated } (undated = no or unreadable lastmod).
 */
export function selectRecent(entries, days, now = Date.now()) {
    if (!Number.isInteger(days) || days < 0) throw new Error(`days must be a whole number ≥ 0, got ${days}`);
    const startOfToday = Math.floor(now / DAY_MS) * DAY_MS;
    const cutoff = startOfToday - days * DAY_MS;
    const recent = [];
    const undated = [];
    for (const e of entries) {
        const t = parseLastmod(e.lastmod);
        if (Number.isNaN(t)) undated.push(e);
        else if (t >= cutoff) recent.push(e);
    }
    return { recent, undated };
}

/**
 * Keeps https URLs on `host` only (deduplicated, order kept). Anything else is
 * returned in `rejected` with a reason, so the caller can refuse the run.
 */
export function validateUrls(urls, host = HOST) {
    const valid = [];
    const rejected = [];
    const seen = new Set();
    for (const raw of urls) {
        let u;
        try {
            u = new URL(String(raw).trim());
        } catch {
            rejected.push({ url: raw, reason: 'not a valid address' });
            continue;
        }
        if (u.protocol !== 'https:') rejected.push({ url: raw, reason: 'must start with https://' });
        else if (u.hostname !== host) rejected.push({ url: raw, reason: `other domain (${u.hostname}), only ${host} is allowed` });
        else if (u.username || u.password) rejected.push({ url: raw, reason: 'must not contain a login' });
        else {
            u.hash = '';
            const href = u.href;
            if (!seen.has(href)) {
                seen.add(href);
                valid.push(href);
            }
        }
    }
    return { valid, rejected };
}

/** The JSON body IndexNow expects. */
export function buildPayload(urlList) {
    return { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList };
}

/** IndexNow answers 200 (received) or 202 (received, key check pending). */
export function isAccepted(status) {
    return status === 200 || status === 202;
}

export function chunk(list, size = MAX_URLS_PER_REQUEST) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
}
