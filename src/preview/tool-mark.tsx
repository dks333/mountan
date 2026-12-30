import type { AgentId } from "../cli/agents.js";
import antigravity from "../../landing/marks/antigravity.svg?inline";
import claude from "../../landing/marks/claude-color.svg?inline";
import codex from "../../landing/marks/codex-color.svg?inline";
import cursor from "../../landing/marks/cursor.svg?inline";
import t3 from "../../landing/marks/t3-code-color.svg?inline";
import vscode from "../../landing/marks/vscode-color.svg?inline";
import { cn } from "./ui/lib/cn.js";

const MARKS: Record<AgentId, { src: string; plain?: boolean }> = {
  antigravity: { src: antigravity, plain: true },
  claude: { src: claude },
  codex: { src: codex },
  cursor: { src: cursor, plain: true },
  t3: { src: t3 },
  vscode: { src: vscode },
};

export function ToolMark({
  tool,
  className,
}: {
  tool: AgentId;
  className?: string;
}) {
  const { src, plain } = MARKS[tool];
  if (!plain)
    return (
      <img
        src={src}
        alt=""
        className={cn("size-4 shrink-0 object-contain", className)}
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cn("size-4 shrink-0 bg-current", className)}
      style={{ mask: `url("${src}") center / contain no-repeat` }}
    />
  );
}
