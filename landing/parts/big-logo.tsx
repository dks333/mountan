import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { markPaths } from "../../src/preview/ui/lib/mark.js";
import { wordPath } from "../ui/mark.js";

const ink = (share: string) =>
  `color-mix(in srgb, var(--now-ink) ${share}, transparent)`;

const stop = (share: string): CSSProperties => ({ stopColor: ink(share) });

const filled = "calc(18% + 37% * var(--dark))";

const whole = { x: -10, y: -10, width: 1462, height: 233 };
const phone = { x: -10, y: -10, width: 272, height: 236 };
const middle = 721;

const spot = (x: number) => `translate(${x.toFixed(1)} 85) scale(300 300)`;

function Wide() {
  const light = useRef<SVGRadialGradientElement>(null);
  const move = useRef({ now: middle, to: middle, frame: 0 });
  const [lit, setLit] = useState(false);

  useEffect(() => {
    const { current } = move;

    return () => cancelAnimationFrame(current.frame);
  }, []);

  const step = () => {
    const at = move.current;
    const rest = at.to - at.now;
    const done =
      Math.abs(rest) < 0.5 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    at.now = done ? at.to : at.now + rest * 0.14;
    light.current?.setAttribute("gradientTransform", spot(at.now));
    at.frame = done ? 0 : requestAnimationFrame(step);
  };

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = move.current;
    at.to = ((event.clientX - box.left) / box.width) * 1442;
    if (!lit) {
      at.now = at.to;
      setLit(true);
    }
    if (!at.frame) at.frame = requestAnimationFrame(step);
  };

  return (
    <div
      data-lit={lit || undefined}
      onPointerMove={follow}
      onPointerLeave={() => setLit(false)}
      className="group relative left-1/2 aspect-1442/170 w-screen -translate-x-1/2 [clip-path:inset(-4px_-4px_0)] max-tab:hidden desk:w-[1442px]"
    >
      <svg
        viewBox="0 0 1442 213"
        className="absolute inset-x-0 top-0 w-full overflow-visible"
      >
        <defs>
          <linearGradient
            id="logo-fill"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="21"
            y2="234"
          >
            <stop offset="0.62" style={stop("0%")} />
            <stop offset="1" style={stop(filled)} />
          </linearGradient>
          <linearGradient
            id="logo-line"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="21"
            y2="196"
          >
            <stop offset="0" style={stop("14%")} />
            <stop offset="1" style={stop("0%")} />
          </linearGradient>
          <linearGradient
            id="logo-light"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="21"
            y2="196"
          >
            <stop offset="0" style={stop("26%")} />
            <stop offset="1" style={stop("4%")} />
          </linearGradient>
          <radialGradient
            ref={light}
            id="logo-spot"
            gradientUnits="userSpaceOnUse"
            cx="0"
            cy="0"
            r="1"
            gradientTransform={spot(middle)}
          >
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.4" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <g id="logo-shapes">
            <g transform="translate(-31.4 -47) scale(2.412)">
              {markPaths.map((d) => (
                <path key={d} d={d} vectorEffect="non-scaling-stroke" />
              ))}
            </g>
            <path
              d={wordPath}
              transform="translate(287 212.5) scale(1.0252)"
              vectorEffect="non-scaling-stroke"
            />
          </g>
          <mask id="logo-inside" maskUnits="userSpaceOnUse" {...whole}>
            <use href="#logo-shapes" fill="#fff" />
          </mask>
          <mask id="logo-outside" maskUnits="userSpaceOnUse" {...whole}>
            <use
              href="#logo-shapes"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
            />
            <use href="#logo-shapes" fill="#000" />
          </mask>
          <mask id="logo-under" maskUnits="userSpaceOnUse" {...whole}>
            <rect {...whole} fill="url(#logo-spot)" />
          </mask>
        </defs>
        <rect {...whole} fill="url(#logo-fill)" mask="url(#logo-inside)" />
        <rect {...whole} fill="url(#logo-line)" mask="url(#logo-outside)" />
        <g
          mask="url(#logo-under)"
          className="opacity-0 transition-opacity duration-400 ease-expo group-data-lit:opacity-100"
        >
          <rect {...whole} fill="url(#logo-light)" mask="url(#logo-inside)" />
          <rect {...whole} fill="url(#logo-light)" mask="url(#logo-outside)" />
        </g>
      </svg>
    </div>
  );
}

function Narrow() {
  return (
    <div className="relative aspect-252/142 [clip-path:inset(-4px_-4px_0)] tab:hidden">
      <svg
        viewBox="0 0 252 215.4"
        className="absolute inset-x-0 top-0 w-full overflow-visible"
      >
        <defs>
          <linearGradient
            id="mark-fill"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="-19"
            y2="197"
          >
            <stop offset="0.3" style={stop("2%")} />
            <stop offset="1" style={stop(filled)} stopOpacity="0.4" />
          </linearGradient>
          <linearGradient
            id="mark-line"
            gradientUnits="userSpaceOnUse"
            x1="0"
            x2="0"
            y1="21"
            y2="199"
          >
            <stop offset="0" style={stop("14%")} />
            <stop offset="1" style={stop("0%")} />
          </linearGradient>
          <g id="mark-shapes" transform="translate(-32.1 -50.4) scale(2.4706)">
            {markPaths.map((d) => (
              <path key={d} d={d} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
          <mask id="mark-inside" maskUnits="userSpaceOnUse" {...phone}>
            <use href="#mark-shapes" fill="#fff" />
          </mask>
          <mask id="mark-outside" maskUnits="userSpaceOnUse" {...phone}>
            <use
              href="#mark-shapes"
              fill="none"
              stroke="#fff"
              strokeWidth="4"
            />
            <use href="#mark-shapes" fill="#000" />
          </mask>
        </defs>
        <rect {...phone} fill="url(#mark-fill)" mask="url(#mark-inside)" />
        <rect {...phone} fill="url(#mark-line)" mask="url(#mark-outside)" />
      </svg>
    </div>
  );
}

export function BigLogo() {
  return (
    <div aria-hidden="true" data-part="big-logo">
      <Wide />
      <Narrow />
    </div>
  );
}
