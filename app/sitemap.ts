import type { MetadataRoute } from 'next';
import { getPublishedScans, getPublishedReports, getPublishedPieces, TERRITORIES } from '@/lib/data';
import { services, situations } from '@/content/site';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://falconbp.com';

// Built on request: the list of studies and signals changes every week, and a build-time copy would omit them.
export const dynamic = 'force-dynamic';

// When the copy on the fixed pages last changed. Move this date only when that copy changes:
// stamping them with the request time teaches search engines to ignore the dates.
const STATIC_LASTMOD = new Date('2026-11-25');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes = [
    '', '/decision-support-system', '/situations',
    '/bespoke-managed-services', '/about', '/working-with-falconbridge', '/territory-partners', '/contact', '/terms-of-engagement', '/legal/research-licences', '/privacy-policy',
    ...services.map((s) => `/decision-support-system/${s.slug}`),
    ...situations.map((s) => `/situations/${s.slug}`),
    ...TERRITORIES.map((t) => `/research/territories/${t.value}`),
  ];
  const entries: MetadataRoute.Sitemap = staticRoutes.map((p) => ({ url: `${SITE_URL}${p}`, lastModified: STATIC_LASTMOD, changeFrequency: 'monthly' }));
  const scans = await getPublishedScans();
  const reports = await getPublishedReports();
  const pieces = await getPublishedPieces();
  // The research index pages change whenever a new item is published, so date them by their newest item.
  const newest = (dates: (string | null | undefined)[]) => {
    const times = dates.filter((d): d is string => Boolean(d)).map((d) => +new Date(d)).filter((t) => !Number.isNaN(t));
    return times.length ? new Date(Math.max(...times)) : STATIC_LASTMOD;
  };
  const newestScan = newest(scans.map((s) => s.week_of));
  const newestReport = newest(reports.map((s) => s.published_at));
  const newestPiece = newest(pieces.map((p) => p.published_at));
  const newestAny = new Date(Math.max(+newestScan, +newestReport, +newestPiece));
  entries.push(
    { url: `${SITE_URL}/research`, lastModified: newestAny, changeFrequency: 'weekly' },
    { url: `${SITE_URL}/research/weekly-scan`, lastModified: newestScan, changeFrequency: 'weekly' },
    { url: `${SITE_URL}/research/library`, lastModified: newestReport, changeFrequency: 'weekly' },
    { url: `${SITE_URL}/research/professional-curiosity`, lastModified: newestPiece, changeFrequency: 'weekly' },
  );
  entries.push(...scans.map((s) => ({ url: `${SITE_URL}/research/weekly-scan/${s.slug}`, lastModified: new Date(s.week_of), changeFrequency: 'yearly' as const })));
  entries.push(...reports.map((s) => ({ url: `${SITE_URL}/research/studies/${s.slug}`, lastModified: s.published_at ? new Date(s.published_at) : now, changeFrequency: 'yearly' as const })));
  entries.push(...pieces.map((p) => ({ url: `${SITE_URL}/research/professional-curiosity/${p.slug}`, lastModified: p.published_at ? new Date(p.published_at) : now, changeFrequency: 'yearly' as const })));
  return entries;
}
