import menuIcon from '../assets/menu_three-world.svg';
import type { Activity, ActivityContext } from '../core/activity';
import signal from '../assets/menu_signal.svg';
import garage from '../assets/menu_color-garage.svg';
import parking from '../assets/menu_big-small.svg';
import pool from '../assets/menu_ball-pool.svg';
import train from '../assets/menu_line-up.svg';
import { bindLanguage, setPrompt, getI18nText, type I18nKey } from '../core/i18n';
import './threeWorldActivity.css';
import { ThreeWorld } from './world';
import { threeGames } from './games';
import type { GameContext, GameModule, GameSfxName } from './contracts';
import type { SfxService, SfxName } from '../core/sfx';
import type { SpeechService } from '../core/speech';

type ActivitySfxName = GameSfxName;
const ACTIVITY_SFX_MAP: Record<ActivitySfxName, SfxName> = {
  chime: 'chime',
  pop: 'pop',
  softNo: 'tick',
  horn: 'horn',
  sparkle: 'sparkle',
  siren: 'siren',
  policeSiren: 'policeSiren',
};
const previews: Record<string, [string, I18nKey, I18nKey]> = {
  signal: [signal, 'activitySignal', 'threeSignal'],
  'color-garage': [garage, 'activityColorGarage', 'garageHint'],
  'big-small': [parking, 'activityBigSmall', 'bigSmallHint'],
  'ball-pool': [pool, 'activityBallPool', 'ballPoolHint'],
  'line-up': [train, 'activityLineUp', 'lineUpHint'],
};

export class ThreeWorldActivity implements Activity {
  readonly id = 'three-world';
  readonly menuIcon = menuIcon;
  private world: ThreeWorld | null = null;
  private overlay: HTMLElement | null = null;
  private activeGame: GameModule | null = null;
  private gameButtons: HTMLElement[] = [];
  private listeners: AbortController | null = null;
  private contextServices: { speech: SpeechService; sfx: SfxService; notifyTaskComplete(): void } | null = null;
  private hint: HTMLElement | null = null;

  mount(context: ActivityContext): void {
    this.unmount();
    this.listeners = new AbortController();
    this.contextServices = context;
    const stage = document.createElement('section');
    stage.className = 'three-world';
    const overlay = document.createElement('div');
    overlay.className = 'three-world__overlay';
    const tabs = document.createElement('nav');
    tabs.className = 'three-world__tabs';
    const hint = document.createElement('div');
    hint.className = 'three-world__hint';
    bindLanguage(stage, context.speech.getLanguage(), lang => {
      stage.dataset.restore = getI18nText('restoring', lang);
    });
    this.hint = hint;
    overlay.append(hint, tabs);
    const view = document.createElement('div');
    view.className = 'three-world__view';
    stage.append(view, overlay);
    context.root.replaceChildren(stage);
    this.overlay = overlay;
    try {
      this.world = new ThreeWorld(view);
    } catch (error) {
      console.error('[ShunichiLand] WebGL init failed', error);
      const fallback = document.createElement('p');
      fallback.className = 'activity-fallback';
      setPrompt(fallback, 'webglUnavailable', context.speech.getLanguage());
      overlay.append(fallback);
      return;
    }
    for (const game of threeGames) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `three-world__tab`;
      button.dataset.gameId = game.id;
      button.setAttribute('aria-current', 'false');
      button.setAttribute('aria-selected', 'false');
      const [image, key] = previews[game.id]!;
      const toy = document.createElement('img');
      toy.src = image;
      button.append(toy);
      bindLanguage(button, context.speech.getLanguage(), lang => {
        toy.alt = getI18nText(key, lang);
        button.setAttribute('aria-label', toy.alt);
      });
      button.addEventListener('click', () => this.openGame(game), { signal: this.listeners.signal });
      tabs.append(button);
      this.gameButtons.push(button);
    }
    this.openGame(threeGames[0]!);
  }

  unmount(): void {
    this.activeGame?.unmount();
    this.activeGame = null;
    this.hint = null;
    this.listeners?.abort();
    this.listeners = null;
    this.gameButtons = [];
    this.overlay = null;
    this.contextServices = null;
    this.world?.dispose();
    this.world = null;
  }

  private openGame(game: GameModule): void {
    if (!this.world || !this.overlay || !this.contextServices || this.activeGame === game) return;
    this.overlay.querySelectorAll('[data-three-game-ui]').forEach((node) => node.remove());
    if (this.activeGame) {
      this.activeGame.unmount();
      this.world.clearGameObjects();
    }
    this.activeGame = null;
    const prompt = (key = previews[game.id]![2]) => {
      if (!this.hint || !this.contextServices) return;
      this.hint.classList.toggle('is-complete', key === 'completed');
      setPrompt(this.hint, key, this.contextServices.speech.getLanguage());
    };
    prompt();
    const context: GameContext = {
      world: this.world,
      overlay: this.overlay,
      prompt,
      speak: (japaneseText) => this.speakText(japaneseText),
      sfx: (name) => this.contextServices?.sfx.play(ACTIVITY_SFX_MAP[name]),
      complete: () => this.contextServices?.notifyTaskComplete(),
    };
    this.activeGame = game;
    game.mount(context);
    for (const button of this.gameButtons) {
      const isActive = button.dataset.gameId === game.id;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-current', isActive ? 'true' : 'false');
      button.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
  }

  private speakText(textValue: string): void {
    if (!this.contextServices) return;
    this.contextServices.speech.speakDirect(textValue);
  }
}
