import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GlossaryBrowser } from './components/GlossaryBrowser';

interface GlossaryApi {
  isOpen: boolean;
  /** Ouvre le lexique en modale, éventuellement sur un mot (identifiant du glossaire). */
  open(termId?: string): void;
  close(): void;
}

const GlossaryContext = createContext<GlossaryApi | null>(null);

/** Lexique consultable en modale depuis n'importe quel écran, sans changer de route (la partie en cours est gardée). */
export function GlossaryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; focus?: string }>({ open: false });
  // Élément qui avait le focus à l'ouverture (bouton du menu, lien d'un coup) : il le retrouve à la fermeture.
  const opener = useRef<HTMLElement | null>(null);
  const open = useCallback((focus?: string) => {
    opener.current ??= document.activeElement as HTMLElement | null;
    setState({ open: true, focus });
  }, []);
  const close = useCallback(() => {
    const el = opener.current;
    opener.current = null;
    setState({ open: false });
    el?.focus?.();
  }, []);
  const api = useMemo(() => ({ isOpen: state.open, open, close }), [state.open, open, close]);
  return (
    <GlossaryContext.Provider value={api}>
      {children}
      {state.open && <GlossaryModal focus={state.focus} onClose={close} />}
    </GlossaryContext.Provider>
  );
}

export function useGlossary(): GlossaryApi {
  const api = useContext(GlossaryContext);
  if (!api) throw new Error('useGlossary : GlossaryProvider manquant');
  return api;
}

function GlossaryModal({ focus, onClose }: { focus?: string; onClose: () => void }) {
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="glossary-title">
        <div className="modal-head">
          <h2 id="glossary-title">Lexique du poker</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Fermer le lexique">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <GlossaryBrowser key={focus ?? ''} focus={focus} autoFocusSearch={!focus} />
        </div>
      </div>
    </div>,
    document.body,
  );
}
