import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Product } from '../data/catalog';
import { useLocale } from '../context/locale';
import { SafeImage } from './SafeImage';

interface HomeProductTickerProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onViewShop: () => void;
}

const formatPrice = (price: number, locale: string) =>
  new Intl.NumberFormat(locale === 'ar' ? 'ar-MA' : locale === 'ary' || locale === 'fr' ? 'fr-MA' : 'en-MA', {
    maximumFractionDigits: 0,
  }).format(price);

export const HomeProductTicker: React.FC<HomeProductTickerProps> = ({ products, onSelectProduct, onViewShop }) => {
  const { locale, t } = useLocale();
  const [firstProduct, setFirstProduct] = useState(0);
  const [paused, setPaused] = useState(false);
  const visibleCount = Math.min(4, products.length);
  const activeStart = products.length ? firstProduct % products.length : 0;
  const featuredProducts = Array.from({ length: visibleCount }, (_, offset) => products[(activeStart + offset) % products.length]);

  useEffect(() => {
    if (paused || products.length <= visibleCount) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) return;
    const timer = window.setInterval(() => {
      setFirstProduct((current) => (current + 1) % products.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, products.length, visibleCount]);

  const showNext = () => setFirstProduct((current) => (current + 1) % products.length);
  const showPrevious = () => setFirstProduct((current) => (current - 1 + products.length) % products.length);

  return (
    <section id="shop" aria-labelledby="home-products-title" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocusCapture={() => setPaused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false); }} className="relative overflow-hidden border-y border-white/[0.08] bg-[#080a11] py-14 sm:py-20">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_50%_0%,rgba(225,29,72,.15),transparent_70%)]" />
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.3em] text-rose-400 sm:text-xs">
              <span aria-hidden="true" className="h-px w-8 bg-rose-500" />
              {t('homeProducts.kicker')}
            </p>
            <h2 id="home-products-title" className="font-display text-3xl font-black uppercase tracking-[-0.05em] text-white sm:text-5xl">
              {t('homeProducts.title')}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">{t('homeProducts.subtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {products.length > visibleCount && <div className="mr-1 flex items-center gap-2" aria-label={t('homeProducts.carouselControls')}>
              <span className="min-w-12 text-center font-mono text-[10px] tabular-nums text-zinc-500" aria-live="polite">{String(activeStart + 1).padStart(2, '0')} / {String(products.length).padStart(2, '0')}</span>
              <button type="button" onClick={showPrevious} aria-label={t('homeProducts.previous')} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-zinc-200 transition hover:border-rose-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></button>
              <button type="button" onClick={showNext} aria-label={t('homeProducts.next')} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-zinc-200 transition hover:border-rose-500 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"><ArrowRight className="h-4 w-4" aria-hidden="true" /></button>
            </div>}
            <button type="button" onClick={onViewShop} className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-rose-500/55 px-5 text-xs font-bold uppercase tracking-[0.08em] text-white transition hover:border-rose-400 hover:bg-rose-600/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
              {t('homeProducts.viewShop')}
              <ArrowRight className="h-4 w-4 text-rose-400 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </button>
          </div>
        </div>

        {featuredProducts.length ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {featuredProducts.map((product, index) => (
              <button
                key={product.id}
                type="button"
                onClick={() => onSelectProduct(product)}
                aria-label={`${t('homeProducts.viewProduct')}: ${product.name}, ${formatPrice(product.priceMad, locale)} MAD`}
                className={`group min-w-0 overflow-hidden rounded-sm border border-white/10 bg-[#0b0d14] text-left transition duration-300 hover:-translate-y-1 hover:border-rose-500/60 hover:shadow-[0_15px_50px_rgba(225,29,72,.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${index === 0 ? 'border-rose-500/25' : ''}`}
              >
                <span className="relative block aspect-[4/4.8] overflow-hidden bg-[#11141d]">
                  <SafeImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    style={{ objectPosition: product.imagePosition }}
                  />
                  <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 rounded-full border border-white/20 bg-black/45 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.15em] text-white backdrop-blur-sm">
                    {t(`category.${product.category}`)}
                  </span>
                  <span aria-hidden="true" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-white/25 bg-black/45 text-white transition group-hover:border-rose-400 group-hover:bg-rose-600">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </span>
                <span className="flex min-h-[5.8rem] flex-col justify-between gap-3 p-3 sm:min-h-28 sm:p-4">
                  <span className="line-clamp-2 font-display text-xs font-bold leading-snug text-white sm:text-sm">{product.name}</span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-500 sm:text-[10px]">{product.edition}</span>
                    <span className="shrink-0 text-xs font-extrabold tabular-nums text-white sm:text-sm">{formatPrice(product.priceMad, locale)} <span className="text-[9px] font-semibold text-zinc-500">MAD</span></span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-sm border border-white/10 bg-black/20 px-5 py-12 text-center text-sm text-zinc-400" role="status">{t('homeProducts.empty')}</div>
        )}
      </div>
    </section>
  );
};
