import { installParking } from '../core/parking';
import bgGarage from '../assets/bg_garage.webp';
import carBlue from '../assets/car_blue.svg';
import carBlueBig from '../assets/car_blue_big.svg';
import carGreen from '../assets/car_green.svg';
import carGreenBig from '../assets/car_green_big.svg';
import carRed from '../assets/car_red.svg';
import carRedBig from '../assets/car_red_big.svg';
import carYellow from '../assets/car_yellow.svg';
import carYellowBig from '../assets/car_yellow_big.svg';
import menuIcon from '../assets/menu_big-small.svg';
import parkingBig from '../assets/parking_big.svg';
import parkingSmall from '../assets/parking_small.svg';
import type { Activity, ActivityContext } from '../core/activity';
import { setPrompt, bindLanguage } from '../core/i18n';
import { ParticleSystem } from '../core/particles';
import { VOCAB } from '../core/vocab';

type SizeName = 'big' | 'middle' | 'small';

interface VehicleSet {
  big: string;
  middle: string;
  small: string;
}

const VEHICLE_SETS: readonly VehicleSet[] = [
  { big: carRedBig, middle: carRed, small: carRed },
  { big: carBlueBig, middle: carBlue, small: carBlue },
  { big: carYellowBig, middle: carYellow, small: carYellow },
  { big: carGreenBig, middle: carGreen, small: carGreen },
];

const STYLES = `
  .big-small-activity {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: minmax(0, 1.1fr) minmax(0, 0.9fr);
    gap: clamp(10px, 2vh, 22px);
    overflow: hidden;
    padding:
      max(92px, calc(env(safe-area-inset-top) + 80px))
      max(28px, calc(env(safe-area-inset-right) + 20px))
      max(20px, calc(env(safe-area-inset-bottom) + 16px))
      max(28px, calc(env(safe-area-inset-left) + 20px));
    background: #dff4ff url("${bgGarage}") center / cover no-repeat;
    touch-action: none;
  }

  /* Cognitive Status Banner */
  .big-small-activity__banner {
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
    font-size: clamp(15px, 2.2vw, 22px);
    font-weight: 800;
    color: #15334a;
    pointer-events: none;
    white-space: nowrap;
  }

  .big-small-activity__row {
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    gap: clamp(18px, 4vw, 64px);
    min-height: 0;
  }

  /* Parking Spaces (Big, Middle, Small) */
  .big-small-activity__parking {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    position: relative;
    transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1), filter 220ms ease;
  }

  .big-small-activity__parking.is-target {
    transform: scale(1.12);
    filter: drop-shadow(0 0 24px rgba(76, 175, 80, 0.95)) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.25));
  }

  .big-small-activity__parking[data-size='big'] {
    width: clamp(210px, 28vw, 360px);
    height: clamp(140px, 23vh, 220px);
  }

  .big-small-activity__parking[data-size='middle'] {
    width: clamp(150px, 20vw, 260px);
    height: clamp(105px, 17vh, 160px);
  }

  .big-small-activity__parking[data-size='small'] {
    width: clamp(110px, 15vw, 190px);
    height: clamp(80px, 13vh, 120px);
  }

  .big-small-activity__parking img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 6px 12px rgb(21 51 74 / 16%));
  }

  .big-small-activity__parking .size-outline,
  .big-small-activity__parking img.parked-toy {
    position: absolute;
    width: 91%;
    height: 92%;
    left: 4.5%;
    top: 4%;
    z-index: 1;
  }
  .big-small-activity__parking .size-outline {
    opacity: .32;
    filter: brightness(.4) saturate(.4);
  }
  .big-small-activity__parking.is-parked .size-outline { visibility: hidden; }
  .big-small-activity__parking:is(.is-target, .is-open) .size-outline { opacity: .7; }
  .big-small-activity__row > * { max-height: 100%; }
  .big-small-activity__row { gap: min(2vw,20px); }
  @media (max-height: 510px) {
    .big-small-activity__row [data-size='big'] { width: min(27vw, 49vh); }
    .big-small-activity__row [data-size='middle'] { width: min(21vw, 37vh); }
    .big-small-activity__row [data-size='small'] { width: min(16vw, 26vh); }
  }

  /* Cars (Big, Middle, Small) */
  .big-small-activity__car {
    z-index: 2;
    flex: 0 0 auto;
    min-width: 80px;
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

  .big-small-activity__car[data-size='big'] {
    width: clamp(200px, 26vw, 340px);
    height: clamp(135px, 22vh, 210px);
  }

  .big-small-activity__car[data-size='middle'] {
    width: clamp(140px, 19vw, 240px);
    height: clamp(100px, 16vh, 150px);
  }

  .big-small-activity__car[data-size='small'] {
    width: clamp(100px, 14vw, 175px);
    height: clamp(75px, 12vh, 115px);
  }

  .big-small-activity__car img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 14px rgb(21 51 74 / 22%));
  }

  .big-small-activity__car.is-dragging {
    z-index: 8;
    cursor: grabbing;
    filter: drop-shadow(0 18px 22px rgb(21 51 74 / 35%));
    transform: scale(1.14);
  }

  .big-small-activity__car.is-parked {
    pointer-events: none;
  }
`;

class BigSmallActivity implements Activity {
  readonly id = 'big-small';
  readonly menuIcon = menuIcon;

  private context: ActivityContext | null = null;
  private resetTimer: number | null = null;
  private root: HTMLElement | null = null;
  private board: HTMLElement | null = null;
  private banner: HTMLDivElement | null = null;
  private listeners: AbortController | null = null;
  private readonly parkingSpaces = new Map<SizeName, HTMLElement>();
  private readonly cars = new Map<SizeName, HTMLButtonElement>();
  private particles: ParticleSystem | null = null;
  private roundFinishing = false;
  private setIndex = 0;
  private useThreeSizes = false;

  mount(context: ActivityContext): void {
    this.unmount();
    this.context = context;
    this.root = context.root;
    this.listeners = new AbortController();
    this.setIndex = 0;
    this.useThreeSizes = false;

    const style = document.createElement('style');
    style.textContent = STYLES;

    const board = document.createElement('div');
    board.className = 'big-small-activity';

    const currentLang = context.speech.getLanguage();
    const banner = document.createElement('div');
    banner.className = 'big-small-activity__banner';
    setPrompt(banner, 'bigSmallHint', currentLang);
    this.banner = banner;

    board.append(banner);
    context.root.replaceChildren(style, board);

    this.board = board;
    this.particles = new ParticleSystem(context.root);

    installParking(board, this.listeners.signal, this.cars, this.parkingSpaces, size => {
      context.sfx.play(size === 'big' ? 'engine' : size === 'middle' ? 'pop' : 'bubble');
      context.speech.speak(size === 'big' ? 'bigCar' : size === 'middle' ? 'middleCar' : 'smallCar');
      const key = size === 'big' ? 'bigCarGuide' : size === 'middle' ? 'middleCarGuide' : 'smallCarGuide';
      setPrompt(banner, key, context.speech.getLanguage());
    }, (_, space) => {
      context.sfx.play('chime');
      context.speech.speak('perfect');
      setPrompt(banner, 'bigSmallFit', context.speech.getLanguage());
      const rect = space.getBoundingClientRect();
      this.particles?.emitStars(rect.left + rect.width / 2, rect.top + rect.height * .3, 6);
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
    this.parkingSpaces.clear();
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
    this.parkingSpaces.clear();
    this.cars.clear();
    this.roundFinishing = false;

    const existingBanner = this.banner;
    this.board.replaceChildren();
    const currentLang = this.context.speech.getLanguage();

    if (existingBanner) {
      setPrompt(existingBanner, 'bigSmallHint', currentLang);
      this.board.append(existingBanner);
    }

    const set = VEHICLE_SETS[this.setIndex % VEHICLE_SETS.length]!;

    const sizes: SizeName[] = this.useThreeSizes
      ? ['big', 'middle', 'small']
      : ['big', 'small'];

    const shuffledParkingSizes = [...sizes].sort(() => Math.random() - 0.5);
    const shuffledCarSizes = [...sizes].sort(() => Math.random() - 0.5);

    // 駐車枠行（上）
    const parkingRow = document.createElement('div');
    parkingRow.className = 'big-small-activity__row';

    shuffledParkingSizes.forEach((size) => {
      const space = document.createElement('div');
      space.className = 'big-small-activity__parking';
      space.dataset.size = size;

      const img = document.createElement('img');
      img.src = size === 'big' ? parkingBig : parkingSmall;
      img.alt = '';

      const silhouette = document.createElement('img');
      silhouette.className = 'size-outline';
      silhouette.src = size === 'big' ? set.big : size === 'middle' ? set.middle : set.small;
      silhouette.alt = '';
      bindLanguage(space, currentLang, lang => space.setAttribute('aria-label', VOCAB[size][lang]));
      space.append(img, silhouette);
      parkingRow.append(space);
      this.parkingSpaces.set(size, space);
    });

    // 車両行（下）
    const carRow = document.createElement('div');
    carRow.className = 'big-small-activity__row';

    shuffledCarSizes.forEach((size) => {
      const carBtn = document.createElement('button');
      carBtn.type = 'button';
      carBtn.className = 'big-small-activity__car';
      carBtn.dataset.size = size;
      bindLanguage(carBtn, currentLang, lang => carBtn.setAttribute('aria-label', VOCAB[size][lang]));
      carBtn.dataset.parked = 'false';

      const carImg = document.createElement('img');
      carImg.src = size === 'big' ? set.big : size === 'middle' ? set.middle : set.small;
      carImg.alt = '';
      carBtn.append(carImg);

      carRow.append(carBtn);
      this.cars.set(size, carBtn);
    });

    this.board.append(parkingRow, carRow);
  }

  private finishRound(): void {
    if (!this.context || !this.board || this.roundFinishing) return;
    this.roundFinishing = true;

    this.context.notifyTaskComplete();
    this.particles?.emitCelebration(this.board.clientWidth / 2, this.board.clientHeight * .42);
    if (this.banner) setPrompt(this.banner, 'bigSmallAllParked', this.context.speech.getLanguage());

    this.resetTimer = window.setTimeout(() => {
      this.resetTimer = null;
      if (!this.context) return;
      this.setIndex++;
      this.useThreeSizes = !this.useThreeSizes; // 2段階と3段階をローテーション
      this.startRound();
    }, 1700);
  }
}

export function createBigSmallActivity(): Activity {
  return new BigSmallActivity();
}
export const bigSmallActivity: Activity = new BigSmallActivity();
