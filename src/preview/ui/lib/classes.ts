import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-[background-color,color,scale] duration-100 select-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        secondary: "bg-muted hover:bg-selected",
        raised: "bg-background shadow-overlay hover:bg-muted",
        bare: "focus-inset",
        ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
        link: "rounded-sm underline decoration-input underline-offset-4 hover:decoration-current",
      },
      size: {
        default: "h-8 px-3 text-sm",
        sm: "h-7 px-2.5 text-xs",
        icon: "size-8",
        "icon-sm": "size-7",
        inline: "text-[length:inherit]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export const inputClasses =
  "w-full min-w-0 rounded-md border border-transparent bg-muted px-2.5 text-sm transition-colors duration-100 placeholder:text-muted-foreground hover:bg-selected focus-visible:bg-transparent focus-visible:outline-[1.5px] focus-visible:-outline-offset-1 disabled:opacity-40 aria-invalid:border-destructive";

export const codeClasses =
  "px-3 py-2.5 font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap";

export const inTextClasses =
  "h-auto gap-1 rounded-sm bg-transparent p-0 text-[length:inherit] leading-[inherit] hover:bg-transparent data-popup-open:bg-transparent [&>span:first-child]:underline [&>span:first-child]:decoration-foreground/35 [&>span:first-child]:decoration-dotted [&>span:first-child]:decoration-1 [&>span:first-child]:underline-offset-[5px] hover:[&>span:first-child]:decoration-current";
