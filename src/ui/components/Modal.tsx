import { useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** Modales ouvertes, de la plus ancienne à celle du dessus : Échap ne ferme que la dernière. */
const stack: string[] = [];

/**
 * Fenêtre modale : fond assombri, titre, bouton ✕, corps qui défile.
 * Se ferme avec ✕, Échap (si elle est au-dessus) ou un clic sur le fond ;
 * le focus revient ensuite à l'élément qui l'a ouverte. Plein écran sur mobile.
 */
export function Modal({ title, onClose, children }: { title: ReactNode; onClose: () => void; children: ReactNode }) {
  const id = useId();
  // Lu au premier rendu, avant qu'un champ `autoFocus` de la modale ne prenne le focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);

  const close = () => {
    onClose();
    opener?.focus?.();
  };

  useEffect(() => {
    stack.push(id);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stack[stack.length - 1] === id) {
        onClose();
        opener?.focus?.();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      stack.splice(stack.indexOf(id), 1);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [id, onClose, opener]);

  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
        <div className="modal-head">
          <h2 id={`${id}-title`}>{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={close} aria-label="Fermer">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
