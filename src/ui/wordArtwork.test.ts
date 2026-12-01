import { describe, expect, it } from 'vitest';
import {
  createWordVisualElement,
  getAvailableArtworkKeys,
  resolveArtworkKey,
} from './wordArtwork';

function withFakeSvgDocument<T>(run: () => T): T {
  const prev = (globalThis as { document?: unknown }).document;
  const makeFakeEl = (tag: string) => {
    const attrs: Record<string, string> = {};
    const children: unknown[] = [];
    return {
      tagName: tag,
      attrs,
      children,
      innerHTML: '',
      textContent: '',
      setAttribute(name: string, value: string) {
        attrs[name] = value;
      },
      append(...nodes: unknown[]) {
        children.push(...nodes);
      },
    };
  };

  (globalThis as { document: unknown }).document = {
    createElementNS: (_ns: string, tag: string) => makeFakeEl(tag),
  };

  try {
    return run();
  } finally {
    if (prev === undefined) {
      delete (globalThis as { document?: unknown }).document;
    } else {
      (globalThis as { document?: unknown }).document = prev;
    }
  }
}

describe('wordArtwork', () => {
  it('resolves artwork keys from iconId or word name', () => {
    expect(resolveArtworkKey({ word: 'cat' })).toBe('cat');
    expect(resolveArtworkKey({ word: 'kitten', iconId: 'cat' })).toBe('cat');
    expect(resolveArtworkKey({ word: 'because' })).toBeNull();
    expect(getAvailableArtworkKeys()).toContain('rocket');
  });

  it('creates custom inline SVG artwork for known words and procedural medallions for others', () => {
    withFakeSvgDocument(() => {
      const rocketSvg = createWordVisualElement({
        id: 'starter-rocket',
        word: 'rocket',
        hint: 'Spacecraft',
        sentence: 'The rocket zoomed.',
        difficulty: 'hard',
        emoji: '🚀',
      }) as unknown as {
        attrs: Record<string, string>;
        innerHTML: string;
        children: unknown[];
      };

      expect(rocketSvg.attrs.viewBox).toBe('0 0 96 96');
      expect(rocketSvg.attrs['aria-label']).toBe('rocket illustration');
      expect(rocketSvg.innerHTML).toContain('<path');

      const fallbackSvg = createWordVisualElement({
        id: 'starter-because',
        word: 'because',
        hint: 'For the reason that',
        sentence: 'We stayed inside because it rained.',
        difficulty: 'hard',
        emoji: '🌨️',
      }) as unknown as {
        attrs: Record<string, string>;
        children: { tagName: string; textContent: string }[];
      };

      expect(fallbackSvg.attrs.viewBox).toBe('0 0 96 96');
      expect(fallbackSvg.children.length).toBe(4);
      expect(fallbackSvg.children[3].textContent).toBe('🌨️');
    });
  });
});
