import { describe, expect, it } from "vitest";
import {
  displayPointToMedia,
  displayRectToMediaBox,
  displaySize,
  isQuarterTurned,
  mediaBoxToDisplayRect,
  mediaPointToDisplay,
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

describe("mediaPointToDisplay", () => {
  it("undoes displayPointToMedia at every rotation", () => {
    for (const angle of ANGLES) {
      const view = displaySize(WIDTH, HEIGHT, angle);
      for (const [dx, dy] of [
        [0, 0],
        [view.width, 0],
        [0, view.height],
        [view.width / 3, view.height / 7],
      ]) {
        const media = displayPointToMedia(dx, dy, WIDTH, HEIGHT, angle);
        const back = mediaPointToDisplay(media.x, media.y, WIDTH, HEIGHT, angle);
        expect(back.x).toBeCloseTo(dx, 6);
        expect(back.y).toBeCloseTo(dy, 6);
      }
    }
  });
});

describe("mediaBoxToDisplayRect", () => {
  it("shows an unrotated top strip at the top of the display", () => {
    const strip = mediaBoxToDisplayRect(
      { x: 0, y: HEIGHT - 100, width: WIDTH, height: 100 },
      WIDTH,
      HEIGHT,
      0,
    );
    expect(strip).toEqual({ x: 0, y: 0, width: WIDTH, height: 100 });
  });

  it("keeps the whole page whole at every rotation", () => {
    for (const angle of ANGLES) {
      const view = displaySize(WIDTH, HEIGHT, angle);
      expect(
        mediaBoxToDisplayRect({ x: 0, y: 0, width: WIDTH, height: HEIGHT }, WIDTH, HEIGHT, angle),
      ).toEqual({ x: 0, y: 0, ...view });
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

  it("round-trips through mediaBoxToDisplayRect at every rotation", () => {
    for (const angle of ANGLES) {
      const view = displaySize(WIDTH, HEIGHT, angle);
      const rect = {
        x: 0.1 * view.width,
        y: 0.2 * view.height,
        width: 0.5 * view.width,
        height: 0.3 * view.height,
      };
      const box = displayRectToMediaBox(rect, WIDTH, HEIGHT, angle);
      const back = mediaBoxToDisplayRect(box, WIDTH, HEIGHT, angle);
      expect(back.x).toBeCloseTo(rect.x, 6);
      expect(back.y).toBeCloseTo(rect.y, 6);
      expect(back.width).toBeCloseTo(rect.width, 6);
      expect(back.height).toBeCloseTo(rect.height, 6);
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
