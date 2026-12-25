// Glass that bends what is behind it. For each panel size this draws a map of a
// rounded lens edge once; the browser then uses it to shift the backdrop's pixels.
import { context2d } from './dom';
import type { GlassStyle } from './types';

const SVG = 'http://www.w3.org/2000/svg';
/** The map is drawn at half size: the edge is smooth, so nobody sees the difference. */
const MAP_SCALE = 0.5;
/** The map value that leaves a pixel where it is. */
const NO_SHIFT = 128;
const MAX_SHIFT = 127;

const lensIds = new Set<string>();
let style: GlassStyle = 'full';

function createSvg(name: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  return element;
}

/** Red moves a pixel sideways and green moves it up or down, most at the very edge of the panel. */
function drawLensMap(width: number, height: number, radius: number, bezel: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * MAP_SCALE));
  canvas.height = Math.max(1, Math.round(height * MAP_SCALE));
  const context = context2d(canvas);
  const image = context.createImageData(canvas.width, canvas.height);

  let offset = 0;
  for (let row = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++) {
      // The pixel's place, measured from the middle of the panel
      const x = (column + 0.5) / MAP_SCALE - width / 2;
      const y = (row + 0.5) / MAP_SCALE - height / 2;
      const edge = nearestEdge(
        Math.abs(x) - (width / 2 - radius),
        Math.abs(y) - (height / 2 - radius),
        radius,
      );

      const closeness = Math.max(0, Math.min(1, 1 - edge.distance / bezel));
      const bend = 1 - Math.sqrt(1 - closeness * closeness);
      image.data[offset] = NO_SHIFT - MAX_SHIFT * bend * edge.normalX * (x < 0 ? -1 : 1);
      image.data[offset + 1] = NO_SHIFT - MAX_SHIFT * bend * edge.normalY * (y < 0 ? -1 : 1);
      image.data[offset + 2] = NO_SHIFT;
      image.data[offset + 3] = 255;
      offset += 4;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas.toDataURL();
}

/** How far a point is from a rounded rectangle's edge, and which way that edge faces. */
function nearestEdge(
  pastCornerX: number,
  pastCornerY: number,
  radius: number,
): { distance: number; normalX: number; normalY: number } {
  if (pastCornerX > 0 && pastCornerY > 0) {
    const length = Math.sqrt(pastCornerX * pastCornerX + pastCornerY * pastCornerY) || 1;
    return { distance: radius - length, normalX: pastCornerX / length, normalY: pastCornerY / length };
  }
  if (pastCornerX > pastCornerY) return { distance: radius - pastCornerX, normalX: 1, normalY: 0 };
  return { distance: radius - pastCornerY, normalX: 0, normalY: 1 };
}

/** The id of the SVG filter for this panel size, made the first time it is needed. */
function lensFor(width: number, height: number, radius: number): string {
  const id = `lens-${width}-${height}-${radius}`;
  if (lensIds.has(id)) return id;
  lensIds.add(id);

  const area = { x: 0, y: 0, width, height };
  const filter = createSvg('filter', {
    id,
    ...area,
    filterUnits: 'userSpaceOnUse',
    primitiveUnits: 'userSpaceOnUse',
    'color-interpolation-filters': 'sRGB',
  });
  const map = drawLensMap(width, height, radius, Math.min(34, height / 2.4));
  filter.append(
    createSvg('feImage', { href: map, ...area, result: 'map', preserveAspectRatio: 'none' }),
    createSvg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 5, result: 'blurred' }),
    createSvg('feDisplacementMap', {
      in: 'blurred',
      in2: 'map',
      scale: 96,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
    }),
  );
  document.getElementById('lenses')?.append(filter);
  return id;
}

function backdropFilter(panel: HTMLElement): string {
  const width = panel.offsetWidth;
  const height = panel.offsetHeight;
  if (style === 'blur') return 'blur(16px) saturate(1.6)';
  if (style === 'full' && width && height) {
    const cornerRadius = parseFloat(getComputedStyle(panel).borderTopLeftRadius) || 0;
    const lens = lensFor(width, height, Math.min(cornerRadius, height / 2));
    return `url(#${lens}) saturate(1.55) brightness(1.06)`;
  }
  return 'none';
}

/** Fits the glass to a panel. Call it again whenever the panel changes size. */
export function applyGlass(panel: HTMLElement): void {
  panel.style.backdropFilter = backdropFilter(panel);
}

export function setGlassStyle(newStyle: GlassStyle): void {
  style = newStyle;
  document.documentElement.className = `g-${newStyle}`;
  document.querySelectorAll<HTMLElement>('.glass').forEach(applyGlass);
}
