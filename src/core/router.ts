import bgRoad from '../assets/bg_road.webp';
import carBlue from '../assets/car_blue.svg';
import carGreen from '../assets/car_green.svg';
import carRed from '../assets/car_red.svg';
import garageBlue from '../assets/garage_blue.svg';
import type { Activity } from './activity';
import { installParentalGate } from './gate';
import { getI18nText, setPrompt, type I18nKey } from './i18n';
import type { Settings } from './settings';
import { attachParallax, createSceneStage, playSceneTransition } from './scene3d';
import type { SfxService } from './sfx';
import type { Lang, SpeechService } from './speech';

const ACTIVITY_I18N_KEYS: Readonly<Record<string, I18nKey>> = {
  signal: 'activitySignal',
  'color-garage': 'activityColorGarage',
  'big-small': 'activityBigSmall',
  trace: 'activityTrace',
  'car-wash': 'activityCarWash',
  puzzle: 'activityPuzzle',
  'lights-sound': 'activityLightsSound',
  'line-up': 'activityLineUp',
  'ball-pool': 'activityBallPool',
  'bubble-pop': 'activityBubblePop',
  'flower-garden': 'activityFlowerGarden',
  'three-world': 'activityThreeWorld',
};

// Browsers may suppress the click after a swipe. Use the original pointer
// for taps, reject swipes and keep click activation for keyboards and AT.
function onTap(button: HTMLButtonElement, activate: () => void): void {
  let press: { id: number; x: number; y: number } | null = null;
  const cancel = (): void => {
    press = null;
    button.classList.remove('is-pressed');
  };
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY };
    button.classList.add('is-pressed');
  });
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('pointerleave', cancel);
  button.addEventListener('pointerup', event => {
    if (!press || press.id !== event.pointerId) return;
    const distance = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    cancel();
    if (distance <= 28 && button.isConnected && !button.hidden) activate();
  });
  button.addEventListener('click', event => {
    if (event.detail === 0 && button.isConnected && !button.hidden) activate();
  });
}

interface ActivityRouterOptions {
  root: HTMLElement;
  activities: readonly Activity[];
  speech: SpeechService;
  sfx: SfxService;
  getSettings: () => Settings;
  onSettingsChange?: (settings: Readonly<Settings>) => void;
  onTaskComplete(): void;
  onEndingResume?(): void;
}

export class ActivityRouter {
  private readonly root: HTMLElement;
  private readonly activities: readonly Activity[];
  private readonly speech: SpeechService;
  private readonly sfx: SfxService;
  private readonly getSettings: () => Settings;
  private readonly onTaskComplete: () => void;
  private readonly onEndingResume: (() => void) | null;
  private currentActivity: Activity | null = null;
  private fallbackTimerId: number | null = null;
  private transitioning = false;
  private menuEffectsCleanup: (() => void) | null = null;
  private activityEffectsCleanup: (() => void) | null = null;
  private endingGateCleanup: (() => void) | null = null;
  private ending = false;
  private menuPage = 0;

  refreshLanguage(): void {
    if (this.currentActivity === null && !this.ending) this.showMenu();
    this.root.querySelector('.home-button')?.setAttribute('aria-label', getI18nText('backToMenu', this.speech.getLanguage()));
  }

  constructor(options: ActivityRouterOptions) {
    this.root = options.root;
    this.activities = options.activities;
    this.speech = options.speech;
    this.sfx = options.sfx;
    this.getSettings = options.getSettings;
    this.onTaskComplete = options.onTaskComplete;
    this.onEndingResume = options.onEndingResume ?? null;
  }

  get isShowingEnding(): boolean {
    return this.ending;
  }

  start(): void {
    this.showMenu();
  }

  showMenu = (): void => {
    if (this.transitioning) return;
    this.transitioning = true;
    this.unmountCurrentActivity();
    this.clearEndingGate();
    this.ending = false;
    this.clearScreenEffects();
    this.root.replaceChildren();
    this.root.style.opacity = '';
    this.root.style.transition = '';

    const scene = createSceneStage('menu-scene');
    const stage = scene.stage;
    this.root.append(scene.root);
    const stopTransition = playSceneTransition(stage, 'enter');
    this.menuEffectsCleanup = stopTransition;

    const currentLang: Lang = this.speech.getLanguage();
    const title = document.createElement('h1');
    title.className = 'menu-title';
    const name = getI18nText('appTitle', currentLang);
    title.setAttribute('aria-label', name);
    // Keep Thai vowel marks and consonants in one shaping run.
    for (const part of currentLang === 'th' ? [name] : Array.from(name)) {
      const letter = document.createElement('span');
      letter.textContent = part;
      title.append(letter);
    }
    stage.append(title);

    const perPage = 6;
    const pageCount = Math.ceil(this.activities.length / perPage);
    const menu = document.createElement('nav');
    menu.className = 'menu-grid';
    menu.setAttribute('aria-label', getI18nText('chooseActivity', currentLang));

    for (const activity of this.activities) {
      const i18nKey = ACTIVITY_I18N_KEYS[activity.id] ?? 'appTitle';
      const label = getI18nText(i18nKey, currentLang);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = `menu-button menu-button--${activity.id}`;
      button.setAttribute('aria-label', label);
      const image = document.createElement('img');
      image.src = activity.menuIcon;
      image.alt = '';
      image.draggable = false;
      button.append(image);

      onTap(button, () => {
        this.sfx.play('pop');
        this.openActivity(activity);
      });

      menu.append(button);
    }

    stage.append(menu);
    if (pageCount > 1) {
      const turn = document.createElement('button');
      turn.type = 'button';
      turn.className = 'menu-turn';
      const dots = document.createElement('div');
      dots.className = 'menu-position';
      dots.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < pageCount; i++) dots.append(document.createElement('span'));
      // Keep all twelve choices in sight on tablets. Page only on compact displays.
      const overview = window.matchMedia('(min-width: 900px) and (min-height: 600px) and (orientation: landscape)');
      const renderPage = (): void => {
        menu.classList.toggle('overview', overview.matches);
        turn.hidden = dots.hidden = overview.matches;
        const last = this.menuPage === pageCount - 1;
        turn.classList.toggle('is-back', last);
        turn.setAttribute('aria-label', getI18nText(last ? 'firstPage' : 'moreGames', currentLang));
        Array.from(menu.children).forEach((node, i) => {
          (node as HTMLElement).hidden = !overview.matches && Math.floor(i / perPage) !== this.menuPage;
        });
        Array.from(dots.children).forEach((node, i) => node.classList.toggle('current', i === this.menuPage));
      };
      const changePage = (page: number): void => {
        if (overview.matches || page < 0 || page >= pageCount) return;
        this.sfx.play('pop');
        this.menuPage = page;
        renderPage();
      };
      onTap(turn, () => changePage((this.menuPage + 1) % pageCount));
      // A swipe across a picture must not also open the picture under the finger.
      let swipe: { id: number; x: number; y: number } | null = null;
      menu.addEventListener('pointerdown', event => {
        if (!event.isPrimary || event.button !== 0) return;
        swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
      });
      menu.addEventListener('pointercancel', () => { swipe = null; });
      menu.addEventListener('pointerup', event => {
        if (swipe?.id !== event.pointerId) return;
        const dx = event.clientX - swipe.x;
        const dy = event.clientY - swipe.y;
        swipe = null;
        if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.3)) {
          changePage(this.menuPage - Math.sign(dx));
        }
      });
      overview.addEventListener('change', renderPage);
      this.menuEffectsCleanup = () => {
        stopTransition();
        overview.removeEventListener('change', renderPage);
      };
      stage.append(turn, dots);
      renderPage();
    }
    this.transitioning = false;
  };

  destroy(): void {
    this.unmountCurrentActivity();
    this.clearEndingGate();
    this.ending = false;
    this.clearScreenEffects();
    this.root.replaceChildren();
    this.root.style.opacity = '';
    this.root.style.transition = '';
  }

  showEnding = (): void => {
    if (this.ending) {
      return;
    }

    this.unmountCurrentActivity();
    this.ending = true;
    this.clearScreenEffects();
    this.root.replaceChildren();
    this.root.style.opacity = '';
    this.root.style.transition = '';

    const screen = document.createElement('section');
    const currentLang: Lang = this.speech.getLanguage();
    screen.className = 'ending-screen';
    screen.setAttribute('aria-labelledby', 'ending-title');

    const background = document.createElement('img');
    background.className = 'ending-background';
    background.src = bgRoad;
    background.alt = '';
    background.draggable = false;

    const scene = document.createElement('div');
    scene.className = 'ending-scene';
    scene.setAttribute('aria-hidden', 'true');

    const garage = document.createElement('img');
    garage.className = 'ending-garage';
    garage.src = garageBlue;
    garage.alt = '';
    garage.draggable = false;

    const returningCars = [carRed, carGreen, carBlue].map((source, index) => {
      const car = document.createElement('img');
      car.className = `ending-returning-car ending-returning-car-${index + 1}`;
      car.src = source;
      car.alt = '';
      car.draggable = false;
      return car;
    });

    const restingCar = document.createElement('div');
    restingCar.className = 'ending-resting';
    restingCar.setAttribute('aria-hidden', 'true');

    const restingImage = document.createElement('img');
    restingImage.src = garageBlue;
    restingImage.alt = '';
    restingImage.draggable = false;

    const sleepingFace = document.createElement('span');
    sleepingFace.textContent = '😴';
    restingCar.append(restingImage, sleepingFace);
    scene.append(garage, ...returningCars, restingCar);
    screen.append(background, scene);

    const endingTitle = document.createElement('h1');
    endingTitle.setAttribute('aria-live', 'polite');
    endingTitle.id = 'ending-title';
    setPrompt(endingTitle, 'endingMessage', currentLang);
    screen.append(endingTitle);

    const playAgainButton = document.createElement('button');
    playAgainButton.type = 'button';
    playAgainButton.className = 'ending-play-again';
    setPrompt(playAgainButton, 'playAgain', currentLang);
    // 終了画面からの再開は保護者ゲート(3秒長押し)必須とし、直接showMenuしない。
    // タイマー再設定は onEndingResume 側(main.tsのendSession.configure)が担う。
    this.clearEndingGate();
    this.endingGateCleanup = installParentalGate(playAgainButton, () => {
      this.sfx.play('pop');
      if (this.onEndingResume) {
        this.onEndingResume();
      } else {
        this.showMenu();
      }
    });
    screen.append(playAgainButton);

    this.root.append(screen);
    playSceneTransition(screen, 'enter');
    this.speech.speak('wellDone');
    this.sfx.play('applause');
  };

  private openActivity(activity: Activity): void {
    const currentLang: Lang = this.speech.getLanguage();
    this.unmountCurrentActivity();
    this.ending = false;
    this.clearScreenEffects();
    this.root.replaceChildren();

    const scene = createSceneStage('activity-scene');
    const screen = scene.root;
    const stage = scene.stage;
    this.root.append(screen);
    this.activityEffectsCleanup = attachParallax(screen, {
      maxTilt: 0.65,
      strength: 7,
    });
    playSceneTransition(stage, 'enter');

    const homeButton = document.createElement('button');
    homeButton.type = 'button';
    homeButton.className = 'home-button';
    homeButton.setAttribute('aria-label', getI18nText('backToMenu', currentLang));

    onTap(homeButton, () => {
      this.sfx.play('pop');
      this.showMenu();
    });

    screen.append(homeButton);

    stage.classList.add('activity-stage');

    this.currentActivity = activity;
    try {
      activity.mount({
        root: stage,
        speech: this.speech,
        sfx: this.sfx,
        settings: this.getSettings(),
        exitToMenu: () => {
          this.showMenu();
        },
        notifyTaskComplete: () => {
          this.onTaskComplete();
        },
      });
    } catch (error) {
      this.unmountCurrentActivity();
      console.error('[KurumaLand] Activity mount failed:', error);
      const fallbackMessage = document.createElement('p');
      fallbackMessage.className = 'activity-fallback';
      fallbackMessage.setAttribute('role', 'alert');
      fallbackMessage.textContent = getI18nText('backToMenu', currentLang);
      stage.append(fallbackMessage);
      this.fallbackTimerId = window.setTimeout(() => {
        this.fallbackTimerId = null;
        this.showMenu();
      }, 2_000);
    }
  }

  private clearEndingGate(): void {
    this.endingGateCleanup?.();
    this.endingGateCleanup = null;
  }

  private clearScreenEffects(): void {
    this.menuEffectsCleanup?.();
    this.menuEffectsCleanup = null;
    this.activityEffectsCleanup?.();
    this.activityEffectsCleanup = null;
  }

  private unmountCurrentActivity(): void {
    if (this.fallbackTimerId !== null) {
      window.clearTimeout(this.fallbackTimerId);
      this.fallbackTimerId = null;
    }
    if (this.currentActivity) {
      try {
        this.currentActivity.unmount();
      } catch {
        // Safe cleanup ignore
      }
      this.currentActivity = null;
    }
  }
}
