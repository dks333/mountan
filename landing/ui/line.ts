export type Point = readonly [x: number, y: number];

const round = (value: number) => +value.toFixed(2);

export function line(points: readonly Point[]): string {
  const slopes = points.slice(1).map(([x, y], index) => {
    const [fromX, fromY] = points[index] ?? [x, y];
    return x === fromX ? 0 : (y - fromY) / (x - fromX);
  });
  const leans = points.map((_, index) => {
    const before = slopes[index - 1] ?? slopes[index] ?? 0;
    const after = slopes[index] ?? before;
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  });
  return points
    .map(([x, y], index) => {
      const from = points[index - 1];
      if (!from) return `M${round(x)},${round(y)}`;
      const third = (x - from[0]) / 3;
      return `C${[
        from[0] + third,
        from[1] + (leans[index - 1] ?? 0) * third,
        x - third,
        y - (leans[index] ?? 0) * third,
        x,
        y,
      ]
        .map(round)
        .join(",")}`;
    })
    .join("");
}
