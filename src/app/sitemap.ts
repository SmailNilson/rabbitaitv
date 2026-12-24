import { MetadataRoute } from 'next';
import articlesData from '@/data/articles.json';
import pageDates from '@/data/pageDates.json';

// All public, indexable pages. Sync with robots.ts
// (only /checkout, /api and /admin are excluded from indexing).

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = 'https://www.rabbitaitv.com';

    // Most recent article date = last meaningful content change for listing pages
    const latestArticleDate = articlesData
        .map((a: { publishedAt: string; updatedAt?: string }) => a.updatedAt ?? a.publishedAt)
        .sort()
        .reverse()[0];

    // Static pages: date of the last commit that changed the page or what it shows,
    // from src/data/pageDates.json (`npm run page-dates` after changing a page).
    // IndexNow sends the pages whose date is recent, so keep it up to date.
    const dates: Record<string, string> = pageDates;
    const pageDate = (route: string) => dates[route];
    const newest = (...d: (string | undefined)[]) => d.filter((x): x is string => !!x).sort().reverse()[0];

    const mainPages = [
        {
            url: `${baseUrl}`,
            lastModified: newest(pageDate('/'), latestArticleDate),
            changeFrequency: 'weekly' as const,
            priority: 1.0,
        },
        {
            url: `${baseUrl}/pricing`,
            lastModified: pageDate('/pricing'),
            changeFrequency: 'monthly' as const,
            priority: 0.9,
        },
        {
            url: `${baseUrl}/free-trial`,
            lastModified: pageDate('/free-trial'),
            changeFrequency: 'monthly' as const,
            priority: 0.9,
        },
        {
            url: `${baseUrl}/blog`,
            lastModified: newest(pageDate('/blog'), latestArticleDate),
            changeFrequency: 'daily' as const,
            priority: 0.9,
        },
    ];

    // Blog articles dynamically from JSON, dated by their last real revision
    const blogArticles = articlesData.map((article: { slug: string; publishedAt: string; updatedAt?: string }) => ({
        url: `${baseUrl}/blog/${article.slug}`,
        lastModified: article.updatedAt ?? article.publishedAt,
        changeFrequency: 'monthly' as const,
        priority: 0.8,
    }));

    // Support/info pages
    const supportPages = [
        {
            url: `${baseUrl}/4klive`,
            lastModified: pageDate('/4klive'),
            changeFrequency: 'monthly' as const,
            priority: 0.8,
        },
        {
            url: `${baseUrl}/setup-guide`,
            lastModified: pageDate('/setup-guide'),
            changeFrequency: 'monthly' as const,
            priority: 0.7,
        },
        {
            url: `${baseUrl}/channels`,
            lastModified: pageDate('/channels'),
            changeFrequency: 'weekly' as const,
            priority: 0.7,
        },
        {
            url: `${baseUrl}/about`,
            lastModified: pageDate('/about'),
            changeFrequency: 'monthly' as const,
            priority: 0.6,
        },
        {
            url: `${baseUrl}/reseller`,
            lastModified: pageDate('/reseller'),
            changeFrequency: 'monthly' as const,
            priority: 0.6,
        },
        {
            url: `${baseUrl}/contact`,
            lastModified: pageDate('/contact'),
            changeFrequency: 'monthly' as const,
            priority: 0.5,
        },
    ];

    // Legal pages (low priority)
    const legalPages = [
        {
            url: `${baseUrl}/privacy-policy`,
            lastModified: pageDate('/privacy-policy'),
            changeFrequency: 'yearly' as const,
            priority: 0.2,
        },
        {
            url: `${baseUrl}/terms`,
            lastModified: pageDate('/terms'),
            changeFrequency: 'yearly' as const,
            priority: 0.2,
        },
    ];

    // EXCLUDED FROM SITEMAP (non-indexable pages):
    // - /checkout
    // - /api/*
    // - /admin

    return [...mainPages, ...blogArticles, ...supportPages, ...legalPages];
}
