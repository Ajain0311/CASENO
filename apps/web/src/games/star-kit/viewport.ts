import { useEffect, useState } from 'react';

export type ViewportProfileKind =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'tablet'
  | 'desktop'
  | 'large-desktop';

export interface ViewportProfile {
  kind: ViewportProfileKind;
  width: number;
  height: number;
  aspect: number;
  isTouch: boolean;
  isCompactPhone: boolean;
  isDesktopWide: boolean;
}

export function detectViewportProfile(w?: number, h?: number): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      kind: 'desktop',
      width: 1280,
      height: 800,
      aspect: 1.6,
      isTouch: false,
      isCompactPhone: false,
      isDesktopWide: true,
    };
  }
  const width = w ?? window.innerWidth;
  const height = Math.max(1, h ?? window.innerHeight);
  const aspect = width / height;
  const isTouch =
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;

  let kind: ViewportProfileKind = 'desktop';
  if (width >= 1600 && !isTouch) {
    kind = 'large-desktop';
  } else if (width >= 1024 && height >= 560) {
    kind = 'desktop';
  } else if (height < 520 && width > height) {
    kind = 'phone-landscape';
  } else if (width < 768) {
    kind = aspect >= 1.15 ? 'phone-landscape' : 'phone-portrait';
  } else {
    kind = 'tablet';
  }

  return {
    kind,
    width,
    height,
    aspect,
    isTouch,
    isCompactPhone: kind === 'phone-portrait' || kind === 'phone-landscape',
    isDesktopWide: kind === 'desktop' || kind === 'large-desktop' || (kind === 'tablet' && aspect >= 1.25),
  };
}

export function useViewportProfile(targetRef?: React.RefObject<HTMLElement | null>): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(() => detectViewportProfile());

  useEffect(() => {
    const update = () => {
      const el = targetRef?.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setProfile(detectViewportProfile(rect.width, rect.height));
          return;
        }
      }
      setProfile(detectViewportProfile());
    };

    update();
    const ro =
      typeof ResizeObserver !== 'undefined' && targetRef?.current
        ? new ResizeObserver(update)
        : null;
    if (ro && targetRef?.current) {
      ro.observe(targetRef.current);
    }
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [targetRef]);

  return profile;
}
