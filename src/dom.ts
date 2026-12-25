/** The stage is always laid out at this size, and scaled to fit the screen. */
export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/** An element that index.html is known to contain. */
export function byId<Type extends HTMLElement = HTMLElement>(id: string): Type {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element as Type;
}

export const stage = byId('stage');

export function create<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className = '',
  text?: string,
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export function createDiv(className = '', text?: string): HTMLDivElement {
  return create('div', className, text);
}

export function context2d(
  canvas: HTMLCanvasElement,
  options?: CanvasRenderingContext2DSettings,
): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', options);
  if (!context) throw new Error('no 2D canvas');
  return context;
}

export function clamp(value: number, lowest: number, highest: number): number {
  return Math.max(lowest, Math.min(highest, value));
}

export interface StageBox {
  left: number;
  top: number;
  width: number;
  height: number;
  centreX: number;
}

/** Where an element is on the 1920 x 1080 stage, however large the stage is drawn. */
export function boxOnStage(element: Element): StageBox {
  const stageBox = stage.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const scale = STAGE_WIDTH / stageBox.width;
  const left = (box.left - stageBox.left) * scale;
  const width = box.width * scale;
  return {
    left,
    top: (box.top - stageBox.top) * scale,
    width,
    height: box.height * scale,
    centreX: left + width / 2,
  };
}

export function fitStageToWindow(): void {
  const scale = Math.min(innerWidth / STAGE_WIDTH, innerHeight / STAGE_HEIGHT);
  stage.style.transform = Math.abs(scale - 1) < 0.002 ? '' : `scale(${scale})`;
}
