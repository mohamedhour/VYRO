import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';

interface SafeImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallbackLabel?: string;
  loading?: 'eager' | 'lazy';
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  fallbackSrc,
  alt,
  className = '',
  style,
  fallbackLabel = 'VYRO',
  loading = 'lazy',
}) => {
  const [failedSource, setFailedSource] = useState('');
  const imageSource = failedSource === src ? (fallbackSrc && fallbackSrc !== src ? fallbackSrc : '') : src;

  if (!imageSource || failedSource === imageSource) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-zinc-900 via-[#0B0E17] to-zinc-950 text-zinc-400 select-none ${className}`}
        style={style}
        role="img"
        aria-label={alt}
      >
        <Sparkles className="w-6 h-6 text-rose-500 mb-2" aria-hidden="true" />
        <span className="font-display text-sm font-bold tracking-widest uppercase text-zinc-300">
          {fallbackLabel}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imageSource}
      alt={alt}
      loading={loading}
      decoding="async"
      fetchPriority={loading === 'lazy' ? 'low' : 'auto'}
      referrerPolicy="no-referrer"
      onError={() => setFailedSource(imageSource)}
      className={className}
      style={style}
    />
  );
};
