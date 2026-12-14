import type { GalleryPost, PageRoute, ServiceItem, SiteData } from '../types/clearworks.ts';

/**
 * Canonical English URL slugs for core services.
 */
export const SERVICE_ID_TO_SLUG: Record<string, string> = {
  'srv-1': 'apt-window-cleaning',
  'srv-2': 'store-window-cleaning',
  'srv-3': 'building-exterior-cleaning',
  'srv-4': 'sign-awning-cleaning',
  'srv-5': 'film-removal',
  'srv-6': 'special-cleaning',
  // Legacy short aliases
  apt: 'apt-window-cleaning',
  shop: 'store-window-cleaning',
  building: 'building-exterior-cleaning',
  sign: 'sign-awning-cleaning',
  film: 'film-removal',
  special: 'special-cleaning',
};

const SERVICE_SLUG_TO_ID: Record<string, string> = {
  'apt-window-cleaning': 'srv-1',
  'store-window-cleaning': 'srv-2',
  'building-exterior-cleaning': 'srv-3',
  'sign-awning-cleaning': 'srv-4',
  'film-removal': 'srv-5',
  'special-cleaning': 'srv-6',
};

/**
 * Explicit 1:1 Revised Romanization English slugs for all 78 Seoul/Gyeonggi/Incheon regions.
 * Zero spaces, zero percent-encoding, zero collisions.
 */
export const REGION_NAME_TO_SLUG: Record<string, string> = {
  // Seoul (25)
  강남구: 'gangnam',
  강동구: 'gangdong',
  강북구: 'gangbuk',
  강서구: 'gangseo',
  관악구: 'gwanak',
  광진구: 'gwangjin',
  구로구: 'guro',
  금천구: 'geumcheon',
  노원구: 'nowon',
  도봉구: 'dobong',
  동대문구: 'dongdaemun',
  동작구: 'dongjak',
  마포구: 'mapo',
  서대문구: 'seodaemun',
  서초구: 'seocho',
  성동구: 'seongdong',
  성북구: 'seongbuk',
  송파구: 'songpa',
  양천구: 'yangcheon',
  영등포구: 'yeongdeungpo',
  용산구: 'yongsan',
  은평구: 'eunpyeong',
  종로구: 'jongno',
  중구: 'junggu',
  중랑구: 'jungnang',
  // Gyeonggi (58)
  수원시: 'suwon',
  '수원 영통구': 'suwon-yeongtong',
  '수원 광교': 'suwon-gwanggyo',
  '수원 권선구': 'suwon-gwonseon',
  '수원 장안구': 'suwon-jangan',
  '수원 팔달구': 'suwon-paldal',
  성남시: 'seongnam',
  '성남 분당구': 'seongnam-bundang',
  '성남 판교': 'seongnam-pangyo',
  '성남 위례': 'seongnam-wirye',
  '성남 수정구': 'seongnam-sujeong',
  '성남 중원구': 'seongnam-jungwon',
  고양시: 'goyang',
  '고양 일산동구': 'goyang-ilsandong',
  '고양 일산서구': 'goyang-ilsanseo',
  '고양 덕양구': 'goyang-deogyang',
  용인시: 'yongin',
  '용인 수지구': 'yongin-suji',
  '용인 기흥구': 'yongin-giheung',
  '용인 처인구': 'yongin-cheoin',
  부천시: 'bucheon',
  '부천 원미구': 'bucheon-wonmi',
  '부천 소사구': 'bucheon-sosa',
  '부천 오정구': 'bucheon-ojeong',
  안산시: 'ansan',
  '안산 단원구': 'ansan-danwon',
  '안산 상록구': 'ansan-sangnok',
  안양시: 'anyang',
  '안양 동안구': 'anyang-dongan',
  '안양 만안구': 'anyang-manan',
  '안양 범계': 'anyang-beomgye',
  '안양 평촌': 'anyang-pyeongchon',
  '안양 인덕원': 'anyang-indukwon',
  남양주시: 'namyangju',
  화성시: 'hwaseong',
  '화성 동탄': 'hwaseong-dongtan',
  평택시: 'pyeongtaek',
  의정부시: 'uijeongbu',
  시흥시: 'siheung',
  '시흥 배곧': 'siheung-baegot',
  파주시: 'paju',
  김포시: 'gimpo',
  광명시: 'gwangmyeong',
  광주시: 'gwangju',
  군포시: 'gunpo',
  '군포 산본': 'gunpo-sanbon',
  오산시: 'osan',
  이천시: 'icheon',
  양주시: 'yangju',
  안성시: 'anseong',
  구리시: 'guri',
  의왕시: 'uiwang',
  하남시: 'hanam',
  '하남 미사': 'hanam-misa',
  포천시: 'pocheon',
  여주시: 'yeoju',
  과천시: 'gwacheon',
  양평군: 'yangpyeong',
  가평군: 'gapyeong',
  연천군: 'yeoncheon',
  // Incheon (5)
  '인천 연수구': 'incheon-yeonsu',
  '인천 송도': 'incheon-songdo',
  '인천 서구': 'incheon-seo',
  '인천 청라': 'incheon-cheongna',
  '인천 부평구': 'incheon-bupyeong',
};

const REGION_SLUG_TO_NAME: Record<string, string> = Object.fromEntries(
  Object.entries(REGION_NAME_TO_SLUG).map(([name, slug]) => [slug, name])
);

/**
 * Common Korean & English shorthand aliases (hub names, gu-only names, -si/-gu suffix variants)
 * mapped to their canonical `siteData.regions.list` keys.
 */
const REGION_ALIAS_TO_NAME: Record<string, string> = {
  // Suwon (수원) aliases
  수원: '수원시',
  'suwon-si': '수원시',
  영통구: '수원 영통구',
  영통: '수원 영통구',
  'suwon-yeongtong-gu': '수원 영통구',
  yeongtong: '수원 영통구',
  'yeongtong-gu': '수원 영통구',
  광교: '수원 광교',
  광교신도시: '수원 광교',
  gwanggyo: '수원 광교',
  권선구: '수원 권선구',
  권선: '수원 권선구',
  'suwon-gwonseon-gu': '수원 권선구',
  gwonseon: '수원 권선구',
  'gwonseon-gu': '수원 권선구',
  장안구: '수원 장안구',
  장안: '수원 장안구',
  'suwon-jangan-gu': '수원 장안구',
  jangan: '수원 장안구',
  'jangan-gu': '수원 장안구',
  팔달구: '수원 팔달구',
  팔달: '수원 팔달구',
  'suwon-paldal-gu': '수원 팔달구',
  paldal: '수원 팔달구',
  'paldal-gu': '수원 팔달구',
  // Seongnam / Bundang / Pangyo / Wirye
  성남: '성남시',
  분당구: '성남 분당구',
  분당: '성남 분당구',
  bundang: '성남 분당구',
  판교: '성남 판교',
  pangyo: '성남 판교',
  위례: '성남 위례',
  wirye: '성남 위례',
  수정구: '성남 수정구',
  중원구: '성남 중원구',
  // Yongin
  용인: '용인시',
  수지구: '용인 수지구',
  수지: '용인 수지구',
  suji: '용인 수지구',
  기흥구: '용인 기흥구',
  기흥: '용인 기흥구',
  giheung: '용인 기흥구',
  처인구: '용인 처인구',
  처인: '용인 처인구',
  // Goyang / Ilsan
  고양: '고양시',
  일산동구: '고양 일산동구',
  일산서구: '고양 일산서구',
  일산: '고양 일산동구',
  ilsan: '고양 일산동구',
  덕양구: '고양 덕양구',
  // Anyang / Pyeongchon / Beomgye / Indukwon
  안양: '안양시',
  동안구: '안양 동안구',
  만안구: '안양 만안구',
  범계: '안양 범계',
  beomgye: '안양 범계',
  평촌: '안양 평촌',
  pyeongchon: '안양 평촌',
  인덕원: '안양 인덕원',
  indukwon: '안양 인덕원',
  // Bucheon / Ansan / Hwaseong / Siheung / Gunpo / Hanam / Incheon
  부천: '부천시',
  원미구: '부천 원미구',
  소사구: '부천 소사구',
  오정구: '부천 오정구',
  안산: '안산시',
  단원구: '안산 단원구',
  상록구: '안산 상록구',
  화성: '화성시',
  동탄: '화성 동탄',
  dongtan: '화성 동탄',
  시흥: '시흥시',
  배곧: '시흥 배곧',
  baegot: '시흥 배곧',
  군포: '군포시',
  산본: '군포 산본',
  sanbon: '군포 산본',
  하남: '하남시',
  미사: '하남 미사',
  misa: '하남 미사',
  연수구: '인천 연수구',
  송도: '인천 송도',
  songdo: '인천 송도',
  청라: '인천 청라',
  cheongna: '인천 청라',
  부평구: '인천 부평구',
  부평: '인천 부평구',
  bupyeong: '인천 부평구',
};

const COMPACT_REGION_LOOKUP: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const [name, slug] of Object.entries(REGION_NAME_TO_SLUG)) {
    map[name.replace(/\s+/g, '')] = name;
    map[slug.replace(/-/g, '')] = name;
  }
  for (const [alias, target] of Object.entries(REGION_ALIAS_TO_NAME)) {
    map[alias.toLowerCase().replace(/[\s-]+/g, '')] = target;
  }
  return map;
})();

/**
 * Canonical English slugs for all existing gallery worklog posts.
 */
export const GALLERY_POST_ID_TO_SLUG: Record<string, string> = {
  'post-20': 'songpa-munjeong-cafe-window-cleaning',
  'post-21': 'siheung-baegot-cafe-window-cleaning',
  'post-22': 'yongin-suji-office-window-cleaning',
  'post-18': 'hwaseong-dongtan-apt-window-cleaning',
  'post-19': 'anyang-pyeongchon-apt-window-cleaning',
  'post-15': 'suwon-gwanggyo-apt-window-cleaning',
  'post-16': 'hwaseong-dongtan-store-film-removal',
  'post-17': 'seoul-junggu-sign-awning-cleaning',
  'post-11': 'anyang-gwanyang-cafe-window-cleaning',
  'post-12': 'uiwang-poil-restaurant-window-cleaning',
  'post-13': 'anyang-dongan-store-window-cleaning',
  'post-14': 'anyang-manan-cafe-window-cleaning',
  'post-4': 'mapo-sangam-sign-awning-cleaning',
  'post-8': 'yeongdeungpo-yeouido-building-exterior-cleaning',
};

const GALLERY_SLUG_TO_POST_ID: Record<string, string> = Object.fromEntries(
  Object.entries(GALLERY_POST_ID_TO_SLUG).map(([id, slug]) => [slug, id])
);

const HANGUL_INITIALS = [
  'g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h',
];
const HANGUL_MEDIALS = [
  'a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i',
];
const HANGUL_FINALS = [
  '', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'l', 'l', 'l', 'l', 'l', 'l', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't',
];

const EXTRA_LOCATION_SLUGS: Record<string, string> = {
  서울: 'seoul',
  서울시: 'seoul',
  서울특별시: 'seoul',
  경기: 'gyeonggi',
  경기도: 'gyeonggi',
  인천: 'incheon',
  인천시: 'incheon',
  인천광역시: 'incheon',
  수도권: 'seoul-metro',
  동탄: 'dongtan',
  평촌: 'pyeongchon',
  범계: 'beomgye',
  인덕원: 'indukwon',
  산본: 'sanbon',
  광교: 'gwanggyo',
  판교: 'pangyo',
  분당: 'bundang',
  일산: 'ilsan',
  배곧: 'baegot',
  송도: 'songdo',
  청라: 'cheongna',
  위례: 'wirye',
  미사: 'misa',
  다산: 'dasan',
  문정: 'munjeong',
  문정동: 'munjeong',
  관양: 'gwanyang',
  관양동: 'gwanyang',
  포일: 'poil',
  포일동: 'poil',
  상암: 'sangam',
  상암동: 'sangam',
  여의도: 'yeouido',
  회현: 'hoehyeon',
  회현역: 'hoehyeon',
  잠실: 'jamsil',
};

const WORK_KEYWORD_SLUGS: ReadonlyArray<[string, string]> = [
  ['시트지제거', 'film-removal'],
  ['필름제거', 'film-removal'],
  ['썬팅제거', 'film-removal'],
  ['간판청소', 'sign-awning-cleaning'],
  ['어닝청소', 'sign-awning-cleaning'],
  ['외벽청소', 'building-exterior-cleaning'],
  ['빌딩외벽', 'building-exterior-cleaning'],
  ['커튼월', 'building-exterior-cleaning'],
  ['고소작업', 'building-exterior-cleaning'],
  ['아파트', 'apt-window-cleaning'],
  ['외창청소', 'apt-window-cleaning'],
  ['사무실', 'office-window-cleaning'],
  ['카페', 'cafe-window-cleaning'],
  ['양식점', 'restaurant-window-cleaning'],
  ['음식점', 'restaurant-window-cleaning'],
  ['매장', 'store-window-cleaning'],
  ['상가', 'store-window-cleaning'],
  ['발수코팅', 'special-cleaning'],
  ['특수청소', 'special-cleaning'],
  ['유리창청소', 'window-cleaning'],
];

const CATEGORY_TO_POST_SLUG: Record<string, string> = {
  '아파트·주택': 'apt-window-cleaning',
  아파트: 'apt-window-cleaning',
  '상가·매장': 'store-window-cleaning',
  상가: 'store-window-cleaning',
  '사무실·빌딩': 'building-exterior-cleaning',
  빌딩: 'building-exterior-cleaning',
  '간판·어닝': 'sign-awning-cleaning',
  시트지제거: 'film-removal',
  기타: 'special-cleaning',
};

function romanizeHangul(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = code - 0xac00;
      const initial = Math.floor(idx / 588);
      const medial = Math.floor((idx % 588) / 28);
      const final = idx % 28;
      out += HANGUL_INITIALS[initial] + HANGUL_MEDIALS[medial] + HANGUL_FINALS[final];
    } else {
      out += ch;
    }
  }
  return out;
}

export function slugifyAscii(raw: string, maxLen = 64): string {
  return romanizeHangul(raw.trim().toLowerCase())
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, maxLen)
    .replace(/-$/g, '');
}

/**
 * Returns the canonical English slug for a service ID or item.
 */
export function getServiceSlug(
  serviceIdOrSlug: string,
  services?: ReadonlyArray<Pick<ServiceItem, 'id' | 'slug' | 'title'>>
): string {
  const clean = serviceIdOrSlug.trim();
  if (!clean) return 'apt-window-cleaning';

  const matched = services?.find((s) => s.id === clean || s.slug === clean);
  if (matched?.slug) return slugifyAscii(matched.slug, 48);

  const idKey = matched?.id ?? clean;
  if (SERVICE_ID_TO_SLUG[idKey]) return SERVICE_ID_TO_SLUG[idKey];
  if (SERVICE_SLUG_TO_ID[clean]) return clean;

  if (matched?.title) {
    const titleSlug = resolveWorkSlugFromText(matched.title);
    if (titleSlug) return titleSlug;
  }

  return slugifyAscii(idKey, 48) || 'window-cleaning';
}

/**
 * Resolves either a new English slug (`apt-window-cleaning`) or legacy ID (`srv-1`)
 * back to the internal service ID (`srv-1`).
 */
export function resolveServiceIdFromSlug(
  slugOrId: string,
  services?: ReadonlyArray<Pick<ServiceItem, 'id' | 'slug'>>
): string {
  const clean = slugOrId.trim();
  if (!clean) return services?.[0]?.id ?? 'srv-1';

  const normalized = clean.toLowerCase();
  const byExact = services?.find(
    (s) => s.id === clean || s.slug?.toLowerCase() === normalized
  );
  if (byExact) return byExact.id;

  if (SERVICE_SLUG_TO_ID[normalized]) return SERVICE_SLUG_TO_ID[normalized];

  // Legacy short aliases like `apt`, `shop`
  if (SERVICE_ID_TO_SLUG[normalized]) {
    const canonicalSlug = SERVICE_ID_TO_SLUG[normalized];
    if (SERVICE_SLUG_TO_ID[canonicalSlug]) {
      return SERVICE_SLUG_TO_ID[canonicalSlug];
    }
  }

  return clean;
}

/**
 * Returns the canonical English slug for any region name (e.g. `안양 동안구` -> `anyang-dongan`).
 */
export function getRegionSlug(regionName: string): string {
  const clean = regionName.trim().replace(/\s+/g, ' ');
  if (!clean) return 'gangnam';

  if (REGION_NAME_TO_SLUG[clean]) return REGION_NAME_TO_SLUG[clean];
  if (REGION_SLUG_TO_NAME[clean.toLowerCase()]) return clean.toLowerCase();

  // Try resolving common Korean/English aliases, metro prefixes, or no-space variants first
  const resolved = resolveRegionNameFromSlug(clean);
  if (REGION_NAME_TO_SLUG[resolved]) return REGION_NAME_TO_SLUG[resolved];

  // Fallback for any newly added custom Korean region
  const tokens = clean
    .replace(/^(서울특별시|서울시|서울|경기도|경기|인천광역시|인천시)\s+/, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => {
      if (REGION_NAME_TO_SLUG[tok]) return REGION_NAME_TO_SLUG[tok];
      if (EXTRA_LOCATION_SLUGS[tok]) return EXTRA_LOCATION_SLUGS[tok];
      const trimmedSuffix = tok.replace(/(특별시|광역시|시|군|구)$/, '');
      return EXTRA_LOCATION_SLUGS[trimmedSuffix] || slugifyAscii(trimmedSuffix || tok, 20);
    })
    .filter(Boolean);

  return slugifyAscii(tokens.join('-'), 40) || 'seoul';
}

/**
 * Resolves either a new English slug (`anyang-dongan`), legacy Korean name (`안양 동안구`),
 * no-space Korean name (`수원영통구`), metro-prefixed name (`경기 수원시`), or shorthand alias
 * (`수원`, `영통구`, `광교`, `suwon-si`) back to the canonical Korean region name stored in
 * `siteData.regions.list`.
 */
export function resolveRegionNameFromSlug(
  slugOrName: string,
  regionList?: ReadonlyArray<string>
): string {
  const clean = slugOrName.trim().replace(/\s+/g, ' ');
  if (!clean) return '강남구';

  // 1. Exact match in siteData region list or canonical map
  if (regionList?.includes(clean)) return clean;
  if (REGION_NAME_TO_SLUG[clean]) return clean;

  const lower = clean.toLowerCase();
  if (REGION_SLUG_TO_NAME[lower]) return REGION_SLUG_TO_NAME[lower];
  if (REGION_ALIAS_TO_NAME[clean]) return REGION_ALIAS_TO_NAME[clean];
  if (REGION_ALIAS_TO_NAME[lower]) return REGION_ALIAS_TO_NAME[lower];

  // 2. Strip metro prefixes (`서울 `, `경기 `, `경기도 `, `서울특별시 `, `인천광역시 `) and retry
  const withoutMetro = clean
    .replace(/^(서울특별시|서울시|서울|경기도|경기)\s*/, '')
    .replace(/^(인천광역시|인천시)\s*/, '인천 ')
    .replace(/\s+/g, ' ')
    .trim();

  if (withoutMetro && withoutMetro !== clean) {
    if (regionList?.includes(withoutMetro)) return withoutMetro;
    if (REGION_NAME_TO_SLUG[withoutMetro]) return withoutMetro;
    if (REGION_ALIAS_TO_NAME[withoutMetro]) return REGION_ALIAS_TO_NAME[withoutMetro];
    const withoutMetroCompact = withoutMetro.toLowerCase().replace(/[\s-]+/g, '');
    if (COMPACT_REGION_LOOKUP[withoutMetroCompact]) {
      return COMPACT_REGION_LOOKUP[withoutMetroCompact];
    }
  }

  // 3. Space/hyphen-insensitive lookup (e.g. `수원영통구` -> `수원 영통구`, `suwonyeongtong` -> `수원 영통구`)
  const compact = lower.replace(/[\s_-]+/g, '');
  if (COMPACT_REGION_LOOKUP[compact]) return COMPACT_REGION_LOOKUP[compact];

  // 4. English suffix stripping (`suwon-si` -> `suwon`, `suwon-yeongtong-gu` -> `suwon-yeongtong`, `gangnam-gu` -> `gangnam`)
  const normalizedSlug = lower
    .replace(/[\s_]+/g, '-')
    .replace(/^(seoul|gyeonggi|gyeonggi-do)-/, '')
    .replace(/-(si|gu|gun)$/, '');
  if (REGION_SLUG_TO_NAME[normalizedSlug]) return REGION_SLUG_TO_NAME[normalizedSlug];
  if (REGION_ALIAS_TO_NAME[normalizedSlug]) return REGION_ALIAS_TO_NAME[normalizedSlug];
  const compactNormalizedSlug = normalizedSlug.replace(/-/g, '');
  if (COMPACT_REGION_LOOKUP[compactNormalizedSlug]) {
    return COMPACT_REGION_LOOKUP[compactNormalizedSlug];
  }

  // 5. Korean suffix completion (e.g. `수원` -> `수원시`, `강남` -> `강남구`, `양평` -> `양평군`)
  for (const suffix of ['시', '구', '군'] as const) {
    const candidate = `${withoutMetro || clean}${suffix}`;
    if (regionList?.includes(candidate)) return candidate;
    if (REGION_NAME_TO_SLUG[candidate]) return candidate;
  }

  // 6. Dynamic match against custom added regions in siteData
  if (regionList) {
    const matched = regionList.find((r) => {
      if (r.replace(/\s+/g, '') === clean.replace(/\s+/g, '')) return true;
      const rSlug = REGION_NAME_TO_SLUG[r];
      return rSlug === lower || rSlug === normalizedSlug;
    });
    if (matched) return matched;
  }

  return clean;
}

function resolveWorkSlugFromText(text: string, category?: string): string {
  const compact = text.replace(/\s+/g, '');
  for (const [kw, slug] of WORK_KEYWORD_SLUGS) {
    if (compact.includes(kw)) return slug;
  }
  if (category && CATEGORY_TO_POST_SLUG[category.trim()]) {
    return CATEGORY_TO_POST_SLUG[category.trim()];
  }
  return 'window-cleaning';
}

/**
 * Generates a unique, descriptive English SEO slug for a newly created gallery worklog post.
 */
export function generateGalleryPostSlug(
  input: {
    id?: string;
    region?: string;
    category?: string;
    title?: string;
    date?: string;
  },
  existingSlugs?: ReadonlyArray<string>
): string {
  if (input.id && GALLERY_POST_ID_TO_SLUG[input.id]) {
    return GALLERY_POST_ID_TO_SLUG[input.id];
  }

  const regionPart = getRegionSlug(
    (input.region || 'seoul').replace(/^(서울특별시|서울시|서울|경기도|경기)\s+/, '')
  );
  const workPart = resolveWorkSlugFromText(input.title || '', input.category);

  const base = slugifyAscii(`${regionPart}-${workPart}`, 56) || 'window-cleaning-case';
  const taken = new Set((existingSlugs ?? []).map((s) => s.toLowerCase()));

  if (!taken.has(base)) return base;

  const dateDigits = (input.date || '').replace(/[^0-9]/g, '');
  if (dateDigits.length >= 8) {
    const withMonthDay = `${base}-${dateDigits.slice(4, 8)}`;
    if (!taken.has(withMonthDay)) return withMonthDay;
  }

  let idx = 2;
  while (taken.has(`${base}-${idx}`)) {
    idx += 1;
  }
  return `${base}-${idx}`;
}

/**
 * Returns the canonical English slug for a gallery post ID.
 */
export function getGalleryPostSlug(
  postIdOrSlug: string,
  posts?: ReadonlyArray<Pick<GalleryPost, 'id' | 'slug' | 'region' | 'category' | 'title' | 'date'>>
): string {
  const clean = postIdOrSlug.trim();
  if (!clean) return 'window-cleaning-case';

  const matched = posts?.find((p) => p.id === clean || p.slug === clean);
  if (matched?.slug) return slugifyAscii(matched.slug, 64);

  const idKey = matched?.id ?? clean;
  if (GALLERY_POST_ID_TO_SLUG[idKey]) return GALLERY_POST_ID_TO_SLUG[idKey];
  if (GALLERY_SLUG_TO_POST_ID[clean.toLowerCase()]) return clean.toLowerCase();

  if (matched) {
    return generateGalleryPostSlug(matched);
  }

  return slugifyAscii(clean, 64) || clean;
}

/**
 * Resolves either a new English post slug (`hwaseong-dongtan-apt-window-cleaning`)
 * or legacy post ID (`post-18`) back to the internal post ID (`post-18`).
 */
export function resolveGalleryPostIdFromSlug(
  slugOrId: string,
  posts?: ReadonlyArray<Pick<GalleryPost, 'id' | 'slug' | 'region' | 'category' | 'title' | 'date'>>
): string {
  const clean = slugOrId.trim();
  if (!clean) return posts?.[0]?.id ?? '';

  const lower = clean.toLowerCase();
  const byExact = posts?.find((p) => p.id === clean || p.slug?.toLowerCase() === lower);
  if (byExact) return byExact.id;

  if (GALLERY_SLUG_TO_POST_ID[lower]) return GALLERY_SLUG_TO_POST_ID[lower];

  if (posts) {
    const byGenerated = posts.find((p) => getGalleryPostSlug(p.id, posts) === lower);
    if (byGenerated) return byGenerated.id;
  }

  return clean;
}

/**
 * Builds the canonical clean English URL path for any PageRoute.
 * - home           -> /
 * - service        -> /service/apt-window-cleaning
 * - region         -> /region/anyang-dongan
 * - matrix         -> /region/anyang-dongan/apt-window-cleaning
 * - gallery_list   -> /gallery
 * - gallery_detail -> /gallery/hwaseong-dongtan-apt-window-cleaning
 */
export function buildCanonicalRoutePath(
  route: PageRoute,
  siteData?: Pick<SiteData, 'services' | 'gallery'>
): string {
  switch (route.type) {
    case 'home':
      return '/';
    case 'service':
      return `/service/${getServiceSlug(route.serviceId, siteData?.services?.items)}`;
    case 'region':
      return `/region/${getRegionSlug(route.regionName)}`;
    case 'matrix':
      return `/region/${getRegionSlug(route.regionName)}/${getServiceSlug(
        route.serviceId,
        siteData?.services?.items
      )}`;
    case 'gallery_list':
      return '/gallery';
    case 'gallery_detail':
      return `/gallery/${getGalleryPostSlug(route.postId, siteData?.gallery?.posts)}`;
  }
}

/**
 * Parses a URL path (supports BOTH new clean English slugs AND all legacy Korean/ID URLs)
 * and tells the caller whether a 301 / replaceState canonical redirect is needed.
 */
export function parseRoutePathWithRedirect(
  pathname: string,
  siteData?: Pick<SiteData, 'services' | 'regions' | 'gallery'>
): {
  route: PageRoute;
  canonicalPath: string;
  needsRedirect: boolean;
} {
  const normalizedPathname = pathname.replace(/\/+$/, '') || '/';
  const rawSegments = normalizedPathname
    .replace(/^\/+|\/+$/g, '')
    .split('/')
    .filter(Boolean);

  const decodedSegments = rawSegments.map((seg) => {
    try {
      return decodeURIComponent(seg);
    } catch {
      return seg;
    }
  });

  let route: PageRoute = { type: 'home' };

  if (decodedSegments[0] === 'service' && decodedSegments[1]) {
    const serviceId = resolveServiceIdFromSlug(decodedSegments[1], siteData?.services?.items);
    route = { type: 'service', serviceId };
  } else if (decodedSegments[0] === 'region' && decodedSegments[1]) {
    const regionName = resolveRegionNameFromSlug(decodedSegments[1], siteData?.regions?.list);
    if (decodedSegments[2] === 'service' && decodedSegments[3]) {
      // Legacy matrix format: /region/<region>/service/<serviceId>
      const serviceId = resolveServiceIdFromSlug(decodedSegments[3], siteData?.services?.items);
      route = { type: 'matrix', regionName, serviceId };
    } else if (decodedSegments[2]) {
      // New clean matrix format: /region/<regionSlug>/<serviceSlug>
      const serviceId = resolveServiceIdFromSlug(decodedSegments[2], siteData?.services?.items);
      route = { type: 'matrix', regionName, serviceId };
    } else {
      route = { type: 'region', regionName };
    }
  } else if (decodedSegments[0] === 'gallery') {
    if (decodedSegments[1]) {
      const postId = resolveGalleryPostIdFromSlug(decodedSegments[1], siteData?.gallery?.posts);
      route = { type: 'gallery_detail', postId };
    } else {
      route = { type: 'gallery_list' };
    }
  }

  const canonicalPath = buildCanonicalRoutePath(route, siteData);
  const needsRedirect =
    route.type !== 'home' &&
    normalizedPathname !== canonicalPath;

  return { route, canonicalPath, needsRedirect };
}

export interface VercelRedirectRule {
  source: string;
  destination: string;
  statusCode: 301;
}

/**
 * Generates exact single-hop HTTP 301 redirect rules from every legacy URL
 * (Korean region names with/without %20, `srv-*`, `post-*`, `/region/.../service/...`)
 * to its new canonical English slug URL.
 */
export function buildLegacyRedirectRules(siteData: SiteData): VercelRedirectRule[] {
  const rules: VercelRedirectRule[] = [];
  const seenSources = new Set<string>();

  const addRule = (source: string, destination: string) => {
    if (!source || !destination || source === destination) return;
    if (seenSources.has(source)) return;
    seenSources.add(source);
    rules.push({ source, destination, statusCode: 301 });
  };

  // 1. Legacy service IDs: /service/srv-1 -> /service/apt-window-cleaning
  for (const srv of siteData.services.items) {
    const newPath = buildCanonicalRoutePath({ type: 'service', serviceId: srv.id }, siteData);
    addRule(`/service/${encodeURIComponent(srv.id)}`, newPath);
  }

  // 2. Legacy gallery post IDs: /gallery/post-18 -> /gallery/hwaseong-dongtan-apt-window-cleaning
  for (const post of siteData.gallery.posts) {
    const newPath = buildCanonicalRoutePath(
      { type: 'gallery_detail', postId: post.id },
      siteData
    );
    addRule(`/gallery/${encodeURIComponent(post.id)}`, newPath);
  }

  // 3. Legacy Korean region URLs: /region/%EA%B0%95%EB%82%A8%EA%B5%AC -> /region/gangnam
  //    Also include no-space variants for multi-word regions (e.g. /region/수원영통구 -> /region/suwon-yeongtong)
  for (const regionName of siteData.regions.list) {
    const newPath = buildCanonicalRoutePath({ type: 'region', regionName }, siteData);
    addRule(`/region/${encodeURIComponent(regionName)}`, newPath);
    const noSpace = regionName.replace(/\s+/g, '');
    if (noSpace !== regionName) {
      addRule(`/region/${encodeURIComponent(noSpace)}`, newPath);
    }
  }

  // 3b. Common shorthand / alias region URLs (e.g. /region/수원, /region/광교, /region/영통구, /region/suwon-si)
  for (const [alias, canonicalRegion] of Object.entries(REGION_ALIAS_TO_NAME)) {
    if (!siteData.regions.list.includes(canonicalRegion)) continue;
    const newPath = buildCanonicalRoutePath(
      { type: 'region', regionName: canonicalRegion },
      siteData
    );
    addRule(`/region/${encodeURIComponent(alias)}`, newPath);
  }

  // 4. Legacy matrix URLs: /region/%EC%95%88%EC%96%91%20%EB%8F%99%EC%95%88%EA%B5%AC/service/srv-1 -> /region/anyang-dongan/apt-window-cleaning
  for (const regionName of siteData.regions.list) {
    for (const srv of siteData.services.items) {
      const newPath = buildCanonicalRoutePath(
        { type: 'matrix', regionName, serviceId: srv.id },
        siteData
      );
      addRule(
        `/region/${encodeURIComponent(regionName)}/service/${encodeURIComponent(srv.id)}`,
        newPath
      );
    }
  }

  // 5. Catch-all for any English slug visited with redundant `/service/` segment
  addRule('/region/:region/service/:service', '/region/:region/:service');

  return rules;
}
