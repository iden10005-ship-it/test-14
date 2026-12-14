import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Compass,
  Copy,
  Globe,
  Home,
  Sparkles,
} from 'lucide-react';
import type { PageRoute, ServiceItem } from '@/src/types/clearworks';
import {
  getRouteDisplayPath,
  getRoutePath,
  resolveEffectiveRoute,
} from '@/src/utils/seo';
import { normalizeBaseUrl } from '@/src/utils/sitemap';
import { INITIAL_SITE_DATA } from '@/src/data/clearworksData';

interface RegionServiceNavigatorProps {
  currentRoute: PageRoute;
  siteUrl?: string;
  regions: string[];
  indexedRegions?: string[];
  services: ServiceItem[];
  onNavigate: (route: PageRoute) => void;
  onToggleIndexed?: (regionName: string) => void;
}

export const RegionServiceNavigator: React.FC<RegionServiceNavigatorProps> = ({
  currentRoute,
  siteUrl,
  regions,
  indexedRegions,
  services,
  onNavigate,
  onToggleIndexed,
}) => {
  const [copiedPath, setCopiedPath] = useState(false);
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const regionDropdownRef = useRef<HTMLDivElement>(null);

  const indexedRegionSet = useMemo(() => {
    if (Array.isArray(indexedRegions)) {
      return new Set(indexedRegions);
    }
    return new Set(regions);
  }, [indexedRegions, regions]);

  const indexedCount = useMemo(
    () => regions.filter((r) => indexedRegionSet.has(r)).length,
    [regions, indexedRegionSet]
  );

  useEffect(() => {
    if (!regionMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        regionDropdownRef.current &&
        !regionDropdownRef.current.contains(e.target as Node)
      ) {
        setRegionMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRegionMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [regionMenuOpen]);

  const effectiveRoute = useMemo(
    () =>
      resolveEffectiveRoute(currentRoute, {
        ...INITIAL_SITE_DATA,
        regions: { ...INITIAL_SITE_DATA.regions, list: regions },
        services: { ...INITIAL_SITE_DATA.services, items: services },
      }),
    [currentRoute, regions, services]
  );

  const selectedRegion =
    effectiveRoute.type === 'region' || effectiveRoute.type === 'matrix'
      ? effectiveRoute.regionName
      : '';
  const selectedServiceId =
    effectiveRoute.type === 'service' || effectiveRoute.type === 'matrix'
      ? effectiveRoute.serviceId
      : '';
  const isSelectedRegionIndexed = selectedRegion ? indexedRegionSet.has(selectedRegion) : false;

  const currentPathLabel = getRouteDisplayPath(effectiveRoute);
  const encodedRoutePath = getRoutePath(effectiveRoute);
  const liveBaseUrl = normalizeBaseUrl(siteUrl);
  const liveDirectUrl = `${liveBaseUrl}${encodedRoutePath}`;
  const liveDisplayLabel = `${liveBaseUrl.replace(/^https?:\/\//i, '')}${currentPathLabel}`;

  const handleRegionChange = (nextRegion: string) => {
    setRegionMenuOpen(false);
    if (nextRegion && selectedServiceId) {
      onNavigate({ type: 'matrix', regionName: nextRegion, serviceId: selectedServiceId });
    } else if (nextRegion) {
      onNavigate({ type: 'region', regionName: nextRegion });
    } else if (selectedServiceId) {
      onNavigate({ type: 'service', serviceId: selectedServiceId });
    } else {
      onNavigate({ type: 'home' });
    }
  };

  const handleServiceChange = (nextServiceId: string) => {
    if (selectedRegion && nextServiceId) {
      onNavigate({ type: 'matrix', regionName: selectedRegion, serviceId: nextServiceId });
    } else if (nextServiceId) {
      onNavigate({ type: 'service', serviceId: nextServiceId });
    } else if (selectedRegion) {
      onNavigate({ type: 'region', regionName: selectedRegion });
    } else {
      onNavigate({ type: 'home' });
    }
  };

  const copyTextToClipboard = async (text: string): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall back to execCommand below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyCurrentUrl = async () => {
    if (typeof window === 'undefined') return;
    if (await copyTextToClipboard(window.location.href)) {
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1500);
    }
  };

  const handleCopyLiveUrl = async () => {
    if (await copyTextToClipboard(liveDirectUrl)) {
      setCopiedLiveUrl(true);
      setTimeout(() => setCopiedLiveUrl(false), 1800);
    }
  };

  const isGalleryRoute =
    effectiveRoute.type === 'gallery_list' || effectiveRoute.type === 'gallery_detail';

  return (
    <div className="bg-slate-950/90 px-3 sm:px-6 py-2">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-950/80 border border-blue-500/40 text-blue-300 text-xs font-bold whitespace-nowrap">
            <Compass className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>지역 + 서비스 복합 이동</span>
          </span>

          <button
            type="button"
            onClick={handleCopyCurrentUrl}
            title="클릭하면 현재 프리뷰 페이지 주소를 복사합니다"
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-200 text-xs font-mono max-w-[200px] sm:max-w-xs transition-colors cursor-pointer"
          >
            {copiedPath ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span className="truncate">{copiedPath ? '주소 복사됨!' : currentPathLabel}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLiveUrl}
            title={`실제 웹사이트 직링크 복사: ${liveDirectUrl}`}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              copiedLiveUrl
                ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200'
                : 'bg-emerald-950/60 hover:bg-emerald-900/70 border-emerald-500/40 text-emerald-300'
            }`}
          >
            {copiedLiveUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            )}
            <span>{copiedLiveUrl ? `복사됨! (${liveDisplayLabel})` : '실제주소 복사'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onNavigate({ type: 'home' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              effectiveRoute.type === 'home'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <Home className="w-3.5 h-3.5" />
            <span>홈</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ type: 'gallery_list' })}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              isGalleryRoute
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>작업갤러리</span>
          </button>

          {/* Custom Region Dropdown with colored index status labels */}
          <div ref={regionDropdownRef} className="relative">
            <button
              type="button"
              aria-label="지역 페이지 선택"
              aria-expanded={regionMenuOpen}
              aria-haspopup="listbox"
              onClick={() => setRegionMenuOpen((prev) => !prev)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 inline-flex items-center justify-between gap-1.5 whitespace-nowrap ${
                selectedRegion
                  ? 'bg-blue-950/70 border-blue-500/70 text-blue-100'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
              }`}
            >
              <span className="truncate flex items-center gap-1">
                {selectedRegion ? (
                  <>
                    <span>{selectedRegion}</span>
                    <span className="text-slate-400">-</span>
                    <span
                      className={
                        isSelectedRegionIndexed
                          ? 'text-emerald-400 font-extrabold'
                          : 'text-slate-400 font-semibold'
                      }
                    >
                      {isSelectedRegionIndexed ? '색인허용' : '색인비허용'}
                    </span>
                  </>
                ) : (
                  <span>-- 지역 선택 (전체) --</span>
                )}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${
                  regionMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {regionMenuOpen && (
              <div
                role="listbox"
                aria-label="지역 목록"
                className="absolute right-0 sm:left-0 sm:right-auto mt-1.5 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl bg-slate-900 border border-slate-700 shadow-2xl z-[90] overflow-hidden text-left"
              >
                <div className="px-2.5 py-1.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-[11px] font-bold">
                  <span className="text-slate-300">지역 이동</span>
                  <span className="tabular-nums">
                    <span className="text-emerald-400">허용 {indexedCount}</span>
                    <span className="text-slate-600 mx-1">·</span>
                    <span className="text-slate-400">비허용 {regions.length - indexedCount}</span>
                  </span>
                </div>

                <div className="max-h-80 overflow-y-auto py-1">
                  <button
                    type="button"
                    role="option"
                    aria-selected={!selectedRegion}
                    onClick={() => handleRegionChange('')}
                    className={`w-full px-2.5 py-1.5 text-xs text-left flex items-center justify-between transition-colors cursor-pointer ${
                      !selectedRegion
                        ? 'bg-blue-600/30 text-blue-200 font-extrabold'
                        : 'text-slate-200 hover:bg-slate-800 font-semibold'
                    }`}
                  >
                    <span>-- 지역 선택 (전체) --</span>
                    {!selectedRegion && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                  </button>

                  {regions.map((region) => {
                    const isIndexed = indexedRegionSet.has(region);
                    const isActive = selectedRegion === region;
                    return (
                      <div
                        key={region}
                        role="option"
                        aria-selected={isActive}
                        className={`w-full px-2.5 py-1 text-xs flex items-center justify-between gap-2 transition-colors ${
                          isActive ? 'bg-blue-600/30' : 'hover:bg-slate-800'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleRegionChange(region)}
                          className={`flex-1 min-w-0 py-0.5 text-left flex items-center gap-1.5 cursor-pointer ${
                            isActive ? 'font-extrabold text-blue-200' : 'font-semibold text-white'
                          }`}
                        >
                          <span className="truncate">{region}</span>
                          {isActive && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                        </button>

                        {onToggleIndexed ? (
                          <div className="shrink-0 inline-flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-bold ${
                                isIndexed ? 'text-emerald-300/90' : 'text-slate-400'
                              }`}
                            >
                              색인
                            </span>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isIndexed}
                              aria-label={`${region} 색인 ${isIndexed ? '허용' : '비허용'} 전환`}
                              title={
                                isIndexed
                                  ? `${region} 색인 ON (클릭 시 OFF · 하위 서비스 페이지 포함)`
                                  : `${region} 색인 OFF (클릭 시 ON · 하위 서비스 페이지 포함)`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleIndexed(region);
                              }}
                              className={`shrink-0 inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-full border text-[10px] font-extrabold transition-colors cursor-pointer ${
                                isIndexed
                                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/60 text-emerald-300'
                                  : 'bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-400'
                              }`}
                            >
                              <span className="w-5 text-center">{isIndexed ? 'ON' : 'OFF'}</span>
                              <span
                                className={`w-6 h-3.5 rounded-full p-0.5 transition-colors flex items-center ${
                                  isIndexed ? 'bg-emerald-400 justify-end' : 'bg-slate-600 justify-start'
                                }`}
                              >
                                <span className="w-2.5 h-2.5 rounded-full bg-white block" />
                              </span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`shrink-0 text-[11px] ${
                              isIndexed
                                ? 'text-emerald-400 font-extrabold'
                                : 'text-slate-500 font-bold'
                            }`}
                          >
                            {isIndexed ? '색인허용' : '색인비허용'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <select
            aria-label="서비스 항목 선택"
            value={selectedServiceId}
            onChange={(e) => handleServiceChange(e.target.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[200px] sm:max-w-[230px] ${
              selectedServiceId
                ? 'bg-blue-950/70 border-blue-500/70 text-blue-100'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-slate-500'
            }`}
          >
            <option value="" className="bg-slate-900 text-slate-200">
              -- 서비스 항목 선택 --
            </option>
            {services.map((srv) => (
              <option key={srv.id} value={srv.id} className="bg-slate-900 text-white">
                {srv.title}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
