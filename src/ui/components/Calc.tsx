import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { parseCalcs } from '../../training/explain';

/** Un seul tooltip ouvert à la fois : ouvrir l'un ferme le précédent. */
let closeCurrent: (() => void) | null = null;

const MARGIN = 8;

/**
 * Valeur soulignée en pointillés ; son tooltip détaille le calcul.
 * Survol à la souris, focus au clavier, toucher sur mobile (un second toucher, ou ailleurs, le ferme).
 */
export function Calc({ how, children }: { how: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const pointer = useRef<string | null>(null);
  const id = useId();

  const show = () => setOpen(true);
  const hide = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    closeCurrent?.();
    closeCurrent = hide;
    const onDown = (e: PointerEvent) => {
      if (!anchor.current?.contains(e.target as Node)) hide();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      if (closeCurrent === hide) closeCurrent = null;
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Au-dessus de la valeur, ou en dessous si la place manque ; toujours dans l'écran.
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const t = tip.current?.getBoundingClientRect();
      if (!a || !t) return;
      let top = a.top - t.height - MARGIN;
      if (top < MARGIN) top = a.bottom + MARGIN;
      const left = Math.min(Math.max(MARGIN, a.left + a.width / 2 - t.width / 2), window.innerWidth - t.width - MARGIN);
      setPos({ left, top });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  return (
    <>
      <span
        ref={anchor}
        className={`calc${open ? ' open' : ''}`}
        tabIndex={0}
        aria-describedby={open ? id : undefined}
        onPointerDown={(e) => (pointer.current = e.pointerType)}
        onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}
        onFocus={() => pointer.current === null && show()}
        onBlur={() => {
          pointer.current = null;
          hide();
        }}
        onClick={() => {
          if (pointer.current && pointer.current !== 'mouse') setOpen((o) => !o);
          pointer.current = null;
        }}
      >
        {children}
      </span>
      {open &&
        createPortal(
          <span
            ref={tip}
            id={id}
            role="tooltip"
            className="calc-tip"
            style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
          >
            {how}
          </span>,
          document.body,
        )}
    </>
  );
}

/** Explication avec ses valeurs annotées (`{{valeur|calcul}}`) affichées en tooltips. */
export function RichText({ text }: { text: string }) {
  return (
    <>
      {parseCalcs(text).map((s, i) =>
        'value' in s ? (
          <Calc key={i} how={s.how}>
            {s.value}
          </Calc>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}
