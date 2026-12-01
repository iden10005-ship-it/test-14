import type { SiteData } from '../types/clearworks.ts';
import { buildCanonicalRoutePath } from './urlSlugs.ts';

function isRegionEnabledForSitemap(region: string, siteData: SiteData): boolean {
  const allowlist = siteData.seo?.indexedRegions;
  if (Array.isArray(allowlist)) {
    return allowlist.includes(region);
  }
  return Boolean(siteData.regions?.details?.[region]);
}

export type SitemapChangeFreq =
  | 'always'
  | 'hourly'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'never';

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq?: SitemapChangeFreq;
  priority?: string;
}

export interface SitemapOptions {
  baseUrl?: string;
  lastmod?: string;
  includeMatrix?: boolean;
  useHashRouting?: boolean;
}

const DEFAULT_BASE_URL = 'https://clearworks.kr';

export function normalizeBaseUrl(rawUrl?: string): string {
  const candidate = (rawUrl ?? '').trim();
  if (!candidate) return DEFAULT_BASE_URL;
  const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
  const stripped = withProtocol.replace(/\/+$/, '');
  // Always unify clearworks.kr (including www / http variants) to canonical non-www HTTPS
  return stripped.replace(/^https?:\/\/(www\.)?clearworks\.kr$/i, DEFAULT_BASE_URL);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatPostLastmod(dateStr?: string, fallback?: string): string | undefined {
  if (!dateStr) return fallback;
  const normalized = dateStr.trim().replace(/\./g, '-');
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return normalized;
  }
  return fallback;
}

export function buildSitemapEntries(
  siteData: SiteData,
  options: SitemapOptions = {}
): SitemapUrlEntry[] {
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? siteData.siteUrl);
  const defaultLastmod = options.lastmod ?? new Date().toISOString().slice(0, 10);
  const includeMatrix = options.includeMatrix ?? (siteData.seo?.includeMatrixInSitemap ?? false);
  const prefix = options.useHashRouting ? '/#' : '';

  const entries: SitemapUrlEntry[] = [];
  const seen = new Set<string>();

  const pushEntry = (entry: SitemapUrlEntry) => {
    if (seen.has(entry.loc)) return;
    seen.add(entry.loc);
    entries.push(entry);
  };

  // 1. Main landing page
  pushEntry({
    loc: `${baseUrl}/`,
    lastmod: defaultLastmod,
    changefreq: 'weekly',
    priority: '1.0',
  });

  // 2. Gallery list page
  pushEntry({
    loc: `${baseUrl}${prefix}/gallery`,
    lastmod: defaultLastmod,
    changefreq: 'weekly',
    priority: '0.9',
  });

  // 3. Individual gallery field log pages (Blog-style SEO priority)
  for (const post of siteData.gallery.posts) {
    const postPath = buildCanonicalRoutePath(
      { type: 'gallery_detail', postId: post.id },
      siteData
    );
    pushEntry({
      loc: `${baseUrl}${prefix}${postPath}`,
      lastmod: formatPostLastmod(post.date, defaultLastmod),
      changefreq: 'monthly',
      priority: '0.9',
    });
  }

  // 4. Individual service detail pages
  for (const service of siteData.services.items) {
    const servicePath = buildCanonicalRoutePath(
      { type: 'service', serviceId: service.id },
      siteData
    );
    pushEntry({
      loc: `${baseUrl}${prefix}${servicePath}`,
      lastmod: defaultLastmod,
      changefreq: 'monthly',
      priority: '0.9',
    });
  }

  // 5. Indexed regional SEO landing pages only (prevents doorway/thin-page indexing)
  const indexedRegions = siteData.regions.list.filter((region) =>
    isRegionEnabledForSitemap(region, siteData)
  );
  for (const region of indexedRegions) {
    const regionPath = buildCanonicalRoutePath(
      { type: 'region', regionName: region },
      siteData
    );
    pushEntry({
      loc: `${baseUrl}${prefix}${regionPath}`,
      lastmod: defaultLastmod,
      changefreq: 'monthly',
      priority: '0.7',
    });
  }

  // 6. Region x Service combination pages (disabled by default until explicitly enabled)
  if (includeMatrix) {
    for (const region of indexedRegions) {
      for (const service of siteData.services.items) {
        const matrixPath = buildCanonicalRoutePath(
          { type: 'matrix', regionName: region, serviceId: service.id },
          siteData
        );
        pushEntry({
          loc: `${baseUrl}${prefix}${matrixPath}`,
          lastmod: defaultLastmod,
          changefreq: 'monthly',
          priority: '0.6',
        });
      }
    }
  }

  return entries;
}

export function generateSitemapXml(siteData: SiteData, options: SitemapOptions = {}): string {
  const entries = buildSitemapEntries(siteData, options);

  const urlNodes = entries
    .map((entry) => {
      const lines = [`  <url>`, `    <loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) {
        lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      }
      if (entry.changefreq) {
        lines.push(`    <changefreq>${escapeXml(entry.changefreq)}</changefreq>`);
      }
      if (entry.priority) {
        lines.push(`    <priority>${escapeXml(entry.priority)}</priority>`);
      }
      lines.push(`  </url>`);
      return lines.join('\n');
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes}\n</urlset>\n`;
}

export function generateRobotsTxt(baseUrl?: string): string {
  const normalized = normalizeBaseUrl(baseUrl);
  return [
    'User-agent: Yeti',
    'Allow: /',
    '',
    'User-agent: Googlebot',
    'Allow: /',
    '',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${normalized}/sitemap.xml`,
    '',
  ].join('\n');
}

function parsePostDateToDate(dateStr?: string): Date {
  if (dateStr) {
    const match = dateStr.trim().match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (year >= 2000 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      }
    }
  }
  return new Date();
}

export function generateRssXml(
  siteData: SiteData,
  options: Pick<SitemapOptions, 'baseUrl' | 'useHashRouting'> = {}
): string {
  const baseUrl = normalizeBaseUrl(options.baseUrl ?? siteData.siteUrl);
  const prefix = options.useHashRouting ? '/#' : '';
  const feedUrl = `${baseUrl}/rss.xml`;
  const channelTitle =
    siteData.seo?.pages?.home?.title?.trim() ||
    `${siteData.company.name} | 시공사례 & 유리창·외벽청소 가이드`;
  const channelDescription =
    siteData.seo?.pages?.home?.description?.trim() ||
    `${siteData.company.region} 아파트·상가·빌딩 유리창청소와 건물 외벽청소 전문 ${siteData.company.name}.`;

  const postsWithDate = (siteData.gallery?.posts ?? [])
    .map((post) => ({
      post,
      pubDate: parsePostDateToDate(post.date),
    }))
    .sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());

  const lastBuildDate =
    postsWithDate.length > 0 ? postsWithDate[0].pubDate.toUTCString() : new Date().toUTCString();

  const itemNodes = postsWithDate
    .map(({ post, pubDate }) => {
      const postPath = buildCanonicalRoutePath(
        { type: 'gallery_detail', postId: post.id },
        siteData
      );
      const itemLink = `${baseUrl}${prefix}${postPath}`;
      const title = post.seo?.title?.trim() || post.title;
      const description =
        post.seo?.description?.trim() ||
        post.excerpt?.trim() ||
        post.content?.trim().slice(0, 220) ||
        `${post.region} ${post.category} 시공 사례`;

      const lines = [
        '    <item>',
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(itemLink)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(itemLink)}</guid>`,
        `      <description>${escapeXml(description)}</description>`,
      ];
      if (post.category?.trim()) {
        lines.push(`      <category>${escapeXml(post.category.trim())}</category>`);
      }
      lines.push(`      <pubDate>${escapeXml(pubDate.toUTCString())}</pubDate>`);
      lines.push('    </item>');
      return lines.join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(channelTitle)}</title>`,
    `    <link>${escapeXml(`${baseUrl}/`)}</link>`,
    `    <description>${escapeXml(channelDescription)}</description>`,
    '    <language>ko</language>',
    `    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
    itemNodes,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

