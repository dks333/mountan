import { Moon, Sun } from "lucide-react";
import { go, useAddress } from "./address.js";
import { Button } from "./ui/button.js";
import { Tooltip } from "./ui/tooltip.js";

export function ThemeButton() {
  const { theme } = useAddress();
  const other = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${other}`;
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        onClick={() => {
          go({ theme: other }, { replace: true });
        }}
      >
        {theme === "dark" ? <Sun /> : <Moon />}
      </Button>
    </Tooltip>
  );
}
