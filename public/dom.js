// View helpers shared by the list mode and the call mode.
export const el = (id) => document.getElementById(id);
export const EASE_OUT = 'cubic-bezier(.2, .8, .2, 1)';

/** Shrinks the font until the content fits, down to `minScale` times the original size. */
export function shrinkToFit(element, overflows, minScale) {
  element.style.fontSize = '';
  const original = parseFloat(getComputedStyle(element).fontSize);
  for (let scale = 0.95; overflows() && scale >= minScale; scale -= 0.05) element.style.fontSize = `${original * scale}px`;
}
