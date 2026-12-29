// Use one selection model for tapping and dragging. A missed drop leaves the
// car selected, so the next finger can finish the trip without starting over.
export function installParking<K extends string>(
  board: HTMLElement,
  signal: AbortSignal,
  cars: Map<K, HTMLButtonElement>,
  spaces: Map<K, HTMLElement>,
  onPick: (key: K) => void,
  onPark: (key: K, space: HTMLElement) => void,
  onFull: () => void,
): void {
  let selected: K | null = null;
  let drag: { id: number; x: number; y: number; car: HTMLButtonElement } | null = null;
  const options = { signal };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const select = (key: K | null): void => {
    selected = key;
    cars.forEach((car, k) => car.classList.toggle('is-picked', k === key));
    spaces.forEach(space => space.classList.remove('is-target', 'is-open'));
  };

  const park = (key: K, space: HTMLElement): void => {
    const car = cars.get(key);
    const image = car?.querySelector('img');
    if (!car || !image || car.dataset.parked === 'true') return;
    const from = image.getBoundingClientRect();
    select(null);
    car.dataset.parked = 'true';
    car.style.visibility = 'hidden';
    car.style.transform = '';
    space.dataset.parked = 'true';
    space.classList.add('is-parked');
    // Anchor the parked car to the space even after a window resize.
    image.className = 'parked-toy';
    space.append(image);
    const to = image.getBoundingClientRect();
    const dx = from.left + (from.width - to.width) / 2 - to.left;
    const dy = from.top + (from.height - to.height) / 2 - to.top;
    image.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})` },
      { transform: `translate(${dx * .5}px, ${dy * .4}px) rotate(${Math.sign(-dx) * 7}deg)` },
      { transform: 'none' },
    ], { duration: reduced ? 0 : 380, easing: 'ease-out' });
    onPark(key, space);
    if ([...cars.values()].every(item => item.dataset.parked === 'true')) onFull();
  };

  const nudge = (): void => {
    if (selected === null) return;
    const car = cars.get(selected);
    if (!car) return;
    const from = car.style.transform;
    car.style.transform = '';
    if (!reduced) car.animate([{ transform: from || 'none' }, { transform: 'none' }], {duration: 230});
    // Let the child compare first. Show one stronger cue after a miss.
    spaces.get(selected)?.classList.add('is-open');
  };

  board.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0 || !(event.target instanceof Element)) return;
    for (const [key, car] of cars) {
      if (!car.contains(event.target) || car.dataset.parked === 'true') continue;
      event.preventDefault();
      car.getAnimations().forEach(animation => animation.cancel());
      car.setPointerCapture(event.pointerId);
      select(key);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, car };
      onPick(key);
      return;
    }
    for (const [key, space] of spaces) {
      if (!space.contains(event.target) || space.dataset.parked === 'true') continue;
      if (selected === key) park(key, space);
      else if (selected !== null) nudge();
      else {
        // Knock on an empty door, even before picking up a car.
        space.classList.toggle('is-open');
        if (!reduced) space.animate([{translate:'0 0'}, {translate:'0 -6px'}, {translate:'0 0'}], 340);
      }
      return;
    }
  }, options);

  function move(event: PointerEvent): { moved: boolean; target?: HTMLElement } | null {
    if (!drag || event.pointerId !== drag.id || selected === null) return null;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 14) return { moved: false };
    drag.car.classList.add('is-dragging');
    drag.car.style.transform = `translate(${dx}px, ${dy}px) scale(1.06)`;
    const rect = drag.car.getBoundingClientRect();
    const target = spaces.get(selected)!;
    const goal = target.getBoundingClientRect();
    const near = (x: number, y: number): boolean =>
      Math.abs(x - goal.left - goal.width / 2) <= goal.width * .72 &&
      Math.abs(y - goal.top - goal.height / 2) <= goal.height * .72;
    const hit = near(event.clientX, event.clientY) || near(rect.left + rect.width / 2, rect.top + rect.height / 2);
    target.classList.toggle('is-target', hit);
    return hit ? { moved: true, target } : { moved: true };
  }

  board.addEventListener('pointermove', move, options);
  const finish = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id || selected === null) return;
    const result = event.type === 'pointerup' ? move(event) : null;
    const { car } = drag;
    drag = null;
    car.classList.remove('is-dragging');
    spaces.get(selected)?.classList.remove('is-target');
    if (result?.target) park(selected, result.target);
    else if (result?.moved) nudge();
    else {
      car.style.transform = '';
      if (!result) select(null);
    }
  };
  board.addEventListener('pointerup', finish, options);
  board.addEventListener('pointercancel', finish, options);
  board.addEventListener('lostpointercapture', finish, options);
}
