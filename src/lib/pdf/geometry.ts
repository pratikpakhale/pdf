/**
 * PDF content lives in media space: origin bottom-left, y up, unrotated. What
 * the reader shows is media space turned clockwise by the page's /Rotate. Crop
 * rectangles and stamp positions are chosen against what the user can see, so
 * everything here converts between the two.
 *
 * Display space: origin top-left, y down, already rotated.
 */

export type Rotation = 0 | 90 | 180 | 270;

export type Box = { x: number; y: number; width: number; height: number };

export type Anchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export function normalizeRotation(angle: number): Rotation {
  const turn = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  return turn as Rotation;
}

export function isQuarterTurned(angle: number) {
  const turn = normalizeRotation(angle);
  return turn === 90 || turn === 270;
}

/** Size of the page as shown, given its unrotated media size. */
export function displaySize(width: number, height: number, angle: number) {
  return isQuarterTurned(angle)
    ? { width: height, height: width }
    : { width, height };
}

/**
 * Display point to media point. Derived by tracking where each media corner
 * lands once the page is turned clockwise:
 *   0°   media(0,0) → display top-left
 *   90°  media(0,0) → display top-left, with the page's x running downward
 *   180° media(0,0) → display top-right
 *   270° media(0,0) → display bottom-right
 */
export function displayPointToMedia(
  dx: number,
  dy: number,
  width: number,
  height: number,
  angle: number,
): { x: number; y: number } {
  switch (normalizeRotation(angle)) {
    case 90:
      return { x: dy, y: dx };
    case 180:
      return { x: width - dx, y: dy };
    case 270:
      return { x: width - dy, y: height - dx };
    default:
      return { x: dx, y: height - dy };
  }
}

/** Media point to display point. The inverse of `displayPointToMedia`. */
export function mediaPointToDisplay(
  mx: number,
  my: number,
  width: number,
  height: number,
  angle: number,
): { x: number; y: number } {
  switch (normalizeRotation(angle)) {
    case 90:
      return { x: my, y: mx };
    case 180:
      return { x: width - mx, y: my };
    case 270:
      return { x: height - my, y: width - mx };
    default:
      return { x: mx, y: height - my };
  }
}

/** A rectangle picked on screen, expressed as a media-space box. */
export function displayRectToMediaBox(
  rect: Box,
  width: number,
  height: number,
  angle: number,
): Box {
  const a = displayPointToMedia(rect.x, rect.y, width, height, angle);
  const b = displayPointToMedia(
    rect.x + rect.width,
    rect.y + rect.height,
    width,
    height,
    angle,
  );

  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}

/** A stored media-space box, back as the area it covers on screen. */
export function mediaBoxToDisplayRect(
  box: Box,
  width: number,
  height: number,
  angle: number,
): Box {
  const a = mediaPointToDisplay(box.x, box.y, width, height, angle);
  const b = mediaPointToDisplay(
    box.x + box.width,
    box.y + box.height,
    width,
    height,
    angle,
  );

  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}
