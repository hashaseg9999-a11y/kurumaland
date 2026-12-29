import * as THREE from 'three';
import { pickToy } from '../pickToy';
import { createCar } from '../cars';
import { type GameContext, type GameModule } from '../contracts';
import { removeAndDispose } from '../objectCleanup';
import { releaseGameBase } from '../gameLifecycle';
import { createCameraMicroPulse, createGameHud, createParticleBurst } from '../gameHud';

type TrainColor = 'red' | 'blue' | 'green';
const COLORS: readonly TrainColor[] = ['red', 'blue', 'green'];
const LABELS: Record<TrainColor, string> = { red: 'あかい くるま', blue: 'あおい くるま', green: 'みどりの くるま' };
const COUPLING_SPACING = 2.95;
const LOCOMOTIVE_Z = -4.5;

function parkBesideTrack(group: THREE.Group, color: TrainColor): void {
  const x = color === 'red' ? -5.4 : color === 'blue' ? 5.2 : -2.75;
  group.position.set(x, 0, color === 'green' ? 4.8 : 3.4);
  group.rotation.y = 0;
}

interface TrainCar {
  group: THREE.Group;
  color: TrainColor;
  dragging: boolean;
  attached?: boolean;
  bounceUntil?: number;
  lastEvent?: PointerEvent;
}
export class LineUpGame implements GameModule {
  readonly id = 'line-up';
  private context: GameContext | null = null;
  private hud: ReturnType<typeof createGameHud> | null = null;
  private cleanup: Array<() => void> = [];
  private cars: TrainCar[] = [];
  private dragged: TrainCar | null = null;
  private pointerId: number | null = null;
  private moveAttached = false;
  private dragCleanup: (() => void) | null = null;
  private trainRunning = false;
  private departureAt = 0;
  private resetTimer?: number;
  private locomotive?: THREE.Group;
  private guideGroup?: THREE.Group;
  private couplingRing?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private guideArrow?: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private trackGroup?: THREE.Group;
  private particles: ReturnType<typeof createParticleBurst> | null = null;
  private cameraPulse: ReturnType<typeof createCameraMicroPulse> | null = null;

  mount(context: GameContext): void {
    this.context = context;
    this.hud = createGameHud(context);
    this.hud.setProgress(0, 3);
    context.world.setCameraPreset('train');
    this.particles = createParticleBurst(context.world);
    this.cameraPulse = createCameraMicroPulse(context.world);
    this.buildTrack();
    this.buildLocomotive();
    this.createCouplingGuide();
    for (const color of COLORS) this.buildCar(color);
    this.cleanup.push(
      context.world.onPointerDown((event, raycaster) => this.startDrag(event, raycaster)),
      context.world.onUpdate((delta) => this.update(delta)),
    );
  }

  unmount(): void {
    this.dragCleanup?.();
    this.trainRunning = false;
    releaseGameBase(this.cleanup, this.hud, this.particles, this.cameraPulse);
    if (this.resetTimer) window.clearTimeout(this.resetTimer);
    this.particles = null;
    this.cameraPulse = null;
    if (this.guideGroup) removeAndDispose(this.guideGroup);
    this.guideGroup = undefined;
    if (this.trackGroup) removeAndDispose(this.trackGroup);
    this.trackGroup = undefined;
    this.couplingRing = undefined;
    this.guideArrow = undefined;
    for (const car of this.cars) removeAndDispose(car.group);
    if (this.locomotive) removeAndDispose(this.locomotive);
    this.cars = [];
    this.context = null;
  }

  private buildTrack(): void {
    if (!this.context) return;
    const track = new THREE.Group();
    const ballastGeometry = new THREE.BoxGeometry(3.4, 0.1, 46);
    const ballastMaterial = new THREE.MeshStandardMaterial({ color: '#c9b79c', roughness: 0.92 });
    const ballast = new THREE.Mesh(ballastGeometry, ballastMaterial);
    ballast.position.set(0, 0.03, LOCOMOTIVE_Z + 6);
    ballast.receiveShadow = true;

    const tieGeometry = new THREE.BoxGeometry(3.0, 0.09, 0.5);
    const tieMaterial = new THREE.MeshStandardMaterial({ color: '#7a5c44', roughness: 0.85 });
    const railGeometry = new THREE.BoxGeometry(0.1, 0.1, 46);
    const railMaterial = new THREE.MeshStandardMaterial({ color: '#9aa5ad', metalness: 0.6, roughness: 0.3 });
    const ties: THREE.Mesh[] = [];
    for (let z = LOCOMOTIVE_Z - 17; z <= LOCOMOTIVE_Z + 29; z += 1.4) {
      const tie = new THREE.Mesh(tieGeometry, tieMaterial);
      tie.position.set(0, 0.1, z);
      tie.receiveShadow = true;
      ties.push(tie);
    }
    const leftRail = new THREE.Mesh(railGeometry, railMaterial);
    leftRail.position.set(-0.72, 0.17, LOCOMOTIVE_Z + 6);
    const rightRail = new THREE.Mesh(railGeometry.clone(), railMaterial);
    rightRail.position.set(0.72, 0.17, LOCOMOTIVE_Z + 6);

    track.add(ballast, ...ties, leftRail, rightRail);
    this.context.world.add(track);
    this.trackGroup = track;
  }

  private buildLocomotive(): void {
    if (!this.context) return;
    const train = createCar('yellow', 1.1);
    train.position.set(0, 0, LOCOMOTIVE_Z);
    train.rotation.y = Math.PI;
    this.locomotive = train;
    this.context.world.add(train);
  }

  private createCouplingGuide(): void {
    if (!this.context) return;
    const guide = new THREE.Group();

    // Keep the marker above both rails (top 0.22) and the sleepers.
    const backing = new THREE.Mesh(
      new THREE.CircleGeometry(1.37, 48),
      new THREE.MeshBasicMaterial({ color: '#164568' }),
    );
    backing.rotation.x = -Math.PI / 2;
    backing.position.y = 0.26;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.99, 1.23, 48),
      new THREE.MeshBasicMaterial({ color: '#ffdf58', transparent: true }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.28;
    const arrow = new THREE.Mesh(
      new THREE.CircleGeometry(0.73, 3, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(0, 0.32, 0.12);
    guide.add(backing, ring, arrow);
    guide.position.set(0, 0, this.nextCouplingZ());
    this.context.world.add(guide);
    this.guideGroup = guide;
    this.couplingRing = ring;
    this.guideArrow = arrow;
  }

  private nextCouplingZ(): number {
    return LOCOMOTIVE_Z + (this.cars.filter((car) => car.attached).length + 1) * COUPLING_SPACING;
  }

  private refreshGuide(): void {
    if (!this.guideGroup) return;
    const hasTarget = this.cars.some((car) => !car.attached);
    this.guideGroup.visible = hasTarget;
    if (hasTarget) this.guideGroup.position.set(0, 0, this.nextCouplingZ());
  }

  private startSuccessFeedback(item: TrainCar): void {
    const targetZ = this.nextCouplingZ();
    item.attached = true;
    // After the last coupling this is also the order of the moving train.
    this.cars.splice(this.cars.indexOf(item), 1);
    this.cars.push(item);
    item.bounceUntil = performance.now() + 430;
    item.group.position.set(0, 0, targetZ);
    item.group.rotation.y = Math.PI;
    this.refreshGuide();
    this.particles?.burst({ x: 0, y: 1, z: targetZ }, { count: 5 });
    this.cameraPulse?.trigger();
  }

  private buildCar(color: TrainColor): void {
    if (!this.context) return;
    const group = createCar(color, 0.95);
    parkBesideTrack(group, color);
    this.context.world.add(group);
    this.cars.push({ group, color, dragging: false });
  }

  private startDrag(event: PointerEvent, raycaster: THREE.Raycaster): void {
    if (!this.context || this.pointerId !== null || this.trainRunning || !this.cars.some((car) => !car.attached)) return;
    const found = pickToy(this.context.world, event, raycaster, this.cars.filter((car) => !car.attached), (car) => car.group, 0.8);
    if (!found) return;
    this.dragged = found;
    this.pointerId = event.pointerId;
    found.dragging = true;
    found.lastEvent = event;
    try { this.context.world.renderer.domElement.setPointerCapture(event.pointerId); } catch {}
    this.attachMoveAndRelease();
    this.context.sfx('pop');
  }

  private attachMoveAndRelease(): void {
    if (!this.context || this.moveAttached) return;
    this.moveAttached = true;
    const canvas = this.context.world.renderer.domElement;
    const move = (event: PointerEvent): void => {
      if (!this.dragged || event.pointerId !== this.pointerId) return;
      this.dragged.lastEvent = event;
      this.updateDrag();
    };
    const release = (event: PointerEvent): void => {
      if (event.pointerId !== this.pointerId) return;
      const item = this.dragged;
      if (!this.context || !item) return;
      if (event.type === 'pointerup' && Math.abs(item.group.position.x) < 1.9) {
        this.startSuccessFeedback(item);
        this.context.sfx('chime');
        this.hud?.setProgress(this.cars.filter((car) => car.attached).length, 3);
        if (this.cars.every((car) => car.attached)) {
          this.resetTimer = window.setTimeout(() => this.startTrain(), 560);
        } else {
          this.context.speak(LABELS[item.color] + '！');
          this.context.complete();
        }
      } else {
        parkBesideTrack(item.group, item.color);
      }
      item.lastEvent = undefined;
      item.dragging = false;
      this.dragged = null;
      this.pointerId = null;
      this.dragCleanup?.();
    };
    this.dragCleanup = () => {
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      canvas.removeEventListener('lostpointercapture', release);
      if (this.pointerId !== null) {
        try {
          if (canvas.hasPointerCapture(this.pointerId)) canvas.releasePointerCapture(this.pointerId);
        } catch { /* Capture can already be lost during navigation. */ }
      }
      if (this.dragged) this.dragged.dragging = false;
      this.dragged = null;
      this.pointerId = null;
      this.moveAttached = false;
      this.dragCleanup = null;
    };
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
  }

  private updateDrag(): void {
    const item = this.dragged;
    if (!item?.lastEvent || !this.context) return;
    const rect = this.context.world.renderer.domElement.getBoundingClientRect();
    const ndcX = ((item.lastEvent.clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((item.lastEvent.clientY - rect.top) / rect.height) * 2 + 1;
    const vector = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(this.context.world.camera);
    const direction = vector.sub(this.context.world.camera.position).normalize();
    const distance = -this.context.world.camera.position.y / direction.y;
    const point = this.context.world.camera.position.clone().add(direction.multiplyScalar(distance));
    item.group.position.set(THREE.MathUtils.clamp(point.x, -5, 5), 0, THREE.MathUtils.clamp(point.z, -3.5, 4.2));
  }

  private startTrain(): void {
    if (!this.context) return;
    this.trainRunning = true;
    this.departureAt = performance.now();
    this.context.speak('れっしゃ しゅっぱつ！');
  }

  private update(delta: number): void {
    const now = performance.now();
    const time = now / 1000;
    this.particles?.update(delta);
    this.cameraPulse?.update(delta);
    for (const car of this.cars) {
      if (car.bounceUntil && now < car.bounceUntil) {
        const progress = 1 - (car.bounceUntil - now) / 430;
        car.group.position.y = Math.sin(progress * Math.PI) * 0.28;
        car.group.scale.setScalar(0.95 * (1 + Math.sin(progress * Math.PI) * 0.07));
      } else if (!car.dragging) {
        car.group.rotation.z = 0;
        car.group.position.y = 0;
        car.group.scale.setScalar(0.95);
      }
    }

    if (this.guideGroup?.visible && this.couplingRing && this.guideArrow) {
      this.couplingRing.material.opacity = 0.88 + Math.sin(time * 3.4) * 0.12;
      this.guideArrow.position.z = 0.12 + Math.sin(time * 3.4) * 0.1;
    }

    if (!this.trainRunning || !this.locomotive) return;
    const t = Math.min(1, (now - this.departureAt) / 1550);
    this.locomotive.position.z = LOCOMOTIVE_Z - 25 * (0.2 * t + 0.8 * t * t);
    this.locomotive.position.y = Math.sin(time * 11) * 0.018;
    let cursorZ = this.locomotive.position.z;
    for (const car of this.cars) {
      cursorZ += COUPLING_SPACING;
      car.group.position.z = cursorZ;
      car.group.position.x = Math.sin(performance.now() / 500 + cursorZ) * 0.04;
      car.group.position.y = Math.sin(time * 10 + cursorZ * 1.7) * 0.016;
    }
    if (t >= 1) {
      this.context?.complete();
      this.trainRunning = false;
      this.resetPositions();
    }
  }

  private resetPositions(): void {
    if (!this.context) return;
    this.resetTimer = undefined;
    this.hud?.setProgress(0, 3);
    for (const car of this.cars) car.bounceUntil = undefined;
    if (!this.locomotive) return;
    this.locomotive.position.set(0, 0, LOCOMOTIVE_Z);
    for (const car of this.cars) {
      car.attached = false;
      car.group.scale.setScalar(0.95);
      parkBesideTrack(car.group, car.color);
    }
    this.refreshGuide();
  }
}
