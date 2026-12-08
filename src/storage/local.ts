/** Petit wrapper localStorage, sûr si le stockage est indisponible (tests, navigation privée). */
const memory = new Map<string, string>();

function store(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* stockage indisponible */
  }
  return { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) };
}

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try {
    store().setItem(key, JSON.stringify(value));
  } catch {
    /* quota plein : on ignore */
  }
}
