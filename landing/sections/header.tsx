import { cn } from "../../src/preview/ui/lib/cn.js";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog.js";
import { Wordmark } from "../ui/wordmark.js";
import { ChevronRight, Menu } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../ui/button.js";
import { GitHubLink } from "../parts/github-link.js";
import { DocsMenu } from "./docs-menu.js";

const links = [
  ["#how", "How it works"],
  ["#preview", "Preview"],
  ["#questions", "Questions"],
];

function PhoneMenu() {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Open the menu"
        onClick={() => {
          setOpen(true);
        }}
        className="-mr-3.5 size-11 text-ink tab:hidden"
      >
        <Menu className="size-5" />
      </Button>
      <DialogContent className="w-full bg-page p-0 shadow-none duration-300 ease-expo">
        <DialogTitle className="sr-only">Menu</DialogTitle>
        <div className="flex h-[60px] items-center px-[15px]">
          <Wordmark className="text-[20px]" />
        </div>
        <nav aria-label="Menu" className="grid px-5">
          {[...links, ["/docs", "Docs"]].map(([href, name]) => (
            <a
              key={href}
              href={href}
              onClick={close}
              className="flex h-9 items-center justify-between text-[15px] font-medium"
            >
              {name}
              <ChevronRight className="size-4 text-ink/40" />
            </a>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  );
}

export function Header() {
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    const read = () => {
      setMoved(scrollY > 4);
    };

    read();
    addEventListener("scroll", read, { passive: true });
    return () => {
      removeEventListener("scroll", read);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30">
      <div
        className={cn(
          "border-b bg-page transition-colors duration-200",
          !moved && "border-transparent",
        )}
      >
        <div className="relative mx-auto flex h-[59px] max-w-[1248px] items-center px-[15px] tab:px-5 desk:w-[calc(100%-192px)]">
          <a href="#top" className="flex rounded-sm">
            <Wordmark className="text-[24px] leading-none tracking-[-0.045em] [&_svg]:h-5" />
          </a>
          <nav
            aria-label="Page"
            className="absolute left-1/2 flex -translate-x-1/2 font-nav text-[14px] leading-[16.8px] tracking-[-0.2px] whitespace-nowrap max-tab:hidden"
          >
            {links.map(([href, name]) => (
              <a
                key={href}
                href={href}
                className="rounded-md px-3 py-2 text-ink/65 transition-colors duration-420 ease-spring hover:text-ink"
              >
                {name}
              </a>
            ))}
            <DocsMenu />
          </nav>
          <div className="ml-auto flex items-center">
            <GitHubLink className="-mr-1 rounded-sm text-ink/65 transition-colors duration-160 hover:text-ink tab:-mr-2" />
            <PhoneMenu />
          </div>
        </div>
      </div>
    </header>
  );
}
