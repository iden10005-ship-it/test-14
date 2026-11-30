import type {
  GalleryPost,
  PageRoute,
  ReviewItem,
  ServiceItem,
  SiteData,
} from '../types/clearworks.ts';
import {
  getFeaturedPostsForRegion,
  normalizeRegionToDetailKey,
} from './galleryRegions.ts';
import { parseSeoKeywords } from './naverSeoGenerator.ts';
import {
  getRoutePath,
  getServiceSeoStems,
  inferMetroPrefix,
  isAdministrativeDistrictRegion,
  isRegionIndexed,
  resolveEffectiveRoute,
  resolveSeoForRoute,
  type ResolvedSeoMeta,
} from './seo.ts';

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(str: string): string {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

function normalizeCompact(str: string): string {
  return String(str ?? '')
    .replace(/\s+/g, '')
    .replace(/[·•\-|,/()[\]]/g, '')
    .toLowerCase();
}

function includesKeyword(haystack: string, needle: string): boolean {
  const cleanNeedle = normalizeCompact(needle);
  if (!cleanNeedle) return true;
  return normalizeCompact(haystack).includes(cleanNeedle);
}

function withTopicParticle(word: string): string {
  const clean = (word || '').trim();
  if (!clean) return '';
  const code = clean.charCodeAt(clean.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) {
    return (code - 0xac00) % 28 !== 0 ? `${clean}은` : `${clean}는`;
  }
  return `${clean}은(는)`;
}

function getSafeStaticImageUrl(url?: string): string {
  const clean = (url ?? '').trim();
  if (!clean) return '';
  if (clean.startsWith('data:')) return '';
  return clean;
}

function getIndexedRegions(siteData: SiteData): string[] {
  const indexed = siteData.regions.list.filter((r) => isRegionIndexed(r, siteData));
  return indexed.length > 0 ? indexed : siteData.regions.list;
}

function getPublicIndexedRegions(siteData: SiteData): string[] {
  const publicIndexed = getIndexedRegions(siteData).filter(isAdministrativeDistrictRegion);
  if (publicIndexed.length > 0) return publicIndexed;
  return siteData.regions.list.filter(isAdministrativeDistrictRegion);
}

function getNearbyIndexedRegions(regionName: string, siteData: SiteData, limit = 18): string[] {
  const indexed = getPublicIndexedRegions(siteData).filter((r) => r !== regionName);
  const targetMetro = inferMetroPrefix(regionName).metroShort;
  const sameMetro = indexed.filter((r) => inferMetroPrefix(r).metroShort === targetMetro);
  const otherMetro = indexed.filter((r) => inferMetroPrefix(r).metroShort !== targetMetro);
  return [...sameMetro, ...otherMetro].slice(0, limit);
}

function getRegionMatchTokens(regionName: string, subDistricts: string[]): string[] {
  const rawTokens = regionName
    .split(/\s+/)
    .map((t) => t.replace(/(시|군|구)$/, '').trim())
    .filter((t) => t.length >= 2);
  const subTokens = subDistricts
    .map((d) => d.replace(/\(.*\)/g, '').replace(/(동|읍|면|가|역)$/, '').trim())
    .filter((t) => t.length >= 2);
  return Array.from(new Set([...rawTokens, ...subTokens]));
}

function getMatchingLocalReviews(
  regionName: string,
  subDistricts: string[],
  siteData: SiteData,
  limit = 3
): ReviewItem[] {
  const tokens = getRegionMatchTokens(regionName, subDistricts);
  const reviews = siteData.reviews?.items ?? [];
  return reviews
    .filter((rev) => {
      const hay = `${rev.region || ''} ${rev.content} ${rev.tag || ''}`;
      return tokens.some((tok) => hay.includes(tok));
    })
    .slice(0, limit);
}

function getMatchingLocalGalleryPosts(
  regionName: string,
  subDistricts: string[],
  siteData: SiteData,
  limit = 3
): GalleryPost[] {
  const tokens = getRegionMatchTokens(regionName, subDistricts);
  const posts = siteData.gallery?.posts ?? [];
  return posts
    .filter((post) => {
      const hay = `${post.region} ${post.title} ${(post.tags ?? []).join(' ')}`;
      return tokens.some((tok) => hay.includes(tok));
    })
    .slice(0, limit);
}

function maskReviewAuthor(author?: string): string {
  const raw = (author || '고객').trim();
  return raw.length >= 2 ? `${raw.slice(0, 1)}**` : raw;
}

function inferServiceForPost(post: GalleryPost, siteData: SiteData): ServiceItem | undefined {
  const text = `${post.category} ${post.title} ${(post.tags ?? []).join(' ')}`;
  if (/시트지|필름|썬팅|스티커/.test(text)) {
    return siteData.services.items.find((s) => s.id === 'srv-5') ?? siteData.services.items[0];
  }
  if (/간판|어닝/.test(text)) {
    return siteData.services.items.find((s) => s.id === 'srv-4') ?? siteData.services.items[0];
  }
  if (/외벽|빌딩|커튼월|고층/.test(text)) {
    return siteData.services.items.find((s) => s.id === 'srv-3') ?? siteData.services.items[0];
  }
  if (/상가|매장|카페|사무실|식당|양식점|오피스|쇼윈도/.test(text)) {
    return siteData.services.items.find((s) => s.id === 'srv-2') ?? siteData.services.items[0];
  }
  if (/아파트|주택|외창|베란다/.test(text)) {
    return siteData.services.items.find((s) => s.id === 'srv-1') ?? siteData.services.items[0];
  }
  return siteData.services.items.find((s) => s.id === 'srv-6') ?? siteData.services.items[0];
}

export interface GeneratedSeoCopy {
  h1: string;
  leadSummary: string;
  bodyParagraphs: string[];
  topicKeywords: string[];
}

/**
 * Generates an SEO-friendly, natural, deduplicated <h1> heading and structured body paragraphs
 * tailored to each page route (home, service, region, matrix, gallery_list, gallery_detail).
 * Ensures search crawlers (Naver Yeti, Googlebot) receive complete semantic text pre-JS.
 */
export function generateSeoHeadingAndCopy(
  route: PageRoute,
  siteData: SiteData,
  resolvedMeta: ResolvedSeoMeta
): GeneratedSeoCopy {
  const { company, services, regions, gallery } = siteData;
  const topicKeywords = parseSeoKeywords(resolvedMeta.keywords, 10);

  switch (route.type) {
    case 'home': {
      const heroTitleSingle = siteData.hero.title.replace(/\s*\n+\s*/g, ' ').trim();
      const needsBrand = !includesKeyword(heroTitleSingle, company.name);
      const needsCoreKeyword =
        !includesKeyword(heroTitleSingle, '유리창청소') &&
        !includesKeyword(heroTitleSingle, '외벽청소');
      const h1 = needsCoreKeyword
        ? `${company.region} 유리창청소·아파트 외창청소·빌딩 외벽청소 전문 | ${company.name}`
        : needsBrand
          ? `${heroTitleSingle} | ${company.name}`
          : heroTitleSingle;

      const coreServiceTitles = services.items
        .slice(0, 5)
        .map((s) => s.title)
        .join(', ');
      const publicIndexedCount = getPublicIndexedRegions(siteData).length;

      return {
        h1,
        leadSummary: `${company.region} 전지역 아파트 외창청소, 상가·매장 통유리청소, 빌딩 외벽 고압세척, 간판·어닝청소, 시트지제거 전문 직영팀 ${company.name}입니다.`,
        bodyParagraphs: [
          `${withTopicParticle(company.name)} 서울 25개 자치구와 경기·인천 주요 시·구 ${publicIndexedCount}개 권역에 직영 전담팀을 운영하며 ${coreServiceTitles} 시공을 전문으로 진행합니다.`,
          `독일제 친환경 중성 세정제와 초순수 퓨어워터·무낙수 스퀴지 공법을 적용해 유리면 묵은 물때·백화현상·공사 분진을 스크래치 없이 투명하게 복원하며, 1억원 영업배상책임보험 가입과 무료 사진·방문 견적을 제공합니다.`,
        ],
        topicKeywords,
      };
    }

    case 'service': {
      const service =
        services.items.find((s) => s.id === route.serviceId) ?? services.items[0];
      const stems = getServiceSeoStems(service.id, service.title);
      const primaryStem = stems[0] || service.title;
      const secondaryStem = stems.find((s) => !includesKeyword(service.title, s)) || '';
      const h1 = secondaryStem
        ? `${company.region} ${service.title} 전문 — ${secondaryStem}·비용·무료 견적 | ${company.name}`
        : `${company.region} ${service.title} 전문 — 직영 시공·비용·무료 견적 | ${company.name}`;

      const scopePreview = service.detail.scopeList.slice(0, 3).join(', ');
      const equipPreview = service.detail.equipment.slice(0, 3).join(', ');

      return {
        h1,
        leadSummary: `${service.detail.tagline} — ${company.name} 직영팀이 ${company.region} 전지역 ${primaryStem} 현장에 직접 출장해 투명하게 시공합니다.`,
        bodyParagraphs: [
          `${service.title} 서비스는 ${service.detail.targetAudience} 현장에 최적화되어 있으며, ${scopePreview} 등을 꼼꼼하게 케어합니다.`,
          `${equipPreview} 등 전문 장비와 공법을 투입해 평균 ${service.detail.duration} 내외로 작업을 완료하며, 예상 견적 기준은 ${service.detail.priceGuide}입니다. 영업배상책임보험 1억원 가입으로 고층·외부 작업도 안심하고 맡기실 수 있습니다.`,
        ],
        topicKeywords,
      };
    }

    case 'region': {
      const regionName = route.regionName.trim();
      const metro = inferMetroPrefix(regionName);
      const detail = regions.details[regionName];
      const subDistricts = detail?.subDistricts ?? [`${regionName} 전지역`];
      const popularComplexes = detail?.popularComplexes ?? [];
      const leadTime = detail?.leadTime || '당일·익일 무료 방문 견적 가능';

      const h1 = `${metro.displayRegion} 유리창청소·아파트 외창청소·상가 통유리 전문 | ${company.name}`;
      const subText = subDistricts.slice(0, 6).join(', ');
      const complexText =
        popularComplexes.length > 0
          ? `${popularComplexes.slice(0, 4).join(', ')} 등 주요 주거단지와 중심 상권`
          : `${regionName} 관내 아파트 단지 및 상가·빌딩`;

      return {
        h1,
        leadSummary:
          detail?.description ||
          `${metro.displayRegion} 전지역 아파트 외창청소·상가 통유리·빌딩 외벽·간판·어닝청소 전문 직영 출장`,
        bodyParagraphs: [
          `${company.name} ${regionName} 전담팀은 ${subText} 등 ${complexText}에 신속 출장하여 아파트 외창 물때 제거, 매장·카페 통유리청소, 간판·어닝 고압세척, 시트지·필름제거 작업을 직영으로 수행합니다.`,
          `${leadTime} 일정으로 사진 또는 무료 방문 실측 견적을 안내해 드리며, 무낙수 스퀴지 공법과 영업배상책임보험 1억원 가입으로 주변 피해 없이 안전하고 깔끔하게 마무리합니다.`,
        ],
        topicKeywords,
      };
    }

    case 'matrix': {
      const regionName = route.regionName.trim();
      const metro = inferMetroPrefix(regionName);
      const service =
        services.items.find((s) => s.id === route.serviceId) ?? services.items[0];
      const detail = regions.details[regionName];
      const subDistricts = detail?.subDistricts ?? [`${regionName} 전지역`];
      const popularComplexes = detail?.popularComplexes ?? [];
      const leadTime = detail?.leadTime || '당일·익일 무료 방문 견적 가능';
      const stems = getServiceSeoStems(service.id, service.title);
      const primaryStem = stems[0] || service.title;
      const extraStem = stems.find((s) => !includesKeyword(service.title, s));

      const h1 = extraStem
        ? `${metro.displayRegion} ${service.title} 전문 — ${regionName} ${extraStem}·견적 | ${company.name}`
        : `${metro.displayRegion} ${service.title} 전문 — ${regionName} 직영 시공·비용 안내 | ${company.name}`;

      const areaSummary = subDistricts.slice(0, 5).join(', ');
      const complexSummary =
        popularComplexes.length > 0
          ? `${popularComplexes.slice(0, 3).join(', ')} 등`
          : `${regionName} 주요 단지 및 상권`;
      const scopeSummary = service.detail.scopeList.slice(0, 3).join(', ');

      return {
        h1,
        leadSummary: `${metro.displayRegion} ${service.title} 전담 직영팀 — ${service.detail.tagline}`,
        bodyParagraphs: [
          `${regionName}(${areaSummary}) 일대 ${complexSummary} 현장에서 ${primaryStem} 및 ${service.title} 전문 시공을 제공합니다. ${detail?.description ? `${detail.description}.` : ''}`,
          `주요 작업 범위는 ${scopeSummary}이며, 평균 소요 시간은 ${service.detail.duration}, 예상 견적 기준은 ${service.detail.priceGuide}입니다. ${leadTime} 일정으로 무료 방문·사진 견적을 받아보실 수 있습니다.`,
        ],
        topicKeywords,
      };
    }

    case 'gallery_list': {
      const uniqueRegions = Array.from(new Set(gallery.posts.map((p) => p.region))).slice(0, 6);
      const h1 = `${company.region} 유리창청소·외창청소·외벽청소 실제 시공 사례 모음 | ${company.name}`;

      return {
        h1,
        leadSummary: `${company.name} 직영팀이 직접 촬영·기록한 무보정 현장 작업일지 총 ${gallery.posts.length}건입니다.`,
        bodyParagraphs: [
          `${uniqueRegions.join(', ')} 등 서울·경기·인천 전역에서 진행된 아파트 외창청소, 카페·매장 통유리청소, 빌딩 외벽청소, 간판·어닝 고압세척, 시트지제거 전·후 시공 과정을 투명하게 공개합니다.`,
          `각 시공 사례를 확인하시면 실제 투입 장비, 오염 상태별 세정 공법, 창틀·마감 디테일까지 상세히 살펴보실 수 있습니다.`,
        ],
        topicKeywords,
      };
    }

    case 'gallery_detail': {
      const post =
        gallery.posts.find((p) => p.id === route.postId) ?? gallery.posts[0];
      if (!post) {
        return {
          h1: `${company.region} 유리창청소 실제 시공 사례 | ${company.name}`,
          leadSummary: `${company.name}의 현장 작업일지입니다.`,
          bodyParagraphs: [],
          topicKeywords,
        };
      }

      const regionCoreTokens = post.region
        .replace(/^(서울특별시|서울시|서울|경기도|경기|인천광역시|인천시)\s+/, '')
        .split(/\s+/)
        .map((t) => t.replace(/[시군구]$/, '').trim())
        .filter((t) => t.length >= 2);
      const titleHasRegion =
        includesKeyword(post.title, post.region) ||
        regionCoreTokens.some((tok) => includesKeyword(post.title, tok));
      const h1 = titleHasRegion ? post.title : `[${post.region}] ${post.title}`;
      const equipText =
        post.equipmentUsed.length > 0 ? post.equipmentUsed.join(', ') : '전문 스퀴지·친환경 세정 장비';

      return {
        h1,
        leadSummary: post.excerpt,
        bodyParagraphs: [
          `${post.region} ${post.category} 현장에서 ${company.name} 직영팀이 진행한 실제 시공 기록입니다. 투입 장비는 ${equipText}이며, 현장 오염도에 맞춘 전용 공법으로 투명하게 복원했습니다.`,
        ],
        topicKeywords: Array.from(
          new Set([...(post.tags ?? []), ...topicKeywords])
        ).slice(0, 10),
      };
    }
  }
}

function renderKeywordTopicsSection(keywords: string[], heading = '관련 주요 시공 키워드'): string {
  const clean = keywords.map((k) => k.trim()).filter(Boolean).slice(0, 10);
  if (clean.length === 0) return '';
  return `
      <section aria-label="${escapeAttr(heading)}" class="bg-white rounded-2xl p-5 border border-slate-200">
        <h2 class="text-sm font-bold text-slate-800 mb-2.5">${escapeHtml(heading)}</h2>
        <ul class="flex flex-wrap gap-1.5 text-xs text-slate-600">
          ${clean
            .map(
              (kw) =>
                `<li class="px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 font-medium">#${escapeHtml(kw)}</li>`
            )
            .join('')}
        </ul>
      </section>`.trim();
}

function renderSiteHeader(siteData: SiteData, _isHeroOverlay = false): string {
  const { company, services } = siteData;

  return `
  <header class="sticky top-0 z-40 bg-white border-b border-slate-200/90 text-slate-900">
    <div class="bg-slate-900 text-slate-300 text-xs py-2 px-4 border-b border-slate-800">
      <div class="max-w-6xl mx-auto flex justify-between items-center gap-4">
        <span class="font-medium text-slate-200 truncate">${escapeHtml(company.region)} 전지역 무료 견적 출장</span>
        <span class="text-slate-400 hidden sm:inline whitespace-nowrap">운영시간: ${escapeHtml(company.operatingHours)}</span>
      </div>
    </div>
    <nav aria-label="주 메뉴" class="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-3 xl:gap-4">
      <a href="/" class="flex items-center gap-2.5 text-left shrink-0">
        <span class="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-cyan-500 inline-block shrink-0" aria-hidden="true"></span>
        <span class="flex flex-col">
          <span class="text-lg sm:text-2xl font-black tracking-tight text-slate-900 leading-none">${escapeHtml(company.name)}</span>
          <span class="text-[10px] text-blue-600 font-bold tracking-wider uppercase mt-0.5">WINDOW &amp; EXTERIOR</span>
        </span>
      </a>
      <div class="hidden lg:flex items-center gap-5 text-sm font-semibold text-slate-700">
        ${services.items
          .slice(0, 4)
          .map(
            (srv) =>
              `<a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: srv.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(srv.title)}</a>`
          )
          .join('')}
        <a href="/gallery" class="hover:text-blue-600">시공 갤러리</a>
        <a href="tel:${escapeAttr(company.phone)}" class="text-blue-600 font-bold">${escapeHtml(company.phone)}</a>
      </div>
    </nav>
  </header>`.trim();
}

function renderSiteFooter(siteData: SiteData): string {
  const { company } = siteData;
  return `
  <footer class="bg-slate-950 text-slate-400 py-10 border-t border-slate-900 text-xs">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 space-y-2">
      <p class="text-white font-bold text-sm">${escapeHtml(company.name)} · ${escapeHtml(company.region)}</p>
      <p>대표: ${escapeHtml(company.representative)} · 사업자등록번호: ${escapeHtml(company.bizNumber)} · 주소: ${escapeHtml(company.address)}</p>
      <p>전화: <a href="tel:${escapeAttr(company.phone)}">${escapeHtml(company.phone)}</a> · 운영시간: ${escapeHtml(company.operatingHours)}</p>
      <nav aria-label="하단 바로가기" class="pt-2 flex flex-wrap gap-3 text-slate-300">
        <a href="/">홈</a>
        <a href="/gallery">현장 시공 갤러리</a>
        ${siteData.services.items
          .map(
            (s) =>
              `<a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: s.id }, siteData))}">${escapeHtml(s.title)}</a>`
          )
          .join('')}
      </nav>
    </div>
  </footer>`.trim();
}

function renderServiceDetailSection(
  service: ServiceItem,
  siteData: SiteData,
  seoCopy: GeneratedSeoCopy
): string {
  const { company } = siteData;
  const { detail } = service;
  const otherServices = siteData.services.items.filter((s) => s.id !== service.id);
  const serviceFaqs = detail.faqList ?? [];
  const indexedRegions = getPublicIndexedRegions(siteData);
  const coverUrl = getSafeStaticImageUrl(service.image || detail.afterImage);
  const beforeUrl = getSafeStaticImageUrl(detail.beforeImage);
  const afterUrl = getSafeStaticImageUrl(detail.afterImage);

  return `
  <div class="bg-slate-50 min-h-screen">
    <nav aria-label="현재 위치" class="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 text-xs text-slate-600">
      <div class="max-w-6xl mx-auto flex items-center gap-2">
        <a href="/" class="hover:underline">홈</a>
        <span>/</span>
        <span>서비스 안내</span>
        <span>/</span>
        <strong class="text-blue-600">${escapeHtml(service.title)}</strong>
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-3">
        ${service.badge ? `<span class="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">${escapeHtml(service.badge)}</span>` : ''}
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">${escapeHtml(seoCopy.h1)}</h1>
        <p class="text-base sm:text-lg text-blue-600 font-bold">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
        <p class="text-xs text-slate-700 pt-1">
          평균 소요 시간: ${escapeHtml(detail.duration)} · 예상 견적 기준: ${escapeHtml(detail.priceGuide)} · 영업배상책임보험 가입
        </p>
        ${
          coverUrl
            ? `<div class="mt-4 rounded-2xl overflow-hidden bg-slate-100 aspect-[16/9] max-h-[360px]"><img src="${escapeAttr(coverUrl)}" alt="${escapeAttr(`${company.region} ${service.title} 전문 시공 대표 사진`)}" class="w-full h-full object-cover" loading="lazy" /></div>`
            : ''
        }
      </section>

      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-extrabold text-slate-900">${escapeHtml(service.title)} 시공 전후 비교</h2>
        <p class="text-xs text-slate-600">
          시공 전: ${escapeHtml(detail.beforeCaption || '오염 및 물때로 시야가 차단된 상태')} / 시공 후: ${escapeHtml(detail.afterCaption || '스퀴지 공법으로 완벽히 투명해진 조망')}
        </p>
        ${
          beforeUrl || afterUrl
            ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          ${beforeUrl ? `<figure class="space-y-1"><img src="${escapeAttr(beforeUrl)}" alt="${escapeAttr(`${service.title} 시공 전 - ${detail.beforeCaption || '오염 상태'}`)}" class="w-full aspect-[16/10] object-cover rounded-xl" loading="lazy" /><figcaption class="text-xs text-slate-500">시공 전: ${escapeHtml(detail.beforeCaption || '오염 상태')}</figcaption></figure>` : ''}
          ${afterUrl ? `<figure class="space-y-1"><img src="${escapeAttr(afterUrl)}" alt="${escapeAttr(`${service.title} 시공 후 - ${detail.afterCaption || '깨끗해진 상태'}`)}" class="w-full aspect-[16/10] object-cover rounded-xl" loading="lazy" /><figcaption class="text-xs text-slate-500">시공 후: ${escapeHtml(detail.afterCaption || '깨끗해진 상태')}</figcaption></figure>` : ''}
        </div>`
            : ''
        }
      </section>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section class="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 class="text-lg font-bold text-slate-900 mb-3">시공 범위 및 체크리스트</h2>
          <ul class="space-y-2 text-sm text-slate-700">
            ${detail.scopeList.map((item) => `<li>✓ ${escapeHtml(item)}</li>`).join('')}
          </ul>
        </section>
        <section class="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 class="text-lg font-bold text-slate-900 mb-3">사용 전문 장비 및 공법</h2>
          <ul class="space-y-2 text-sm text-slate-700">
            ${detail.equipment.map((eq) => `<li>• ${escapeHtml(eq)}</li>`).join('')}
          </ul>
        </section>
      </div>

      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-4">${escapeHtml(service.title)} 자주 묻는 질문</h2>
        <dl class="space-y-3 text-sm">
          ${serviceFaqs
            .map(
              (f) => `
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(f.q)}</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(f.a)}</dd>
          </div>`
            )
            .join('')}
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(service.title)} 비용 및 견적 기준은 어떻게 되나요?</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(detail.priceGuide)}. ${escapeHtml(withTopicParticle(company.name))} 무료 방문 실측 또는 사진 견적을 통해 추가 비용 없는 확정 견적을 안내해 드립니다.</dd>
          </div>
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(service.title)} 작업 시간과 배상책임보험 적용 여부는 어떻게 되나요?</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(detail.duration)}이며, 완료 후 현장 고객 검수와 영업배상책임보험을 통해 안전하게 시공합니다.</dd>
          </div>
        </dl>
      </section>

      ${
        indexedRegions.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-3">핵심 지역별 ${escapeHtml(service.title)} 안내</h2>
        <nav aria-label="지역별 ${escapeAttr(service.title)}" class="flex flex-wrap gap-2 text-xs">
          ${indexedRegions
            .map(
              (reg) =>
                `<a href="${escapeAttr(getRoutePath({ type: 'matrix', regionName: reg, serviceId: service.id }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold">${escapeHtml(reg)} ${escapeHtml(service.title)}</a>`
            )
            .join('')}
        </nav>
      </section>`
          : ''
      }

      ${
        otherServices.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-3">다른 전문 서비스</h2>
        <nav aria-label="다른 전문 서비스" class="flex flex-wrap gap-2 text-xs">
          ${otherServices
            .map(
              (other) =>
                `<a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: other.id }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold">${escapeHtml(other.title)}</a>`
            )
            .join('')}
        </nav>
      </section>`
          : ''
      }

      ${renderKeywordTopicsSection(seoCopy.topicKeywords, `${service.title} 주요 시공 키워드`)}
    </main>
  </div>`.trim();
}

function renderRegionServicesGridHtml(regionName: string, siteData: SiteData): string {
  const { services } = siteData;
  if (services.items.length === 0) return '';
  return `
      <section aria-labelledby="region-services-grid-heading" class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-6">
        <div class="text-center space-y-2">
          <span class="text-xs font-extrabold text-blue-600 uppercase tracking-widest block">Our Services</span>
          <h2 id="region-services-grid-heading" class="text-xl sm:text-2xl font-black text-slate-900 break-keep">${escapeHtml(regionName)} 맞춤 분야별 전문 서비스</h2>
          <p class="text-sm text-slate-600 break-keep">${escapeHtml(services.sectionSubtitle || '건물 종류와 오염 상태에 맞는 방식으로 작업합니다.')}</p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          ${services.items
            .map((srv) => {
              const srvImg = getSafeStaticImageUrl(srv.image || srv.detail.afterImage);
              const href = getRoutePath({ type: 'matrix', regionName, serviceId: srv.id }, siteData);
              return `
          <article class="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between">
            <div>
              ${srvImg ? `<img src="${escapeAttr(srvImg)}" alt="${escapeAttr(`${regionName} ${srv.title}`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
              <div class="p-5 space-y-2">
                <h3 class="text-base font-extrabold text-slate-900 leading-snug break-keep">
                  <a href="${escapeAttr(href)}" class="hover:text-blue-600">${escapeHtml(srv.title)}</a>
                </h3>
                <p class="text-xs sm:text-sm text-slate-600 leading-relaxed break-keep">${escapeHtml(srv.description)}</p>
              </div>
            </div>
            <div class="px-5 py-3 border-t border-slate-100 bg-slate-50/70">
              <a href="${escapeAttr(href)}" class="text-xs font-bold text-blue-600 hover:underline">상세보기 및 작업범위 →</a>
            </div>
          </article>`;
            })
            .join('')}
        </div>
      </section>`.trim();
}

function renderRegionSection(
  regionName: string,
  siteData: SiteData,
  seoCopy: GeneratedSeoCopy
): string {
  const { regions, gallery, faq } = siteData;
  const metro = inferMetroPrefix(regionName);
  const detail = regions.details[regionName];
  const subDistricts = detail?.subDistricts ?? [`${regionName} 전지역`];
  const popularComplexes = detail?.popularComplexes ?? [];
  const leadTime = detail?.leadTime || '당일·익일 무료 방문 견적 가능';
  const featuredPosts = getFeaturedPostsForRegion(
    gallery.posts,
    regionName,
    subDistricts,
    regions.list,
    6
  );
  const localReviews = getMatchingLocalReviews(regionName, subDistricts, siteData, 3);
  const nearbyRegions = getNearbyIndexedRegions(regionName, siteData, 18);

  return `
  <div class="bg-slate-50 min-h-screen">
    <nav aria-label="현재 위치" class="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 text-xs text-slate-600">
      <div class="max-w-6xl mx-auto flex items-center gap-2">
        <a href="/" class="hover:underline">홈</a>
        <span>/</span>
        <span>서비스 지역</span>
        <span>/</span>
        <strong class="text-blue-600">[${escapeHtml(regionName)}] 유리창 청소</strong>
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-3">
        <span class="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">${escapeHtml(metro.metroFull)} ${escapeHtml(regionName)} 직영 출장</span>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">${escapeHtml(seoCopy.h1)}</h1>
        <p class="text-base text-blue-600 font-bold">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
        <p class="text-xs text-slate-600">출장 일정: ${escapeHtml(leadTime)} · 영업배상책임보험 1억원 가입</p>
        ${detail?.notice ? `<p class="text-xs text-blue-700 font-semibold">${escapeHtml(detail.notice)}</p>` : ''}
      </section>

      ${renderRegionServicesGridHtml(regionName, siteData)}

      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} 세부 출장 지역 및 주요 시공 구역</h2>
        <ul class="flex flex-wrap gap-2 text-xs text-slate-700">
          ${subDistricts.map((d) => `<li class="px-3 py-1 rounded-xl bg-slate-100 font-semibold">${escapeHtml(d)}</li>`).join('')}
        </ul>
        ${
          popularComplexes.length > 0
            ? `<p class="text-xs text-slate-600">주요 아파트·상권: ${popularComplexes.map((c) => escapeHtml(c)).join(', ')}</p>`
            : ''
        }
      </section>

      ${
        featuredPosts.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-4">
        <div class="flex items-center justify-between gap-4">
          <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} 맞춤 실제 현장 작업 사례</h2>
          <a href="/gallery" class="text-xs font-bold text-blue-600 hover:underline">전체 작업일지 보기</a>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          ${featuredPosts
            .map((post) => {
              const thumb = getSafeStaticImageUrl(post.coverImage || post.afterImage);
              return `
          <article class="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
            ${thumb ? `<img src="${escapeAttr(thumb)}" alt="${escapeAttr(`[${post.region}] ${post.title}`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
            <div class="p-3.5 space-y-1">
              <div class="text-[11px] text-slate-500">${escapeHtml(post.category)} · ${escapeHtml(post.region)} · ${escapeHtml(post.date)}</div>
              <h3 class="text-sm font-bold text-slate-900">
                <a href="${escapeAttr(getRoutePath({ type: 'gallery_detail', postId: post.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(post.title)}</a>
              </h3>
              <p class="text-xs text-slate-600">${escapeHtml(post.excerpt)}</p>
            </div>
          </article>`;
            })
            .join('')}
        </div>
      </section>`
          : ''
      }

      ${
        localReviews.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} 고객 실제 이용 후기</h2>
        <ul class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-slate-700">
          ${localReviews
            .map(
              (rv) => `
          <li class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p class="text-xs leading-relaxed">"${escapeHtml(rv.content)}"</p>
            <div class="text-[11px] font-bold text-slate-500">${escapeHtml(maskReviewAuthor(rv.author))}${rv.region ? ` · ${escapeHtml(rv.region)}` : ''}</div>
          </li>`
            )
            .join('')}
        </ul>
      </section>`
          : ''
      }

      ${
        faq.items.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-4">${escapeHtml(regionName)} 유리창청소 자주 묻는 질문</h2>
        <dl class="space-y-3 text-sm">
          ${faq.items
            .slice(0, 5)
            .map(
              (f) => `
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(f.question)}</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(f.answer)}</dd>
          </div>`
            )
            .join('')}
        </dl>
      </section>`
          : ''
      }

      ${
        nearbyRegions.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-base font-bold text-slate-900 mb-3">인근 출장 가능 핵심 지역</h2>
        <nav aria-label="인근 출장 지역 안내" class="flex flex-wrap gap-2 text-xs">
          ${nearbyRegions
            .map(
              (reg) =>
                `<a href="${escapeAttr(getRoutePath({ type: 'region', regionName: reg }, siteData))}" class="px-3 py-1 rounded-xl bg-slate-100 text-slate-700 font-semibold">${escapeHtml(reg)}</a>`
            )
            .join('')}
        </nav>
      </section>`
          : ''
      }

      ${renderKeywordTopicsSection(seoCopy.topicKeywords, `${regionName} 유리창청소 주요 검색 키워드`)}
    </main>
  </div>`.trim();
}

function renderMatrixSection(
  regionName: string,
  service: ServiceItem,
  siteData: SiteData,
  seoCopy: GeneratedSeoCopy
): string {
  const { company, services, regions } = siteData;
  const detail = regions.details[regionName];
  const subDistricts = detail?.subDistricts ?? [`${regionName} 전지역`];
  const popularComplexes = detail?.popularComplexes ?? [];
  const leadTime = detail?.leadTime || '당일·익일 무료 방문 견적 가능';
  const siblingServices = services.items.filter((s) => s.id !== service.id);
  const localPosts = getMatchingLocalGalleryPosts(regionName, subDistricts, siteData, 3);
  const localReviews = getMatchingLocalReviews(regionName, subDistricts, siteData, 3);
  const beforeUrl = getSafeStaticImageUrl(service.detail.beforeImage);
  const afterUrl = getSafeStaticImageUrl(service.detail.afterImage);

  return `
  <div class="bg-slate-50 min-h-screen">
    <nav aria-label="현재 위치" class="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 text-xs text-slate-600">
      <div class="max-w-6xl mx-auto flex items-center gap-2">
        <a href="/" class="hover:underline">홈</a>
        <span>/</span>
        <a href="${escapeAttr(getRoutePath({ type: 'region', regionName }, siteData))}" class="hover:underline">${escapeHtml(regionName)}</a>
        <span>/</span>
        <a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: service.id }, siteData))}" class="hover:underline">${escapeHtml(service.title)}</a>
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-3">
        <span class="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">${escapeHtml(regionName)} 전담팀 직영 출장</span>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">${escapeHtml(seoCopy.h1)}</h1>
        <p class="text-base sm:text-lg text-blue-600 font-bold">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
        ${
          beforeUrl || afterUrl
            ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          ${beforeUrl ? `<figure class="space-y-1"><img src="${escapeAttr(beforeUrl)}" alt="${escapeAttr(`${regionName} ${service.title} 시공 전`)}" class="w-full aspect-[16/10] object-cover rounded-xl" loading="lazy" /><figcaption class="text-xs text-slate-500">시공 전: ${escapeHtml(service.detail.beforeCaption || '오염 상태')}</figcaption></figure>` : ''}
          ${afterUrl ? `<figure class="space-y-1"><img src="${escapeAttr(afterUrl)}" alt="${escapeAttr(`${regionName} ${service.title} 시공 후`)}" class="w-full aspect-[16/10] object-cover rounded-xl" loading="lazy" /><figcaption class="text-xs text-slate-500">시공 후: ${escapeHtml(service.detail.afterCaption || '투명 복원 완료')}</figcaption></figure>` : ''}
        </div>`
            : ''
        }
      </section>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        <section class="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 class="text-lg font-bold text-slate-900 mb-3">${escapeHtml(regionName)} ${escapeHtml(service.title)} 작업 범위</h2>
          <ul class="space-y-2 text-sm text-slate-700">
            ${service.detail.scopeList.map((item) => `<li>✓ ${escapeHtml(item)}</li>`).join('')}
          </ul>
        </section>
        <section class="bg-white rounded-2xl p-6 border border-slate-200">
          <h2 class="text-lg font-bold text-slate-900 mb-3">사용 장비 및 안심 보증</h2>
          <ul class="space-y-2 text-sm text-slate-700">
            ${service.detail.equipment.map((eq) => `<li>• ${escapeHtml(eq)}</li>`).join('')}
          </ul>
        </section>
      </div>

      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} ${escapeHtml(service.title)} 출장 가능 지역 안내</h2>
        <p class="text-xs text-blue-700 font-bold">${escapeHtml(leadTime)}</p>
        ${detail?.description ? `<p class="text-sm text-slate-700 font-medium leading-relaxed">${escapeHtml(detail.description)}</p>` : ''}
        ${detail?.notice ? `<p class="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-xl px-3.5 py-2.5">${escapeHtml(detail.notice)}</p>` : ''}
        <ul class="flex flex-wrap gap-2 text-xs text-slate-700">
          ${subDistricts.map((d) => `<li class="px-3 py-1 rounded-xl bg-slate-100 font-semibold">${escapeHtml(d)}</li>`).join('')}
        </ul>
        ${
          popularComplexes.length > 0
            ? `<p class="text-xs text-slate-600">주요 시공 단지·상권: ${popularComplexes.map((c) => escapeHtml(c)).join(', ')}</p>`
            : ''
        }
      </section>

      ${
        localPosts.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} 인근 실제 시공 사례</h2>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          ${localPosts
            .map((post) => {
              const thumb = getSafeStaticImageUrl(post.coverImage || post.afterImage);
              return `
          <article class="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
            ${thumb ? `<img src="${escapeAttr(thumb)}" alt="${escapeAttr(`[${post.region}] ${post.title}`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
            <div class="p-3 space-y-1">
              <div class="text-[11px] font-bold text-blue-600">${escapeHtml(post.region)} · ${escapeHtml(post.category)}</div>
              <h3 class="text-sm font-bold text-slate-900">
                <a href="${escapeAttr(getRoutePath({ type: 'gallery_detail', postId: post.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(post.title)}</a>
              </h3>
              <p class="text-xs text-slate-600">${escapeHtml(post.excerpt)}</p>
            </div>
          </article>`;
            })
            .join('')}
        </div>
      </section>`
          : ''
      }

      ${
        localReviews.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200 space-y-3">
        <h2 class="text-lg font-bold text-slate-900">${escapeHtml(regionName)} 고객 실제 이용 후기</h2>
        <ul class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm text-slate-700">
          ${localReviews
            .map(
              (rv) => `
          <li class="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <p class="text-xs leading-relaxed">"${escapeHtml(rv.content)}"</p>
            <div class="text-[11px] font-bold text-slate-500">${escapeHtml(maskReviewAuthor(rv.author))}${rv.region ? ` · ${escapeHtml(rv.region)}` : ''}</div>
          </li>`
            )
            .join('')}
        </ul>
      </section>`
          : ''
      }

      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-4">${escapeHtml(regionName)} ${escapeHtml(service.title)} 자주 묻는 질문</h2>
        <dl class="space-y-3 text-sm">
          ${(service.detail.faqList ?? [])
            .map(
              (f) => `
          <div>
            <dt class="font-bold text-slate-900">Q. [${escapeHtml(regionName)}] ${escapeHtml(f.q)}</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(f.a)}</dd>
          </div>`
            )
            .join('')}
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(regionName)} ${escapeHtml(service.title)} 비용 및 견적 기준은 어떻게 되나요?</dt>
            <dd class="text-slate-600 mt-1">A. ${escapeHtml(service.detail.priceGuide)}. ${escapeHtml(withTopicParticle(company.name))} 무료 방문 실측 및 투명한 확정 견적을 안내해 드립니다.</dd>
          </div>
          <div>
            <dt class="font-bold text-slate-900">Q. ${escapeHtml(regionName)} 어느 지역까지 출장이 가능한가요?</dt>
            <dd class="text-slate-600 mt-1">A. ${subDistricts.map((d) => escapeHtml(d)).join(', ')} 전지역 직영 전담팀이 출장하며 ${escapeHtml(leadTime)}으로 방문합니다.</dd>
          </div>
        </dl>
      </section>

      ${
        siblingServices.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-lg font-bold text-slate-900 mb-3">${escapeHtml(regionName)}의 다른 전문 청소 서비스</h2>
        <nav aria-label="${escapeAttr(regionName)} 다른 서비스" class="flex flex-wrap gap-2 text-xs">
          ${siblingServices
            .map(
              (other) =>
                `<a href="${escapeAttr(getRoutePath({ type: 'matrix', regionName, serviceId: other.id }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold">${escapeHtml(regionName)} ${escapeHtml(other.title)}</a>`
            )
            .join('')}
        </nav>
      </section>`
          : ''
      }

      ${renderKeywordTopicsSection(seoCopy.topicKeywords, `${regionName} ${service.title} 주요 검색 키워드`)}
    </main>
  </div>`.trim();
}

function renderGalleryListSection(siteData: SiteData, seoCopy: GeneratedSeoCopy): string {
  const { gallery } = siteData;
  return `
  <div class="bg-slate-50 min-h-screen">
    <nav aria-label="현재 위치" class="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 text-xs text-slate-600">
      <div class="max-w-6xl mx-auto flex items-center gap-2">
        <a href="/" class="hover:underline">홈</a>
        <span>/</span>
        <strong class="text-blue-600">현장 작업 갤러리</strong>
      </div>
    </nav>
    <main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-2.5">
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">${escapeHtml(seoCopy.h1)}</h1>
        <p class="text-sm font-bold text-blue-600">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
      </section>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
        ${gallery.posts
          .map((post) => {
            const thumb = getSafeStaticImageUrl(post.coverImage || post.afterImage);
            return `
        <article class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          ${thumb ? `<img src="${escapeAttr(thumb)}" alt="${escapeAttr(`[${post.region}] ${post.title}`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
          <div class="p-5 space-y-2">
            <div class="text-xs text-slate-500">${escapeHtml(post.category)} · ${escapeHtml(post.region)} · ${escapeHtml(post.date)}</div>
            <h2 class="text-lg font-bold text-slate-900">
              <a href="${escapeAttr(getRoutePath({ type: 'gallery_detail', postId: post.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(post.title)}</a>
            </h2>
            <p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(post.excerpt)}</p>
          </div>
        </article>`;
          })
          .join('')}
      </div>
      ${renderKeywordTopicsSection(seoCopy.topicKeywords, '현장 시공 사례 주요 키워드')}
    </main>
  </div>`.trim();
}

function renderGalleryDetailSection(
  postId: string,
  siteData: SiteData,
  seoCopy: GeneratedSeoCopy
): string {
  const post = siteData.gallery.posts.find((p) => p.id === postId) ?? siteData.gallery.posts[0];
  if (!post) return renderGalleryListSection(siteData, seoCopy);
  const otherPosts = siteData.gallery.posts.filter((p) => p.id !== post.id).slice(0, 6);

  const matchedRegionKey = normalizeRegionToDetailKey(post.region, siteData.regions.list);
  const hasMatchedRegion =
    Boolean(matchedRegionKey) && siteData.regions.list.includes(matchedRegionKey);
  const matchedService = inferServiceForPost(post, siteData);

  const blocksHtml = (post.blocks ?? [])
    .map((block) => {
      if (block.type === 'heading') {
        return `<h2 class="text-lg font-bold text-slate-900 pt-2">${escapeHtml(block.text)}</h2>`;
      }
      if (block.type === 'text') {
        return `<p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(block.text)}</p>`;
      }
      const imgUrl = getSafeStaticImageUrl(block.url);
      if (!imgUrl) return '';
      return `<figure class="space-y-1"><img src="${escapeAttr(imgUrl)}" alt="${escapeAttr(block.caption || `[${post.region}] ${post.title}`)}" class="w-full rounded-xl" loading="lazy" />${
        block.caption ? `<figcaption class="text-xs text-slate-500">${escapeHtml(block.caption)}</figcaption>` : ''
      }</figure>`;
    })
    .filter(Boolean)
    .join('');

  return `
  <div class="bg-slate-50 min-h-screen">
    <nav aria-label="현재 위치" class="bg-white border-b border-slate-200 py-3 px-4 sm:px-6 text-xs text-slate-600">
      <div class="max-w-4xl mx-auto flex items-center gap-2">
        <a href="/" class="hover:underline">홈</a>
        <span>/</span>
        <a href="/gallery" class="hover:underline">시공 갤러리</a>
        <span>/</span>
        <strong class="text-blue-600">${escapeHtml(post.title)}</strong>
      </div>
    </nav>
    <main class="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <article class="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 space-y-4">
        <div class="text-xs text-slate-500">${escapeHtml(post.category)} · ${escapeHtml(post.region)} · ${escapeHtml(post.date)} · ${escapeHtml(post.author)}</div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">${escapeHtml(seoCopy.h1)}</h1>
        <p class="text-sm sm:text-base text-blue-600 font-bold">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
        ${blocksHtml || `<p class="text-sm text-slate-700 leading-relaxed">${escapeHtml(post.content)}</p>`}
        ${
          post.equipmentUsed.length > 0
            ? `
        <section class="pt-4 border-t border-slate-100">
          <h2 class="text-base font-bold text-slate-900 mb-2">투입 장비</h2>
          <ul class="text-sm text-slate-700 space-y-1">
            ${post.equipmentUsed.map((eq) => `<li>• ${escapeHtml(eq)}</li>`).join('')}
          </ul>
        </section>`
            : ''
        }
        ${
          post.keyPoints.length > 0
            ? `
        <section class="pt-4 border-t border-slate-100">
          <h2 class="text-base font-bold text-slate-900 mb-2">핵심 시공 포인트</h2>
          <ul class="text-sm text-slate-700 space-y-1">
            ${post.keyPoints.map((kp) => `<li>✓ ${escapeHtml(kp)}</li>`).join('')}
          </ul>
        </section>`
            : ''
        }
        ${
          hasMatchedRegion || matchedService
            ? `
        <nav aria-label="관련 지역 및 서비스 안내" class="pt-4 border-t border-slate-100 flex flex-wrap gap-2 text-xs">
          ${hasMatchedRegion ? `<a href="${escapeAttr(getRoutePath({ type: 'region', regionName: matchedRegionKey }, siteData))}" class="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 font-bold">${escapeHtml(matchedRegionKey)} 유리창청소 상세 보기</a>` : ''}
          ${matchedService ? `<a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: matchedService.id }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold">${escapeHtml(matchedService.title)} 안내</a>` : ''}
          ${hasMatchedRegion && matchedService ? `<a href="${escapeAttr(getRoutePath({ type: 'matrix', regionName: matchedRegionKey, serviceId: matchedService.id }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold">${escapeHtml(matchedRegionKey)} ${escapeHtml(matchedService.title)}</a>` : ''}
        </nav>`
            : ''
        }
      </article>
      ${
        otherPosts.length > 0
          ? `
      <section class="bg-white rounded-2xl p-6 border border-slate-200">
        <h2 class="text-base font-bold text-slate-900 mb-3">다른 현장 시공 일지</h2>
        <ul class="space-y-2 text-sm">
          ${otherPosts
            .map(
              (other) =>
                `<li><a href="${escapeAttr(getRoutePath({ type: 'gallery_detail', postId: other.id }, siteData))}" class="text-blue-600 font-semibold hover:underline">[${escapeHtml(other.region)}] ${escapeHtml(other.title)}</a></li>`
            )
            .join('')}
        </ul>
      </section>`
          : ''
      }
      ${renderKeywordTopicsSection(seoCopy.topicKeywords, '시공 사례 관련 키워드')}
    </main>
  </div>`.trim();
}

function renderResponsiveHomeTitleHtml(rawTitle: string): string {
  return rawTitle
    .split('\n')
    .map((line, lineIdx) => {
      const mobileLeadMatch =
        lineIdx === 0 ? line.match(/^(서울[·\s]+수도권)\s+(.+)$/) : null;
      if (mobileLeadMatch) {
        return `<span>${escapeHtml(mobileLeadMatch[1])}</span><br class="sm:hidden" /><span class="hidden sm:inline"> </span><span>${escapeHtml(mobileLeadMatch[2])}</span>`;
      }
      return escapeHtml(line);
    })
    .join('<br />');
}

function renderHomeSection(siteData: SiteData, seoCopy: GeneratedSeoCopy): string {
  const { hero, services, process, gallery, pricing, reviews, faq, regions, company } = siteData;
  const indexedRegions = getPublicIndexedRegions(siteData);
  const heroBgUrl = getSafeStaticImageUrl(hero.afterImage);

  return `
  <main class="bg-white">
    <section id="top" class="relative bg-slate-200/70 border-b border-slate-300/75">
      <div class="relative w-full overflow-hidden bg-slate-900 min-h-[320px] sm:min-h-[380px] md:min-h-[540px] flex items-center">
        ${heroBgUrl ? `<img src="${escapeAttr(heroBgUrl)}" alt="${escapeAttr(`${company.name} 서울·수도권 유리창청소 전경`)}" fetchpriority="high" decoding="sync" class="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]" />` : ''}
        <div aria-hidden="true" class="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-950/65 to-slate-950/30"></div>
        <div aria-hidden="true" class="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-slate-950/30"></div>
        <div class="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 md:py-24">
          <div class="max-w-3xl">
            <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/25 text-sky-100 text-xs sm:text-[13px] font-semibold mb-4 sm:mb-5 border border-sky-300/30">${escapeHtml(hero.badgeText)}</div>
            <h1 class="text-[30px] sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-[1.2] mb-5 sm:mb-6 md:mb-7 whitespace-pre-line break-keep [text-wrap:normal] drop-shadow-sm max-w-2xl">${renderResponsiveHomeTitleHtml(hero.title)}</h1>
            <div class="text-[clamp(12px,3.45vw,15px)] sm:text-[18px] md:text-[21px] tracking-[-0.025em] sm:tracking-normal text-white/95 leading-[1.65] font-medium mb-0 md:mb-7 max-w-2xl whitespace-pre-line break-keep drop-shadow-sm">${escapeHtml(hero.subtitle)}</div>
            <div class="hidden md:flex flex-wrap items-center gap-3">
              <a href="tel:${escapeAttr(company.phone)}" class="px-5 py-3.5 rounded-xl bg-blue-600 text-white font-bold text-base shadow-lg shadow-slate-950/35 whitespace-nowrap">${escapeHtml(hero.callButtonText)}</a>
              <a href="sms:${escapeAttr(company.phone.replace(/[^0-9]/g, ''))}" class="px-5 py-3.5 rounded-xl bg-green-600 text-white font-bold text-base shadow-lg shadow-slate-950/35 whitespace-nowrap">${escapeHtml(hero.smsButtonText || '문자 상담하기')}</a>
              <a href="${escapeAttr(company.kakaoLink)}" class="px-5 py-3.5 rounded-xl bg-[#FEE500] text-[#3c1e1e] font-bold text-base shadow-lg shadow-slate-950/35 whitespace-nowrap">${escapeHtml(hero.kakaoButtonText)}</a>
              <a href="#contact" class="px-5 py-3.5 rounded-xl bg-white/15 text-white font-bold text-base border border-white/35 whitespace-nowrap">빠른 온라인 견적</a>
            </div>
          </div>
        </div>
      </div>
      <div class="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-7">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          ${hero.stats
            .map(
              (st) => `
          <div class="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 text-center flex flex-col items-center justify-center">
            <div class="text-[22px] sm:text-2xl font-black text-slate-900 tracking-tight tabular-nums">${escapeHtml(st.value)}</div>
            <div class="text-sm sm:text-[15px] font-semibold text-slate-600 mt-1">${escapeHtml(st.label)}</div>
          </div>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section id="service" class="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div>
        <h2 class="text-2xl sm:text-3xl font-extrabold text-slate-900">${escapeHtml(services.sectionTitle)}</h2>
        <p class="text-sm text-slate-600 mt-1">${escapeHtml(services.sectionSubtitle)}</p>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        ${services.items
          .map((srv) => {
            const srvImg = getSafeStaticImageUrl(srv.image || srv.detail.afterImage);
            return `
        <article class="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          ${srvImg ? `<img src="${escapeAttr(srvImg)}" alt="${escapeAttr(`${srv.title} 전문 시공`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
          <div class="p-5 space-y-2">
            <h3 class="text-lg font-bold text-slate-900">
              <a href="${escapeAttr(getRoutePath({ type: 'service', serviceId: srv.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(srv.title)}</a>
            </h3>
            <p class="text-sm text-slate-600">${escapeHtml(srv.description)}</p>
          </div>
        </article>`;
          })
          .join('')}
      </div>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(process.sectionTitle)}</h2>
      <p class="text-sm text-slate-600">${escapeHtml(process.sectionSubtitle)}</p>
      <ol class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        ${process.steps
          .map(
            (st) => `
        <li class="p-4 rounded-xl bg-slate-50 border border-slate-200">
          <strong class="block text-slate-900">${st.step}. ${escapeHtml(st.title)}</strong>
          <span class="text-slate-600 text-xs">${escapeHtml(st.description)}</span>
        </li>`
          )
          .join('')}
      </ol>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <div class="flex items-center justify-between gap-4">
        <div>
          <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(gallery.sectionTitle)}</h2>
          <p class="text-sm text-slate-600">${escapeHtml(gallery.sectionSubtitle)}</p>
        </div>
        <a href="/gallery" class="text-sm font-bold text-blue-600">전체 작업일지 보러가기</a>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        ${gallery.posts
          .slice(0, 6)
          .map((post) => {
            const thumb = getSafeStaticImageUrl(post.coverImage || post.afterImage);
            return `
        <article class="rounded-xl bg-slate-50 border border-slate-200 overflow-hidden">
          ${thumb ? `<img src="${escapeAttr(thumb)}" alt="${escapeAttr(`[${post.region}] ${post.title}`)}" class="w-full aspect-[16/10] object-cover" loading="lazy" />` : ''}
          <div class="p-4 space-y-1">
            <div class="text-xs text-slate-500">${escapeHtml(post.category)} · ${escapeHtml(post.region)}</div>
            <h3 class="font-bold text-slate-900 text-sm">
              <a href="${escapeAttr(getRoutePath({ type: 'gallery_detail', postId: post.id }, siteData))}" class="hover:text-blue-600">${escapeHtml(post.title)}</a>
            </h3>
            <p class="text-xs text-slate-600">${escapeHtml(post.excerpt)}</p>
          </div>
        </article>`;
          })
          .join('')}
      </div>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(pricing.sectionTitle)}</h2>
      <p class="text-sm text-slate-600">${escapeHtml(pricing.sectionSubtitle)}</p>
      <ul class="space-y-2 text-sm text-slate-700">
        ${pricing.rows
          .map(
            (r) =>
              `<li><strong>${escapeHtml(r.category)}</strong> (${escapeHtml(r.standard)}): ${escapeHtml(r.price)}</li>`
          )
          .join('')}
      </ul>
      <p class="text-xs text-slate-500">${escapeHtml(pricing.footerNote)}</p>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(reviews.sectionTitle)}</h2>
      <ul class="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-700">
        ${reviews.items
          .slice(0, 8)
          .map((rv) => {
            const label = [maskReviewAuthor(rv.author), rv.region].filter(Boolean).join(' · ');
            return `<li class="p-4 rounded-xl bg-slate-50 border border-slate-200">"${escapeHtml(rv.content)}" — ${escapeHtml(label)}</li>`;
          })
          .join('')}
      </ul>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(faq.sectionTitle)}</h2>
      <dl class="space-y-3 text-sm">
        ${faq.items
          .map(
            (f) => `
        <div>
          <dt class="font-bold text-slate-900">Q. ${escapeHtml(f.question)}</dt>
          <dd class="text-slate-600 mt-1">A. ${escapeHtml(f.answer)}</dd>
        </div>`
          )
          .join('')}
      </dl>
    </section>

    <section id="regions" class="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-slate-100 space-y-4">
      <h2 class="text-2xl font-extrabold text-slate-900">${escapeHtml(regions.sectionTitle)}</h2>
      <p class="text-sm text-slate-600">${escapeHtml(regions.sectionSubtitle)}</p>
      <nav aria-label="핵심 서비스 지역" class="flex flex-wrap gap-2 text-xs">
        ${indexedRegions
          .map(
            (reg) =>
              `<a href="${escapeAttr(getRoutePath({ type: 'region', regionName: reg }, siteData))}" class="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-semibold">${escapeHtml(reg)}</a>`
          )
          .join('')}
      </nav>
    </section>

    <section class="max-w-6xl mx-auto px-4 sm:px-6 pb-6 space-y-3">
      <div class="bg-slate-50 rounded-2xl p-5 border border-slate-200/80 space-y-2">
        <h2 class="text-base font-extrabold text-slate-900">${escapeHtml(seoCopy.h1)}</h2>
        <p class="text-sm text-slate-700 font-semibold leading-relaxed">${escapeHtml(seoCopy.leadSummary)}</p>
        ${seoCopy.bodyParagraphs
          .map((p) => `<p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(p)}</p>`)
          .join('')}
      </div>
    </section>

    <div class="max-w-6xl mx-auto px-4 sm:px-6 pb-10">
      ${renderKeywordTopicsSection(seoCopy.topicKeywords, `${company.name} 주요 서비스 키워드`)}
    </div>
  </main>`.trim();
}

export function buildPrerenderBodyHtml(
  route: PageRoute,
  siteData: SiteData,
  meta?: ResolvedSeoMeta
): string {
  const effective = resolveEffectiveRoute(route, siteData);
  const resolvedMeta = meta ?? resolveSeoForRoute(effective, siteData);
  const seoCopy = generateSeoHeadingAndCopy(effective, siteData, resolvedMeta);
  const header = renderSiteHeader(siteData, effective.type === 'home');
  const footer = renderSiteFooter(siteData);

  let bodyContent = '';
  switch (effective.type) {
    case 'service': {
      const srv =
        siteData.services.items.find((s) => s.id === effective.serviceId) ??
        siteData.services.items[0];
      bodyContent = srv
        ? renderServiceDetailSection(srv, siteData, seoCopy)
        : renderHomeSection(siteData, seoCopy);
      break;
    }
    case 'region': {
      bodyContent = renderRegionSection(effective.regionName, siteData, seoCopy);
      break;
    }
    case 'matrix': {
      const srv =
        siteData.services.items.find((s) => s.id === effective.serviceId) ??
        siteData.services.items[0];
      bodyContent = srv
        ? renderMatrixSection(effective.regionName, srv, siteData, seoCopy)
        : renderRegionSection(effective.regionName, siteData, seoCopy);
      break;
    }
    case 'gallery_list': {
      bodyContent = renderGalleryListSection(siteData, seoCopy);
      break;
    }
    case 'gallery_detail': {
      bodyContent = renderGalleryDetailSection(effective.postId, siteData, seoCopy);
      break;
    }
    default: {
      bodyContent = renderHomeSection(siteData, seoCopy);
      break;
    }
  }

  return `${header}\n${bodyContent}\n${footer}`;
}
