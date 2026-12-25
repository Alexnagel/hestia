// The buttons on a title's own page.
import { createDiv } from './dom';
import { PLEX_APP } from './glasshouse';
import { openApp, playTitle } from './opening';
import { state } from './state';
import type { Title } from './types';

interface Button {
  label: string;
  press: () => void;
}

export function detailButtons(title: Title): Button[] {
  return [
    { label: title.progress ? 'Resume' : 'Play', press: () => playTitle(title) },
    { label: 'Open Plex', press: () => openApp(PLEX_APP) },
  ];
}

export function createDetailButtons(title: Title): HTMLElement {
  const container = createDiv();
  container.id = 'acts';
  detailButtons(title).forEach(({ label }, index) => {
    const button = createDiv('act', label);
    button.dataset.button = String(index);
    container.append(button);
  });
  return container;
}

export function highlightDetailButton(): void {
  document
    .querySelectorAll('#acts .act')
    .forEach((button, index) => button.classList.toggle('on', index === state.detailButton));
}
