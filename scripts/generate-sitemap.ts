import fs from 'node:fs/promises';
import path from 'node:path';
import type { SiteData } from '../src/types/clearworks.ts';
import {
  buildSitemapEntries,
  generateRobotsTxt,
  generateRssXml,
  generateSitemapXml,
  normalizeBaseUrl,
} from '../src/utils/sitemap.ts';

const ROOT_DIR = process.cwd();
const SITE_CONTENT_PATH = path.resolve(ROOT_DIR, 'src/data/siteContent.json');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const SITEMAP_OUT_PATH = path.resolve(PUBLIC_DIR, 'sitemap.xml');
const RSS_OUT_PATH = path.resolve(PUBLIC_DIR, 'rss.xml');
const ROBOTS_OUT_PATH = path.resolve(PUBLIC_DIR, 'robots.txt');

async function main() {
  const raw = await fs.readFile(SITE_CONTENT_PATH, 'utf-8');
  const siteData = JSON.parse(raw) as SiteData;

  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : '';

  const resolvedBaseUrl = normalizeBaseUrl(
    process.env.SITE_URL ||
      siteData.siteUrl ||
      vercelProdUrl ||
      'https://clearworks.kr'
  );

  const useHashRouting = process.env.GITHUB_PAGES === 'true';
  const includeMatrix =
    process.env.SITEMAP_INCLUDE_MATRIX !== undefined
      ? process.env.SITEMAP_INCLUDE_MATRIX !== 'false'
      : (siteData.seo?.includeMatrixInSitemap ?? false);
  const entries = buildSitemapEntries(siteData, {
    baseUrl: resolvedBaseUrl,
    includeMatrix,
    useHashRouting,
  });
  const xml = generateSitemapXml(siteData, {
    baseUrl: resolvedBaseUrl,
    includeMatrix,
    useHashRouting,
  });
  const rssXml = generateRssXml(siteData, {
    baseUrl: resolvedBaseUrl,
    useHashRouting,
  });
  const robots = generateRobotsTxt(resolvedBaseUrl);

  await fs.mkdir(PUBLIC_DIR, { recursive: true });
  await fs.writeFile(SITEMAP_OUT_PATH, xml, 'utf-8');
  await fs.writeFile(RSS_OUT_PATH, rssXml, 'utf-8');
  await fs.writeFile(ROBOTS_OUT_PATH, robots, 'utf-8');

  console.log(
    `Generated public/sitemap.xml (${entries.length} URLs), public/rss.xml (${siteData.gallery.posts.length} posts), and public/robots.txt for ${resolvedBaseUrl}`
  );
}

main().catch((err) => {
  console.error('Failed to generate sitemap.xml / rss.xml:', err);
  process.exit(1);
});
