#!/usr/bin/env node
// Tells Bing (and the other IndexNow engines) which pages changed.
//
//   node scripts/indexnow/indexnow.mjs https://www.rabbitaitv.com/pricing …   precise addresses
//   node scripts/indexnow/indexnow.mjs --since-days 3                        sitemap pages changed in the last 3 days
//   node scripts/indexnow/indexnow.mjs --all                                 every page of the sitemap
//   add --dry-run to print what would be sent without sending anything
//
// Other options: --sitemap <url or file> (default: the live sitemap),
// --key-retries <n> (wait for the key file after a deploy, 10 s apart).
// Only https://www.rabbitaitv.com/… addresses are accepted: any other domain
// stops the run before anything is sent.

import { readFile } from 'node:fs/promises';
import {
    ENDPOINT, HOST, KEY, KEY_LOCATION, SITEMAP_URL,
    buildPayload, chunk, isAccepted, parseSitemap, selectRecent, validateUrls,
} from './lib.mjs';

const USAGE = `Usage:
  node scripts/indexnow/indexnow.mjs [--dry-run] <url> [<url> …]
  node scripts/indexnow/indexnow.mjs [--dry-run] --since-days <n> [--sitemap <url|file>]
  node scripts/indexnow/indexnow.mjs [--dry-run] --all [--sitemap <url|file>]`;

function fail(message, code = 1) {
    console.error(`IndexNow: ${message}`);
    process.exit(code);
}

function parseArgs(argv) {
    const opts = { dryRun: false, sinceDays: null, all: false, sitemap: SITEMAP_URL, keyRetries: 0, urls: [] };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        const next = () => {
            if (i + 1 >= argv.length) fail(`${a} needs a value\n${USAGE}`, 2);
            return argv[++i];
        };
        if (a === '--dry-run') opts.dryRun = true;
        else if (a === '--all') opts.all = true;
        else if (a === '--since-days') {
            const v = next();
            if (!/^\d+$/.test(v)) fail(`--since-days needs a whole number, got "${v}"`, 2);
            opts.sinceDays = Number(v);
        } else if (a === '--sitemap') opts.sitemap = next();
        else if (a === '--key-retries') {
            const v = next();
            if (!/^\d+$/.test(v)) fail(`--key-retries needs a whole number, got "${v}"`, 2);
            opts.keyRetries = Number(v);
        } else if (a === '-h' || a === '--help') {
            console.log(USAGE);
            process.exit(0);
        } else if (a.startsWith('--')) fail(`unknown option ${a}\n${USAGE}`, 2);
        else opts.urls.push(a);
    }
    const modes = [opts.urls.length > 0, opts.sinceDays !== null, opts.all].filter(Boolean).length;
    if (modes !== 1) fail(`give either addresses, --since-days <n> or --all\n${USAGE}`, 2);
    return opts;
}

async function fetchText(url) {
    const res = await fetch(url, { headers: { 'User-Agent': 'rabbitaitv-indexnow/1.0' }, redirect: 'follow' });
    if (!res.ok) throw new Error(`${url} answered HTTP ${res.status}`);
    return res.text();
}

async function readSitemapEntries(source, depth = 0) {
    const xml = /^https?:\/\//.test(source) ? await fetchText(source) : await readFile(source, 'utf8');
    const parsed = parseSitemap(xml);
    if (parsed.kind === 'urlset') return parsed.entries;
    if (depth > 0) throw new Error('nested sitemap index');
    const nested = [];
    for (const loc of parsed.sitemaps) nested.push(...(await readSitemapEntries(loc, depth + 1)));
    return nested;
}

async function checkKeyFile(retries) {
    for (let attempt = 0; ; attempt++) {
        try {
            const body = await fetchText(`${KEY_LOCATION}?check=${Date.now()}`);
            if (body.trim() === KEY) return;
            throw new Error(`${KEY_LOCATION} does not contain the key`);
        } catch (e) {
            if (attempt >= retries) throw e;
            console.log(`Key file not ready (${e.message}), retrying in 10 s…`);
            await new Promise((r) => setTimeout(r, 10_000));
        }
    }
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));

    let candidates;
    if (opts.urls.length) {
        candidates = opts.urls;
    } else {
        const entries = await readSitemapEntries(opts.sitemap);
        if (opts.all) {
            candidates = entries.map((e) => e.loc);
            console.log(`Sitemap: ${entries.length} pages.`);
        } else {
            const { recent, undated } = selectRecent(entries, opts.sinceDays);
            candidates = recent.map((e) => e.loc);
            console.log(`Sitemap: ${entries.length} pages, ${recent.length} changed in the last ${opts.sinceDays} day(s)` +
                (undated.length ? `, ${undated.length} without a date (skipped).` : '.'));
        }
    }

    const { valid, rejected } = validateUrls(candidates);
    if (rejected.length) {
        for (const r of rejected) console.error(`  refused: ${r.url} (${r.reason})`);
        fail(`${rejected.length} address(es) refused, nothing sent.`, 2);
    }
    if (!valid.length) {
        console.log('Nothing to send.');
        return;
    }

    console.log(`${opts.dryRun ? 'Would send' : 'Sending'} ${valid.length} address(es) for ${HOST}:`);
    for (const u of valid) console.log(`  ${u}`);

    if (opts.dryRun) {
        console.log(`Dry run: nothing sent (endpoint ${ENDPOINT}, key file ${KEY_LOCATION}).`);
        return;
    }

    await checkKeyFile(opts.keyRetries);

    for (const batch of chunk(valid)) {
        const res = await fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json; charset=utf-8' },
            body: JSON.stringify(buildPayload(batch)),
        });
        const text = (await res.text()).slice(0, 500);
        if (!isAccepted(res.status)) fail(`IndexNow answered HTTP ${res.status}${text ? `: ${text}` : ''}`);
        console.log(`IndexNow answered HTTP ${res.status} for ${batch.length} address(es).`);
    }
}

main().catch((e) => fail(e.message));
