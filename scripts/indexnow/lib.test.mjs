// node --test scripts/   (no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
    HOST, KEY, KEY_LOCATION, buildPayload, chunk, isAccepted,
    parseLastmod, parseSitemap, selectRecent, validateUrls,
} from './lib.mjs';

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url>
<loc>https://www.rabbitaitv.com</loc>
<lastmod>2026-12-22T09:15:00.000Z</lastmod>
<changefreq>weekly</changefreq>
<priority>1</priority>
</url>
<url><loc>https://www.rabbitaitv.com/pricing</loc><lastmod>2026-12-11</lastmod></url>
<url><loc>https://www.rabbitaitv.com/terms</loc></url>
<url><loc> https://www.rabbitaitv.com/blog?a=1&amp;b=2 </loc><lastmod>2026-12-21</lastmod></url>
<url><loc>https://www.rabbitaitv.com/about</loc><lastmod>not a date</lastmod></url>
</urlset>`;

test('parseSitemap reads every <url> with its lastmod', () => {
    const { kind, entries } = parseSitemap(SITEMAP);
    assert.equal(kind, 'urlset');
    assert.deepEqual(entries, [
        { loc: 'https://www.rabbitaitv.com', lastmod: '2026-12-22T09:15:00.000Z' },
        { loc: 'https://www.rabbitaitv.com/pricing', lastmod: '2026-12-11' },
        { loc: 'https://www.rabbitaitv.com/terms', lastmod: null },
        { loc: 'https://www.rabbitaitv.com/blog?a=1&b=2', lastmod: '2026-12-21' },
        { loc: 'https://www.rabbitaitv.com/about', lastmod: 'not a date' },
    ]);
});

test('parseSitemap recognises a sitemap index', () => {
    const xml = `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
      <sitemap><loc>https://www.rabbitaitv.com/sitemap-1.xml</loc></sitemap>
      <sitemap><loc>https://www.rabbitaitv.com/sitemap-2.xml</loc><lastmod>2026-12-01</lastmod></sitemap>
    </sitemapindex>`;
    assert.deepEqual(parseSitemap(xml), {
        kind: 'index',
        sitemaps: ['https://www.rabbitaitv.com/sitemap-1.xml', 'https://www.rabbitaitv.com/sitemap-2.xml'],
    });
});

test('parseSitemap handles prefixed tags and an empty sitemap', () => {
    const xml = '<s:urlset xmlns:s="http://www.sitemaps.org/schemas/sitemap/0.9"><s:url><s:loc>https://www.rabbitaitv.com/x</s:loc><s:lastmod>2026-01-02</s:lastmod></s:url></s:urlset>';
    assert.deepEqual(parseSitemap(xml).entries, [{ loc: 'https://www.rabbitaitv.com/x', lastmod: '2026-01-02' }]);
    assert.deepEqual(parseSitemap('<urlset></urlset>').entries, []);
});

test('parseLastmod accepts dates and date-times only', () => {
    assert.equal(parseLastmod('2026-12-21'), Date.UTC(2026, 11, 21));
    assert.equal(parseLastmod('2026-12-21T23:30:00+01:00'), Date.UTC(2026, 11, 21, 22, 30));
    assert.ok(Number.isNaN(parseLastmod(null)));
    assert.ok(Number.isNaN(parseLastmod('21/12/2026')));
});

test('selectRecent keeps the last N calendar days, today included', () => {
    const { entries } = parseSitemap(SITEMAP);
    const now = Date.UTC(2026, 11, 24, 18, 0); // Dec 24, 18:00 UTC
    const { recent, undated } = selectRecent(entries, 3, now);
    assert.deepEqual(recent.map((e) => e.loc), [
        'https://www.rabbitaitv.com', // Dec 22
        'https://www.rabbitaitv.com/blog?a=1&b=2', // Dec 21: first day of the window
    ]);
    assert.deepEqual(undated.map((e) => e.loc), ['https://www.rabbitaitv.com/terms', 'https://www.rabbitaitv.com/about']);
});

test('selectRecent with 0 days keeps today only, and a wide window keeps every dated page', () => {
    const { entries } = parseSitemap(SITEMAP);
    const now = Date.UTC(2026, 11, 22, 0, 1);
    assert.deepEqual(selectRecent(entries, 0, now).recent.map((e) => e.loc), ['https://www.rabbitaitv.com']);
    assert.equal(selectRecent(entries, 365, now).recent.length, 3);
    assert.throws(() => selectRecent(entries, -1, now));
    assert.throws(() => selectRecent(entries, 1.5, now));
});

test('validateUrls refuses other domains, http and junk, and removes duplicates', () => {
    const { valid, rejected } = validateUrls([
        'https://www.rabbitaitv.com/pricing',
        'https://www.rabbitaitv.com/pricing#plans',
        'https://rabbitaitv.com/pricing',
        'http://www.rabbitaitv.com/pricing',
        'https://www.civinora.fr/',
        'https://www.rabbitaitv.com.evil.com/',
        'https://user:pw@www.rabbitaitv.com/',
        'pricing',
    ]);
    assert.deepEqual(valid, ['https://www.rabbitaitv.com/pricing']);
    assert.deepEqual(rejected.map((r) => r.url), [
        'https://rabbitaitv.com/pricing',
        'http://www.rabbitaitv.com/pricing',
        'https://www.civinora.fr/',
        'https://www.rabbitaitv.com.evil.com/',
        'https://user:pw@www.rabbitaitv.com/',
        'pricing',
    ]);
});

test('payload, accepted answers and batches', () => {
    assert.deepEqual(buildPayload(['https://www.rabbitaitv.com/']), {
        host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: ['https://www.rabbitaitv.com/'],
    });
    assert.ok(isAccepted(200));
    assert.ok(isAccepted(202));
    for (const s of [400, 403, 422, 429, 500]) assert.ok(!isAccepted(s));
    assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('the key file in public/ holds exactly the key', async () => {
    assert.match(KEY, /^[a-zA-Z0-9-]{8,128}$/);
    const body = await readFile(new URL(`../../public/${KEY}.txt`, import.meta.url), 'utf8');
    assert.equal(body, KEY);
});
