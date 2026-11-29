import React from 'react';
import {
  ArrowRight,
  Building2,
  Home,
  Layers,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { SmoothImage } from '@/src/components/SmoothImage';
import type { ServiceIconName, ServiceItem, SiteData } from '@/src/types/clearworks';
import { resolveAssetUrl } from '@/src/utils/assetUrl';
import { getRoutePath } from '@/src/utils/seo';

interface RegionServicesGridProps {
  regionName: string;
  services: ServiceItem[];
  sectionSubtitle?: string;
  siteData?: SiteData;
  onSelectMatrix: (regionName: string, serviceId: string) => void;
}

const SERVICE_ICON_MAP: Record<ServiceIconName, React.ReactNode> = {
  Home: <Home className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />,
  Store: <Store className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />,
  Building2: (
    <Building2 className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />
  ),
  Sparkles: (
    <Sparkles className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />
  ),
  Layers: <Layers className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />,
  ShieldCheck: (
    <ShieldCheck className="w-4 h-4 text-blue-600 group-hover:text-white transition-colors" />
  ),
};

const SERVICE_FALLBACK_ICON_MAP: Record<ServiceIconName, React.ReactNode> = {
  Home: <Home className="w-10 h-10 text-blue-500/70" />,
  Store: <Store className="w-10 h-10 text-blue-500/70" />,
  Building2: <Building2 className="w-10 h-10 text-blue-500/70" />,
  Sparkles: <Sparkles className="w-10 h-10 text-blue-500/70" />,
  Layers: <Layers className="w-10 h-10 text-blue-500/70" />,
  ShieldCheck: <ShieldCheck className="w-10 h-10 text-blue-500/70" />,
};

export const RegionServicesGrid: React.FC<RegionServicesGridProps> = ({
  regionName,
  services,
  sectionSubtitle,
  siteData,
  onSelectMatrix,
}) => {
  if (services.length === 0) return null;

  return (
    <section
      aria-labelledby="region-services-grid-heading"
      className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-8 md:p-9 border border-slate-200/90 shadow-2xs"
    >
      <div className="text-center max-w-2xl mx-auto mb-7 sm:mb-9">
        <span className="text-xs font-extrabold text-blue-600 tracking-widest uppercase mb-2 block">
          Our Services
        </span>
        <h2
          id="region-services-grid-heading"
          className="text-xl sm:text-2xl md:text-[28px] font-black text-slate-900 tracking-tight leading-snug mb-2.5 break-keep"
        >
          {regionName} 맞춤 분야별 전문 서비스
        </h2>
        <p className="text-[14.5px] sm:text-[15.5px] text-slate-600 leading-relaxed break-keep">
          {sectionSubtitle || '건물 종류와 오염 상태에 맞는 방식으로 작업합니다.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
        {services.map((srv) => {
          const rawImageUrl = srv.image || srv.detail?.afterImage || '';
          const resolvedUrl = resolveAssetUrl(rawImageUrl);
          const targetHref = getRoutePath(
            { type: 'matrix', regionName, serviceId: srv.id },
            siteData
          );

          return (
            <article
              key={srv.id}
              className="group bg-white rounded-2xl border border-slate-200/90 hover:border-blue-400 overflow-hidden shadow-2xs hover:shadow-xl hover:shadow-slate-900/10 sm:hover:-translate-y-1 transition-all duration-300 ease-out flex flex-col"
            >
              <a
                href={targetHref}
                onClick={(e) => {
                  e.preventDefault();
                  onSelectMatrix(regionName, srv.id);
                }}
                className="flex flex-col flex-1 justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
              >
                <div>
                  <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden">
                    <SmoothImage
                      src={resolvedUrl}
                      alt={`${regionName} ${srv.title}`}
                      loading="lazy"
                      wrapperClassName="w-full h-full overflow-hidden"
                      skeletonTone="light"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      fallback={
                        <div className="w-full h-full bg-gradient-to-br from-blue-50 via-sky-50 to-slate-100 flex items-center justify-center">
                          {SERVICE_FALLBACK_ICON_MAP[srv.iconName]}
                        </div>
                      }
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/30 via-transparent to-transparent pointer-events-none" />

                    {srv.badge && (
                      <div className="absolute top-3 left-3 z-10">
                        <span className="inline-block px-3 py-1 text-[11.5px] font-bold rounded-full bg-blue-600/95 backdrop-blur-xs text-white shadow-sm whitespace-nowrap">
                          {srv.badge}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5">
                    <div className="flex items-center gap-2.5 mb-2.5">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 group-hover:bg-blue-600 flex items-center justify-center transition-colors shrink-0">
                        {SERVICE_ICON_MAP[srv.iconName]}
                      </div>
                      <h3 className="text-[16.5px] sm:text-[17.5px] font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors tracking-tight leading-snug break-keep">
                        {srv.title}
                      </h3>
                    </div>

                    <p className="text-[14px] sm:text-[14.5px] text-slate-600 leading-[1.65] break-keep">
                      {srv.description}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 group-hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-bold text-blue-600 group-hover:text-blue-700 transition-colors">
                    상세보기 및 작업범위
                  </span>
                  <ArrowRight className="w-4 h-4 text-blue-600 group-hover:translate-x-1 transition-transform shrink-0" />
                </div>
              </a>
            </article>
          );
        })}
      </div>
    </section>
  );
};
