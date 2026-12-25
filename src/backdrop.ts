// The picture or colour that fills the screen behind everything.
import { byId, context2d } from './dom';
import { DEFAULT_GLOW } from './colours';

/** A tiny copy of the backdrop, stretched over the screen by CSS as a blurred version. */
const SOFT_WIDTH = 64;
const SOFT_HEIGHT = 36;
/** A little longer than the fade between two backdrops in hestia.css. */
const FADE_MS = 900;

const softCanvas = byId<HTMLCanvasElement>('soft');
const layers = document.querySelectorAll<HTMLElement>('.bg');
let visibleLayer = 0;
let clearTimer = 0;
let latestRequest = 0;

/** Fades to a picture, or to a glow in the given colour if there is none or it fails to load. */
export function showBackdrop(pictureUrl: string | null, glow = DEFAULT_GLOW): void {
  const request = ++latestRequest;
  if (!pictureUrl) {
    showGlow(glow);
    return;
  }
  const picture = new Image();
  picture.onload = () => {
    if (request === latestRequest) showPicture(picture);
  };
  picture.onerror = () => {
    if (request === latestRequest) showGlow(glow);
  };
  picture.src = pictureUrl;
}

function showPicture(picture: HTMLImageElement): void {
  fadeTo(`url("${picture.src}") center / cover`);
  context2d(softCanvas).drawImage(picture, 0, 0, SOFT_WIDTH, SOFT_HEIGHT);
}

function showGlow(glow: string): void {
  fadeTo(
    `radial-gradient(90% 120% at 72% 8%, ${glow}, rgba(0,0,0,0) 72%), linear-gradient(160deg, #1a1e29, #06070a)`,
  );
  const context = context2d(softCanvas);
  context.fillStyle = '#0c0e14';
  context.fillRect(0, 0, SOFT_WIDTH, SOFT_HEIGHT);
  const gradient = context.createRadialGradient(46, 3, 0, 46, 3, 48);
  gradient.addColorStop(0, glow);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, SOFT_WIDTH, SOFT_HEIGHT);
}

function fadeTo(background: string): void {
  const previous = layers[visibleLayer];
  visibleLayer = 1 - visibleLayer;
  const next = layers[visibleLayer];
  next.style.background = background;
  next.classList.add('on');
  previous.classList.remove('on');

  // Give the old picture's memory back once it has faded out
  clearTimeout(clearTimer);
  clearTimer = setTimeout(() => {
    if (!previous.classList.contains('on')) previous.style.background = '';
  }, FADE_MS);
}
