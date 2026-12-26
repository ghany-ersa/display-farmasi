const PAUSE = 5; // seconds, at the top and at the bottom

/** Computes the next position: rest at the top, scroll down slowly, rest at the bottom, glide back up. */
export function step({ position, pause, rising }, seconds, max, speed) {
  if (max <= 1) return { position: 0, pause: PAUSE };
  if (position > max) return { position: max, pause: PAUSE }; // the list got shorter
  if (rising) {
    // Fast at first, slowing near the top.
    const next = position - Math.max(speed * 3, position * 3) * seconds;
    return next > 0 ? { position: next, pause: 0, rising } : { position: 0, pause: PAUSE };
  }
  if (pause > 0) {
    const left = pause - seconds;
    if (left > 0) return { position, pause: left };
    return position >= max ? { position, pause: 0, rising: true } : { position, pause: 0 };
  }
  const next = Math.min(max, position + speed * seconds);
  return { position: next, pause: next >= max ? PAUSE : 0 };
}

/** Scrolls `content` inside `frame`. Stops while `paused()` is true. Returns a function that reads the position. */
export function autoScroll(frame, content, paused) {
  let state = { position: 0, pause: PAUSE };
  let last = performance.now();
  requestAnimationFrame(function draw(now) {
    const seconds = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (!paused()) {
      // 30 pixels/second on a 1080p screen, proportional on other sizes.
      state = step(state, seconds, content.offsetHeight - frame.clientHeight, innerHeight / 36);
      content.style.transform = `translateY(${-state.position}px)`;
    }
    requestAnimationFrame(draw);
  });
  return () => state.position;
}
