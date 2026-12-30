import { valuesIn } from "./sample.js";
import { Fields } from "./ui/fields.js";
import { JsonField } from "./ui/json-field.js";
import type { Values } from "./ui/lib/shape.js";

export function Part({
  title,
  tool,
  add,
  about,
  json,
  value,
  onChange,
}: {
  title: string;
  tool: string;
  add: string;
  about: string;
  json: boolean;
  value: Values;
  onChange: (value: Values) => void;
}) {
  return (
    <section className="grid min-w-0 gap-2">
      <h2 className="flex min-w-0 items-baseline justify-between gap-3 font-medium">
        {title}
        <span
          title={tool}
          className="truncate font-mono text-xs font-normal text-muted-foreground"
        >
          {tool}
        </span>
      </h2>
      {json ? (
        <JsonField
          label={`${title} of ${tool}`}
          value={value}
          parse={valuesIn}
          onChange={onChange}
        />
      ) : (
        <Fields value={value} onChange={onChange} add={add} about={about} />
      )}
    </section>
  );
}
