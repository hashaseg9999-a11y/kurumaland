import type { I18nKey } from '../core/i18n';
import type * as THREE from 'three';

export type CarColorName = 'red' | 'blue' | 'yellow' | 'green';
export type EmergencyVehicleType = 'fire-truck' | 'ambulance' | 'police-car';
export type CameraPresetName = 'drive' | 'garage' | 'size' | 'pool' | 'train';
export type GameSfxName =
  | 'chime'
  | 'pop'
  | 'softNo'
  | 'horn'
  | 'sparkle'
  | 'siren'
  | 'policeSiren';

export interface GameContext {
  prompt(key?: I18nKey): void;
  world: World3D;
  overlay: HTMLElement;
  speak(japaneseText: string): void;
  sfx(name: GameSfxName): void;
  complete(): void;
}

export interface GameModule {
  readonly id: string;
  mount(context: GameContext): void;
  unmount(): void;
}

export type PointerRayHandler = (
  event: PointerEvent,
  raycaster: THREE.Raycaster,
) => void;

/** Return false to rest after this frame. requestFrame() wakes the scene. */
export type FrameHandler = (deltaSeconds: number, elapsedSeconds: number) => void | boolean;

export interface World3D {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly roadCenterZ: number;
  add(...objects: THREE.Object3D[]): void;
  clearGameObjects(): void;
  requestFrame(): void;
  onUpdate(handler: FrameHandler): () => void;
  onPointerDown(handler: PointerRayHandler): () => void;
  setCameraPreset(preset: CameraPresetName): void;
  resizeToContainer(): void;
  dispose(): void;
}
