#!/usr/bin/env node
// Writes src/data/pageDates.json: for each static page of the sitemap, the date
// of the last commit that changed the page or a file it imports (followed
// through '@/…' and relative imports, CSS and images left out). The sitemap
// uses these dates as <lastmod>, and IndexNow sends the pages changed recently.
//
//   npm run page-dates            update the file (run it after changing a page, before merging)
//   npm run page-dates -- --check list the pages whose date is out of date (exit 1)
//
// Blog articles are dated by "updatedAt" in src/data/articles.json: bump it when
// an article's content changes. articles.json is not followed here.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const OUT = 'src/data/pageDates.json';

// Sitemap route → its page file(s), relative to the repo root.
export const ROUTES = {
    // Home and Pricing show the plans, which live in src/config/site.ts.
    '/': ['src/app/page.tsx', 'src/config/site.ts'],
    '/pricing': ['src/app/pricing', 'src/config/site.ts'],
    '/free-trial': ['src/app/free-trial'],
    '/blog': ['src/app/blog/page.tsx'],
    '/4klive': ['src/app/4klive'],
    '/setup-guide': ['src/app/setup-guide'],
    '/channels': ['src/app/channels'],
    '/about': ['src/app/about'],
    '/reseller': ['src/app/reseller'],
    '/contact': ['src/app/contact'],
    '/privacy-policy': ['src/app/privacy-policy'],
    '/terms': ['src/app/terms'],
};

// Not followed: dated another way (articles), not content (analytics, images),
// or shared settings that most pages import for a name or a phone number only
// (src/config/site.ts is listed explicitly above for the pages showing the plans).
const SKIP = new Set([
    'src/data/articles.json', OUT, 'src/data/imageManifest.json',
    'src/lib/analytics.ts', 'src/lib/articleImages.ts', 'src/config/site.ts',
]);
const CODE = /\.(tsx?|jsx?|mjs|json|md)$/;
const EXTENSIONS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json', '/index.tsx', '/index.ts', '/index.js'];

function filesIn(rel) {
    const abs = path.join(ROOT, rel);
    if (!existsSync(abs)) throw new Error(`${rel} does not exist`);
    if (statSync(abs).isFile()) return [rel];
    // A route folder: its own files only, not nested routes (sub-folders).
    return readdirSync(abs, { withFileTypes: true })
        .filter((d) => d.isFile() && CODE.test(d.name))
        .map((d) => path.posix.join(rel, d.name));
}

function resolveImport(fromRel, spec) {
    let base;
    if (spec.startsWith('@/')) base = path.posix.join('src', spec.slice(2));
    else if (spec.startsWith('./') || spec.startsWith('../')) base = path.posix.join(path.posix.dirname(fromRel), spec);
    else return null; // package
    for (const ext of EXTENSIONS) {
        const cand = base + ext;
        const abs = path.join(ROOT, cand);
        if (existsSync(abs) && statSync(abs).isFile()) return CODE.test(cand) ? cand : null;
    }
    return null;
}

function dependencies(startFiles) {
    const seen = new Set();
    const explicit = new Set(startFiles);
    const queue = [...startFiles];
    while (queue.length) {
        const rel = queue.pop();
        if (seen.has(rel) || (SKIP.has(rel) && !explicit.has(rel))) continue;
        seen.add(rel);
        if (rel.endsWith('.json') || rel.endsWith('.md')) continue;
        const src = readFileSync(path.join(ROOT, rel), 'utf8');
        for (const m of src.matchAll(/(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(?\s*['"]([^'"]+)['"]/g)) {
            const dep = resolveImport(rel, m[1] ?? m[2]);
            if (dep && !seen.has(dep)) queue.push(dep);
        }
    }
    return [...seen].sort();
}

function lastCommitDate(files) {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (!out) throw new Error(`no commit found for ${files.join(', ')}`);
    return out;
}

function compute() {
    const shallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (shallow === 'true') throw new Error('shallow clone: dates would be wrong (run `git fetch --unshallow` first)');
    const dates = {};
    for (const [route, entries] of Object.entries(ROUTES)) {
        const files = dependencies(entries.flatMap(filesIn));
        dates[route] = lastCommitDate(files);
    }
    return dates;
}

function main() {
    const check = process.argv.includes('--check');
    const verbose = process.argv.includes('--verbose');
    const dates = compute();
    if (verbose) {
        for (const [route, entries] of Object.entries(ROUTES)) {
            console.log(route, dependencies(entries.flatMap(filesIn)).join(' '));
        }
    }
    const current = existsSync(path.join(ROOT, OUT)) ? JSON.parse(readFileSync(path.join(ROOT, OUT), 'utf8')) : {};

    if (check) {
        const stale = Object.entries(dates).filter(([route, d]) => !current[route] || current[route] < d);
        for (const [route, d] of stale) console.log(`${route}: ${current[route] ?? 'missing'} → ${d}`);
        if (stale.length) {
            console.log('Run `npm run page-dates` and commit src/data/pageDates.json.');
            process.exit(1);
        }
        console.log('Page dates are up to date.');
    } else {
        // Never move a date back: it may come from a squash-merge done later than the branch commits.
        for (const route of Object.keys(dates)) {
            if (current[route] && current[route] > dates[route]) dates[route] = current[route];
        }
        writeFileSync(path.join(ROOT, OUT), JSON.stringify(dates, null, 4) + '\n');
        for (const [route, d] of Object.entries(dates)) console.log(`${route.padEnd(16)} ${d}`);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
