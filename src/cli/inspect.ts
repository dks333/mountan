function inspector() {
  const tell = (m: object) => {
    parent.postMessage(m, "*");
  };

  const blocked: string[] = [];
  const risks = new Map<string, string>();

  const isDrawing = () => document.querySelector("[data-skeleton]") !== null;

  addEventListener("error", (e) => {
    if (isDrawing()) return;
    tell({ mountanError: e.message, at: `${e.lineno}:${e.colno}` });
  });
  addEventListener("unhandledrejection", (e) => {
    if (isDrawing()) return;
    tell({
      mountanError:
        e.reason instanceof Error ? e.reason.message : String(e.reason),
    });
  });
  document.addEventListener("securitypolicyviolation", (e) => {
    if (e.disposition === "report") {
      if (e.blockedURI === "wasm-eval")
        risks.set(
          "wasm",
          "Runs WebAssembly. ChatGPT, Claude and VS Code allow it, but the MCP Apps standard does not promise it, so other AI tools may block it",
        );
      return;
    }
    const line = `${e.effectiveDirective.replace(/-(src|elem|attr)\b/g, "")}: ${e.blockedURI}`;
    if (!blocked.includes(line)) {
      blocked.push(line);
      tell({ mountanBlocked: line });
    }
  });

  const scrolls = (from: EventTarget | null, x: number, y: number) => {
    for (
      let on = from instanceof Element ? from : null;
      on && on !== document.documentElement && on !== document.body;
      on = on.parentElement
    ) {
      const { overflowX, overflowY } = getComputedStyle(on);
      const across = on.scrollWidth - on.clientWidth;
      const down = on.scrollHeight - on.clientHeight;
      if (
        /auto|scroll/.test(overflowY) &&
        (y < 0 ? on.scrollTop > 0 : y > 0 && on.scrollTop < down - 1)
      )
        return true;
      if (
        /auto|scroll/.test(overflowX) &&
        (x < 0 ? on.scrollLeft > 0 : x > 0 && on.scrollLeft < across - 1)
      )
        return true;
    }
    return false;
  };

  let onCanvas = false;

  addEventListener(
    "wheel",
    (e) => {
      const zooms = e.ctrlKey || e.metaKey;
      if (!onCanvas || e.defaultPrevented) return;
      if (!zooms && scrolls(e.target, e.deltaX, e.deltaY)) return;
      e.preventDefault();
      const { clientX, clientY, deltaX, deltaY, deltaMode, shiftKey } = e;
      tell({
        mountanWheel: {
          clientX,
          clientY,
          deltaX,
          deltaY,
          deltaMode,
          shiftKey,
          ctrlKey: zooms,
        },
      });
    },
    { passive: false },
  );

  let pinched = 1;

  addEventListener("gesturestart", (e) => {
    if (onCanvas) e.preventDefault();
    pinched = 1;
  });
  addEventListener("gesturechange", (e) => {
    if (!onCanvas) return;
    e.preventDefault();
    const { scale, clientX, clientY } = e as UIEvent & {
      scale: number;
      clientX: number;
      clientY: number;
    };
    tell({
      mountanWheel: {
        clientX,
        clientY,
        deltaY: -100 * Math.log(scale / pinched),
        ctrlKey: true,
      },
    });
    pinched = scale;
  });

  const pressed = (e: KeyboardEvent) => {
    if (!onCanvas || e.defaultPrevented || e.altKey) return;
    const zooms = (e.metaKey || e.ctrlKey) && /^[-+=0]$/.test(e.key);
    const holds =
      e.key === " " &&
      (e.target === document.body || e.target === document.documentElement);
    const leaves = e.key === "Escape";
    if (!zooms && !holds && !leaves) return;
    if (!leaves) e.preventDefault();
    if (e.repeat && holds) return;
    tell({ mountanKey: { key: e.key, down: e.type === "keydown" } });
  };

  addEventListener("keydown", pressed);
  addEventListener("keyup", pressed);

  const shown = (x: unknown) => {
    if (x instanceof Error) return x.message;
    if (typeof x === "string") return x;
    try {
      return JSON.stringify(x);
    } catch {
      return String(x);
    }
  };

  const error = console.error;
  console.error = (...a) => {
    error(...a);
    tell({
      mountanLog: a.map(shown).join(" ").slice(0, 500),
    });
  };

  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })!;
  canvas.canvas.width = canvas.canvas.height = 1;

  const over = (color: string, back: number[]): number[] => {
    canvas.fillStyle = `rgb(${back.join(" ")})`;
    canvas.fillRect(0, 0, 1, 1);
    canvas.fillStyle = color;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };

  const light = (c: number[]) => {
    const [r, g, b] = c.map((x) => {
      const v = x / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const ratio = (a: number[], b: number[]) => {
    const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };

  const label = (el: Element) => {
    const t = (el.getAttribute("aria-label") || el.textContent || "")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 40);
    return t
      ? `"${t}"`
      : `<${el.tagName.toLowerCase()}${el.classList[0] ? ` class="${el.classList[0]}"` : ""}>`;
  };

  function look(page: string) {
    const found = new Map<
      string,
      { id: string; text: string; level: string }
    >();

    const add = (id: string, text: string, level = "warn") => {
      if (!found.has(id)) found.set(id, { id, text, level });
    };

    const start = over(page, [255, 255, 255]);
    const seen = [...document.body.querySelectorAll<HTMLElement>("*")].filter(
      (e) =>
        !e.closest("script,style,template") &&
        e.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
    );
    const wide = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > wide + 1) {
      const el = seen
        .filter((e) => e.getBoundingClientRect().right > wide + 1)
        .pop();
      add(
        "overflow",
        `Wider than the panel by ${document.documentElement.scrollWidth - wide} px${el ? `, at ${label(el)}` : ""}`,
        "error",
      );
    }
    for (const el of seen) {
      const s = getComputedStyle(el);
      if (
        el !== document.body &&
        !/fixed|absolute/.test(s.position) &&
        "computedStyleMap" in el &&
        document.documentElement.scrollHeight > innerHeight &&
        ["height", "min-height"].some(
          (name) =>
            String(el.computedStyleMap().get(name)) === `${innerHeight}px`,
        )
      )
        add(
          "grows",
          `${label(el)} is as tall as the window, so the view keeps growing. Give it a height in px instead of vh`,
          "error",
        );
      if (
        /(auto|scroll)/.test(s.overflowY) &&
        el.scrollHeight > el.clientHeight + 2
      )
        add(
          "scroll",
          `${label(el)} scrolls inside the view. People scrolling the chat get stuck in it`,
        );
      if (
        el.matches(
          "button,input:not([type=hidden]),select,textarea,a[href],[role=button],[role=slider],[tabindex='0']",
        ) &&
        !el.closest("[aria-hidden=true]")
      ) {
        const named =
          el.getAttribute("aria-label") ||
          el.getAttribute("aria-labelledby") ||
          el.title ||
          (el as HTMLInputElement).labels?.length ||
          (el.textContent ?? "").trim() ||
          el.querySelector("[aria-label],title,img[alt]:not([alt=''])");
        if (!named)
          add(
            "name",
            `${label(el)} has no label, so a screen reader cannot say what it is`,
            "error",
          );
      }
      if (el.tagName === "IMG" && !el.hasAttribute("alt"))
        add("alt", "An image has no alt text");
      const own = [...el.childNodes].some(
        (n) => n.nodeType === 3 && n.textContent!.trim(),
      );
      if (
        own &&
        !el.closest("svg,[disabled],[aria-disabled=true],[aria-hidden=true]") &&
        !(el instanceof HTMLOptionElement)
      ) {
        const chain: CSSStyleDeclaration[] = [];
        let plain = true;
        for (let e: Element | null = el; e; e = e.parentElement) {
          const c = getComputedStyle(e);
          chain.unshift(c);
          if (c.backgroundImage !== "none" || Number(c.opacity) < 1)
            plain = false;
        }
        if (!plain) continue;
        const back = chain.reduce((b, c) => over(c.backgroundColor, b), start);
        const got = ratio(over(s.color, back), back);
        const px = parseFloat(s.fontSize);
        const need =
          px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
        if (got < need - 0.05)
          add(
            "contrast",
            `${label(el)} is hard to read: contrast ${got.toFixed(1)}, needs ${need}`,
          );
      }
    }
    if (
      !document.body.innerText.trim() &&
      !document.querySelector("svg,canvas,img")
    )
      add("blank", "Shows nothing at all", "error");
    for (const [id, text] of risks) add(id, text);
    for (const b of blocked)
      add(
        `blocked ${b}`,
        `Blocked by the AI tool's security rules: ${b}. Allow it with csp in the app`,
        "error",
      );
    return [...found.values()];
  }

  const settled = async () => {
    const moving = document.getAnimations().filter((one) => {
      const { endTime } = one.effect?.getComputedTiming() ?? {};
      return one.playState === "running" && Number.isFinite(Number(endTime));
    });
    await Promise.race([
      Promise.allSettled(moving.map((one) => one.finished)),
      new Promise((ok) => setTimeout(ok, 1000)),
    ]);
  };

  addEventListener("message", (e) => {
    if (e.source !== parent) return;
    const asked = e.data as {
      mountanInspect?: string;
      mountanCanvas?: boolean;
      page: string;
    } | null;
    if (asked?.mountanCanvas) onCanvas = true;
    if (asked?.mountanInspect)
      void settled().then(() => {
        tell({ mountanFindings: look(asked.page), of: asked.mountanInspect });
      });
  });
}

export const INSPECTOR = `<script>(${inspector.toString().replace(/<\/script/gi, "<\\/script")})()</script>`;
