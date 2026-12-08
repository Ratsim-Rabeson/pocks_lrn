import { useEffect, useState } from 'react';

/** Routeur minimal par hash (#/drill/outs) : fonctionne hors ligne et avec le bouton retour. */
export function useRoute(): string[] {
  const parse = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const href = (...parts: string[]) => '#/' + parts.join('/');
export const go = (...parts: string[]) => {
  window.location.hash = href(...parts);
};
