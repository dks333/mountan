export type Camera = {
  x: number;
  y: number;
  zoom: number;
};

export type Size = {
  width: number;
  height: number;
};

const MIN = 0.1;
const MAX = 4;
const STOPS = [MIN, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, MAX];

const SIDE = 24;
const TOP = 48;

export function zoomAt(
  from: Camera,
  zoom: number,
  at: { x: number; y: number },
): Camera {
  const next = Math.min(MAX, Math.max(MIN, zoom));
  const by = next / from.zoom;
  return {
    zoom: next,
    x: at.x - (at.x - from.x) * by,
    y: at.y - (at.y - from.y) * by,
  };
}

export const nextStop = (zoom: number, direction: 1 | -1) =>
  (direction > 0
    ? STOPS.find((s) => s > zoom + 0.01)
    : STOPS.findLast((s) => s < zoom - 0.01)) ?? zoom;

export function fitTo(content: Size, room: Size, least: number): Camera {
  const wide = (room.width - SIDE * 2) / content.width;
  const tall = (room.height - TOP * 2) / content.height;
  const zoom = Math.max(MIN, Math.min(1, wide, Math.max(tall, least)));
  const spare = room.height - content.height * zoom;
  return {
    zoom,
    x: Math.round((room.width - content.width * zoom) / 2),
    y: Math.round(Math.max(TOP, spare / 2)),
  };
}
