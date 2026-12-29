import { installParking } from '../core/parking';
import bgGarage from '../assets/bg_garage.webp';
import carBlue from '../assets/car_blue.svg';
import carGreen from '../assets/car_green.svg';
import carRed from '../assets/car_red.svg';
import carYellow from '../assets/car_yellow.svg';
import garageBlue from '../assets/garage_blue.svg';
import garageGreen from '../assets/garage_green.svg';
import garageRed from '../assets/garage_red.svg';
import garageYellow from '../assets/garage_yellow.svg';
import menuIcon from '../assets/menu_color-garage.svg';
import type { Activity, ActivityContext } from '../core/activity';
import { setPrompt, bindLanguage } from '../core/i18n';
import { ParticleSystem } from '../core/particles';
import { VOCAB, type VocabKey } from '../core/vocab';

type ColorName = 'red' | 'blue' | 'yellow' | 'green';

interface ColorItem {
  color: ColorName;
  nameJa: string;
  car: string;
  garage: string;
  carVocab: VocabKey;
  garageVocab: VocabKey;
  themeColor: string;
}

const COLOR_ITEMS: readonly ColorItem[] = [
  { color: 'red', nameJa: 'あか', car: carRed, garage: garageRed, carVocab: 'redCar', garageVocab: 'redGarage', themeColor: '#ff5252' },
  { color: 'blue', nameJa: 'あお', car: carBlue, garage: garageBlue, carVocab: 'blueCar', garageVocab: 'blueGarage', themeColor: '#448aff' },
  { color: 'yellow', nameJa: 'きいろ', car: carYellow, garage: garageYellow, carVocab: 'yellowCar', garageVocab: 'yellowGarage', themeColor: '#ffd740' },
  { color: 'green', nameJa: 'みどり', car: carGreen, garage: garageGreen, carVocab: 'greenCar', garageVocab: 'greenGarage', themeColor: '#69f0ae' },
];

const STYLES = `
  .color-garage-activity {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
    gap: clamp(14px, 2.5vh, 28px);
    overflow: hidden;
    padding:
      max(92px, calc(env(safe-area-inset-top) + 80px))
      max(28px, calc(env(safe-area-inset-right) + 22px))
      max(22px, calc(env(safe-area-inset-bottom) + 18px))
      max(28px, calc(env(safe-area-inset-left) + 22px));
    background: #dff4ff url("${bgGarage}") center / cover no-repeat;
    touch-action: none;
  }

  /* Cognitive Banner */
  .color-garage-activity__banner {
    position: absolute;
    top: max(16px, env(safe-area-inset-top));
    left: 50%;
    transform: translateX(-50%);
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 26px;
    border: 4px solid #ffffff;
    border-radius: 30px;
    background: rgb(255 255 255 / 94%);
    box-shadow: 0 8px 20px rgb(21 51 74 / 16%);
    font-size: clamp(16px, 2.2vw, 22px);
    font-weight: 800;
    color: #15334a;
    pointer-events: none;
  }

  .color-garage-activity__row {
    display: grid;
    grid-template-columns: repeat(var(--item-count), minmax(104px, 1fr));
    align-items: center;
    justify-items: center;
    gap: clamp(14px, 3.5vw, 48px);
    min-height: 0;
  }

  .color-garage-activity__row:last-child {
    background: #5c7482;
    border-block: 6px solid #fffcde;
    box-shadow: inset 0 4px #415969;
    border-radius: 50px;
    position: relative;
    height: min(100%, 30vh);
    align-self: center;
  }
  .color-garage-activity__row:last-child::before {
    content: "";
    position: absolute;
    width: 100%;
    border-top: 7px dashed #fff3c4;
  }
  /* Garage Container & Animated Shutter */
  .color-garage-activity__garage {
    display: grid;
    position: relative;
    width: min(100%, 36vh, 310px);
    min-width: 90px;
    aspect-ratio: 10/9;
    place-items: center;
    transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 220ms ease;
  }

  .color-garage-activity__garage.is-target {
    transform: scale(1.12);
    filter: drop-shadow(0 0 24px rgba(255, 215, 0, 0.95)) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
  }

  .color-garage-activity__garage img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 14px rgb(21 51 74 / 18%));
  }

  /* Shutter visual overlay on the garage */
  .garage-shutter {
    position: absolute;
    bottom: 11%;
    left: 16%;
    width: 68%;
    height: 54%;
    border-radius: 8px 8px 0 0;
    background: repeating-linear-gradient(180deg, #b0bec5 0 8px, #78909c 8px 16px);
    border: 2px solid #546e7a;
    box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.3);
    transform-origin: top center;
    transition: transform 350ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 200ms ease;
    pointer-events: none;
    z-index: 1;
  }

  .color-garage-activity__garage:is(.is-target,.is-open) .garage-shutter {
    transform: scaleY(0.08);
    opacity: 0.7;
  }

  .color-garage-activity__garage.is-parked .garage-shutter {
    transform: scaleY(.14);
    opacity: 1;
    border-color: #37474f;
  }

  /* Garage Roof Glow Light */
  .garage-light {
    position: absolute;
    top: 17.5%;
    left: 50%;
    width: 11%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #ffffff;
    opacity: 0.3;
    transform: translateX(-50%);
    transition: opacity 250ms ease, box-shadow 250ms ease;
    pointer-events: none;
  }

  .color-garage-activity__garage.is-parked .garage-light {
    opacity: 1;
    background: #ffd700;
    box-shadow: 0 0 20px #ffd700, 0 0 35px #ffb300;
  }

  /* Car Button */
  .color-garage-activity__car {
    z-index: 2;
    width: min(95%, 34vh, 260px);
    min-width: 104px;
    height: min(22vh, 165px);
    min-height: 80px;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: grab;
    touch-action: none;
    transform-origin: center;
    will-change: transform;
    transition: filter 180ms ease;
  }

  .color-garage-activity__car img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 12px rgb(21 51 74 / 22%));
  }

  .color-garage-activity__car.is-dragging {
    z-index: 8;
    cursor: grabbing;
    filter: drop-shadow(0 18px 22px rgb(21 51 74 / 35%));
    transform: scale(1.15);
  }

  .color-garage-activity__garage img.parked-toy {
    position: absolute;
    width: 68%;
    height: 52%;
    bottom: 9%;
    left: 16%;
    z-index: 2;
  }
`;

function shuffle<T>(values: readonly T[]): T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = shuffled[index]!;
    const swap = shuffled[swapIndex]!;
    shuffled[index] = swap;
    shuffled[swapIndex] = current;
  }
  return shuffled;
}

class ColorGarageActivity implements Activity {
  readonly id = 'color-garage';
  readonly menuIcon = menuIcon;

  private context: ActivityContext | null = null;
  private resetTimer: number | null = null;
  private root: HTMLElement | null = null;
  private board: HTMLElement | null = null;
  private banner: HTMLDivElement | null = null;
  private listeners: AbortController | null = null;
  private readonly garages = new Map<ColorName, HTMLElement>();
  private readonly cars = new Map<ColorName, HTMLButtonElement>();
  private particles: ParticleSystem | null = null;
  private colorCount = 2;
  private roundFinishing = false;

  mount(context: ActivityContext): void {
    this.unmount();
    this.context = context;
    this.root = context.root;
    this.listeners = new AbortController();
    this.colorCount = 2;
    this.roundFinishing = false;

    const style = document.createElement('style');
    style.textContent = STYLES;

    const board = document.createElement('div');
    board.className = 'color-garage-activity';

    const currentLang = context.speech.getLanguage();
    const banner = document.createElement('div');
    banner.className = 'color-garage-activity__banner';
    setPrompt(banner, 'garageHint', currentLang);
    this.banner = banner;

    board.append(banner);
    context.root.replaceChildren(style, board);

    this.board = board;
    this.particles = new ParticleSystem(context.root);

    installParking(board, this.listeners.signal, this.cars, this.garages, color => {
      const item = COLOR_ITEMS.find(c => c.color === color)!;
      context.sfx.play('pop');
      context.speech.speak(item.carVocab);
      setPrompt(banner, 'garageHint', context.speech.getLanguage());
    }, (color, garage) => {
      const item = COLOR_ITEMS.find(c => c.color === color)!;
      context.sfx.play('chime');
      context.speech.speak(item.garageVocab);
      setPrompt(banner, 'garageMatch', context.speech.getLanguage());
      const rect = garage.getBoundingClientRect();
      this.particles?.emitStars(rect.left + rect.width / 2, rect.top + rect.height * .3, 5, [item.themeColor, '#fff']);
    }, () => this.finishRound());

    this.startRound();
  }

  unmount(): void {
    if (this.resetTimer !== null) window.clearTimeout(this.resetTimer);
    this.resetTimer = null;
    this.listeners?.abort();
    this.listeners = null;
    this.particles?.destroy();
    this.particles = null;
    this.garages.clear();
    this.cars.clear();
    this.root?.replaceChildren();
    this.banner = null;
    this.board = null;
    this.root = null;
    this.context = null;
    this.roundFinishing = false;
  }

  private startRound(): void {
    if (!this.board || !this.context) return;
    this.garages.clear();
    this.cars.clear();
    this.roundFinishing = false;

    // バナーを残して子要素をリセット
    const existingBanner = this.banner;
    this.board.replaceChildren();
    const currentLang = this.context.speech.getLanguage();
    if (existingBanner) {
      setPrompt(existingBanner, 'garageHint', currentLang);
      this.board.append(existingBanner);
    }

    const selectedItems = this.colorCount === 2 ? COLOR_ITEMS.slice(0, 2) : shuffle(COLOR_ITEMS).slice(0, this.colorCount);
    const shuffledCars = shuffle(selectedItems);
    const shuffledGarages = shuffle(selectedItems);
    if (shuffledGarages.every((item, index) => item === shuffledCars[index])) shuffledGarages.reverse();

    this.board.style.setProperty('--item-count', String(this.colorCount));

    // 車庫行（上）
    const garageRow = document.createElement('div');
    garageRow.className = 'color-garage-activity__row';
    shuffledGarages.forEach((item) => {
      const garageEl = document.createElement('div');
      garageEl.className = 'color-garage-activity__garage';
      garageEl.dataset.color = item.color;
      bindLanguage(garageEl, currentLang, lang => garageEl.setAttribute('aria-label', VOCAB[item.garageVocab][lang]));
      garageEl.dataset.parked = 'false';

      const img = document.createElement('img');
      img.src = item.garage;
      img.alt = '';

      const shutter = document.createElement('div');
      shutter.className = 'garage-shutter';

      const light = document.createElement('div');
      light.className = 'garage-light';

      garageEl.append(img, shutter, light);
      garageRow.append(garageEl);
      this.garages.set(item.color, garageEl);
    });

    // 車行（下）
    const carRow = document.createElement('div');
    carRow.className = 'color-garage-activity__row';
    shuffledCars.forEach((item) => {
      const carBtn = document.createElement('button');
      carBtn.type = 'button';
      carBtn.className = 'color-garage-activity__car';
      carBtn.dataset.color = item.color;
      bindLanguage(carBtn, currentLang, lang => carBtn.setAttribute('aria-label', VOCAB[item.carVocab][lang]));
      carBtn.dataset.parked = 'false';

      const img = document.createElement('img');
      img.src = item.car;
      img.alt = '';
      carBtn.append(img);
      carRow.append(carBtn);
      this.cars.set(item.color, carBtn);
    });

    this.board.append(garageRow, carRow);
  }

  private finishRound(): void {
    if (!this.context || !this.board || this.roundFinishing) return;
    this.roundFinishing = true;

    this.context.notifyTaskComplete();
    this.particles?.emitCelebration(this.board.clientWidth / 2, this.board.clientHeight * .42);
    if (this.banner) setPrompt(this.banner, 'garageAllParked', this.context.speech.getLanguage());

    this.resetTimer = window.setTimeout(() => {
      this.resetTimer = null;
      if (!this.context) return;
      this.colorCount = this.colorCount === 2 ? 3 : this.colorCount === 3 ? 4 : 2;
      this.startRound();
    }, 1700);
  }
}

export function createColorGarageActivity(): Activity {
  return new ColorGarageActivity();
}
export const colorGarageActivity: Activity = new ColorGarageActivity();
