import { load, save } from '../storage/local';
import type { BotLevel, BotStyle } from './bots';

export interface PlayConfig {
  players: number;
  stackBB: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  botLevel: BotLevel;
  botStyle: BotStyle | 'mix';
  coach: boolean;
  /** Cartes imposées pour hero (ex. "AsKs"), vide = aléatoire. */
  heroCards: string;
  botsRebuy: boolean;
  /** Délai entre deux actions des bots (ms). */
  speed: number;
}

const KEY = 'pocks.play.v1';

export const DEFAULT_PLAY: PlayConfig = {
  players: 6,
  stackBB: 100,
  smallBlind: 5,
  bigBlind: 10,
  ante: 0,
  botLevel: 2,
  botStyle: 'mix',
  coach: true,
  heroCards: '',
  botsRebuy: true,
  speed: 600,
};

export const loadPlayConfig = (): PlayConfig => ({ ...DEFAULT_PLAY, ...load<Partial<PlayConfig>>(KEY, {}) });
export const savePlayConfig = (c: PlayConfig) => save(KEY, c);
