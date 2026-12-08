import { useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent, type ReactNode } from 'react';

export interface TipState {
  rect: DOMRect;
  content: ReactNode;
}

export interface TipApi {
  show: (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>, content: ReactNode) => void;
  hide: () => void;
}

/** Spread onto any element to give it a tooltip on hover and on keyboard focus. */
export function tipHandlers(tip: TipApi, content: ReactNode) {
  return {
    onMouseEnter: (e: MouseEvent<HTMLElement>) => tip.show(e, content),
    onMouseLeave: tip.hide,
    onFocus: (e: FocusEvent<HTMLElement>) => tip.show(e, content),
    onBlur: tip.hide,
  };
}

/** One floating tooltip for the whole page, placed above its element, or below when there is no room. */
export function Tooltip({ tip, onEnter, onLeave }: { tip: TipState | null; onEnter: () => void; onLeave: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    if (!tip || !ref.current) {
      setPos(null);
      return;
    }
    const { offsetWidth: w, offsetHeight: h } = ref.current;
    const { rect } = tip;
    const left = Math.max(8, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - w - 8));
    const above = rect.top - h - 6;
    setPos({ left, top: above >= 8 ? above : rect.bottom + 6 });
  }, [tip]);

  if (!tip) return null;
  return (
    <div ref={ref} className="tip" role="tooltip" onMouseEnter={onEnter} onMouseLeave={onLeave} style={pos ?? { left: -9999, top: -9999 }}>
      {tip.content}
    </div>
  );
}
