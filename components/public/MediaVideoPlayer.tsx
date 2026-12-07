"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

interface MediaVideoPlayerProps {
  src: string;
  posterUrl?: string | null;
  title: string;
  caption?: string | null;
  isIllustrative?: boolean;
}

/**
 * Click-to-play accessible video player:
 * - No audio autoplay
 * - Avoids heavy mobile background downloads
 * - Respects prefers-reduced-motion by requiring explicit click
 */
export default function MediaVideoPlayer({
  src,
  posterUrl,
  title,
  caption,
  isIllustrative = false,
}: MediaVideoPlayerProps) {
  const [playing, setPlaying] = useState(false);

  return (
    <figure className="sanra-media-frame">
      <div className="relative aspect-video w-full bg-[var(--charcoal)] overflow-hidden">
        {playing ? (
          <video
            controls
            autoPlay
            muted
            playsInline
            preload="metadata"
            poster={posterUrl ?? undefined}
            className="w-full h-full object-cover"
            aria-label={title}
          >
            <source src={src} />
          </video>
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play video: ${title}`}
            className="group relative w-full h-full flex items-center justify-center text-white"
          >
            {posterUrl && (
              <Image
                src={posterUrl}
                alt={title}
                fill
                sizes="(max-width: 760px) 94vw, 46vw"
                className="object-cover opacity-80 group-hover:opacity-90 transition-opacity"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--charcoal)] text-[var(--chalk)] border border-[#4a4e4c] text-xs font-semibold tracking-wide">
              <Play size={14} aria-hidden="true" />
              Play Video
            </span>
          </button>
        )}
        {isIllustrative && (
          <span className="sanra-illustrative-tag absolute bottom-2.5 left-2.5 z-10">
            Illustrative Video
          </span>
        )}
      </div>
      {caption && <figcaption className="sanra-media-caption px-1 py-2">{caption}</figcaption>}
    </figure>
  );
}
