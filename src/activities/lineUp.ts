import bgTrain from '../assets/bg_train.webp';
import carBlue from '../assets/car_blue.svg';
import carGreen from '../assets/car_green.svg';
import carRed from '../assets/car_red.svg';
import carYellow from '../assets/car_yellow.svg';
import menuIcon from '../assets/menu_line-up.svg';
import type { Activity, ActivityContext } from '../core/activity';
import { setPrompt, bindLanguage, getI18nText } from '../core/i18n';
import { ParticleSystem } from '../core/particles';
import { VOCAB, type VocabKey } from '../core/vocab';

interface TrainCar {
  id: string;
  car: string;
  vocab: VocabKey;
}

interface DragState {
  pointerId: number;
  button: HTMLButtonElement;
  carId: string;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  moved: boolean;
}

const TRAIN_CARS: readonly TrainCar[] = [
  { id: 'red', car: carRed, vocab: 'fireTruck' },
  { id: 'blue', car: carBlue, vocab: 'policeCar' },
  { id: 'yellow', car: carYellow, vocab: 'dumpTruck' },
  { id: 'green', car: carGreen, vocab: 'cargoTruck' },
];

const TRAIN_LENGTH = 4;

const STYLES = `
  .line-up-activity {
    position: absolute;
    inset: 0;
    overflow: hidden;
    padding:
      max(92px, calc(env(safe-area-inset-top) + 80px))
      max(24px, calc(env(safe-area-inset-right) + 18px))
      max(24px, calc(env(safe-area-inset-bottom) + 18px))
      max(24px, calc(env(safe-area-inset-left) + 18px));
    background: #cceeff url("${bgTrain}") center / cover no-repeat;
    touch-action: none;
  }

  /* Status Banner */
  .line-up-activity__banner {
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

  .line-up-activity__cars {
    position: absolute;
    top: max(96px, 19vh, calc(env(safe-area-inset-top) + 94px));
    left: 0;
    right: 0;
    display: flex;
    align-items: center;
    justify-content: space-evenly;
    gap: clamp(16px, 4vw, 48px);
    height: clamp(80px, 20vh, 180px);
  }

  .line-up-activity__car {
    position: relative;
    z-index: 2;
    flex: 0 0 auto;
    width: clamp(115px, 18vw, 210px);
    height: clamp(86px, 14vh, 135px);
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

  .line-up-activity__car img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 8px 14px rgb(21 51 74 / 22%));
  }

  .line-up-activity__car.is-dragging {
    z-index: 8;
    cursor: grabbing;
    filter: drop-shadow(0 18px 22px rgb(21 51 74 / 35%));
    transform: scale(1.14);
  }

  .line-up-activity__car.is-connected {
    pointer-events: none;
  }

  /* Train Track Road at Bottom */
  .line-up-activity__road {
    position: absolute;
    bottom: max(24px, calc(env(safe-area-inset-bottom) + 20px));
    left: 0;
    right: 0;
    height: clamp(120px, 19vh, 175px);
  }

  .line-up-activity__road::before {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    top: 50%;
    height: 8px;
    transform: translateY(-50%);
    background: repeating-linear-gradient(90deg, #ffffff 0 32px, transparent 32px 64px);
    opacity: 0.9;
  }

  .line-up-activity__slot {
    position: absolute;
    bottom: 0;
    display: grid;
    width: clamp(115px, 18vw, 210px);
    height: clamp(86px, 14vh, 135px);
    place-items: center;
    border: 4px dashed rgb(53 85 103 / 36%);
    border-radius: 22px;
    background: rgb(255 255 255 / 35%);
    transition: border-color 200ms ease, background 200ms ease;
  }

  .slot-number-badge {
    position: absolute;
    top: -14px;
    left: 50%;
    transform: translateX(-50%);
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 3px solid #ffffff;
    background: #0288d1;
    color: #ffffff;
    font-size: 16px;
    font-weight: 900;
    display: grid;
    place-items: center;
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
    pointer-events: none;
  }

  .line-up-activity__slot.is-next {
    background: #fff4cbe8;
    animation: next-platform 1.5s ease-in-out 3;
    border-color: #ed9931;
    border-style: solid;
  }
  @keyframes next-platform {
    50% { box-shadow: 0 0 0 6px #fff9c9c9; background: #ffe198; }
  }
  .line-up-activity__slot.is-next .slot-number-badge {
    background: #f57f17;
  }

  .line-up-activity__slot.is-connected {
    border-style: solid;
    border-color: rgb(83 183 136 / 70%);
    background: rgb(255 255 255 / 60%);
  }

  /* Train Coupler Link between connected cars */
  .line-up-activity__slot.is-connected:has(+ .is-connected)::after {
    content: '';
    position: absolute;
    right: -32px;
    top: 50%;
    width: 36px;
    height: 10px;
    transform: translateY(-50%);
    background: #455a64;
    border: 2px solid #ffffff;
    border-radius: 4px;
    z-index: 1;
    pointer-events: none;
  }
`;

class LineUpActivity implements Activity {
  readonly id = 'line-up';
  readonly menuIcon = menuIcon;

  private context: ActivityContext | null = null;
  private root: HTMLElement | null = null;
  private board: HTMLElement | null = null;
  private banner: HTMLDivElement | null = null;
  private listeners: AbortController | null = null;
  private dragState: DragState | null = null;
  private particles: ParticleSystem | null = null;
  private readonly animations = new Set<Animation>();
  private readonly carAnimations = new Map<HTMLButtonElement, Animation>();
  private readonly timers = new Set<number>();
  private readonly slots: HTMLElement[] = [];
  private readonly carButtons = new Map<string, HTMLButtonElement>();
  private readonly connected: string[] = [];
  private readonly occupiedSlots = new Set<number>();
  private roundFinishing = false;

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (!this.context || this.dragState || this.roundFinishing) return;
    const target = event.target;
    if (!(target instanceof Element)) return;

    const button = target.closest<HTMLButtonElement>('.line-up-activity__car');
    if (!button || button.dataset.connected === 'true') return;

    const carId = button.dataset.carId;
    if (!carId) return;

    event.preventDefault();
    this.cancelCarAnimation(button);
    button.setPointerCapture(event.pointerId);
    button.classList.add('is-dragging');

    const item = TRAIN_CARS.find((c) => c.id === carId);
    if (item && this.banner) {
      const currentLang = this.context.speech.getLanguage();
      setPrompt(this.banner, 'lineUpConnectCar', currentLang);
    }

    this.dragState = {
      pointerId: event.pointerId,
      button,
      carId,
      startX: event.clientX,
      startY: event.clientY,
      deltaX: 0,
      deltaY: 0,
      moved: false,
    };
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    const drag = this.dragState;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    drag.deltaX = event.clientX - drag.startX;
    drag.deltaY = event.clientY - drag.startY;
    drag.moved ||= Math.hypot(drag.deltaX, drag.deltaY) > 12;
    drag.button.style.transform = `translate3d(${drag.deltaX}px, ${drag.deltaY}px, 0) scale(1.14)`;
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    const drag = this.dragState;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.preventDefault();
    this.releasePointer(drag);
    this.dragState = null;

    // The order in which the child chooses cars defines the train.
    // Any free platform accepts a drop. The coupler draws the car into line.
    const next = this.occupiedSlots.size;
    const target = this.slots[next];
    const onTrack = this.slots.some(slot => this.isInsideExpandedTarget(drag, slot));
    if (target && (!drag.moved || onTrack)) {
      this.connectCar(drag, target, next);
      return;
    }

    this.returnCar(drag);
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    const drag = this.dragState;
    if (!drag || drag.pointerId !== event.pointerId) return;

    this.releasePointer(drag);
    this.dragState = null;
    this.returnCar(drag);
  };

  mount(context: ActivityContext): void {
    this.unmount();
    this.context = context;
    this.root = context.root;
    this.listeners = new AbortController();
    this.connected.length = 0;

    const style = document.createElement('style');
    style.textContent = STYLES;

    const board = document.createElement('div');
    board.className = 'line-up-activity';

    const currentLang = context.speech.getLanguage();
    const banner = document.createElement('div');
    banner.className = 'line-up-activity__banner';
    setPrompt(banner, 'lineUpHint', currentLang);
    this.banner = banner;

    const carsArea = document.createElement('div');
    carsArea.className = 'line-up-activity__cars';
    bindLanguage(carsArea, currentLang, lang => carsArea.setAttribute('aria-label', getI18nText('lineUpHint', lang)));

    for (const item of TRAIN_CARS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'line-up-activity__car';
      button.dataset.carId = item.id;
      bindLanguage(button, currentLang, lang => button.setAttribute('aria-label', VOCAB[item.vocab][lang]));

      const car = document.createElement('img');
      car.src = item.car;
      car.alt = '';
      car.draggable = false;
      button.append(car);
      carsArea.append(button);
      this.carButtons.set(item.id, button);
    }

    const road = document.createElement('div');
    road.className = 'line-up-activity__road';
    road.setAttribute('aria-hidden', 'true');

    for (let index = 0; index < TRAIN_LENGTH; index += 1) {
      const slot = document.createElement('div');
      slot.className = 'line-up-activity__slot';
      if (index === 0) slot.classList.add('is-next');

      const numBadge = document.createElement('span');
      numBadge.className = 'slot-number-badge';
      numBadge.textContent = String(index + 1);

      slot.append(numBadge);
      road.append(slot);
      this.slots.push(slot);
    }

    board.append(banner, carsArea, road);
    context.root.replaceChildren(style, board);
    this.board = board;

    board.addEventListener('pointerdown', this.handlePointerDown, { signal: this.listeners.signal });
    board.addEventListener('pointermove', this.handlePointerMove, { signal: this.listeners.signal });
    board.addEventListener('pointerup', this.handlePointerUp, { signal: this.listeners.signal });
    board.addEventListener('pointercancel', this.handlePointerCancel, { signal: this.listeners.signal });

    this.particles = new ParticleSystem(board);
    this.layoutSlots();
    this.layoutCars();

    window.addEventListener('resize', () => {
      if (this.roundFinishing) return;
      this.layoutSlots();
      this.connected.forEach((id, i) => {
        const car = this.carButtons.get(id)!;
        this.cancelCarAnimation(car);
        car.style.transform = '';
        car.style.transform = this.positionAtSlot(car, this.slots[i]!);
      });
    }, { signal: this.listeners.signal });

    context.speech.speak('connect');
  }

  unmount(): void {
    this.listeners?.abort();
    this.listeners = null;
    if (this.dragState) this.releasePointer(this.dragState);
    this.dragState = null;

    for (const animation of this.animations) {
      animation.cancel();
    }
    this.animations.clear();
    this.carAnimations.clear();

    for (const timer of this.timers) {
      window.clearTimeout(timer);
    }
    this.timers.clear();

    this.particles?.destroy();
    this.particles = null;

    this.carButtons.clear();
    this.slots.length = 0;
    this.connected.length = 0;
    this.occupiedSlots.clear();
    this.root?.replaceChildren();
    this.banner = null;
    this.root = null;
    this.board = null;
    this.context = null;
    this.roundFinishing = false;
  }

  private layoutSlots(): void {
    const road = this.board?.querySelector<HTMLElement>('.line-up-activity__road');
    if (!road) return;

    const width = road.clientWidth;
    const slotWidth = this.slots[0]?.clientWidth ?? 120;
    const gap = clampNumber(width * 0.02, 10, 24);
    const totalWidth = TRAIN_LENGTH * slotWidth + (TRAIN_LENGTH - 1) * gap;
    let left = Math.max(12, (width - totalWidth) / 2);

    for (const slot of this.slots) {
      slot.style.left = `${left}px`;
      left += slotWidth + gap;
    }
  }

  private layoutCars(): void {
    const area = this.board?.querySelector<HTMLElement>('.line-up-activity__cars');
    if (!area) return;

    const count = TRAIN_CARS.length;
    const positions = TRAIN_CARS.map((_, index) => (index + 0.5) * 100 / count);
    positions.sort(() => Math.random() - 0.5);

    this.carButtons.forEach((button, carId) => {
      const index = TRAIN_CARS.findIndex((car) => car.id === carId);
      button.style.position = 'absolute';
      button.style.left = `${positions[index]}%`;
      button.style.translate = '-50% 0';
    });
  }

  private isInsideExpandedTarget(drag: DragState, target: HTMLElement): boolean {
    const rect = target.getBoundingClientRect();
    const horizontalPadding = rect.width * 0.55;
    const verticalPadding = rect.height * 0.55;
    const buttonRect = drag.button.getBoundingClientRect();
    const centerX = buttonRect.left + buttonRect.width / 2;
    const centerY = buttonRect.top + buttonRect.height / 2;
    return (
      centerX >= rect.left - horizontalPadding &&
      centerX <= rect.right + horizontalPadding &&
      centerY >= rect.top - verticalPadding &&
      centerY <= rect.bottom + verticalPadding
    );
  }

  private positionAtSlot(car: HTMLElement, slot: HTMLElement): string {
    const from = car.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    const dx = to.left + (to.width - from.width) / 2 - from.left;
    const dy = to.top + (to.height - from.height) / 2 - from.top;
    return `translate(${dx}px, ${dy}px) scale(.95)`;
  }

  private connectCar(drag: DragState, slot: HTMLElement, slotIndex: number): void {
    if (!this.context || !this.board) return;

    drag.button.classList.remove('is-dragging');
    drag.button.classList.add('is-connected');
    drag.button.dataset.connected = 'true';
    slot.classList.add('is-connected');
    this.occupiedSlots.add(slotIndex);
    this.connected.push(drag.carId);

    slot.classList.remove('is-next');
    this.slots[slotIndex + 1]?.classList.add('is-next');
    const currentTransform = drag.button.style.transform || 'none';
    drag.button.style.transform = '';
    const targetTransform = this.positionAtSlot(drag.button, slot);
    drag.button.style.transform = targetTransform;

    const animation = drag.button.animate(
      [
        { transform: currentTransform },
        { transform: targetTransform },
      ],
      { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    this.trackAnimation(animation, drag.button);

    // 数の数唱音（1, 2, 3, 4）
    const countVocabs: VocabKey[] = ['count1', 'count2', 'count3', 'count4'];
    const currentCountVocab = countVocabs[slotIndex] ?? 'count1';

    this.context.sfx.play('chime');
    this.context.speech.speak(currentCountVocab);

    if (this.banner) {
      const currentLang = this.context.speech.getLanguage();
      setPrompt(this.banner, 'lineUpConnected', currentLang);
    }

    this.sparkleAt(slot);

    if (this.occupiedSlots.size === TRAIN_LENGTH) {
      this.schedule(() => this.finishTrain(), 520);
    }
  }

  private finishTrain(): void {
    if (!this.context || !this.board || this.roundFinishing) return;

    this.roundFinishing = true;
    this.particles?.emitCelebration(this.board.clientWidth * .5, this.board.clientHeight * .64);
    this.context.speech.speak('depart');

    if (this.banner) {
      const currentLang = this.context.speech.getLanguage();
      setPrompt(this.banner, 'lineUpAllAboard', currentLang);
    }

    const connectedButtons = this.connected
      .map((carId) => this.carButtons.get(carId))
      .filter((button): button is HTMLButtonElement => Boolean(button));

    this.schedule(() => {
      if (!this.board || connectedButtons.length === 0) {
        this.startNewRound();
        return;
      }
      this.context?.sfx.play('trainWhistle');
      this.context?.sfx.play('engine');

      const travel = this.board.clientWidth + 450;
      for (const button of connectedButtons) {
        const base = button.style.transform;
        const animation = button.animate(
          [
            { transform: `${base} translateX(0)` },
            { transform: `${base} translateX(${travel}px)` },
          ],
          { duration: 1200, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' },
        );
        this.trackAnimation(animation, button);
      }
    }, 300);
    this.schedule(() => {
      this.context?.notifyTaskComplete();
      this.startNewRound();
    }, 1640);
  }

  private startNewRound(): void {
    this.roundFinishing = false;
    this.connected.length = 0;
    this.occupiedSlots.clear();

    if (this.banner && this.context) {
      const currentLang = this.context.speech.getLanguage();
      setPrompt(this.banner, 'lineUpHint', currentLang);
    }

    for (const button of this.carButtons.values()) {
      button.dataset.connected = '';
      button.classList.remove('is-connected');
      button.style.transform = '';
    }
    for (const slot of this.slots) {
      slot.classList.remove('is-connected');
    }

    this.slots[0]?.classList.add('is-next');
    this.cancelAnimations();
    this.layoutSlots();
    this.layoutCars();
  }

  private returnCar(drag: DragState): void {
    drag.button.classList.remove('is-dragging');
    const from = drag.button.style.transform || 'none';
    drag.button.style.transform = '';
    const animation = drag.button.animate([{ transform: from }, { transform: 'none' }], {
      duration: 280, easing: 'ease-out',
    });
    this.trackAnimation(animation, drag.button);
  }

  private sparkleAt(element: HTMLElement): void {
    if (!this.particles || !this.board) return;

    const boardRect = this.board.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    this.particles.emitSparkles(
      rect.left - boardRect.left + rect.width / 2,
      rect.top - boardRect.top + rect.height / 2,
      4,
      '#ffd740',
    );
    this.particles.emitStars(
      rect.left - boardRect.left + rect.width / 2,
      rect.top - boardRect.top + rect.height / 2,
      3,
    );
  }

  private releasePointer(drag: DragState): void {
    if (drag.button.hasPointerCapture(drag.pointerId)) {
      try {
        drag.button.releasePointerCapture(drag.pointerId);
      } catch {}
    }
  }

  private trackAnimation(
    animation: Animation,
    button: HTMLButtonElement,
  ): void {
    this.animations.add(animation);
    const previous = this.carAnimations.get(button);
    if (previous) previous.cancel();
    this.carAnimations.set(button, animation);
    const remove = (): void => {
      this.animations.delete(animation);
      if (this.carAnimations.get(button) === animation) {
        this.carAnimations.delete(button);
      }
    };
    animation.addEventListener('finish', remove, { once: true });
    animation.addEventListener('cancel', remove, { once: true });
  }

  private cancelCarAnimation(button: HTMLButtonElement): void {
    const animation = this.carAnimations.get(button);
    if (animation) {
      animation.cancel();
      this.animations.delete(animation);
      this.carAnimations.delete(button);
    }
  }

  private cancelAnimations(): void {
    for (const animation of this.animations) {
      animation.cancel();
    }
    this.animations.clear();
    this.carAnimations.clear();
  }

  private schedule(callback: () => void, delay: number): void {
    const timer = window.setTimeout(() => {
      this.timers.delete(timer);
      callback();
    }, delay);
    this.timers.add(timer);
  }
}

function clampNumber(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

export function createLineUpActivity(): Activity {
  return new LineUpActivity();
}
export const lineUpActivity: Activity = new LineUpActivity();
