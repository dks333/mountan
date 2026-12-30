const MOST_ERRORS = 5;

const send = (body: object) => {
  navigator.sendBeacon("/events", JSON.stringify(body));
};

const cameFrom = () => {
  try {
    const { host } = new URL(document.referrer);
    return host === location.host ? "" : host;
  } catch {
    return "";
  }
};

export function track(event: "copy_prompt") {
  send({ event, from: cameFrom() });
}

export function reportErrors() {
  let sent = 0;

  const report = (error: unknown) => {
    if (!(error instanceof Error) || sent >= MOST_ERRORS) return;
    sent += 1;
    send({
      event: "error",
      name: error.name,
      at:
        error.stack?.match(/\/assets\/[\w.-]+\.js:\d+:\d+/g)?.slice(0, 8) ?? [],
    });
  };

  addEventListener("error", ({ error }: ErrorEvent) => {
    report(error);
  });
  addEventListener("unhandledrejection", ({ reason }) => {
    report(reason);
  });
}
