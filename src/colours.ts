// Colours taken from an app's icon: one to fill its wide tile, one to light the backdrop.
import { context2d } from './dom';

interface AppColours {
  tile: string;
  glow: string;
}

type Rgb = [number, number, number];

const DEFAULTS: AppColours = { tile: '#2a2d34', glow: 'rgb(96,112,140)' };
/** Icons are shrunk to this many pixels square before their colours are read. */
const SIZE = 16;

const coloursByApp = new Map<string, AppColours>();

export function tileColour(appId: string): string | undefined {
  return coloursByApp.get(appId)?.tile;
}

export function glowColour(appId: string | null): string | undefined {
  return appId === null ? undefined : coloursByApp.get(appId)?.glow;
}

export const DEFAULT_GLOW = DEFAULTS.glow;

/** Reads the icon's colours, once for each app. */
export function readColours(appId: string, icon: HTMLImageElement): AppColours {
  let colours = coloursByApp.get(appId);
  if (!colours) {
    try {
      colours = coloursFrom(shrink(icon));
    } catch {
      colours = DEFAULTS; // the browser refuses to read icons from another site
    }
    coloursByApp.set(appId, colours);
  }
  return colours;
}

function shrink(icon: HTMLImageElement): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const context = context2d(canvas, { willReadFrequently: true });
  context.drawImage(icon, 0, 0, SIZE, SIZE);
  return context.getImageData(0, 0, SIZE, SIZE).data;
}

function coloursFrom(pixels: Uint8ClampedArray): AppColours {
  const edge: Rgb[] = [];
  const sum: Rgb = [0, 0, 0];
  let totalWeight = 0.001; // never divide by zero

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const offset = (y * SIZE + x) * 4;
      const colour: Rgb = [pixels[offset], pixels[offset + 1], pixels[offset + 2]];
      const opacity = pixels[offset + 3] / 255;
      if (isNearEdge(x, y) && opacity > 0.9) edge.push(colour);

      // Vivid pixels count for more, so white and grey don't wash out the glow
      const weight = opacity * (Math.max(...colour) - Math.min(...colour));
      colour.forEach((value, channel) => (sum[channel] += value * weight));
      totalWeight += weight;
    }
  }

  const average = sum.map((value) => Math.round(value / totalWeight)) as Rgb;
  return {
    // The icon's own edge colour fills its wide tile, so a square icon reads as one drawn wide
    tile: edge.length > 24 ? toCss(median(edge)) : DEFAULTS.tile,
    glow: totalWeight > 1500 ? toCss(average) : DEFAULTS.glow,
  };
}

/** One pixel in from the border, which is often blurred. */
function isNearEdge(x: number, y: number): boolean {
  const last = SIZE - 2;
  return x === 1 || x === last || y === 1 || y === last;
}

/** The middle value of each channel. Unlike an average, it ignores a logo that touches the edge. */
function median(colours: Rgb[]): Rgb {
  const middle = colours.length >> 1;
  return [0, 1, 2].map(
    (channel) => colours.map((colour) => colour[channel]).sort((a, b) => a - b)[middle],
  ) as Rgb;
}

function toCss(colour: Rgb): string {
  return `rgb(${colour.join(',')})`;
}
