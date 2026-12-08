import { useCallback, useState } from 'react';
import { load, save } from '../storage/local';
import type { Level } from '../training/types';

export interface Settings {
  level: Level;
  fourColor: boolean;
  sessionLength: number;
}

const KEY = 'pocks.settings.v1';
const DEFAULTS: Settings = { level: 'debutant', fourColor: true, sessionLength: 15 };

export function loadSettings(): Settings {
  return { ...DEFAULTS, ...load<Partial<Settings>>(KEY, {}) };
}

export function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const [settings, setSettings] = useState(loadSettings);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      save(KEY, next);
      return next;
    });
  }, []);
  return [settings, update];
}
