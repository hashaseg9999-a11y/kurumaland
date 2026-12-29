import * as THREE from 'three';
import { pickToy } from '../pickToy';
import { createEmergencyVehicle, pickRandomEmergencyType } from '../emergencyVehicles';
import type { GameContext, GameModule } from '../contracts';
import { removeAndDispose } from '../objectCleanup';
import { releaseGameBase } from '../gameLifecycle';
import { createCameraMicroPulse, createGameHud, createParticleBurst } from '../gameHud';

const START_Z = 7;
// The far edge of the crossing is at z = -29. Leave room for the rear bumper.
const EXIT_Z = -34;
const DRIVE_MS = 1950;
const DRIVE_LENGTH = START_Z - EXIT_Z;

export class SignalGame implements GameModule {
  readonly id = 'signal';
  private context: GameContext | null = null;
  private hud: ReturnType<typeof createGameHud> | null = null;
  private cleanup: Array<() => void> = [];
  private vehicleSlot?: THREE.Group;
  private car: THREE.Group | null = null;
  private beacon?: THREE.PointLight;
  private wheels: THREE.Group[] = [];
  private hoseReel?: THREE.Group;
  private leftLamp?: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private rightLamp?: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private beaconColors: [string, string] = ['#ff1744', '#2979ff'];
  private beaconPulse = 0;
  private lamp!: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private signalHit?: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private greenLamp?: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private yellowLamp?: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>;
  private cautionTimer?: number;
  private departureAt = 0;
  private cameraStartZ = 0;
  private currentSpeed = 0;
  private isGo = false;
  private distance = 0;
  private resetAt = Number.POSITIVE_INFINITY;
  private nextSirenAt = 0;
  private vehicleLabel = '';
  private particles: ReturnType<typeof createParticleBurst> | null = null;
  private cameraPulse: ReturnType<typeof createCameraMicroPulse> | null = null;
  private tireMarks: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly tireMarkGeometry = new THREE.PlaneGeometry(0.16, 0.52);
  private tireMarkTimer = 0;
  private signalFlash?: THREE.PointLight;
  private readonly signalFlashColor = new THREE.Color('#ffffff');
  private signalFlashUntil = 0;
  private readonly tmpVector = new THREE.Vector3();

  mount(context: GameContext): void {
    this.context = context;
    this.hud = createGameHud(context);
    this.hud.setProgress(0, 1);
    context.world.setCameraPreset('drive');
    this.particles = createParticleBurst(context.world);
    this.cameraPulse = createCameraMicroPulse(context.world);
    // Track one slot for the whole session so discarded cars can be collected.
    this.vehicleSlot = new THREE.Group();
    context.world.add(this.vehicleSlot);
    this.createRandomVehicle();
    this.buildTrafficLight();
    this.setLight('red');
    this.cleanup.push(
      context.world.onPointerDown((event, raycaster) => {
        if (this.signalHit && pickToy(context.world, event, raycaster, [this.signalHit], (hit) => hit, 0.85)) {
          this.startSignal();
        }
      }),
      context.world.onUpdate((delta) => this.update(delta)),
    );
  }

  unmount(): void {
    window.clearTimeout(this.cautionTimer);
    this.cautionTimer = undefined;
    this.isGo = false;
    this.distance = 0;
    this.currentSpeed = 0;
    this.resetAt = Number.POSITIVE_INFINITY;
    releaseGameBase(this.cleanup, this.hud, this.particles, this.cameraPulse);
    this.clearTireMarks();
    this.tireMarkGeometry.dispose();
    if (this.signalFlash) removeAndDispose(this.signalFlash);
    this.signalFlash = undefined;
    this.particles = null;
    this.cameraPulse = null;
    if (this.car) removeAndDispose(this.car);
    this.car = null;
    this.vehicleSlot = undefined;
    this.context = null;
  }

  private clearTireMarks(): void {
    for (const mark of this.tireMarks) removeAndDispose(mark);
    this.tireMarks = [];
  }

  private buildTrafficLight(): void {
    if (!this.context) return;
    const poleGeometry = new THREE.CylinderGeometry(0.09, 0.11, 2.6);
    const boxGeometry = new THREE.BoxGeometry(1.23, 3.25, 0.45);
    const lensGeometry = new THREE.CylinderGeometry(0.41, 0.41, 0.09, 32);
    const poleMaterial = new THREE.MeshStandardMaterial({ color: '#607d8b' });
    const boxMaterial = new THREE.MeshStandardMaterial({ color: '#37474f' });
    this.lamp = new THREE.Mesh(lensGeometry, new THREE.MeshStandardMaterial({ color: '#ff5252', emissive: '#e53935', emissiveIntensity: 1 }));
    const pole = new THREE.Mesh(poleGeometry, poleMaterial);
    const box = new THREE.Mesh(boxGeometry, boxMaterial);
    pole.position.set(3.2, 1.3, -4);
    box.position.set(3.2, 3.2, -4);
    this.lamp.rotation.x = Math.PI / 2;
    this.lamp.position.set(3.2, 4.22, -3.76);
    this.yellowLamp = new THREE.Mesh(lensGeometry, new THREE.MeshStandardMaterial({ emissive: '#ffb300' }));
    this.yellowLamp.rotation.x = Math.PI / 2;
    this.yellowLamp.position.set(3.2, 3.2, -3.76);
    this.context.world.add(this.yellowLamp);
    this.context.world.add(pole, box, this.lamp);
    const hitGeometry = new THREE.BoxGeometry(2.2, 5, 1.25);
    const hitMaterial = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0, depthWrite: false });
    this.signalHit = new THREE.Mesh(hitGeometry, hitMaterial);
    this.signalHit.position.set(3.2, 2.35, -4);
    this.context.world.add(this.signalHit);
    const smallLamp = new THREE.Mesh(lensGeometry, new THREE.MeshStandardMaterial({ color: '#4caf50', emissive: '#43a047', emissiveIntensity: 0.06 }));
    smallLamp.rotation.x = Math.PI / 2;
    smallLamp.position.set(3.2, 2.18, -3.76);
    this.greenLamp = smallLamp;
    this.context.world.add(smallLamp);
    const flash = new THREE.PointLight('#ffffff', 0, 9, 1.8);
    flash.position.set(3.2, 3.5, -3.4);
    this.signalFlash = flash;
    this.context.world.add(flash);
  }

  private createRandomVehicle(): void {
    if (!this.vehicleSlot) return;
    if (this.car) removeAndDispose(this.car);
    this.car = null;
    const type = pickRandomEmergencyType();
    const vehicle = createEmergencyVehicle(type);
    this.car = vehicle.group;
    this.beacon = vehicle.beacon;
    this.wheels = [];
    this.hoseReel = undefined;
    vehicle.group.traverse((child) => {
      if (child instanceof THREE.Group && child.userData.isEmergencyWheel) {
        this.wheels.push(child);
      }
      if (child instanceof THREE.Group && child.userData.animate === 'hose-reel') {
        this.hoseReel = child;
      }
    });
    this.leftLamp = vehicle.leftLamp;
    this.rightLamp = vehicle.rightLamp;
    this.beaconColors = vehicle.beaconColors;
    this.vehicleLabel = type === 'fire-truck' ? 'しょうぼうしゃ' : type === 'ambulance' ? 'きゅうきゅうしゃ' : 'パトカー';
    this.car.position.set(-1.6, 0, START_Z);
    this.car.rotation.y = Math.PI;
    this.vehicleSlot.add(this.car);
  }

  private setLight(active: 'red' | 'yellow' | 'green'): void {
    if (!this.yellowLamp || !this.greenLamp) return;
    this.context?.world.requestFrame();
    for (const [lamp, color, on] of [
      [this.lamp, '#ff5252', active === 'red'],
      [this.yellowLamp, '#ffca28', active === 'yellow'],
      [this.greenLamp, '#00e676', active === 'green'],
    ] as const) {
      lamp.material.color.set(on ? color : '#1b2935');
      lamp.material.emissiveIntensity = on ? 1 : 0.05;
    }
  }

  private startSignal(): void {
    if (!this.context || this.isGo || this.cautionTimer !== undefined || Number.isFinite(this.resetAt)) return;
    this.setLight('yellow');
    this.context.prompt('signalHintCaution');
    this.cautionTimer = window.setTimeout(() => {
      this.cautionTimer = undefined;
      if (!this.context) return;
      this.isGo = true;
      this.departureAt = performance.now();
      this.nextSirenAt = this.departureAt;
      this.cameraStartZ = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 0 : this.context.world.camera.position.z;
      this.setLight('green');
      this.context.prompt('signalHintGo');
      this.context.speak('あお！ ' + this.vehicleLabel + '、ごー！');
      this.signalFlashColor.set('#00e676');
      this.signalFlashUntil = this.departureAt + 420;
    }, 350);
  }

  private update(delta: number): boolean {
    if (!this.context || !this.greenLamp) return false;
    const time = performance.now() / 1000;
    if (this.signalFlash) {
      this.signalFlash.color.copy(this.signalFlashColor);
      const remaining = this.signalFlashUntil - performance.now();
      this.signalFlash.intensity = remaining > 0 ? (remaining / 420) * 4.2 : 0;
    }
    if (time >= this.resetAt) {
      this.reset();
      return false;
    }
    if (this.isGo) {
      const car = this.car;
      if (!car) return false;
      // A short drive past the crossing. Elapsed time also works on slow GPUs.
      const now = performance.now();
      const t = Math.min(1, (now - this.departureAt) / DRIVE_MS);
      this.currentSpeed = (DRIVE_LENGTH * 1000 / DRIVE_MS) * (0.2 + 2.4 * t * t);
      const next = DRIVE_LENGTH * (0.2 * t + 0.8 * t * t * t);
      const move = next - this.distance;
      this.distance = next;
      car.position.z = START_Z - next;
      // Ease forward with the car before it pulls away. Keep the signal
      // and road in view, including when another game is selected mid-ride.
      if (this.cameraStartZ) {
        this.context.world.camera.position.z = this.cameraStartZ - 4 * Math.sin(Math.PI * t) ** 2;
      }
      car.position.y = Math.sin(time * 13) * 0.022;
      if (t < 1 && now >= this.nextSirenAt) {
        this.context.sfx(this.vehicleLabel === 'パトカー' ? 'policeSiren' : 'siren');
        this.nextSirenAt = now + (this.vehicleLabel === 'パトカー' ? 620 : 740);
      }
      car.rotation.y = Math.PI + Math.sin(time * 9) * 0.025;
      this.tireMarkTimer -= delta;
      if (this.tireMarkTimer <= 0) {
        this.tireMarkTimer = 1.1 / this.currentSpeed;
        this.spawnTireMarks(car);
      }
      if (this.beacon) {
        this.beaconPulse += delta * 9;
        const pulse = (Math.sin(this.beaconPulse) + 1) / 2;
        this.beacon.intensity = pulse * 3.4;
        const leftPhase = Math.sin(this.beaconPulse) > 0 ? 1.6 : 0.12;
        const rightPhase = leftPhase > 1 ? 0.12 : 1.6;
        if (this.leftLamp) {
          this.leftLamp.material.emissive.set(leftPhase > 1 ? this.beaconColors[0]! : '#4b5563');
          this.leftLamp.material.emissiveIntensity = leftPhase > 1 ? 2.2 : 0.3;
        }
        if (this.rightLamp) {
          this.rightLamp.material.emissive.set(rightPhase > 1 ? this.beaconColors[1]! : '#4b5563');
          this.rightLamp.material.emissiveIntensity = rightPhase > 1 ? 2.2 : 0.3;
        }
      }
      for (const wheel of this.wheels) {
        wheel.rotation.x -= move / 0.41;
      }
      if (this.hoseReel) {
        this.hoseReel.rotation.x -= delta * 2.6;
      }
      if (t >= 1) {
        this.resetAt = time + 0.65;
        this.isGo = false;
        this.currentSpeed = 0;
        car.visible = false;
        this.context.sfx('chime');
        this.context.complete();
        this.context.speak('よくできたね！');
        this.hud?.setProgress(1, 1);
        car.getWorldPosition(this.tmpVector);
        this.tmpVector.y += 1;
        this.particles?.burst({ x: this.tmpVector.x, y: this.tmpVector.y, z: this.tmpVector.z }, { count: 5 });
        this.cameraPulse?.trigger();
      }
    }
    this.particles?.update(delta);
    this.cameraPulse?.update(delta);
    // Leave a single red or yellow frame on screen while waiting.
    return this.isGo || Number.isFinite(this.resetAt);
  }

  private spawnTireMarks(car: THREE.Group): void {
    if (!this.context) return;
    for (const side of [-0.44, 0.44]) {
      const material = new THREE.MeshBasicMaterial({
        color: '#37474f',
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
      });
      const mark = new THREE.Mesh(this.tireMarkGeometry, material);
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(car.position.x + side, 0.02, car.position.z + 1.08);
      this.context.world.scene.add(mark);
      this.tireMarks.push(mark);
    }
    while (this.tireMarks.length > 34) {
      const oldest = this.tireMarks.shift();
      if (oldest) removeAndDispose(oldest);
    }
  }

  private reset(): void {
    this.resetAt = Number.POSITIVE_INFINITY;
    this.setLight('red');
    this.hud?.setProgress(0, 1);
    this.distance = 0;
    this.currentSpeed = 0;
    this.clearTireMarks();
    this.particles?.clear();
    this.cameraPulse?.dispose();
    this.context?.world.setCameraPreset('drive');
    this.tireMarkTimer = 0;
    this.signalFlashUntil = 0;
    this.createRandomVehicle();
  }
}
