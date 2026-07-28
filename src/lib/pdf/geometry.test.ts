import { describe, expect, it } from "vitest";
import {
  displayPointToMedia,
  displayRectToMediaBox,
  displaySize,
  isQuarterTurned,
  normalizeRotation,
  type Box,
} from "./geometry";

const WIDTH = 400;
const HEIGHT = 600;
const ANGLES = [0, 90, 180, 270] as const;

describe("normalizeRotation", () => {
  it("folds any angle onto a quarter turn", () => {
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(-450)).toBe(270);
  });

  it("rounds off-axis angles to the nearest quarter", () => {
    expect(normalizeRotation(89)).toBe(90);
    expect(normalizeRotation(46)).toBe(90);
    expect(normalizeRotation(44)).toBe(0);
  });
});

describe("displaySize", () => {
  it("swaps the axes on a quarter turn and leaves them otherwise", () => {
    expect(displaySize(WIDTH, HEIGHT, 0)).toEqual({ width: WIDTH, height: HEIGHT });
    expect(displaySize(WIDTH, HEIGHT, 180)).toEqual({ width: WIDTH, height: HEIGHT });
    expect(displaySize(WIDTH, HEIGHT, 90)).toEqual({ width: HEIGHT, height: WIDTH });
    expect(displaySize(WIDTH, HEIGHT, 270)).toEqual({ width: HEIGHT, height: WIDTH });
  });

  it("agrees with isQuarterTurned", () => {
    for (const angle of ANGLES) {
      const swapped = displaySize(WIDTH, HEIGHT, angle).width === HEIGHT;
      expect(swapped).toBe(isQuarterTurned(angle));
    }
  });
});

describe("displayPointToMedia", () => {
  it("puts the display origin on a media corner, whatever the rotation", () => {
    const corners = ANGLES.map((angle) =>
      displayPointToMedia(0, 0, WIDTH, HEIGHT, angle),
    );
    for (const corner of corners) {
      expect([0, WIDTH]).toContain(corner.x);
      expect([0, HEIGHT]).toContain(corner.y);
    }
  });

  it("keeps every display point inside the media box", () => {
    for (const angle of ANGLES) {
      const view = displaySize(WIDTH, HEIGHT, angle);
      for (const [dx, dy] of [
        [0, 0],
        [view.width, 0],
        [0, view.height],
        [view.width, view.height],
        [view.width / 2, view.height / 3],
      ]) {
        const point = displayPointToMedia(dx, dy, WIDTH, HEIGHT, angle);
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(WIDTH);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(HEIGHT);
      }
    }
  });
});

describe("displayRectToMediaBox", () => {
  const halves: Array<[string, Box]> = [
    ["top half", { x: 0, y: 0, width: 1, height: 0.5 }],
    ["left half", { x: 0, y: 0, width: 0.5, height: 1 }],
    ["middle", { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }],
  ];

  it.each(ANGLES)("preserves area at %i degrees", (angle) => {
    const view = displaySize(WIDTH, HEIGHT, angle);
    for (const [, fraction] of halves) {
      const box = displayRectToMediaBox(
        {
          x: fraction.x * view.width,
          y: fraction.y * view.height,
          width: fraction.width * view.width,
          height: fraction.height * view.height,
        },
        WIDTH,
        HEIGHT,
        angle,
      );
      const expected = fraction.width * fraction.height * WIDTH * HEIGHT;
      expect(box.width * box.height).toBeCloseTo(expected, 6);
    }
  });

  it.each(ANGLES)("stays within the page at %i degrees", (angle) => {
    const view = displaySize(WIDTH, HEIGHT, angle);
    const box = displayRectToMediaBox(
      { x: 10, y: 20, width: view.width - 30, height: view.height - 40 },
      WIDTH,
      HEIGHT,
      angle,
    );
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(WIDTH);
    expect(box.y + box.height).toBeLessThanOrEqual(HEIGHT);
  });

  it("maps the whole page onto the whole page", () => {
    for (const angle of ANGLES) {
      const view = displaySize(WIDTH, HEIGHT, angle);
      const box = displayRectToMediaBox(
        { x: 0, y: 0, width: view.width, height: view.height },
        WIDTH,
        HEIGHT,
        angle,
      );
      expect(box).toEqual({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
    }
  });

  it("takes the top of the page to the top of the page", () => {
    // Unrotated, display y runs down and media y runs up, so the top strip is
    // the high-y end of the media box.
    const box = displayRectToMediaBox(
      { x: 0, y: 0, width: WIDTH, height: 100 },
      WIDTH,
      HEIGHT,
      0,
    );
    expect(box).toEqual({ x: 0, y: HEIGHT - 100, width: WIDTH, height: 100 });
  });
});
