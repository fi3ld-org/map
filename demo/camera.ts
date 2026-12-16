import type { TreeLayout } from '../dist/index.js';

const viewport = document.getElementById('viewport')!;
const canvas = document.getElementById('canvas')!;
const background = document.getElementById('pan-area')!;
const world = document.getElementById('world')!;
const zoom = document.getElementById('zoom')!;
const zoomIn = document.querySelector<HTMLButtonElement>('#zoom-in')!;
const zoomOut = document.querySelector<HTMLButtonElement>('#zoom-out')!;

let bounds = { width: 0, height: 0 };
let scale = 1;
let automatic = true;
let left = 0;
let top = 0;

export function compact() {
  return viewport.clientWidth < 710 || viewport.clientHeight < 540;
}

function fitScale() {
  const horizontal = compact() ? 24 : 82;
  const vertical = compact() ? 90 : 116;
  return Math.min(
    (viewport.clientWidth - horizontal) / bounds.width,
    (viewport.clientHeight - vertical) / bounds.height,
    compact() ? 1.06 : 1.12,
  );
}

function setScale(value: number, center: boolean) {
  endPan();
  const { clientWidth: width, clientHeight: height } = viewport;
  const previousX = (viewport.scrollLeft + width / 2 - left) / scale;
  const previousY = (viewport.scrollTop + height / 2 - top) / scale;
  scale = Math.min(2, Math.max(.25, value));
  const padX = compact() ? 12 : 40;
  const padBottom = compact() ? 68 : 92;
  const contentWidth = bounds.width * scale + 2 * padX;
  const contentHeight = bounds.height * scale + 20 + padBottom;
  // Reserve room on both sides even at fit. The extra space is available to drag
  // and focus, but wheel scrolling stays with the page until the tree overflows.
  const w = Math.max(width, contentWidth) + 2 * Math.floor(width / 3);
  const h = Math.max(height, contentHeight) + 2 * Math.floor(height / 3);
  left = (w - bounds.width * scale) / 2;
  top = (h - bounds.height * scale - padBottom + 20) / 2;

  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  world.style.width = bounds.width + 'px';
  world.style.height = bounds.height + 'px';
  world.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
  viewport.classList.toggle('scrollable', contentWidth > width || contentHeight > height);
  viewport.scrollLeft = center ? (w - width) / 2 : left + previousX * scale - width / 2;
  viewport.scrollTop = center ? (h - height) / 2 : top + previousY * scale - height / 2;
  zoom.textContent = Math.round(scale * 100) + '%';
  zoomIn.disabled = scale >= 2;
  zoomOut.disabled = scale <= .25;
}

export function frame(nextBounds: TreeLayout<unknown>['bounds'], reset = false) {
  bounds = nextBounds;
  if (reset) automatic = true;
  if (automatic) {
    // At small widths keep the labels readable and allow native scrolling.
    setScale(Math.max(.72, fitScale()), true);
  } else {
    setScale(scale, false);
  }
}

export function show(button: HTMLElement) {
  const target = button.getBoundingClientRect();
  const view = viewport.getBoundingClientRect();
  const dx = target.left < view.left ? target.left - view.left - 14 :
    target.right > view.right ? target.right - view.right + 14 : 0;
  const dy = target.top < view.top ? target.top - view.top - 14 :
    target.bottom > view.bottom - 64 ? target.bottom - view.bottom + 66 : 0;
  viewport.scrollBy(dx, dy);
}

export function fit() {
  automatic = true;
  setScale(fitScale(), true);
}

export function adjustZoom(step: number) {
  automatic = false;
  setScale(step === 0 ? 1 : Math.round((scale + step) * 100) / 100, false);
}

zoomOut.addEventListener('click', () => adjustZoom(-.15));
zoomIn.addEventListener('click', () => adjustZoom(.15));
zoom.addEventListener('click', () => adjustZoom(0));
document.getElementById('fit-map')!.addEventListener('click', fit);

let pan: { x: number; y: number; id: number } | undefined;

function endPan(event?: PointerEvent) {
  if (!pan || (event && event.pointerId !== pan.id)) return;
  const { id } = pan;
  pan = undefined;
  viewport.classList.remove('dragging');
  if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
}

// Only the empty background owns a drag. A touch on a button can still scroll
// the page, and the browser remains in charge of pinch zoom.
background.addEventListener('pointerdown', event => {
  if (pan || event.button !== 0 || !event.isPrimary) return;
  event.preventDefault();
  viewport.setPointerCapture(event.pointerId);
  pan = { x: event.clientX + viewport.scrollLeft, y: event.clientY + viewport.scrollTop, id: event.pointerId };
  viewport.classList.add('dragging');
});
viewport.addEventListener('pointermove', event => {
  if (!pan || event.pointerId !== pan.id) return;
  if (!(event.buttons & 1)) return endPan(event);
  viewport.scrollTo(pan.x - event.clientX, pan.y - event.clientY);
});
viewport.addEventListener('pointerup', endPan);
viewport.addEventListener('pointercancel', endPan);
viewport.addEventListener('lostpointercapture', endPan);
window.addEventListener('blur', () => endPan());

viewport.addEventListener('keydown', event => {
  if (event.target !== viewport || event.altKey || event.metaKey || event.ctrlKey) return;
  const dx = event.key === 'ArrowLeft' ? -40 : event.key === 'ArrowRight' ? 40 : 0;
  const dy = event.key === 'ArrowUp' ? -40 : event.key === 'ArrowDown' ? 40 : 0;
  if (!dx && !dy) return;
  event.preventDefault();
  viewport.scrollBy(dx, dy);
});
