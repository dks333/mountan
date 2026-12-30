import type { MountanView } from "./client.js";

const ink = (percent: number) =>
  `color-mix(in srgb,var(--skeleton-ink) ${percent}%,transparent)`;

const MEDIA = "img,video,canvas,iframe,object,embed";

const CSS = `:root{--skeleton-ink:var(--color-text-primary,CanvasText);--skeleton-tone:${ink(20)};--skeleton-bar:${ink(11)}}
[data-skeleton]{user-select:none;cursor:default}
[data-skeleton] :not([data-known]){-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important;caret-color:transparent!important}
[data-skeleton] svg{filter:grayscale(1)}[data-skeleton] svg text{fill:transparent!important}
[data-skeleton] [data-mountan-solid]:not(svg){background:var(--skeleton-tone)!important;border-color:transparent!important}[data-skeleton] [data-mountan-edge]{border-color:var(--skeleton-tone)!important}[data-skeleton] svg[data-mountan-solid]{opacity:.3!important}
[data-skeleton] :is(${MEDIA}){visibility:hidden!important}
[data-skeleton-bars]{position:absolute;top:0;left:0;pointer-events:none}
[data-skeleton-status]{position:absolute;top:0;left:0;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
[data-skeleton-bars]>i{position:absolute;border-radius:4px;background:var(--skeleton-bar)}
@keyframes mountan-pulse{50%{opacity:.5}}
@media(prefers-reduced-motion:no-preference){[data-skeleton-bars],[data-skeleton]>:not([data-known]){animation:mountan-pulse 2s cubic-bezier(.4,0,.6,1) infinite!important}}`;

const never = () => new Promise<never>(() => undefined);

const no = () => Promise.resolve(false);

export const idleView = (view: MountanView): MountanView => ({
  ...view,
  canAsk: view.canAsk,
  reload: () => Promise.resolve(),
  callTool: never,
  tellAgent: no,
  askAgent: no,
  openLink: no,
});

type Box = { left: number; top: number; right: number; bottom: number };

function visiblePart(box: Box, start: Element, root: Element): Box | null {
  let { left, top, right, bottom } = box;
  for (
    let el: Element | null = start;
    el && el !== root;
    el = el.parentElement
  ) {
    if (getComputedStyle(el).overflow === "visible") continue;
    const edge = el.getBoundingClientRect();
    if (edge.width <= 1 || edge.height <= 1) return null;
    left = Math.max(left, edge.left);
    top = Math.max(top, edge.top);
    right = Math.min(right, edge.right);
    bottom = Math.min(bottom, edge.bottom);
  }
  return right - left > 1 && bottom - top > 1
    ? { left, top, right, bottom }
    : null;
}

const isShown = (el: Element) =>
  el.checkVisibility({ opacityProperty: true, visibilityProperty: true });

function linesOf(root: Element): Box[] {
  const lines: Box[] = [];
  const range = document.createRange();
  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode;
    const parent = text.parentElement;
    if (
      !parent ||
      !text.nodeValue?.trim() ||
      parent.closest("[data-known],script,style,template,option,textarea") ||
      !isShown(parent)
    )
      continue;
    const height = parseFloat(getComputedStyle(parent).fontSize) * 0.78;
    range.selectNodeContents(text);
    for (const rect of range.getClientRects()) {
      const box = visiblePart(rect, parent, root);
      if (!box) continue;
      const middle = (rect.top + rect.bottom) / 2;
      const line = {
        left: box.left,
        right: box.right,
        top: middle - height / 2,
        bottom: middle + height / 2,
      };
      const last = lines.at(-1);
      if (
        last &&
        Math.abs((last.top + last.bottom) / 2 - middle) < 3 &&
        line.left - last.right < 5 &&
        line.left >= last.left
      ) {
        last.right = Math.max(last.right, line.right);
        last.top = Math.min(last.top, line.top);
        last.bottom = Math.max(last.bottom, line.bottom);
      } else lines.push(line);
    }
  }
  return lines;
}

function colorReader() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  const known = new Map<string, readonly number[]>();

  const read = (color: string): readonly number[] => {
    const had = known.get(color);
    if (had) return had;
    let made: readonly number[] = [0, 0, 0, 0];
    if (pen && color !== "none" && !color.startsWith("url")) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      made = [...pen.getImageData(0, 0, 1, 1).data].map((part) => part / 255);
    }
    known.set(color, made);
    return made;
  };

  const light = ([red = 0, green = 0, blue = 0]: readonly number[]) =>
    0.3 * red + 0.59 * green + 0.11 * blue;

  return (color: string, ink: string) => {
    const parts = read(color);
    const [red = 0, green = 0, blue = 0, alpha = 0] = parts;
    const vivid = Math.max(red, green, blue) - Math.min(red, green, blue);
    return (
      alpha > 0.5 &&
      (vivid > 0.25 || Math.abs(light(parts) - light(read(ink))) < 0.5)
    );
  };
}

function clearMarks(root: Element) {
  for (const el of root.querySelectorAll(
    "[data-mountan-solid],[data-mountan-edge]",
  )) {
    el.removeAttribute("data-mountan-solid");
    el.removeAttribute("data-mountan-edge");
  }
}

function markSolid(root: Element, stands: ReturnType<typeof colorReader>) {
  const ink = getComputedStyle(document.body).color;
  for (const el of root.querySelectorAll(
    ":not([data-known],[data-known] *,defs *,clipPath *,mask *)",
  )) {
    const style = getComputedStyle(el);
    if (el instanceof SVGGeometryElement) {
      const faint = Number(style.opacity) < 0.5;
      if (!faint && [style.fill, style.stroke].some((c) => stands(c, ink)))
        el.ownerSVGElement?.setAttribute("data-mountan-solid", "");
    } else if (el instanceof HTMLElement) {
      if (stands(style.backgroundColor, ink)) el.dataset.mountanSolid = "";
      const edged = parseFloat(style.borderTopWidth) > 0;
      if (
        edged &&
        !("mountanEdge" in el.dataset) &&
        stands(style.borderTopColor, ink)
      )
        el.dataset.mountanEdge = "";
    }
  }
}

export function drawSkeleton(root: HTMLElement): () => void {
  const style = document.createElement("style");
  style.textContent = CSS;
  const layer = document.createElement("div");
  layer.dataset.skeletonBars = "";
  layer.ariaHidden = "true";
  const status = document.createElement("p");
  status.dataset.skeletonStatus = "";
  status.role = "status";
  status.textContent = "Loading…";
  let frame = 0;

  const bar = ({ left, top, right, bottom }: Box, radius?: string) => {
    const made = document.createElement("i");
    Object.assign(made.style, {
      left: `${left + scrollX}px`,
      top: `${top + scrollY}px`,
      width: `${right - left}px`,
      height: `${bottom - top}px`,
      ...(radius ? { borderRadius: radius } : {}),
    });
    return made;
  };

  const stands = colorReader();

  const draw = () => {
    clearMarks(root);
    markSolid(root, stands);
    const media = [...root.querySelectorAll(MEDIA)].flatMap((el) => {
      const box = visiblePart(el.getBoundingClientRect(), el, root);
      return box ? [bar(box, getComputedStyle(el).borderRadius)] : [];
    });
    layer.replaceChildren(...media, ...linesOf(root).map((line) => bar(line)));
  };

  const later = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  };

  root.dataset.skeleton = "";
  root.inert = true;
  document.head.append(style);
  document.body.append(layer, status);
  draw();
  const sizes = new ResizeObserver(later);
  sizes.observe(document.body);
  for (const child of root.children) sizes.observe(child);
  const changes = new MutationObserver(later);
  changes.observe(root, {
    attributeFilter: ["class", "style", "hidden", "d"],
    characterData: true,
    childList: true,
    subtree: true,
  });
  changes.observe(document.documentElement, {
    attributeFilter: ["class", "style"],
  });
  void document.fonts.ready.then(later);

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    changes.disconnect();
    delete root.dataset.skeleton;
    clearMarks(root);
    root.inert = false;
    style.remove();
    layer.remove();
    status.remove();
  };
}
