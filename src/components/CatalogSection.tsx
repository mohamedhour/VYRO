import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame, Heart, Plus, X } from 'lucide-react';
import {
  CATEGORIES,
  KidSize,
  Product,
  ProductCategory,
} from '../data/catalog';
import { SafeImage } from './SafeImage';
import { useLocale } from '../context/locale';
import { API_BASE } from '../lib/apiBase';

type DropCampaign = {
  enabled: boolean;
  kicker: string;
  title: string;
  subtitle: string;
  countdownEnabled: boolean;
  targetAt: string;
  productIds: string[];
};

const DEFAULT_DROP_CAMPAIGN: DropCampaign = {
  enabled: false,
  kicker: 'VYRO FASHION · NEW DROP',
  title: 'VYRO FW26 Cyber-Street Drop',
  subtitle: '',
  countdownEnabled: false,
  targetAt: '',
  productIds: [],
};

interface CatalogSectionProps {
  products: Product[];
  categoryOptions?: string[];
  apiNotice?: string;
  selectedCategory: ProductCategory;
  onSelectCategory: (category: ProductCategory) => void;
  searchQuery: string;
  onClearSearch: () => void;
  showWishlistOnly: boolean;
  onClearWishlistFilter: () => void;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product, size: KidSize, colorName: string) => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  products,
  categoryOptions,
  apiNotice,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onClearSearch,
  showWishlistOnly,
  onClearWishlistFilter,
  wishlistIds,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
}) => {
  const { locale, t } = useLocale();
  const categories = categoryOptions ?? CATEGORIES;
  const [selectedColorByProduct, setSelectedColorByProduct] = useState<Record<string, number>>({});
  const [selectedSizeByProduct, setSelectedSizeByProduct] = useState<Record<string, KidSize>>({});
  const [countdownNow, setCountdownNow] = useState(() => Date.now());
  const [dropCampaign, setDropCampaign] = useState<DropCampaign>(DEFAULT_DROP_CAMPAIGN);
  const dropRailRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = Date.parse(dropCampaign.targetAt);
    if (!dropCampaign.countdownEnabled || !Number.isFinite(target) || target <= Date.now()) return undefined;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setCountdownNow(now);
      if (now >= target) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dropCampaign.countdownEnabled, dropCampaign.targetAt]);
  useEffect(() => {
    let cancelled = false;
    void fetch(`${API_BASE}/api/campaign/drop.php`, { cache: 'no-store' })
      .then((response) => response.ok ? response.json() : null)
      .then((result) => {
        const campaign = result?.success ? result.data?.campaign : null;
        if (!cancelled && campaign && typeof campaign.title === 'string') {
          setDropCampaign({
            ...DEFAULT_DROP_CAMPAIGN,
            ...campaign,
            productIds: Array.isArray(campaign.productIds) ? campaign.productIds.map(String) : [],
          });
        }
      })
      .catch(() => { /* Keep the built-in campaign copy if the API is unavailable. */ });
    return () => { cancelled = true; };
  }, []);
  const dropTarget = Date.parse(dropCampaign.targetAt);
  const hasUpcomingDrop = dropCampaign.countdownEnabled && Number.isFinite(dropTarget) && dropTarget > countdownNow;
  const dropTimeLeft = hasUpcomingDrop ? dropTarget - countdownNow : 0;
  const dropProducts = dropCampaign.productIds.length
    ? products.filter((product) => dropCampaign.productIds.includes(String(product.id)))
    : [];
  const dropCategoryProducts = dropProducts.reduce((items, product) => {
    if (!items.some((item) => item.category === product.category)) items.push(product);
    return items;
  }, [] as Product[]);
  const countdownParts = [
    ['DAYS', Math.floor(dropTimeLeft / 86_400_000)],
    ['HRS', Math.floor((dropTimeLeft % 86_400_000) / 3_600_000)],
    ['MIN', Math.floor((dropTimeLeft % 3_600_000) / 60_000)],
    ['SEC', Math.floor((dropTimeLeft % 60_000) / 1000)],
  ] as const;

  return (
    <section
      id="shop"
      className="relative overflow-hidden border-t border-white/[0.07] bg-[#06070B] py-16 sm:py-24"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_50%_0%,rgba(244,63,94,0.075),transparent_70%)]" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {dropCampaign.enabled && dropCategoryProducts.length > 0 && <section aria-label={dropCampaign.title} className="relative mb-12 overflow-hidden border-y border-rose-500/20 bg-[#070910] shadow-[0_24px_70px_rgba(0,0,0,.38)]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_12%_0%,rgba(0,122,255,.18),transparent_45%),radial-gradient(ellipse_at_88%_100%,rgba(225,29,72,.18),transparent_42%)]" />
          <div className="relative flex flex-wrap items-end justify-between gap-4 px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-rose-300 sm:text-[10px]">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.8)]" />{dropCampaign.kicker}
              </p>
              <h2 className="mt-1 font-display text-lg font-extrabold tracking-tight text-white sm:text-2xl">{dropCampaign.title}</h2>
              {dropCampaign.subtitle && <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-zinc-400 sm:text-sm">{dropCampaign.subtitle}</p>}
            </div>
            {hasUpcomingDrop && <div className="flex items-center gap-1.5 sm:gap-2" aria-label={locale === 'ar' || locale === 'ary' ? 'العد التنازلي للإطلاق' : locale === 'fr' ? 'Compte à rebours du lancement' : 'Countdown to drop launch'}>
              {countdownParts.map(([label, value]) => <div key={label} className="min-w-10 border-l border-rose-500/45 bg-black/35 px-2 py-1.5 text-center sm:min-w-12 sm:px-2.5"><span className="font-cyber block text-xs font-bold tabular-nums text-white sm:text-sm">{String(value).padStart(2, '0')}</span><span className="mt-0.5 block text-[8px] font-semibold tracking-[0.12em] text-zinc-500">{label}</span></div>)}
            </div>}
          </div>
          <div ref={dropRailRef} className="relative flex snap-x snap-mandatory gap-1.5 overflow-x-auto scroll-smooth px-1.5 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label={locale === 'fr' ? 'Catégories du drop' : locale === 'ar' || locale === 'ary' ? 'أصناف الـDrop' : 'Drop categories'}>
            {dropCategoryProducts.map((product) => {
              const categoryLabel = t(`category.${product.category}`) === `category.${product.category}` ? product.category : t(`category.${product.category}`);
              return <article key={product.category} className="group relative h-44 min-w-[78%] snap-start overflow-hidden border border-white/10 bg-[#0b101a] sm:h-52 sm:min-w-[46%] lg:h-60 lg:min-w-[32%]">
                <SafeImage src={product.imageUrl} alt={product.name} className="absolute inset-0 h-full w-full object-cover object-center transition duration-700 group-hover:scale-[1.04]" />
                <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,6,12,.08)_5%,rgba(3,6,12,.12)_42%,rgba(3,6,12,.88)_100%)]" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 sm:p-4">
                  <div className="min-w-0"><p className="truncate text-[9px] font-bold uppercase tracking-[0.16em] text-white/70">{product.name}</p><p className="mt-1 text-[10px] font-semibold text-white/60">{new Intl.NumberFormat(locale === 'ar' || locale === 'ary' ? 'ar-MA' : locale === 'fr' ? 'fr-MA' : 'en-MA', { maximumFractionDigits: 0 }).format(product.priceMad)} MAD</p></div>
                  <button type="button" onClick={() => { onSelectCategory(product.category); document.getElementById('catalog-products')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} className="inline-flex shrink-0 items-center gap-2 border border-white/20 bg-black/55 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-sm transition hover:border-rose-400 hover:bg-rose-600/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:px-4 sm:text-xs">{categoryLabel}<ArrowRight size={13} aria-hidden="true" /></button>
                </div>
              </article>;
            })}
          </div>
          {dropCategoryProducts.length > 1 && <button type="button" onClick={() => dropRailRef.current?.scrollBy({ left: locale === 'ar' || locale === 'ary' ? -300 : 300, behavior: 'smooth' })} aria-label={locale === 'fr' ? 'Voir les catégories suivantes' : locale === 'ar' || locale === 'ary' ? 'عرض الأصناف التالية' : 'View more drop categories'} className="absolute right-3 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full border border-white/40 bg-black/55 text-white shadow-lg backdrop-blur transition hover:border-rose-400 hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 sm:right-5 sm:h-11 sm:w-11"><ArrowRight size={18} aria-hidden="true" /></button>}
        </section>}
        {/* Section Header */}
        <div className="mb-9 flex flex-col justify-between gap-6 md:mb-10 md:flex-row md:items-end">
          <div className="relative">
            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-rose-400 sm:text-xs">
              <span aria-hidden="true" className="h-px w-7 bg-rose-500" />
              {t('catalog.kicker')}
            </p>
            <h2
              className="font-display text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              {t('catalog.title')}
            </h2>
            <div aria-hidden="true" className="mt-4 h-px w-24 bg-gradient-to-r from-rose-500/80 to-transparent" />
          </div>

          {/* Sort & Active Filter Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {showWishlistOnly && (
              <button
                type="button"
                onClick={onClearWishlistFilter}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-300 bg-rose-600/15 border border-rose-500/30 rounded-lg hover:bg-rose-600/25 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{t('catalog.saved')}</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {searchQuery.trim() !== '' && (
              <button
                type="button"
                onClick={onClearSearch}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-white/[0.06] border border-white/10 rounded-lg hover:bg-white/[0.12] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Search: &ldquo;{searchQuery}&rdquo;</span>
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

          </div>
        </div>

        {apiNotice && (
          <p role="status" className="mb-6 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-sm text-amber-200">
            {apiNotice}
          </p>
        )}

        {/* Interactive Category Filter Tabs */}
        <div
          role="tablist"
          aria-label={t('catalog.categories')}
          className="mb-10 flex max-w-full items-center gap-1.5 overflow-x-auto border-y border-white/[0.08] bg-white/[0.015] px-1 py-2 sm:gap-2"
        >
          {categories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(category)}
                className={`relative shrink-0 whitespace-nowrap px-4 py-2.5 text-xs font-semibold tracking-wide transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 sm:px-5 sm:text-sm ${
                  active
                    ? 'bg-rose-600 text-white shadow-[0_5px_20px_rgba(225,29,72,0.2)]'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                {t(`category.${category}`) === `category.${category}` ? category : t(`category.${category}`)}
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {products.length === 0 ? (
          <div className="border-y border-white/[0.08] bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.035),transparent_68%)] py-24 text-center">
            <p className="mb-2 font-display text-xl font-bold text-white">
              {t('catalog.empty')}
            </p>
            <p className="text-sm text-zinc-400 mb-6">
              {t('catalog.emptyHint')}
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('All');
                onClearSearch();
                onClearWishlistFilter();
              }}
              className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors"
            >
              {t('catalog.reset')}
            </button>
          </div>
        ) : (
          <div id="catalog-products" className="grid scroll-mt-28 grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-12">
            {products.map((product, productIndex) => {
              const isSaved = wishlistIds.includes(product.id);
              const selectedColorIdx = selectedColorByProduct[product.id] ?? 0;
              const activeColor = product.colors[selectedColorIdx] ?? product.colors[0];
              const fallbackSize = product.sizes.includes('M')
                ? 'M'
                : product.sizes[0];
              const selectedSize = selectedSizeByProduct[product.id] ?? fallbackSize;
              const cardStock = product.stockBySize?.[selectedSize] ?? product.stock;
              const hasScarcityBadge = ['limited drop', 'campaign look'].includes(product.edition.trim().toLowerCase());

              return (
                <article
                  key={product.id}
                  className="group relative flex flex-col overflow-hidden border border-white/[0.08] bg-[linear-gradient(150deg,rgba(255,255,255,0.035),transparent_24%),#0b0e16] transition-all duration-300 hover:-translate-y-1 hover:border-rose-500/35 hover:shadow-[0_22px_60px_rgba(0,0,0,0.35)]"
                >
                  {/* Visual Slot (~70% card height) */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#090B11] sm:aspect-[1.08/1]">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="w-full h-full block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose-500"
                      aria-label={locale === 'ary' ? `${product.name} شوف التفاصيل` : locale === 'ar' ? `${product.name} عرض التفاصيل` : locale === 'fr' ? `Voir les détails de ${product.name}` : `View details for ${product.name}`}
                    >
                      <SafeImage
                        src={activeColor?.imageUrl ?? product.imageUrl}
                        fallbackSrc={product.imageUrl}
                        alt={`${product.name}${activeColor ? ` — ${activeColor.name}` : ''}`}
                        className={`w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045] ${
                          product.imageScale ?? ''
                        }`}
                        style={{ objectPosition: product.imagePosition }}
                        fallbackLabel={product.category}
                      />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0B0E16] via-transparent to-black/25 opacity-80"
                      />
                    </button>

                    <span className="pointer-events-none absolute left-4 top-4 border border-white/15 bg-[#06070B]/60 px-2 py-1 font-mono-tabular text-[9px] font-semibold tracking-[0.16em] text-white/80 backdrop-blur-sm">
                      {String(productIndex + 1).padStart(2, '0')}
                    </span>

                    {/* Wishlist Toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={
                        isSaved
                          ? `${t('catalog.removeWishlist')} : ${product.name}`
                          : `${t('catalog.saveWishlist')} : ${product.name}`
                      }
                      className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center border border-white/15 bg-[#06070B]/75 text-zinc-200 backdrop-blur-md transition-all hover:border-rose-500/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isSaved ? 'fill-rose-500 text-rose-500' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {/* Quick Add Action */}
                    <button
                      type="button"
                      disabled={cardStock === 0}
                      onClick={() => onQuickAdd(product, selectedSize, activeColor?.name ?? 'Default')}
                      className="absolute bottom-4 right-4 inline-flex shrink-0 items-center gap-1.5 border border-white/20 bg-[#06070B]/90 px-3.5 py-2.5 text-xs font-semibold text-white backdrop-blur-md transition-all duration-200 hover:border-rose-500 hover:bg-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{t('catalog.quickAdd')} ({selectedSize})</span>
                    </button>
                  </div>

                  {/* Clean Unboxed Metadata */}
                  <div className="flex flex-1 flex-col justify-between gap-5 p-5 sm:p-6">
                    <div>
                      {product.colors.length > 0 && (
                        <div className="mb-3">
                          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
                            <span>{t('product.colorway')}:</span>
                            <span className="text-zinc-200">{activeColor?.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            {product.colors.map((color, idx) => (
                              <button
                                key={color.name}
                                type="button"
                                onClick={() => setSelectedColorByProduct((current) => ({ ...current, [product.id]: idx }))}
                                aria-label={`${t('product.selectColor')} ${color.name}`}
                                aria-pressed={selectedColorIdx === idx}
                                className={`h-5 w-5 rounded-full border-2 transition-all ${selectedColorIdx === idx ? 'scale-110 border-[#0b0e16]' : 'border-white/25 hover:border-white/60'}`}
                                style={{
                                  backgroundColor: color.hex,
                                  boxShadow: selectedColorIdx === idx
                                    ? `0 0 0 1px #0b0e16, 0 0 0 3px ${color.hex}, 0 0 12px ${color.hex}80`
                                    : undefined,
                                }}
                              />
                            ))}
                          </div>
                          <div className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Choose size">
                            {product.sizes.map((size) => {
                              const sizeStock = product.stockBySize?.[size] ?? product.stock;
                              const unavailable = sizeStock === 0;
                              return <button key={size} type="button" onClick={() => setSelectedSizeByProduct((current) => ({ ...current, [product.id]: size }))} aria-pressed={selectedSize === size} aria-label={`${size}${unavailable ? ' — Sold out' : ''}`} title={unavailable ? 'Sold out' : undefined} className={`min-w-8 border px-2 py-1 text-[10px] font-semibold transition-colors ${unavailable ? 'text-zinc-500 line-through opacity-60' : ''} ${selectedSize === size ? 'border-rose-500/60 bg-rose-600/15 text-rose-200' : 'border-white/10 text-zinc-400 hover:border-white/30 hover:text-white'}`}>{size}</button>;
                            })}
                          </div>
                        </div>
                      )}
                      <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.17em] text-zinc-500">
                        <span>{product.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-rose-400">{product.edition}</span>
                      </div>

                      <h3 className="font-display text-lg font-bold leading-snug tracking-tight text-white sm:text-xl">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="text-left transition-colors group-hover:text-rose-100 focus-visible:outline-none focus-visible:underline"
                        >
                          {product.name}
                        </button>
                      </h3>
                      {cardStock === 0 ? (
                        <p className="mt-1.5 text-[11px] font-medium text-rose-300" aria-live="polite">Sold out in {selectedSize}</p>
                      ) : hasScarcityBadge && cardStock > 0 && cardStock <= 3 ? (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-400" aria-live="polite">
                          <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                          Low stock: only {cardStock} left in {selectedSize}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-end justify-between border-t border-white/[0.08] pt-4">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-cyber text-xs font-bold tracking-tight text-white sm:text-sm">{product.priceMad}</span>
                        <span className="border border-rose-500/25 bg-rose-500/[0.08] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-rose-300">MAD</span>
                      </span>
                      <span className="text-xs text-zinc-400">
                        {t('catalog.sizes')} {product.sizes.length === 1 ? product.sizes[0] : `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}`}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
