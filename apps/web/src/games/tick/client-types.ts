import type { TickConfigBase, TickFx, TickGameDefinition, TickSim } from '@caseno/shared/gaming';
import type { AmbienceParams } from '../audio/AmbientManager';
import type { FxApi } from './fx';

/** One logged input: action id plus optional integer coordinates (logical canvas units). */
export type TickInputTuple = [number, number?, number?];
export type TickEmit = TickInputTuple | TickInputTuple[] | null | undefined | void;

export interface TickPointer {
  /** Logical canvas coordinates (0..width, 0..height). */
  x: number;
  y: number;
  /** Pointer id (multi-touch). */
  id: number;
}

export interface TickHudChip {
  label: string;
  value: string | number;
  tone?: 'accent' | 'good' | 'bad';
}

/**
 * Client half of a tick game: rendering + input mapping only. All rules live in the shared
 * simulation; the client never decides the score. `ui` is a per-round client-only state bag
 * (selection, drag start, animation timers) that must never feed back into the sim except
 * through emitted inputs.
 */
export interface TickClientGame<C extends TickConfigBase = TickConfigBase, S extends TickSim = TickSim, U = Record<string, unknown>> {
  def: TickGameDefinition<C, S>;
  /** Background colour behind the letterboxed canvas. */
  backdrop?: string;
  cue?: import('../audio/SoundLibrary').SoundRecipe;
  environment?: string;
  initUi?: (sim: S, cfg: C) => U;
  draw: (g: CanvasRenderingContext2D, sim: S, ui: U, nowMs: number, cfg: C, reducedMotion: boolean, low: boolean) => void;
  pointerDown?: (sim: S, p: TickPointer, ui: U) => TickEmit;
  pointerMove?: (sim: S, p: TickPointer, ui: U) => TickEmit;
  pointerUp?: (sim: S, p: TickPointer, ui: U) => TickEmit;
  pointerCancel?: (sim: S, ui: U) => void;
  keyDown?: (sim: S, key: string, ui: U) => TickEmit;
  keyUp?: (sim: S, key: string, ui: U) => TickEmit;
  /** Called before every 20ms step, e.g. for held-key steering. `keys` holds currently pressed keys. */
  tick?: (sim: S, ui: U, keys: ReadonlySet<string>) => TickEmit;
  hud?: (sim: S, cfg: C) => TickHudChip[];
  /** Map a cosmetic sim event to sound / particles. */
  onFx?: (fx: TickFx, api: FxApi, sim: S, ui: U) => void;
  /** Optional continuous ambience / engine modulation parameters derived from sim state. */
  audioParams?: (sim: S, cfg: C) => AmbienceParams;
  /** Keys whose default browser action should be suppressed while playing. */
  captureKeys?: string[];
}

export interface TickClientEntry {
  load: () => Promise<{ default: React.ComponentType<import('../core/types').GameEngineProps> }>;
  orientation: 'portrait' | 'landscape' | 'any';
  /** 2–4 short lines shown on the pre-play screen. */
  howTo: string[];
  /** Banner artwork under /public/artwork. */
  preview?: string;
  art: string;
}
