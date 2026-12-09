import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { GlossaryBrowser } from './components/GlossaryBrowser';
import { Modal } from './components/Modal';

interface GlossaryApi {
  isOpen: boolean;
  /** Ouvre le lexique en modale, éventuellement sur un mot (identifiant du glossaire). */
  open(termId?: string): void;
  close(): void;
}

const GlossaryContext = createContext<GlossaryApi | null>(null);

/**
 * Lexique consultable en modale depuis n'importe quel écran, sans changer de route (la partie en cours est gardée).
 * Il s'ouvre aussi par-dessus une autre modale (chiffres de la main) ; le fermer y ramène.
 */
export function GlossaryProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; focus?: string }>({ open: false });
  const open = useCallback((focus?: string) => setState({ open: true, focus }), []);
  const close = useCallback(() => setState({ open: false }), []);
  const api = useMemo(() => ({ isOpen: state.open, open, close }), [state.open, open, close]);
  return (
    <GlossaryContext.Provider value={api}>
      {children}
      {state.open && (
        <Modal title="Lexique du poker" onClose={close}>
          <GlossaryBrowser key={state.focus ?? ''} focus={state.focus} autoFocusSearch={!state.focus} />
        </Modal>
      )}
    </GlossaryContext.Provider>
  );
}

export function useGlossary(): GlossaryApi {
  const api = useContext(GlossaryContext);
  if (!api) throw new Error('useGlossary : GlossaryProvider manquant');
  return api;
}
