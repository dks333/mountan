import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "../ui/navigation-menu.js";
import { guides } from "../guides.js";

export function DocsMenu() {
  return (
    <NavigationMenu render={<div />}>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger className="px-3 py-2 text-ink/65 transition-colors duration-420 ease-spring hover:text-ink data-popup-open:text-ink">
            Docs
          </NavigationMenuTrigger>
          <NavigationMenuContent className="grid w-[530px] max-w-[calc(100vw-2rem)] grid-cols-2 gap-2">
            {guides.map(({ name, items }) => (
              <div key={name} className="rounded-md bg-muted/60 p-1">
                <p className="px-3 pt-2 pb-1 text-xs font-medium text-ink/65">
                  {name}
                </p>
                {items.map((guide) => (
                  <NavigationMenuLink
                    key={guide.href}
                    href={guide.href}
                    closeOnClick
                    className="rounded-[calc(var(--ui-radius)-4px)] py-2 hover:bg-lift"
                  >
                    <span className="block text-base leading-5 font-medium">
                      {guide.name}
                    </span>
                    <span className="block text-sm leading-4.5 text-ink/80">
                      {guide.text}
                    </span>
                  </NavigationMenuLink>
                ))}
              </div>
            ))}
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  );
}
