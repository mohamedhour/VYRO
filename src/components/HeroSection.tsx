import React from 'react';
import { ArrowDown, ArrowRight, Gem, ShieldCheck, Truck } from 'lucide-react';
import { HERO_IMAGE_URL } from '../data/catalog';
import { SafeImage } from './SafeImage';
import { useLocale } from '../context/locale';

interface HeroSectionProps {
  onShopCollection: () => void;
}

const TRUST_ITEMS = [
  { icon: Gem, title: 'trust.quality' },
  { icon: ShieldCheck, title: 'trust.secure' },
  { icon: Truck, title: 'trust.delivery' },
];

export const HeroSection: React.FC<HeroSectionProps> = ({ onShopCollection }) => {
  const { t } = useLocale();

  return (
    <>
      <section
        id="home"
        aria-labelledby="home-hero-title"
        className="relative isolate flex min-h-[min(760px,calc(100svh-3.5rem))] overflow-hidden bg-[#05070d] md:min-h-[min(820px,calc(100svh-4rem))]"
      >
        <div aria-hidden="true" className="absolute inset-0 -z-20">
          <SafeImage
            src={HERO_IMAGE_URL}
            alt=""
            className="h-full w-full object-cover object-[67%_44%]"
          />
        </div>
        {/* The original campaign art contains baked-in legacy copy and a paused Fit CTA.
            These layered scrims keep that artwork atmospheric while real controls and copy sit above it. */}
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#05070d_0%,rgba(5,7,13,.98)_40%,rgba(5,7,13,.88)_52%,rgba(5,7,13,.34)_72%,rgba(5,7,13,.12)_100%)]" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,#05070d_0%,rgba(5,7,13,.96)_9%,transparent_23%,transparent_65%,#05070d_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -left-36 top-1/4 -z-10 h-80 w-80 rounded-full bg-blue-600/20 blur-[120px]" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-1/3 -z-10 h-96 w-96 rounded-full bg-rose-600/20 blur-[130px]" />

        <div className="mx-auto flex w-full max-w-7xl items-center px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
          <div className="w-full min-w-0 max-w-2xl">
            <p className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.34em] text-zinc-200 sm:text-xs">
              <span className="h-px w-8 bg-rose-500" />
              <span>VYRO&nbsp; / &nbsp;FASHION</span>
            </p>
            <h1 id="home-hero-title" className="w-full min-w-0 max-w-xl break-words [overflow-wrap:anywhere] font-display text-[clamp(2.7rem,11vw,4.1rem)] font-black uppercase leading-[0.9] tracking-[-0.075em] text-white drop-shadow-[0_8px_28px_rgba(0,0,0,.55)] sm:text-7xl lg:text-[6.5rem]">
              {t('hero.titleLead')}<br />
              <span className="bg-gradient-to-r from-rose-400 via-rose-600 to-red-500 bg-clip-text text-transparent">{t('hero.titleAccent')}</span>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-zinc-200 drop-shadow sm:text-lg">
              {t('hero.subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3 sm:mt-9">
              <button
                type="button"
                onClick={onShopCollection}
                className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-gradient-to-r from-rose-600 to-red-600 px-6 text-sm font-bold text-white shadow-[0_0_32px_rgba(225,29,72,.35)] transition hover:-translate-y-0.5 hover:from-rose-500 hover:to-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 sm:px-7"
              >
                {t('hero.shop')}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </button>
              <a
                href="#home-products-title"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/35 bg-black/30 px-6 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white/70 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {t('hero.explore')}
              </a>
            </div>

            <div className="mt-12 grid max-w-lg grid-cols-3 gap-3 border-t border-white/15 pt-5 sm:mt-16 sm:gap-6 sm:pt-6">
              {TRUST_ITEMS.map(({ icon: Icon, title }) => (
                <div key={title} className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-zinc-200 sm:gap-3 sm:text-xs">
                  <Icon className="h-4 w-4 shrink-0 text-rose-400 sm:h-5 sm:w-5" aria-hidden="true" />
                  <span>{t(title)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <a href="#shop" className="absolute bottom-7 right-5 hidden items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-white/80 transition hover:text-white md:inline-flex lg:right-10">
          <ArrowDown className="h-4 w-4 text-rose-400" aria-hidden="true" />
          {t('hero.scroll')}
        </a>
      </section>
      <div aria-hidden="true" className="h-px w-full bg-gradient-to-r from-transparent via-rose-500/70 to-transparent" />
    </>
  );
};
