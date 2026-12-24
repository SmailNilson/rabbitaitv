// node --test "scripts/**/*.test.mjs"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ROUTES, OUT } from './page-dates.mjs';

test('pageDates.json has a real date for every static page of the sitemap', async () => {
    const dates = JSON.parse(await readFile(new URL(`../${OUT}`, import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(dates).sort(), Object.keys(ROUTES).sort());
    const tomorrow = Date.now() + 24 * 60 * 60 * 1000;
    for (const [route, d] of Object.entries(dates)) {
        assert.match(d, /^\d{4}-\d{2}-\d{2}$/, route);
        const t = Date.parse(`${d}T00:00:00Z`);
        assert.ok(!Number.isNaN(t) && t < tomorrow, `${route}: ${d}`);
    }
});

test('every article has a publication date, and an update date that is not earlier', async () => {
    const articles = JSON.parse(await readFile(new URL('../src/data/articles.json', import.meta.url), 'utf8'));
    for (const a of articles) {
        assert.match(a.publishedAt, /^\d{4}-\d{2}-\d{2}/, a.slug);
        if (a.updatedAt) assert.ok(a.updatedAt >= a.publishedAt, `${a.slug}: updatedAt ${a.updatedAt} < publishedAt ${a.publishedAt}`);
    }
});
