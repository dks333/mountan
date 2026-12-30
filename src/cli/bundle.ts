import { crc32 } from "node:zlib";

const DOS_DATE = 0x21;

export function zip(files: Record<string, string>): Buffer {
  const parts: Buffer[] = [];
  const index: Buffer[] = [];
  let offset = 0;
  for (const [file, text] of Object.entries(files)) {
    const name = Buffer.from(file);
    const data = Buffer.from(text);
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0);
    about.writeUInt16LE(DOS_DATE, 8);
    about.writeUInt32LE(crc32(data), 10);
    about.writeUInt32LE(data.length, 14);
    about.writeUInt32LE(data.length, 18);
    about.writeUInt16LE(name.length, 22);
    parts.push(Buffer.from("PK\u0003\u0004"), about, name, data);
    const place = Buffer.alloc(14);
    place.writeUInt32LE(offset, 10);
    index.push(Buffer.from("PK\u0001\u0002\u0014\u0000"), about, place, name);
    offset += 30 + name.length + data.length;
  }
  const directory = Buffer.concat(index);
  const end = Buffer.alloc(18);
  const count = Object.keys(files).length;
  end.writeUInt16LE(count, 4);
  end.writeUInt16LE(count, 6);
  end.writeUInt32LE(directory.length, 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([
    ...parts,
    directory,
    Buffer.from("PK\u0005\u0006"),
    end,
  ]);
}

export const extension = (name: string, bridge: string) =>
  zip({
    "manifest.json": JSON.stringify({
      manifest_version: "0.3",
      name,
      display_name: "Mountan preview",
      version: "1.0.0",
      description:
        "Opens the apps of your local Mountan preview in Claude, with their sample data. It only talks to the preview on this computer.",
      author: { name: "Mountan" },
      homepage: "https://mountan.dev",
      server: {
        type: "node",
        entry_point: "bridge.mjs",
        mcp_config: { command: "node", args: ["${__dirname}/bridge.mjs"] },
      },
      tools_generated: true,
      license: "MIT",
    }),
    "bridge.mjs": bridge,
  });
