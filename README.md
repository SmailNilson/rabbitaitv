This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Bing / IndexNow

The site tells Bing (and the other [IndexNow](https://www.indexnow.org) engines) which pages changed.

- **Key:** `c0a40e0ff6811e715f56089b1a79002e`, served at `https://www.rabbitaitv.com/c0a40e0ff6811e715f56089b1a79002e.txt` (`public/`). It is public by design; it belongs to this site only.
- **Automatic:** `.github/workflows/indexnow.yml` runs after each successful **Production** deployment on Vercel (`deployment_status`) and sends the sitemap pages whose `lastmod` is within the last 3 days. It can also be started by hand from the Actions tab (dry run by default).
- **By hand:**
  ```bash
  npm run indexnow -- --dry-run --since-days 3                    # list, send nothing
  npm run indexnow -- https://www.rabbitaitv.com/pricing          # precise addresses
  npm run indexnow -- --all                                        # every page of the sitemap
  ```
  Only `https://www.rabbitaitv.com/…` addresses are accepted. IndexNow answers 200 or 202 when it accepts them.
- **Tests:** `npm test`.

### Keep the sitemap dates true

The automatic run relies on `<lastmod>`:

- **Static pages** (home, pricing, 4klive…): dates come from `src/data/pageDates.json`. After changing a page, run `npm run page-dates` and commit the file (`npm run page-dates -- --check` lists stale dates). It needs the full git history.
- **Blog articles:** set `updatedAt` in `src/data/articles.json` when an article's content changes.
