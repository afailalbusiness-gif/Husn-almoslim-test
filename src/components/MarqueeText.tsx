import React, { useEffect, useRef, useState } from 'react';

interface MarqueeTextProps {
  text: string;
  className?: string;
  isRtl?: boolean;
}

export const MarqueeText: React.FC<MarqueeTextProps> = ({
  text,
  className = '',
  isRtl = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const checkOverflow = () => {
      if (!containerRef.current || !textRef.current) return;
      const containerWidth = containerRef.current.clientWidth;
      const textWidth = textRef.current.scrollWidth;
      // Allow slight threshold to prevent jitter
      setIsOverflowing(textWidth > containerWidth + 4);
    };

    checkOverflow();

    const ro = new ResizeObserver(checkOverflow);
    if (containerRef.current) {
      ro.observe(containerRef.current);
    }
    return () => ro.disconnect();
  }, [text]);

  if (!isOverflowing) {
    return (
      <div ref={containerRef} className="w-full min-w-0 overflow-hidden text-start">
        <span
          ref={textRef}
          className={`inline-block whitespace-nowrap leading-tight ${className}`}
        >
          {text}
        </span>
      </div>
    );
  }

  // When text overflows the available width: render smooth continuous rotating tape ("شريط يدور")
  return (
    <div
      ref={containerRef}
      className="w-full min-w-0 overflow-hidden relative select-none"
      style={{
        maskImage:
          'linear-gradient(to right, transparent 0, black 12px, black calc(100% - 12px), transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent 0, black 12px, black calc(100% - 12px), transparent 100%)',
      }}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className={`inline-flex items-center whitespace-nowrap will-change-transform ${
          isRtl ? 'animate-marquee-rtl' : 'animate-marquee-ltr'
        } hover:[animation-play-state:paused] focus:[animation-play-state:paused]`}
      >
        <span ref={textRef} className={`shrink-0 leading-tight ${className}`}>
          {text}
        </span>
        <span
          className="mx-5 text-[10px] opacity-40 shrink-0 font-sans"
          style={{ color: 'var(--accent-gold)' }}
          aria-hidden="true"
        >
          ✦
        </span>
        <span className={`shrink-0 leading-tight ${className}`} aria-hidden="true">
          {text}
        </span>
        <span
          className="mx-5 text-[10px] opacity-40 shrink-0 font-sans"
          style={{ color: 'var(--accent-gold)' }}
          aria-hidden="true"
        >
          ✦
        </span>
      </div>
    </div>
  );
};
