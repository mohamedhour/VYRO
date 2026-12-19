import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLocale } from '../context/locale';
import { SafeImage } from './SafeImage';

const PILLARS = [
  { index: '01', title: 'story.movement', description: 'story.movementText' },
  { index: '02', title: 'story.fleece', description: 'story.fleeceText' },
  { index: '03', title: 'story.delivery', description: 'story.deliveryText' },
];

export const BrandStorySection: React.FC = () => {
  const { t } = useLocale();

  return (
    <section id="about" aria-labelledby="brand-story-title" className="relative isolate overflow-hidden border-t border-white/10 bg-[#06070c] py-16 sm:py-24">
      <div aria-hidden="true" className="pointer-events-none absolute -left-40 top-0 -z-10 h-[32rem] w-[32rem] rounded-full bg-blue-700/10 blur-[130px]" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative grid min-h-[24rem] min-w-0 overflow-hidden rounded-sm border border-white/10 bg-[#090b12] lg:grid-cols-[1.02fr_.98fr]">
          <div className="relative flex min-w-0 flex-col justify-center p-6 sm:p-10 lg:p-14">
            <p className="mb-4 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] text-rose-400 sm:text-xs">
              <span aria-hidden="true" className="h-px w-8 bg-rose-500" />{t('story.kicker')}
            </p>
            <h2 id="brand-story-title" className="w-full min-w-0 max-w-xl break-words [overflow-wrap:anywhere] font-display text-3xl font-black uppercase leading-[0.98] tracking-[-0.06em] text-white sm:text-6xl">
              {t('story.title')}
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">{t('story.intro')}</p>
            <Link to="/shop" className="group mt-7 inline-flex min-h-11 w-fit items-center gap-2 border-b border-rose-500/70 pb-1 text-xs font-bold uppercase tracking-[0.12em] text-white transition hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500">
              {t('story.discover')}
              <ArrowUpRight className="h-4 w-4 text-rose-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-1 w-2/3 bg-gradient-to-r from-rose-600 via-blue-500/70 to-transparent" />
          </div>
          <div className="relative min-h-64 overflow-hidden sm:min-h-80 lg:min-h-full">
            <SafeImage src="/assets/products/vyro_campaign_full_outfit.jpg" alt={t('story.imageAlt')} className="absolute inset-0 h-full w-full object-cover object-[43%_42%]" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#090b12] via-[#090b12]/15 to-transparent lg:bg-gradient-to-r" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#090b12]/70 via-transparent to-transparent" />
            <span className="absolute bottom-5 right-5 font-display text-[3.5rem] font-black tracking-[0.2em] text-white/65 sm:bottom-8 sm:right-8 sm:text-6xl">VYRO</span>
          </div>
        </div>

        <div className="mt-3 grid gap-px border border-white/10 bg-white/10 sm:grid-cols-3">
          {PILLARS.map((pillar) => (
            <article key={pillar.index} className="group relative min-h-36 bg-[#090b12] p-5 transition-colors hover:bg-[#0d1019] sm:p-7">
              <span aria-hidden="true" className="absolute right-5 top-4 font-display text-4xl font-black tracking-tighter text-white/[0.06] transition-colors group-hover:text-rose-400/20">{pillar.index}</span>
              <span className="mb-5 block h-px w-9 bg-rose-500/80 transition-all group-hover:w-14" />
              <h3 className="mb-2 font-display text-sm font-bold text-white sm:text-base">{t(pillar.title)}</h3>
              <p className="max-w-sm text-xs leading-relaxed text-zinc-400 sm:text-sm">{t(pillar.description)}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};
