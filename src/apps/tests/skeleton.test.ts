import { expect, test } from "vitest";
import { parseApp } from "../schema.js";
import { skeletonOf } from "../skeleton.js";

const appOf = (more: object) =>
  parseApp("a", { title: "A", tool: "get_team", ...more });

const clients = [
  { id: 4711, client: "Hooli GmbH", plan: "pro", spend: 9421 },
  { id: 4712, client: "Initech", plan: "free", spend: 1377 },
];

const NAMES =
  "owner,clients,id,client,plan,spend,first_id,names,rows,time,count";

const drawn = (data: object, code = `${NAMES} "pro"`) =>
  skeletonOf(appOf({ examples: { One: { data } } }), code)?.data;

test("a skeleton keeps the shape of the example but none of its words and exact numbers", () => {
  const made = drawn({ plan: "pro", owner: "ann@hooli.test", clients }) as {
    plan: string;
    owner: string;
  };
  const text = JSON.stringify(made);
  expect(text).not.toMatch(/hooli|initech|ann@|4711|9421|1377/i);
  expect(made.plan).toBe("pro");
  expect(made.owner).toMatch(/^[a-z]{3}@[a-z]{5}\.[a-z]{4}$/);
});

test("ids still point at each other, and different names stay different", () => {
  const made = drawn({
    clients,
    first_id: 4712,
    names: ["Al", "Bo", "Cy", "Di"],
    owner: "Hooli GmbH",
  }) as {
    clients: typeof clients;
    first_id: number;
    names: string[];
    owner: string;
  };
  expect(made.first_id).toBe(made.clients[1].id);
  expect(made.owner).toBe(made.clients[0].client);
  expect(new Set(made.names).size).toBe(4);
});

test("words the published code already has stay, and names used as keys do not", () => {
  const data = { status: "active", usage: { Hooli: 41, limit: 80 } };
  expect(drawn(data, `x.status==="active"&&x.usage.limit`)).toMatchObject({
    status: "active",
    usage: { limit: 80 },
  });
  expect(JSON.stringify(drawn(data, NAMES))).not.toMatch(/active|Hooli/);
});

test("a series is redrawn at its scale, and its times stay", () => {
  const rows = [812, 97, 455, 903, 610, 288, 731].map((count, i) => ({
    time: `2026-01-12T0${i}:00:00Z`,
    count,
  }));
  const made = drawn({ rows }) as { rows: typeof rows };
  expect(made.rows.map(({ time }) => time)).toEqual(
    rows.map(({ time }) => time),
  );
  expect(made.rows.map(({ count }) => count)).not.toEqual(
    rows.map(({ count }) => count),
  );
  for (const { count } of made.rows) {
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(900);
  }
});

test("an app without an example, or with a very large one, has no skeleton", () => {
  expect(skeletonOf(appOf({}))).toBeUndefined();
  const names = Array.from({ length: 100 }, (_, i) => `${i} `.repeat(200));
  expect(drawn({ names })).toBeUndefined();
});
