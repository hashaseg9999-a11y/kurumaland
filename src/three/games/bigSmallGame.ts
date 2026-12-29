import * as THREE from 'three';
import { pickToy } from '../pickToy';
import { createCar } from '../cars';
import { type CarColorName, type GameContext, type GameModule } from '../contracts';
import { removeAndDispose } from '../objectCleanup';
import { releaseGameBase } from '../gameLifecycle';
import { createCameraMicroPulse, createGameHud, createParticleBurst } from '../gameHud';

const COLORS: readonly CarColorName[] = ['red', 'blue', 'yellow', 'green'];
// Every pair must start in front of the camera, with a clear return position.
function resetPosition(group: THREE.Group, big: boolean, color: CarColorName): void {
  // Spread the rear pair out in depth, so the yellow bonnet does not
  // intercept a touch on the centre of the green car behind it.
  group.scale.setScalar(big ? 1.24 : 0.78);
  const row = COLORS.indexOf(color);
  group.position.set(big ? -6.1 : 6.1, 0, 4.2 - row * 4.75);
}

interface SizedCar {
  group: THREE.Group;
  color: CarColorName;
  big: boolean;
  dragging: boolean;
  parked?: boolean;
  rejectUntil?: number;
  lastEvent?: PointerEvent;
}

interface SlotVisual {
  group: THREE.Group;
  big: boolean;
  material: THREE.MeshStandardMaterial;
  labelTexture: THREE.CanvasTexture;
  arrowMesh?: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  arrowBaseY?: number;
  bounceUntil?: number;
  flashUntil?: number;
}

export class BigSmallGame implements GameModule {
  readonly id = 'big-small';
  private context: GameContext | null = null;
  private hud: ReturnType<typeof createGameHud> | null = null;
  private cleanup: Array<() => void> = [];
  private cars: SizedCar[] = [];
  private dragged: SizedCar | null = null;
  private pointerId: number | null = null;
  private moveAttached = false;
  private dragCleanup: (() => void) | null = null;
  private resetTimer?: number;
  private slots: SlotVisual[] = [];
  private lastFrameAt: number | null = null;
  private particles: ReturnType<typeof createParticleBurst> | null = null;
  private cameraPulse: ReturnType<typeof createCameraMicroPulse> | null = null;

  mount(context: GameContext): void {
    this.context = context;
    this.hud = createGameHud(context);
    this.hud.setProgress(0, 8);
    context.world.setCameraPreset('size');
    this.particles = createParticleBurst(context.world);
    this.cameraPulse = createCameraMicroPulse(context.world);
    this.buildSlots();
    for (const color of COLORS) this.buildPair(color);
    this.cleanup.push(
      context.world.onPointerDown((event, raycaster) => this.startDrag(event, raycaster)),
      context.world.onUpdate(() => this.update()),
    );
  }

  unmount(): void {
    this.dragCleanup?.();
    releaseGameBase(this.cleanup, this.hud, this.particles, this.cameraPulse);
    this.particles = null;
    this.cameraPulse = null;
    if (this.resetTimer) window.clearTimeout(this.resetTimer);
    for (const slot of this.slots) {
      removeAndDispose(slot.group);
      slot.labelTexture.dispose();
      if (slot.arrowMesh) {
        slot.arrowMesh.material.map?.dispose();
        slot.arrowMesh.material.dispose();
        slot.arrowMesh.geometry.dispose();
      }
    }
    for (const car of this.cars) removeAndDispose(car.group);
    this.cars = [];
    this.slots = [];
    this.context = null;
  }

  private buildSlots(): void {
    if (!this.context) return;
    const positions = [-3.2, 3.2];
    for (const [index, x] of positions.entries()) {
      const big = index === 0;
      const visual = new THREE.Group();
      const geometry = new THREE.BoxGeometry(big ? 3.5 : 2.4, 0.12, big ? 5.0 : 3.6);
      const material = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffffff',
        emissiveIntensity: 0,
        transparent: true,
        opacity: 0.55,
      });
      const frame = new THREE.Mesh(geometry, material);
      frame.position.set(0, 0.02, -3.5);
      const edgeGeometry = new THREE.BoxGeometry(big ? 3.7 : 2.6, 0.16, big ? 5.2 : 3.8);
      const edgeMaterial = new THREE.MeshBasicMaterial({ color: big ? '#ffd54f' : '#81d4fa', transparent: true, opacity: 0.24 });
      const coloredEdge = new THREE.Mesh(edgeGeometry, edgeMaterial);
      coloredEdge.position.set(0, 0.01, -3.5);
      const label = this.createSlotLabel(big, big ? '#e65100' : '#01579b');
      label.mesh.position.set(0, 1.75, big ? -6.6 : -5.75);
      const arrowCanvas = document.createElement('canvas');
      arrowCanvas.width = 256;
      arrowCanvas.height = 128;
      const arrowContext = arrowCanvas.getContext('2d');
      if (!arrowContext) throw new Error('2D context is unavailable');
      arrowContext.fillStyle = big ? '#e65100' : '#01579b';
      arrowContext.beginPath();
      if (big) {
        // Outward-pointing arrows: size up cue.
        for (const side of [-1, 1]) {
          const cx = 128 + side * 62;
          const dir = -side;
          arrowContext.moveTo(cx - dir * 34, 64);
          arrowContext.lineTo(cx + dir * 22, 24);
          arrowContext.lineTo(cx + dir * 22, 46);
          arrowContext.lineTo(cx + dir * 52, 46);
          arrowContext.lineTo(cx + dir * 52, 82);
          arrowContext.lineTo(cx + dir * 22, 82);
          arrowContext.lineTo(cx + dir * 22, 104);
          arrowContext.closePath();
        }
      } else {
        // Inward-pointing arrows: size down cue.
        for (const side of [-1, 1]) {
          const cx = 128 + side * 40;
          const dir = side;
          arrowContext.moveTo(cx, 64);
          arrowContext.lineTo(cx + dir * 30, 28);
          arrowContext.lineTo(cx + dir * 30, 100);
          arrowContext.closePath();
        }
      }
      arrowContext.fill();
      const arrowTexture = new THREE.CanvasTexture(arrowCanvas);
      arrowTexture.colorSpace = THREE.SRGBColorSpace;
      const arrowMaterial = new THREE.MeshBasicMaterial({
        map: arrowTexture,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const arrowGeometry = new THREE.PlaneGeometry(2.3, 1.15);
      const arrowMesh = new THREE.Mesh(arrowGeometry, arrowMaterial);
      arrowMesh.rotation.x = -Math.PI / 6;
      arrowMesh.position.set(0, 0.45, big ? -5.6 : -4.7);
      visual.add(arrowMesh);
      visual.add(coloredEdge, frame, label.mesh);
      visual.position.x = x!;
      this.context.world.add(visual);
      this.slots.push({ group: visual, big, material, labelTexture: label.texture, arrowMesh, arrowBaseY: arrowMesh.position.y });
    }
  }

  private createSlotLabel(big: boolean, color: string): { mesh: THREE.Mesh; texture: THREE.CanvasTexture } {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const drawingContext = canvas.getContext('2d');
    if (!drawingContext) throw new Error('2D context is unavailable');
    drawingContext.fillStyle = 'rgba(255, 255, 255, 0.94)';
    drawingContext.fillRect(16, 20, 480, 120);
    drawingContext.strokeStyle = color;
    drawingContext.lineWidth = 10;
    drawingContext.strokeRect(16, 20, 480, 120);
    drawingContext.fillStyle = color;
    // A car silhouette keeps the sign readable in any language.
    drawingContext.translate(256, 80);
    if (!big) drawingContext.scale(.55, .55);
    drawingContext.fillRect(-132, -16, 264, 48);
    drawingContext.fillRect(-84, -46, 144, 36);
    for (const x of [-90, 90]) {
      drawingContext.beginPath();
      drawingContext.arc(x, 30, 20, 0, Math.PI * 2);
      drawingContext.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, this.context?.world.renderer.capabilities.getMaxAnisotropy() ?? 1);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const geometry = new THREE.PlaneGeometry(2.9, 0.91);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 6;
    return { mesh, texture };
  }

  private buildPair(color: CarColorName): void {
    if (!this.context) return;
    const bigCar = createCar(color);
    const smallCar = createCar(color);
    resetPosition(bigCar, true, color);
    resetPosition(smallCar, false, color);

    this.context.world.add(bigCar, smallCar);
    this.cars.push(
      { group: bigCar, color, big: true, dragging: false },
      { group: smallCar, color, big: false, dragging: false },
    );
  }

  private startDrag(event: PointerEvent, raycaster: THREE.Raycaster): void {
    if (!this.context || this.pointerId !== null || !this.cars.some((car) => !car.parked)) return;
    const found = pickToy(this.context.world, event, raycaster, this.cars.filter((car) => !car.parked), (car) => car.group, 0.8);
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
      const slotX = item.big ? -3.2 : 3.2;
      if (event.type === 'pointerup' && Math.abs(item.group.position.x - slotX) < 2.15 && item.group.position.z < -0.5) {
        // Four arrivals per bay. Keep every car visible in the order it arrived.
        const index = this.cars.filter((car) => car.parked && car.big === item.big).length;
        item.parked = true;
        item.group.scale.setScalar(item.big ? 0.79 : 0.53);
        item.group.position.set(
          slotX + (index % 2 - 0.5) * (item.big ? 1.72 : 1.16),
          0.1,
          -3.5 + (Math.floor(index / 2) - 0.5) * (item.big ? 2.45 : 1.75),
        );
        item.group.rotation.y = 0;
        item.rejectUntil = undefined;
        const slot = this.slots.find((entry) => entry.big === item.big);
        if (slot) {
          slot.bounceUntil = performance.now() + 620;
          slot.flashUntil = performance.now() + 540;
        }
        this.particles?.burst({ x: item.group.position.x, y: 1, z: item.group.position.z }, { count: 5 });
        this.cameraPulse?.trigger();
        this.context.sfx('chime');
        this.context.speak(item.big ? 'おおきい！' : 'ちいさい！');
        this.context.complete();
        this.hud?.setProgress(this.cars.filter((car) => car.parked).length, 8);
        if (!this.cars.some((car) => !car.parked)) {
          this.resetTimer = window.setTimeout(() => this.reset(), 1200);
        }
      } else {
        if (event.type === 'pointerup' && item.group.position.z < -0.5) {
          this.context.sfx('softNo');
          item.rejectUntil = performance.now() + 360;
        }
        resetPosition(item.group, item.big, item.color);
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
    const point = this.screenToGround(item.lastEvent);
    if (!point) return;
    item.group.position.set(THREE.MathUtils.clamp(point.x, -6.5, 6.5), 0, THREE.MathUtils.clamp(point.z, -4.2, 4.2));
  }

  private screenToGround(event: PointerEvent): THREE.Vector3 | null {
    if (!this.context) return null;
    const rect = this.context.world.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    const vector = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(this.context.world.camera);
    const direction = vector.sub(this.context.world.camera.position).normalize();
    if (Math.abs(direction.y) < 0.0001) return null;
    const distance = -this.context.world.camera.position.y / direction.y;
    return this.context.world.camera.position.clone().add(direction.multiplyScalar(distance));
  }

  private update(): void {
    const time = performance.now() / 1000;
    const now = performance.now();
    const targetBig = this.dragged?.big;
    const delta = this.lastFrameAt === null ? 1 / 60 : Math.min(0.1, Math.max(0, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;
    this.particles?.update(delta);
    for (const slot of this.slots) {
      const flashRemaining = slot.flashUntil !== undefined ? slot.flashUntil - now : 0;
      const flashBoost = flashRemaining > 0 ? (flashRemaining / 540) * 2.2 : 0;
      slot.material.emissiveIntensity = (slot.big === targetBig
        ? THREE.MathUtils.clamp(0.12 + Math.sin(time * 2.4) * 0.165, 0.12, 0.45)
        : 0) + flashBoost;
      if (slot.bounceUntil !== undefined && now < slot.bounceUntil) {
        const progress = 1 - (slot.bounceUntil - now) / 480;
        slot.group.scale.y = 1 + Math.sin(progress * Math.PI) * 0.08;
      } else {
        slot.group.scale.y = 1;
        slot.bounceUntil = undefined;
      }
      if (slot.arrowMesh && slot.arrowBaseY !== undefined) {
        const isTarget = slot.big === targetBig;
        slot.arrowMesh.material.opacity = isTarget ? 0.85 + Math.sin(time * 3.2) * 0.15 : 0.4;
        slot.arrowMesh.position.y = slot.arrowBaseY + (isTarget ? Math.sin(time * 2.6) * 0.06 : 0);
      }
    }
    for (const car of this.cars) {
      if (car.dragging) {
        car.group.rotation.z = Math.sin(time * 9) * 0.04;
      } else if (car.rejectUntil && performance.now() < car.rejectUntil) {
        car.group.rotation.z = Math.sin(time * 24) * 0.07;
      } else {
        car.group.rotation.z = 0;
      }
    }
    this.cameraPulse?.update(delta);
  }

  private reset(): void {
    if (!this.context) return;
    this.resetTimer = undefined;
    this.hud?.setProgress(0, 8);
    for (const car of this.cars) {
      car.parked = false;
      resetPosition(car.group, car.big, car.color);
      car.group.rotation.y = 0;
    }
  }
}
