import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn, type Styled } from "../../src/preview/ui/lib/cn.js";

type SliderProps<Value extends number | readonly number[]> = Styled<
  SliderPrimitive.Root.Props<Value>
> & {
  mark?: number | undefined;
  thumbLabels?: readonly string[] | undefined;
  valueText?: ((value: number) => string) | undefined;
};

function Slider<Value extends number | readonly number[]>({
  className,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  mark,
  thumbLabels,
  valueText,
  ...props
}: SliderProps<Value>) {
  const given = value ?? defaultValue;
  const thumbs = Array.isArray(given) ? given.length : 1;
  const before =
    mark === undefined
      ? undefined
      : Math.min(1, Math.max(0, (mark - min) / (max - min || 1)));

  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("w-full", className)}
      {...(value === undefined ? {} : { value })}
      {...(defaultValue === undefined ? {} : { defaultValue })}
      min={min}
      max={max}
      step={step}
      largeStep={Math.max(1, Math.round((max - min) / 10 / step)) * step}
      thumbAlignment="edge"
      {...props}
    >
      <SliderPrimitive.Control className="group relative flex h-7 w-full cursor-pointer touch-none rounded-md select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring data-disabled:pointer-events-none data-disabled:opacity-40">
        <SliderPrimitive.Track className="size-full overflow-hidden rounded-md bg-muted">
          <SliderPrimitive.Indicator
            className={cn(
              "box-content bg-primary/15 pr-[7px] transition-colors duration-150 group-hover:bg-primary/20",
              thumbs > 1 && "-ml-[7px] pl-[7px]",
            )}
          />
          {before !== undefined && (
            <span
              data-slot="slider-mark"
              className="absolute top-1/2 size-1 -translate-1/2 rounded-full bg-muted-foreground"
              style={{ left: `calc(${before} * (100% - 14px) + 7px)` }}
            />
          )}
        </SliderPrimitive.Track>
        {Array.from({ length: thumbs }, (_, index) => (
          <SliderPrimitive.Thumb
            key={index}
            index={index}
            data-slot="slider-thumb"
            aria-label={thumbLabels?.[index]}
            getAriaValueText={
              valueText && ((_, thumbValue) => valueText(thumbValue))
            }
            className="grid h-7 w-3.5 place-items-center before:h-4 before:w-[3px] before:rounded-full before:bg-primary before:transition-[height] before:duration-150 group-hover:before:h-[18px] after:absolute after:-inset-x-1.5 after:inset-y-0"
          />
        ))}
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
