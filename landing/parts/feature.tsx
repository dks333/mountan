import { cn } from "../../src/preview/ui/lib/cn.js";
import type { ReactNode } from "react";
import { Frame, Heading } from "./frame.js";
import { More } from "./more.js";

export type Column = {
  title: string;
  text: string;
  link?: { href: string; name: string };
};

export function Columns({ items }: { items: Column[] }) {
  return (
    <div className="relative">
      <span className="rule top-0" />
      <div className="grid tab:-mx-px tab:grid-cols-3 tab:gap-x-3">
        {items.map(({ title, text, link }) => (
          <div
            key={title}
            className="flex flex-col px-5 py-6 not-last:border-b tab:border-x tab:border-b-0 tab:pr-7.5 tab:pl-6 desk:pr-6"
          >
            <h3 className="title-3">{title}</h3>
            <p className="mt-2 copy">{text}</p>
            {link && (
              <p className="mt-auto pt-5">
                <More href={link.href}>{link.name}</More>
              </p>
            )}
          </div>
        ))}
      </div>
      <span className="rule bottom-0" />
    </div>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border bg-card text-base leading-5 shadow-control",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Feature({
  id,
  title,
  lead,
  text,
  stage,
  columns,
}: {
  id: string;
  title: [string, string];
  lead: string;
  text: string;
  stage: ReactNode;
  columns?: Column[];
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="overflow-x-clip"
    >
      <Frame className="py-15 tab:py-20 desk:py-30">
        <Heading id={id} lines={title}>
          <p className="title-3">{lead}</p>
          <p className="mt-1.5 max-w-[350px] copy desk:max-w-[325px]">{text}</p>
        </Heading>
        <div className="relative mt-6 px-5 pb-2 tab:mt-8 tab:px-6 desk:mt-12 desk:px-[7px]">
          <span className="rule -top-2" />
          <div
            aria-hidden="true"
            className="absolute -inset-x-px -top-2 h-[333px] border-x mask-[linear-gradient(black,transparent)] max-tab:hidden"
          />
          <div className="relative">{stage}</div>
        </div>
        {columns && <Columns items={columns} />}
      </Frame>
    </section>
  );
}
