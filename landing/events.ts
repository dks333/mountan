export type Events = {
  writeDataPoint: (point: { indexes: string[]; blobs: string[] }) => void;
};

const MAX_BYTES = 2000;

const answer = (status: number) => new Response(null, { status });

const matches = (value: unknown, pattern: RegExp) =>
  typeof value === "string" && pattern.test(value) ? value : "";

const field = (body: unknown, name: string): unknown =>
  typeof body === "object" && body !== null
    ? Reflect.get(body, name)
    : undefined;

export async function receive(request: Request, events?: Events) {
  if (request.method !== "POST") return answer(405);
  if (request.headers.get("Origin") !== new URL(request.url).origin)
    return answer(403);
  if (!(Number(request.headers.get("Content-Length") ?? NaN) <= MAX_BYTES))
    return answer(413);

  let said: unknown;
  try {
    said = await request.json();
  } catch {
    return answer(400);
  }

  const event = field(said, "event");
  if (event === "copy_prompt" || event === "visit") {
    events?.writeDataPoint({
      indexes: [event],
      blobs: [
        event,
        matches(field(said, "from"), /^[\w.:-]{1,100}$/),
        matches(request.headers.get("CF-IPCountry"), /^\w{2}$/),
      ],
    });
    return answer(204);
  }
  if (event === "error") {
    const name = matches(field(said, "name"), /^\w{1,40}$/) || "Error";
    const at = field(said, "at");
    const places = (Array.isArray(at) ? at : [])
      .slice(0, 8)
      .map((place) => matches(place, /^\/assets\/[\w.-]{1,80}\.js:\d+:\d+$/))
      .filter(Boolean);
    const error = new Error(`${name} in a visitor's browser`);
    error.stack = [
      `Error: ${error.message}`,
      ...places.map((place) => `    at ${place}`),
    ].join("\n");
    console.error(error);
    return answer(204);
  }
  return answer(400);
}
