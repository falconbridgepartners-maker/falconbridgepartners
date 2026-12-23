import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowDown, Download } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import PageHero from '@/components/dss/PageHero';
import { acronymize } from '@/components/dss/acronymize';
import Invitation from '@/components/dss/Invitation';
import RequestReport from '@/components/dss/RequestReport';
import { Section, Band, NextLink } from '@/components/dss/Tiles';
import { clip } from '@/lib/pieces';
import { generatedImagePath, shareMetadata } from '@/lib/share';
import ReservePack from '@/components/dss/ReservePack';
import GetThisStudy from '@/components/dss/GetThisStudy';
import { fromPrice, licenceSalesShown, tierFor } from '@/lib/licencePricing';
import { getPiecesForStudy, getPublishedReports, getReportBySlug, getScanForStudy, getScanForWeek, hasGatedPack, hasRequestForm, isPlaceholder, publicMediaUrl, readerFiles, territoryName, weekText } from '@/lib/data';
import { otherStudies, territoryPath } from '@/lib/related';
import { StudyLinks, TerritoryLine } from '@/components/dss/RelatedResearch';
import { JsonLd, articleLd, breadcrumbLd } from '@/lib/seo';
import { services } from '@/content/site';

export const dynamic = 'force-dynamic';

/**
 * The search and link-preview description for a published study, at most 155 characters. Most subtitles are short
 * phrases that make thin snippets, so a subtitle under 70 characters is followed by the body's first sentence.
 */
function studyDescription(r: { subtitle?: string | null; body?: string | null }): string | null {
  const sub = r.subtitle?.replace(/\s+/g, ' ').trim() || '';
  const body = r.body?.replace(/\s+/g, ' ').trim() || '';
  if (!sub) return body ? clip(body, 155) : null;
  if (sub.length >= 70 || !body) return clip(sub, 155);
  const first = body.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? body;
  const joined = `${/[.!?]$/.test(sub) ? sub : `${sub}.`} ${first}`;
  return clip(joined, 155);
}

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const s = await getReportBySlug(params.slug);
  if (!s) return {};
  const cover = publicMediaUrl(s.cover_path);
  if (isPlaceholder(s)) {
    // A week placeholder: a real link preview for the post, but kept out of search until the study lands.
    const place = territoryName[s.territory] ?? s.territory;
    const week = weekText(s.week_label) ?? 'this week';
    const closed = s.placeholder_status === 'no-study';
    return {
      ...shareMetadata({
        pageTitle: `${place} · ${week} — FalconBridge Partners`,
        title: closed ? `No study for ${place} this week` : `The ${place} study for ${week} is on its way`,
        description: closed ? 'Nothing in this week’s Weekly Signal was worth a full study, so none will appear. The signal itself is on the site.' : 'Leave your name and email and the full research pack is emailed to you the moment the study is published.',
        path: `/research/studies/${s.slug}`,
        image: { url: generatedImagePath('study', s.slug), generated: true },
        publishedTime: s.published_at,
      }),
      robots: { index: false, follow: true },
    };
  }
  // The link preview carries this study's own title, description and image on LinkedIn and on X alike.
  return shareMetadata({
    pageTitle: `${s.title} — FalconBridge Partners`,
    title: s.title,
    description: studyDescription(s),
    path: `/research/studies/${s.slug}`,
    image: cover ? { url: cover, generated: false } : { url: generatedImagePath('study', s.slug), generated: true },
    publishedTime: s.published_at,
  });
}

const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

/**
 * A week placeholder (src/lib/weekly/placeholders.ts): the page exists from Monday so a post can link to it; the study
 * arrives later. Until then it says "on its way" and takes a reservation — or, once closed, that no study was produced that week.
 */
async function PlaceholderPage({ s }: { s: NonNullable<Awaited<ReturnType<typeof getReportBySlug>>> }) {
  const place = territoryName[s.territory] ?? s.territory;
  const week = weekText(s.week_label) ?? 'this week';
  const closed = s.placeholder_status === 'no-study';
  const [scan, published] = await Promise.all([s.week_label ? getScanForWeek(s.week_label, s.territory) : Promise.resolve(null), getPublishedReports()]);
  const siblings = otherStudies(published, s);
  const raas = services.find((x) => x.key === 'raas');
  const ld = breadcrumbLd([{ name: 'Research', path: '/research' }, { name: 'Research library', path: '/research/library' }, { name: place, path: territoryPath(s.territory) }, { name: `${place} · ${week}`, path: `/research/studies/${s.slug}` }]);
  return (
    <>
      <JsonLd data={ld} />
      <PageHero
        eyebrow={`Public study · ${place} · ${week}`}
        title={closed ? `No study for ${place} this week` : `The ${place} study for ${week} is on its way`}
        governing={closed
          ? 'Nothing in this week’s Weekly Signal was worth a full research study, so no study will appear for this week.'
          : 'The research is done fresh each week. The pack is released the moment the study is complete — usually within a few days of the Weekly Signal.'}
      >
        {!closed && (
          <div className="mt-2">
            <Button href="#research-pack" variant="primary" size="sm" icon={ArrowDown}>Send me the pack when it lands</Button>
          </div>
        )}
      </PageHero>
      <Section>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <p className="text-white/70">
              {closed
                ? `Every week the Weekly Signal for ${place} is read for one question that deserves a full Global Discovery Research System (GDRS) study. For ${week} nothing in the signal was worth researching in that depth, so there is no study and no research pack for this week, and none will appear. The Weekly Signal itself is on the site, and the library holds every ${place} study published so far.`
                : `Each week the Weekly Signal for ${place} is read for the one question that deserves a full Global Discovery Research System (GDRS) study. When the study for ${week} is published, this page becomes it: the Executive Summary and Executive Visual open to all, and the full pack — the guide, the executive deck, the full report and the reference audit — behind a short form. Leave your name and email now and the pack is emailed to you the moment it lands.`}
            </p>
            {!closed && (
              <div id="research-pack" className="scroll-mt-32 mt-8"><ReservePack slug={s.slug} place={place} weekText={week} /></div>
            )}
          </div>
          <div className="lg:col-span-5 space-y-4">
            {scan
              ? <NextLink href={`/research/weekly-scan/${scan.slug}`} label={closed ? 'The Weekly Signal for this week' : 'The Weekly Signal behind this study'} sub={[territoryName[scan.territory] ?? scan.territory, weekText(scan.week_label) ?? `week of ${scan.week_of}`].join(' · ')} />
              : <div className="tile p-6"><p className="label-tech mb-1">The Weekly Signal</p><p className="text-sm text-white/55">The signal for {place}, {week}, is published on Monday. It will be linked here.</p></div>}
            <NextLink href={`/research/library?territory=${s.territory}`} label={`Every ${place} study so far`} sub="Open the research library" />
          </div>
        </div>
      </Section>
      <Section eyebrow="Around this study">
        <StudyLinks studies={siblings} heading={`Other studies on ${place}`} />
        {raas && <div className="mt-8"><NextLink href={`/decision-support-system/${raas.slug}`} label={`${raas.acronym} · ${raas.name}`} sub="How a study like this is commissioned: a question of your own, answered as a complete research package." /></div>}
        <TerritoryLine territory={s.territory} index={{ href: '/research/library', label: 'The research library' }} />
      </Section>
      <Invitation compact />
    </>
  );
}

export default async function StudyPage({ params }: { params: { slug: string } }) {
  const s = await getReportBySlug(params.slug);
  if (!s) notFound();
  if (isPlaceholder(s)) return <PlaceholderPage s={s} />;
  const extract = publicMediaUrl(s.extract_path);
  const all = s.files ?? [];
  // With uploaded pack files behind the form, the pack is emailed automatically and only real files are listed.
  // Otherwise (older studies) every non-internal element is listed and a partner replies to the request by hand.
  const auto = hasGatedPack(all);
  const files = auto ? readerFiles(all) : all.filter((f) => f.access !== 'internal');
  const isOpen = (f: (typeof files)[number]) => Boolean(f.storage_path) && f.access === 'open';
  const hasOpen = files.some(isOpen);
  const hasRequest = hasRequestForm(all);
  const [direct, pieces, published] = await Promise.all([getScanForStudy(s.id), getPiecesForStudy(s.id), getPublishedReports()]);
  // A study whose signal was never linked by report_id falls back to the Weekly Signal for its territory and week; failing that, the page links to the Weekly Signal index.
  const scan = direct ?? (s.week_label ? await getScanForWeek(s.week_label, s.territory) : null);
  const siblings = otherStudies(published, s);
  const place = territoryName[s.territory] ?? s.territory;
  const raas = services.find((x) => x.key === 'raas');
  const cover = publicMediaUrl(s.cover_path);
  const ld = [
    breadcrumbLd([{ name: 'Research', path: '/research' }, { name: 'Research library', path: '/research/library' }, { name: place, path: territoryPath(s.territory) }, { name: s.title, path: `/research/studies/${s.slug}` }]),
    articleLd({ headline: s.title, description: s.subtitle ?? (s.body ? clip(s.body) : null), path: `/research/studies/${s.slug}`, image: cover ?? generatedImagePath('study', s.slug), published: s.published_at, section: `${s.kind === 'study' ? 'Public study' : s.kind === 'sample' ? 'Commissioned sample' : 'White paper'} · ${place}` }),
  ];
  return (
    <>
      <JsonLd data={ld} />
      <PageHero eyebrow={`${s.kind === 'study' ? 'Public study' : s.kind === 'sample' ? 'Commissioned sample' : 'White paper'} · ${territoryName[s.territory] ?? s.territory}${s.year ? ` · ${s.year}` : ''}${s.report_title ? ` · ${s.report_title}` : ''}`} title={s.title} governing={s.subtitle ?? undefined}>
        {hasRequest && (
          <div className="mt-2">
            <Button href="#research-pack" variant="primary" size="sm" icon={ArrowDown}>{auto ? 'Get the research pack' : 'Request the full report'}</Button>
          </div>
        )}
      </PageHero>
      <Section>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            {extract ? (
              <figure>
                <a href={extract} target="_blank" rel="noopener" className="tile block p-3 md:p-4 overflow-hidden hover:border-brand-gold/60 transition-colors" aria-label={`${s.title} — open the extract at full size`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={extract} alt={`${s.title} — extract`} className="w-full h-auto rounded-md" />
                </a>
                {s.extract_note && <figcaption className="text-white/50 text-sm mt-3">{s.extract_note}</figcaption>}
              </figure>
            ) : s.extract_note ? (
              <div className="tile p-8 md:p-10 aspect-[4/3] flex items-center justify-center text-center overflow-hidden">
                <div>
                  <p className="governing text-2xl mb-3">Report extract</p>
                  <p className="text-white/55 text-sm max-w-md">{s.extract_note}</p>
                </div>
              </div>
            ) : null}
            {s.body && <p className={`text-white/70 whitespace-pre-line ${extract || s.extract_note ? 'mt-6' : ''}`}>{acronymize(s.body)}</p>}
          </div>
          <div className="lg:col-span-5 space-y-4">
            {s.kind === 'study' && <GetThisStudy slug={s.slug} fromUsd={fromPrice(tierFor(s.published_at))} freeHref={hasRequest ? '#research-pack' : null} salesOpen={licenceSalesShown()} />}
            {s.facts.map((f) => (
              <div key={f.figure} className="tile-ivory p-6">
                <p className="governing text-2xl mb-1" style={{ color: '#262626' }}>{f.figure}</p>
                <p className="text-sm">{acronymize(f.body)}</p>
              </div>
            ))}
            {scan
              ? <NextLink href={`/research/weekly-scan/${scan.slug}`} label="The Weekly Signal behind this study" sub={[territoryName[scan.territory] ?? scan.territory, weekText(scan.week_label) ?? `week of ${scan.week_of}`].join(' · ')} />
              : <NextLink href="/research/weekly-scan" label="The Weekly Signals" sub="Every territory, every week" />}
            {pieces.map((piece) => <NextLink key={piece.slug} href={`/research/professional-curiosity/${piece.slug}`} label="The Professional Curiosity piece on this study" sub={piece.title} />)}
          </div>
        </div>
      </Section>
      <Section eyebrow="The complete package" title={`${COUNT[files.length] ?? files.length} element${files.length === 1 ? '' : 's'}, tailored to the question and to how readers will use the work`}>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          {files.map((f) => (
            isOpen(f) ? (
              <a key={f.id} href={`/research/files/${f.id}`} className="tile p-5 flex items-center justify-between gap-3 hover:border-brand-gold/60 transition-colors">
                <span className="text-white text-sm font-bold">{f.label}</span>
                <Download className="w-4 h-4 text-brand-gold" />
              </a>
            ) : (
              <div key={f.id} className="tile p-5 flex items-center justify-between gap-3">
                <span className="text-white text-sm font-bold">{f.label}</span>
                <span className="text-[0.7rem] text-white/40">{auto ? 'in the pack' : 'on request'}</span>
              </div>
            )
          ))}
        </div>
        {hasRequest && <div id="research-pack" className="scroll-mt-32"><RequestReport studyTitle={s.title} slug={s.slug} auto={auto} packFiles={auto ? files.map((f) => f.label) : []} /></div>}
        {!auto && !hasOpen && hasRequest && <p className="text-sm text-white/45 mt-4">Direct downloads are added as each element is released.</p>}
        {s.qualifier && <div className="mt-10"><Band title="The sample demonstrates the work" body={s.qualifier} /></div>}
      </Section>
      <Section eyebrow="Around this study">
        <StudyLinks studies={siblings} heading={`Other studies on ${place}`} />
        {raas && <div className="mt-8"><NextLink href={`/decision-support-system/${raas.slug}`} label={`${raas.acronym} · ${raas.name}`} sub="How a study like this is commissioned: a question of your own, answered as a complete research package." /></div>}
        <TerritoryLine territory={s.territory} index={{ href: '/research/library', label: 'The research library' }} />
      </Section>
      <Invitation compact />
    </>
  );
}
