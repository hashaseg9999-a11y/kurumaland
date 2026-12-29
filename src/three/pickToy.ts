import { Vector3, type Object3D, type Raycaster } from 'three';
import type { World3D } from './contracts';

/** Aiming at a roof centre should work even behind another car. Otherwise
 * prefer a direct hit, then accept the nearest centre within an
 * 80 CSS pixel square so that a small or foreshortened toy stays reachable. */
export function pickToy<T>(
  world: World3D,
  event: PointerEvent,
  raycaster: Raycaster,
  items: T[],
  objectOf: (item: T) => Object3D,
  height = 0,
): T | undefined {
  const objects = items.map(objectOf);
  const rect = world.renderer.domElement.getBoundingClientRect();
  const centre = new Vector3();
  let nearest: T | undefined;
  let distance = Infinity;
  for (const [i, object] of objects.entries()) {
    object.getWorldPosition(centre);
    centre.y += height * object.scale.y;
    centre.project(world.camera);
    if (Math.abs(centre.z) > 1) continue;
    const dx = rect.left + (1 + centre.x) * rect.width / 2 - event.clientX;
    const dy = rect.top + (1 - centre.y) * rect.height / 2 - event.clientY;
    const d = dx * dx + dy * dy;
    if (Math.abs(dx) <= 40 && Math.abs(dy) <= 40 && d < distance) {
      nearest = items[i];
      distance = d;
    }
  }
  if (distance <= 18 * 18) return nearest;
  let hit: Object3D | null = raycaster.intersectObjects(objects, true)[0]?.object ?? null;
  while (hit) {
    const index = objects.indexOf(hit);
    if (index !== -1) return items[index];
    hit = hit.parent;
  }
  return nearest;
}
