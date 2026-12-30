import { CodeBlock } from "./ui/code-block.js";
import { Wordmark } from "./ui/wordmark.js";
import { useConnected, useInfo } from "./project.js";
import { Notice } from "./notice.js";

const ways = [
  {
    title: "Start from one that works",
    text: "npx mountan dev --example",
    after: "It adds a small app that you can change.",
  },
  {
    title: "Let your agent suggest one",
    text: "npx mountan dev --claude",
    after: "Claude Code reads your product first. With --codex, Codex does.",
  },
];

export function NoApps() {
  const { project, error } = useInfo();
  const connected = useConnected();
  return (
    <main className="grid min-h-dvh place-items-center bg-ground p-4">
      <div className="grid w-full max-w-lg gap-7 rounded-xl border bg-background p-8">
        <Wordmark className="text-base font-semibold" />
        {!connected && (
          <Notice variant="warn" title="The preview has stopped">
            Run mountan dev again. This page reconnects by itself.
          </Notice>
        )}
        {error && (
          <Notice variant="destructive" title="Your last change did not load">
            <pre className="font-mono text-xs leading-5 whitespace-pre-wrap">
              {error}
            </pre>
          </Notice>
        )}
        <div className="grid gap-1.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">
            No apps in {project} yet
          </h1>
          <p className="text-muted-foreground">
            Every file in mcp-apps is an app. Add one, and it opens here.
          </p>
        </div>
        {ways.map((way) => (
          <section key={way.text} className="grid max-w-md gap-2">
            <h2 className="font-medium">{way.title}</h2>
            <CodeBlock text={way.text} />
            <p className="text-sm text-muted-foreground">{way.after}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
