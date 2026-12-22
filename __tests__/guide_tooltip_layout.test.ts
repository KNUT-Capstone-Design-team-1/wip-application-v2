import { computeTooltipLayout } from '../src/features/guide/utils/guide_tooltip_layout';

describe('guide_tooltip_layout', () => {
  it('centers standalone step vertically and clamps within safe area on small screens (375x667)', () => {
    const layout = computeTooltipLayout({
      rect: null,
      cardHeight: 380,
      step: { id: 'img.guide', description: 'desc', standalone: true },
      windowWidth: 375,
      windowHeight: 667,
      insetTop: 20,
      insetBottom: 0,
      defaultPadding: 8,
    });

    expect(layout.isStandalone).toBe(true);
    expect(layout.top).toBeGreaterThanOrEqual(20 + 16);
    expect(layout.top + 380).toBeLessThanOrEqual(667 - 16);
    expect(layout.maxCardHeight).toBeLessThanOrEqual(667 - 20 - 32);
  });

  it('caps standalone card width on tablet screens (width 820)', () => {
    const layout = computeTooltipLayout({
      rect: null,
      cardHeight: 360,
      step: { id: 'img.guide', description: 'desc', standalone: true },
      windowWidth: 820,
      windowHeight: 1180,
      insetTop: 24,
      insetBottom: 20,
      defaultPadding: 8,
    });

    expect(layout.isStandalone).toBe(true);
    expect(layout.maxCardWidth).toBeLessThanOrEqual(420);
  });

  it('preserves existing spotlight cutout layout for non-standalone target steps', () => {
    const layout = computeTooltipLayout({
      rect: { x: 20, y: 500, width: 320, height: 52 },
      cardHeight: 180,
      step: { id: 'img.search', description: 'desc' },
      windowWidth: 360,
      windowHeight: 780,
      insetTop: 44,
      insetBottom: 34,
      defaultPadding: 8,
    });

    expect(layout.isStandalone).toBe(false);
    expect(layout.cutout).toEqual({ x: 12, y: 492, width: 336, height: 68 });
    expect(layout.side).toBe('top');
  });
});
