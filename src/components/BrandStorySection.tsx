import React from 'react';
import { Shirt, ArrowRight } from 'lucide-react';
import { useLocale } from '../context/locale';

interface BrandStorySectionProps {
  onOpenFitStudio: () => void;
}

const PILLARS = [
  {
    index: '01.',
    title: 'story.movement',
    description: 'story.movementText',
  },
  {
    index: '02.',
    title: 'story.fleece',
    description: 'story.fleeceText',
  },
  {
    index: '03.',
    title: 'story.delivery',
    description: 'story.deliveryText',
  },
];

export const BrandStorySection: React.FC<BrandStorySectionProps> = ({
  onOpenFitStudio,
}) => {
  const { t } = useLocale();
  return (
    <section
      id="about"
      className="relative overflow-hidden border-t border-white/[0.07] bg-[#080A10] py-16 sm:py-24"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 top-0 h-80 w-80 rounded-full bg-rose-600/[0.035] blur-3xl" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-6 lg:mb-12 lg:flex-row lg:items-end">
          <div className="max-w-xl">
            <p className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-rose-400 sm:text-xs">
              <span aria-hidden="true" className="h-px w-7 bg-rose-500" />
              {t('story.kicker')}
            </p>
            <h2
              className="font-display text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl"
              style={{ textWrap: 'balance' }}
            >
              {t('story.title')}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenFitStudio}
            className="inline-flex shrink-0 items-center gap-2.5 self-start border border-white/15 bg-white/[0.04] px-5 py-3 text-xs font-semibold text-white transition-all hover:border-rose-500/45 hover:bg-rose-500/[0.07] sm:text-sm lg:self-auto"
          >
            <Shirt className="w-4 h-4 text-rose-500" aria-hidden="true" />
            <span>{t('story.fit')}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="relative grid grid-cols-1 gap-px border border-white/[0.08] bg-white/[0.08] md:grid-cols-3">
          {PILLARS.map((pillar) => (
            <div
              key={pillar.index}
              className="group relative isolate min-h-48 overflow-hidden bg-[#0b0e16] p-6 transition-colors hover:bg-[#10121a] sm:p-8"
            >
              <span aria-hidden="true" className="pointer-events-none absolute -right-1 -top-5 -z-10 font-cyber text-7xl font-bold tracking-[-0.12em] text-white/[0.025] transition-colors group-hover:text-rose-500/[0.07] sm:text-8xl">
                {pillar.index.replace('.', '')}
              </span>
              <span className="mb-5 block h-px w-10 bg-rose-500/70 transition-all duration-300 group-hover:w-16 group-hover:bg-rose-400" />
              <span className="mb-3 block font-mono-tabular text-[10px] font-semibold tracking-[0.16em] text-rose-400">
                {pillar.index}
              </span>
              <h3 className="mb-2.5 font-display text-lg font-bold text-white sm:text-xl">
                {t(pillar.title)}
              </h3>
              <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
                {t(pillar.description)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
