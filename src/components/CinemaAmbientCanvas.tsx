import React, { useEffect, useRef, useState } from 'react';
import { drawAmbientScene, type AmbientSceneId } from '../utils/ambientScenes';
import {
  loadCustomBackground,
  loadCustomBackgroundStyle,
  subscribeCustomBackgroundChange,
  type CustomBackgroundKind,
  type CustomBackgroundStyle,
} from '../utils/customBackgroundStore';

interface CinemaAmbientCanvasProps {
  scene: AmbientSceneId;
  className?: string;
}

export const CinemaAmbientCanvas: React.FC<CinemaAmbientCanvasProps> = ({
  scene,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [customMedia, setCustomMedia] = useState<{
    url: string;
    kind: CustomBackgroundKind;
  } | null>(null);
  const [customStyle, setCustomStyle] = useState<CustomBackgroundStyle>(() =>
    loadCustomBackgroundStyle()
  );

  useEffect(() => {
    if (scene !== 'custom') {
      setCustomMedia((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return null;
      });
      return;
    }

    let cancelled = false;
    let activeUrl: string | null = null;

    const syncCustom = async () => {
      setCustomStyle(loadCustomBackgroundStyle());
      const rec = await loadCustomBackground();
      if (cancelled) return;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = null;
      }
      if (rec) {
        activeUrl = URL.createObjectURL(rec.blob);
        setCustomMedia({ url: activeUrl, kind: rec.kind });
      } else {
        setCustomMedia(null);
      }
    };

    void syncCustom();
    const unsub = subscribeCustomBackgroundChange(() => {
      void syncCustom();
    });

    return () => {
      cancelled = true;
      unsub();
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [scene]);

  useEffect(() => {
    if (scene === 'custom' && customMedia) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    const effectiveScene = scene === 'custom' ? 'fog' : scene;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width * dpr));
      height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (prefersReduced) {
        drawAmbientScene(ctx, width, height, effectiveScene, 4.2, 0.96);
      }
    };

    resize();
    window.addEventListener('resize', resize);

    if (prefersReduced) {
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    const startTs = performance.now();

    const frame = (now: number) => {
      const elapsedSec = (now - startTs) / 1000;
      if (width > 0 && height > 0) {
        drawAmbientScene(ctx, width, height, effectiveScene, elapsedSec, 0.96);
      }
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [scene, customMedia]);

  if (scene === 'custom' && customMedia) {
    const filterStyle =
      customStyle.blur > 0 ? `blur(${customStyle.blur}px) saturate(1.08)` : undefined;
    return (
      <div className={`relative w-full h-full overflow-hidden bg-black ${className}`} aria-hidden="true">
        {customMedia.kind === 'video' ? (
          <video
            key={customMedia.url}
            src={customMedia.url}
            autoPlay
            loop
            muted
            playsInline
            className="pointer-events-none w-full h-full object-cover scale-105"
            style={{ filter: filterStyle }}
          />
        ) : (
          <img
            src={customMedia.url}
            alt=""
            className="pointer-events-none w-full h-full object-cover scale-105"
            style={{ filter: filterStyle }}
          />
        )}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundColor: `rgba(4, 7, 14, ${customStyle.dim.toFixed(2)})`,
          }}
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none w-full h-full block ${className}`}
    />
  );
};
