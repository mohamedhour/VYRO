import React from 'react';
import { ArrowUpRight } from 'lucide-react';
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

export const HomeProductTicker: React.FC<HomeProductTickerProps> = ({
  products,
  onSelectProduct,
  onViewShop,
}) => {
  const { locale, t } = useLocale();

  if (products.length === 0) return null;

  const renderProducts = (copy = false) => products.map((product) => (
    <button
      key={`${copy ? 'copy-' : ''}${product.id}`}
      type="button"
      tabIndex={copy ? -1 : 0}
      onClick={() => onSelectProduct(product)}
      className="home-product-card group w-[76vw] max-w-[18rem] shrink-0 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-500 focus-visible:outline-offset-2 sm:w-[17rem] sm:max-w-none"
      aria-label={`${product.name}, ${formatPrice(product.priceMad, locale)} MAD`}
    >
      <span className="relative block aspect-[4/3] overflow-hidden border border-white/[0.09] bg-[#0c0d12]">
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.045]"
          style={{ objectPosition: product.imagePosition }}
        />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
        <span className="absolute bottom-3 left-3 border-l-2 border-rose-500 pl-2 text-[9px] font-bold uppercase tracking-[0.18em] text-white/90">
          {t(`category.${product.category}`)}
        </span>
        <span aria-hidden="true" className="absolute right-3 top-3 grid h-8 w-8 place-items-center border border-white/20 bg-black/40 text-white transition-colors group-hover:border-rose-500 group-hover:bg-rose-600">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </span>
      <span className="flex min-h-[4.9rem] items-start justify-between gap-3 border-x border-b border-white/[0.09] bg-[#0b0c11] px-3.5 py-3 sm:px-4">
        <span className="min-w-0">
          <span className="mb-1 block truncate text-[9px] font-semibold uppercase tracking-[0.15em] text-rose-400">{product.edition}</span>
          <span className="line-clamp-2 block font-display text-xs font-bold leading-snug text-zinc-100 sm:text-sm">{product.name}</span>
        </span>
        <span className="shrink-0 pt-3 text-[11px] font-bold tabular-nums text-white sm:text-xs">
          {formatPrice(product.priceMad, locale)} <span className="text-[9px] font-medium text-zinc-500">MAD</span>
        </span>
      </span>
    </button>
  ));

  return (
    <section aria-labelledby="home-products-title" className="home-products-section overflow-hidden border-y border-white/[0.07] bg-[#08090e] py-12 sm:py-16">
      <div className="mx-auto mb-6 flex max-w-7xl items-end justify-between gap-4 px-4 sm:mb-8 sm:px-6 lg:px-8">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.24em] text-rose-400 sm:text-[10px]">
            <span aria-hidden="true" className="h-px w-6 bg-rose-500" />{t('homeProducts.kicker')}
          </p>
          <h2 id="home-products-title" className="font-display text-2xl font-extrabold tracking-[-0.04em] text-white sm:text-4xl">
            {t('homeProducts.title')}
          </h2>
        </div>
        <button
          type="button"
          onClick={onViewShop}
          className="inline-flex shrink-0 items-center gap-1.5 border-b border-rose-500/70 pb-1 text-[10px] font-bold uppercase tracking-[0.08em] text-zinc-300 transition-colors hover:text-white sm:gap-2 sm:text-xs"
        >
          {t('homeProducts.viewShop')} <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
        </button>
      </div>
      <div className="home-product-window" tabIndex={0} aria-label={t('homeProducts.railLabel')}>
        <div className="home-product-track flex w-max">
          <div className="flex w-max gap-3 py-1 pl-4 pr-3 sm:gap-4 sm:pl-6 sm:pr-4 lg:pl-8 lg:pr-4">{renderProducts()}</div>
          <div className="flex w-max gap-3 py-1 pl-4 pr-3 sm:gap-4 sm:pl-6 sm:pr-4 lg:pl-8 lg:pr-4" aria-hidden="true">{renderProducts(true)}</div>
        </div>
      </div>
    </section>
  );
};
