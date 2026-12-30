import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { DataGrid } from "./data-grid.js";
import { JsonField } from "./json-field.js";
import { cn } from "./lib/cn.js";
import {
  isScalar,
  isTable,
  isValues,
  type Scalar,
  type Values,
} from "./lib/shape.js";
import { NumberInput } from "./number-input.js";
import { Switch } from "./switch.js";

const rowClasses =
  "group/field relative grid min-h-9 grid-cols-[minmax(5rem,2fr)_3fr] border-b last:border-b-0 first:rounded-t-[7px] last:rounded-b-[7px] focus-within:shadow-[inset_0_0_0_1.5px_var(--ui-ring)] has-aria-invalid:shadow-[inset_0_0_0_1.5px_var(--ui-destructive)]";

const nameClasses = "min-w-0 px-3 font-mono text-xs text-muted-foreground";

const inputClasses =
  "w-full min-w-0 bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground/70";

function RemoveButton({
  name,
  onClick,
  className,
}: {
  name: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={`Remove ${name}`}
      className={cn(
        "grid size-6 place-items-center rounded-sm text-muted-foreground opacity-0 group-hover/field:opacity-100 hover:text-destructive focus-visible:opacity-100 pointer-coarse:opacity-100",
        className,
      )}
      onClick={onClick}
    >
      <X className="size-3.5" />
    </button>
  );
}

function ScalarRow({
  name,
  value,
  onChange,
  onRemove,
}: {
  name: string;
  value: Scalar;
  onChange: (value: Scalar) => void;
  onRemove?: () => void;
}) {
  const field = cn(inputClasses, onRemove && "pr-9");
  return (
    <div data-slot="field" className={rowClasses}>
      <span title={name} className={cn(nameClasses, "truncate leading-9")}>
        {name}
      </span>
      <div className="flex min-w-0 border-l">
        {typeof value === "boolean" ? (
          <label className="flex flex-1 cursor-pointer items-center gap-2 px-3 text-sm">
            <Switch
              aria-label={name}
              checked={value}
              onCheckedChange={onChange}
            />
            {String(value)}
          </label>
        ) : typeof value === "number" ? (
          <NumberInput
            aria-label={name}
            value={value}
            onChange={onChange}
            className={field}
          />
        ) : (
          <textarea
            aria-label={name}
            rows={1}
            spellCheck={false}
            placeholder={value === null ? "null" : "Empty"}
            value={value ?? ""}
            onChange={(e) => {
              onChange(e.target.value);
            }}
            className={cn(
              field,
              "block field-sizing-content resize-none py-2 leading-5",
            )}
          />
        )}
      </div>
      {onRemove && (
        <RemoveButton
          name={name}
          onClick={onRemove}
          className="absolute top-1.5 right-1.5"
        />
      )}
    </div>
  );
}

function valueFrom(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function NewRow({
  taken,
  onAdd,
  onClose,
}: {
  taken: string[];
  onAdd: (name: string, value: unknown) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const second = useRef<HTMLInputElement>(null);
  const twice = taken.includes(name.trim());

  const add = () => {
    if (twice) return;
    if (name.trim()) onAdd(name.trim(), valueFrom(value));
    onClose();
  };

  return (
    <div
      data-slot="new-field"
      data-escape=""
      className={rowClasses}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) add();
      }}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          onClose();
        }
        if (e.key !== "Enter" || e.metaKey || e.ctrlKey) return;
        e.preventDefault();
        if (e.target === second.current) add();
        else second.current?.focus();
      }}
    >
      <input
        autoFocus
        aria-label="Name"
        placeholder="name"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={twice}
        title={twice ? `There is already one called ${name.trim()}` : undefined}
        value={name}
        onChange={(e) => {
          setName(e.target.value);
        }}
        className={cn(inputClasses, "font-mono text-xs")}
      />
      <div className="flex min-w-0 border-l">
        <input
          ref={second}
          aria-label="Value"
          placeholder="value"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
          }}
          className={inputClasses}
        />
      </div>
    </div>
  );
}

function Fields({
  value,
  onChange,
  add,
  about,
}: {
  value: Values;
  onChange: (value: Values) => void;
  add?: string;
  about?: string;
}) {
  const [adding, setAdding] = useState(false);
  const entries = Object.entries(value);
  const single = entries.filter((e): e is [string, Scalar] => isScalar(e[1]));
  const nested = entries.filter(([, item]) => !isScalar(item));

  const set = (name: string, next: unknown) => {
    onChange({ ...value, [name]: next });
  };

  const removeOf = (name: string) =>
    add === undefined
      ? undefined
      : () => {
          onChange(Object.fromEntries(entries.filter(([key]) => key !== name)));
        };

  if (!entries.length && !add)
    return <p className="text-muted-foreground">Nothing</p>;
  return (
    <div data-slot="fields" className="grid min-w-0 gap-3">
      {(single.length > 0 || add) && (
        <div className="rounded-md border bg-field">
          {single.map(([name, item]) => (
            <ScalarRow
              key={name}
              name={name}
              value={item}
              onChange={(next) => {
                set(name, next);
              }}
              onRemove={removeOf(name)}
            />
          ))}
          {!entries.length && about && !adding && (
            <p className="border-b px-3 py-2 text-muted-foreground">{about}</p>
          )}
          {adding ? (
            <NewRow
              taken={entries.map(([name]) => name)}
              onAdd={set}
              onClose={() => {
                setAdding(false);
              }}
            />
          ) : (
            add && (
              <button
                type="button"
                className="flex h-8 w-full items-center gap-2 rounded-b-[7px] px-3 text-sm text-muted-foreground focus-inset only:rounded-t-[7px] hover:bg-accent hover:text-foreground"
                onClick={() => {
                  setAdding(true);
                }}
              >
                <Plus className="size-3.5" />
                {add}
              </button>
            )
          )}
        </div>
      )}
      {nested.map(([name, item]) => {
        const remove = removeOf(name);
        return (
          <div key={name} className="grid min-w-0 gap-1.5">
            <div className="group/field flex h-6 items-center justify-between">
              <h3
                title={name}
                className="truncate font-mono text-xs text-muted-foreground"
              >
                {name}
              </h3>
              {remove && <RemoveButton name={name} onClick={remove} />}
            </div>
            {isTable(item) ? (
              <DataGrid
                label={name}
                value={item}
                onChange={(next) => {
                  set(name, next);
                }}
              />
            ) : isValues(item) ? (
              <div className="border-l pl-3">
                <Fields
                  value={item}
                  onChange={(next) => {
                    set(name, next);
                  }}
                />
              </div>
            ) : (
              <JsonField
                label={name}
                value={item}
                parse={(text) => JSON.parse(text) as unknown}
                onChange={(next) => {
                  set(name, next);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export { Fields };
