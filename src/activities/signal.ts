import bgRoad from '../assets/village.svg';
import carBlue from '../assets/car_blue.svg';
import carGreen from '../assets/car_green.svg';
import carRed from '../assets/car_red.svg';
import carYellow from '../assets/car_yellow.svg';
import menuIcon from '../assets/menu_signal.svg';
import signalImage from '../assets/signal.svg';
import type { Activity, ActivityContext } from '../core/activity';
import { bindLanguage, getI18nText } from '../core/i18n';
import { ParticleSystem } from '../core/particles';
import { VOCAB, type VocabKey } from '../core/vocab';

interface CarInfo {
  image: string;
  nameJa: string;
  vocab: VocabKey;
}

const CARS: readonly CarInfo[] = [
  { image: carRed, nameJa: 'しょうぼうしゃ', vocab: 'fireTruck' },
  { image: carBlue, nameJa: 'パトカー', vocab: 'policeCar' },
  { image: carYellow, nameJa: 'ダンプカー', vocab: 'dumpTruck' },
  { image: carGreen, nameJa: 'トラック', vocab: 'cargoTruck' },
];

const STYLES = `
  .signal-activity {
    position: absolute;
    inset: 0;
    overflow: hidden;
    background: #dff4ff url("${bgRoad}") center / 100% 100% no-repeat;
    touch-action: none;
  }

  .signal-activity__banner {
    position: absolute;
    max-width: 1px;
    max-height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .motor-pool {
    position: absolute;
    left: 50%;
    top: max(10px, env(safe-area-inset-top));
    transform: translateX(-50%);
    display: flex;
    gap: min(1.5vw, 18px);
  }
  .motor-pool button {
    border-radius: 30%;
    border: 4px solid white;
    background: #ffffffb0;
    box-shadow: 0 5px #468aa83b;
    width: clamp(80px, 11vw, 130px);
    height: clamp(80px, 12vh, 108px);
    padding: 3px;
    cursor: pointer;
  }
  @media (max-height: 420px) {
    .signal-activity .signal-activity__signal { right: 9%; }
  }
  .motor-pool button[aria-pressed=true] {
    background: #fff5c9;
    border-color: #ffb834;
  }
  .motor-pool img { width: 100%; height: 100%; object-fit: contain; }
  .signal-activity:has(.is-driving) .motor-pool { visibility: hidden; }
  .signal-activity__signal,
  .signal-activity__car {
    position: absolute;
    z-index: 2;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    touch-action: none;
  }

  /* Traffic Light */
  .signal-activity__signal {
    bottom: 31%;
    right: 12%;
    width: max(80px, min(20vh, 15vw));
    aspect-ratio: 10/23;
    transition: transform 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .signal-activity__signal:active {
    transform: scale(0.94);
  }

  .signal-activity__signal img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 10px 16px rgb(21 51 74 / 20%));
  }

  .signal-activity__lamp {
    position: absolute;
    left: 50%;
    width: 39%;
    aspect-ratio: 1;
    border-radius: 50%;
    opacity: 0.15;
    transform: translateX(-50%);
    transition: opacity 200ms ease, box-shadow 200ms ease, transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .signal-activity__lamp--red {
    top: 7.6%;
    background: #ff3b30;
  }

  .signal-activity__lamp--yellow {
    top: 30.2%;
    background: #ffcc00;
  }

  .signal-activity__lamp--green {
    top: 52.8%;
    background: #30d158;
  }

  .signal-activity__signal.is-red .signal-activity__lamp--red {
    opacity: 1;
    box-shadow: 0 0 36px #ff3b30, 0 0 70px rgb(255 59 48 / 80%);
    transform: translateX(-50%) scale(1.12);
  }

  .signal-activity__signal.is-yellow .signal-activity__lamp--yellow {
    opacity: 1;
    box-shadow: 0 0 36px #ffcc00, 0 0 70px rgb(255 204 0 / 80%);
    transform: translateX(-50%) scale(1.12);
  }

  .signal-activity__signal.is-green .signal-activity__lamp--green {
    opacity: 1;
    box-shadow: 0 0 42px #30d158, 0 0 85px rgb(48 209 88 / 85%);
    transform: translateX(-50%) scale(1.18);
  }

  .signal-activity__signal.is-red::after {
    content: "";
    position: absolute;
    inset: 1% 4% 23%;
    border: 5px solid #fff;
    border-radius: 7vh;
    animation: touch-light 1.5s ease-out 3;
    opacity: 0;
  }
  @keyframes touch-light {
    0% { opacity: .95; scale: 1; }
    90% { opacity: 0; scale: 1.18; }
  }
  .signal-activity__car.car-jumping::after {
    content: "";
    position: absolute;
    top: 33%;
    right: -52%;
    width: 63%;
    height: 46%;
    background: linear-gradient(90deg,#fff9bd,#fff9bd00);
    clip-path: polygon(0 45%, 100% 0, 100% 100%, 0 55%);
    animation: beam 650ms both;
  }
  @keyframes beam { 100% { opacity: 0; } }
  /* Main Vehicle */
  .signal-activity__car {
    bottom: 12.5%;
    left: 9%;
    width: min(39vw, 56vh);
    aspect-ratio: 200 / 135;
    transform-origin: 50% 85%;
    transition: transform 180ms ease;
  }

  .signal-activity__car img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 12px 14px rgb(21 51 74 / 22%));
  }

  .signal-activity__car.is-driving {
    pointer-events: none;
  }
`;

type SignalState = 'red' | 'yellow' | 'green';

class SignalActivity implements Activity {
  readonly id = 'signal';
  readonly menuIcon = menuIcon;

  private context: ActivityContext | null = null;
  private root: HTMLElement | null = null;
  private banner: HTMLDivElement | null = null;
  private signalButton: HTMLButtonElement | null = null;
  private carButton: HTMLButtonElement | null = null;
  private carImage: HTMLImageElement | null = null;
  private listeners: AbortController | null = null;
  private driveAnimation: Animation | null = null;
  private entranceAnimation: Animation | null = null;
  private particles: ParticleSystem | null = null;
  private isDriving = false;
  private state: SignalState = 'red';
  private smokeIntervalId: number | null = null;
  private entranceTimerId: number | null = null;
  private carIndex = 0;
  private yellowTimer: number | null = null;
  private choices: HTMLButtonElement[] = [];

  private choose(index: number): void {
    if (!this.carImage || !this.context) return;
    this.carIndex = index;
    const car = CARS[index]!;
    this.carImage.src = car.image;
    this.carButton?.setAttribute('aria-label', VOCAB[car.vocab][this.context.speech.getLanguage()]);
    this.choices.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  private launch(): void {
    if (this.yellowTimer !== null) window.clearTimeout(this.yellowTimer);
    this.yellowTimer = null;
    if (!this.context || this.isDriving || this.state !== 'yellow') return;
    this.setSignalState('green');
    this.startCar();
  }

  private readonly handleSignalPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    if (!this.context || this.isDriving) return;

    if (this.state !== 'red') return;
    this.setSignalState('yellow');
    this.yellowTimer = window.setTimeout(() => this.launch(), 350);
  };

  private readonly handleCarPointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    if (!this.context || !this.carButton || this.isDriving) return;

    const currentCar = CARS[this.carIndex % CARS.length]!;
    this.context.sfx.play('horn');
    this.context.speech.speak(currentCar.vocab);

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) this.signalButton?.animate([{ scale: '1' }, { scale: '1.09' }, { scale: '1' }], 460);
    this.carButton.classList.remove('car-jumping');
    void this.carButton.offsetWidth;
    this.carButton.classList.add('car-jumping');

    const rect = this.carButton.getBoundingClientRect();
    this.particles?.emitMusicNotes(rect.left + rect.width * 0.5, rect.top + rect.height * 0.2, 3);
  };

  mount(context: ActivityContext): void {
    this.unmount();
    this.context = context;
    this.root = context.root;
    this.listeners = new AbortController();
    this.carIndex = 0;
    this.state = 'red';
    this.isDriving = false;

    const style = document.createElement('style');
    style.textContent = STYLES;

    const stage = document.createElement('div');
    stage.className = 'signal-activity';

    const currentLang = context.speech.getLanguage();

    // Status Guidance Banner
    const banner = document.createElement('div');
    banner.className = 'signal-activity__banner is-red';
    banner.setAttribute('role', 'status');
    banner.textContent = getI18nText('signalHintStop', currentLang);
    this.banner = banner;

    // Traffic Light Button
    const signalButton = document.createElement('button');
    signalButton.type = 'button';
    signalButton.className = 'signal-activity__signal is-red';
    signalButton.setAttribute('aria-label', getI18nText('signalHintStop', currentLang));

    const signal = document.createElement('img');
    signal.src = signalImage;
    signal.alt = '';
    signal.draggable = false;

    const redLamp = document.createElement('span');
    redLamp.className = 'signal-activity__lamp signal-activity__lamp--red';
    const yellowLamp = document.createElement('span');
    yellowLamp.className = 'signal-activity__lamp signal-activity__lamp--yellow';
    const greenLamp = document.createElement('span');
    greenLamp.className = 'signal-activity__lamp signal-activity__lamp--green';
    signalButton.append(signal, redLamp, yellowLamp, greenLamp);

    // Car Button
    const carButton = document.createElement('button');
    carButton.type = 'button';
    carButton.className = 'signal-activity__car is-waiting';

    const car = document.createElement('img');
    car.src = CARS[0]!.image;
    car.alt = '';
    car.draggable = false;
    carButton.append(car);

    const pool = document.createElement('div');
    pool.className = 'motor-pool';
    this.choices = CARS.map((item, index) => {
      const choice = document.createElement('button');
      choice.type = 'button';
      const toy = document.createElement('img');
      toy.alt = VOCAB[item.vocab][currentLang];
      toy.src = item.image;
      choice.append(toy);
      choice.addEventListener('click', () => {
        if (this.state !== 'red' || this.isDriving) return;
        this.choose(index);
        context.speech.speak(item.vocab);
        this.carImage?.animate([{ scale: '.86' }, { scale: '1' }], 240);
      });
      pool.append(choice);
      return choice;
    });
    stage.append(banner, pool, signalButton, carButton);
    context.root.replaceChildren(style, stage);

    this.particles = new ParticleSystem(stage);
    this.signalButton = signalButton;
    this.carButton = carButton;
    this.carImage = car;
    this.choose(0);
    bindLanguage(stage, currentLang, lang => {
      this.choices.forEach((choice, i) => {
        choice.setAttribute('aria-label', VOCAB[CARS[i]!.vocab][lang]);
      });
      carButton.setAttribute('aria-label', VOCAB[CARS[this.carIndex]!.vocab][lang]);
      this.updateSignalLabel();
    });

    signalButton.addEventListener('pointerdown', this.handleSignalPointerDown, {
      signal: this.listeners.signal,
    });
    carButton.addEventListener('pointerdown', this.handleCarPointerDown, {
      signal: this.listeners.signal,
    });

    // 初期発話
    context.speech.speak('stop');
  }

  unmount(): void {
    this.choices = [];
    if (this.yellowTimer !== null) window.clearTimeout(this.yellowTimer);
    this.yellowTimer = null;
    if (this.smokeIntervalId !== null) window.clearInterval(this.smokeIntervalId);
    if (this.entranceTimerId !== null) window.clearTimeout(this.entranceTimerId);
    this.smokeIntervalId = null;
    this.entranceTimerId = null;
    this.listeners?.abort();
    this.listeners = null;

    this.driveAnimation?.cancel();
    this.entranceAnimation?.cancel();
    this.driveAnimation = null;
    this.entranceAnimation = null;

    this.particles?.destroy();
    this.particles = null;

    this.root?.replaceChildren();
    this.banner = null;
    this.signalButton = null;
    this.carButton = null;
    this.carImage = null;
    this.root = null;
    this.context = null;
    this.isDriving = false;
  }

  private setSignalState(newState: SignalState): void {
    if (!this.signalButton || !this.context) return;
    this.state = newState;
    this.signalButton.className = `signal-activity__signal is-${newState}`;

    this.context.sfx.play('tick');
    this.updateSignalLabel();
    if (newState === 'green') this.context.speech.speak('go');
  }

  private updateSignalLabel(): void {
    if (!this.context || !this.signalButton || !this.banner) return;
    const key = this.state === 'red' ? 'signalHintStop' : this.state === 'yellow' ? 'signalHintCaution' : 'signalHintGo';
    const message = getI18nText(key, this.context.speech.getLanguage());
    this.banner.className = `signal-activity__banner is-${this.state}`;
    this.banner.textContent = message;
    this.signalButton.setAttribute('aria-label', message);
  }

  private startCar(): void {
    if (!this.context || !this.carButton || !this.carImage || !this.root) return;
    this.isDriving = true;
    this.carButton.classList.remove('is-waiting', 'car-jumping');
    this.carButton.classList.add('is-driving', 'car-driving');

    this.context.sfx.play('engine');

    const stageWidth = this.root.clientWidth;
    const currentCarRect = this.carButton.getBoundingClientRect();
    const driveDistance = stageWidth - currentCarRect.left + 120;

    // Tiny puffs stay close to the rear wheel.
    this.smokeIntervalId = window.setInterval(() => {
      if (!this.carButton) return;
      const rect = this.carButton.getBoundingClientRect();
      this.particles?.emitSmokePuffs(rect.left + 20, rect.bottom - 20, 2);
    }, 185);

    const animation = this.carButton.animate(
      [
        { transform: 'translateX(0) scale(1)' },
        { transform: `translateX(${driveDistance * 0.4}px) scale(1.02)`, offset: 0.4 },
        { transform: `translateX(${driveDistance}px) scale(1.06)` },
      ],
      {
        duration: 1280,
        easing: 'cubic-bezier(0.45, 0, 0.55, 1)',
        fill: 'forwards',
      },
    );

    this.driveAnimation = animation;
    animation.onfinish = () => {
      if (this.smokeIntervalId !== null) window.clearInterval(this.smokeIntervalId);
      this.smokeIntervalId = null;
      animation.cancel();
      this.driveAnimation = null;
      this.onCarExited();
    };
  }

  private onCarExited(): void {
    if (!this.context || !this.carButton || !this.carImage || !this.root) return;

    this.context.notifyTaskComplete();
    this.context.sfx.play('chime');
    this.particles?.emitStars(this.root.clientWidth * .85, this.root.clientHeight * .72, 5);
    this.choose((this.carIndex + 1) % CARS.length);
    const nextCar = CARS[this.carIndex]!;

    // 次の車が左から入ってくる
    const stageWidth = this.root.clientWidth;
    const targetLeft = stageWidth * .09 + this.carButton.offsetWidth;

    this.carButton.classList.remove('car-driving');
    this.carButton.style.transform = `translateX(-${targetLeft + 12}px)`;

    this.entranceTimerId = window.setTimeout(() => {
      this.entranceTimerId = null;
      if (!this.carButton || !this.context) return;

      this.context.sfx.play('engine');
      const entranceAnim = this.carButton.animate(
        [
          { transform: `translateX(-${targetLeft + 12}px)` },
          { transform: 'translateX(14px)', offset: 0.85 },
          { transform: 'translateX(0)' },
        ],
        {
          duration: 560,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );

      this.entranceAnimation = entranceAnim;
      entranceAnim.onfinish = () => {
        if (this.carButton) this.carButton.style.transform = '';
        entranceAnim.cancel();
        this.entranceAnimation = null;
        this.isDriving = false;
        this.setSignalState('red');
        this.carButton?.classList.remove('is-driving');
        this.carButton?.classList.add('is-waiting');
        this.context?.speech.speak(nextCar.vocab);
      };
    }, 135);
  }
}

export function createSignalActivity(): Activity {
  return new SignalActivity();
}
export const signalActivity: Activity = new SignalActivity();
