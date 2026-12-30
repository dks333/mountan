import { memo } from "react";
import { tokensOf, type Mistake, type Token } from "./lib/json.js";

const COLOR: Partial<Record<Token["kind"], string>> = {
  key: "text-code-key",
  string: "text-code-string",
  number: "text-code-number",
  word: "text-code-word",
  mark: "text-muted-foreground",
};

const MOST = 60_000;

export const JsonText = memo(function JsonText({
  text,
  mistake,
}: {
  text: string;
  mistake?: Mistake | null;
}) {
  if (text.length > MOST) return text;
  return tokensOf(text).map(({ kind, text: part, at }) => {
    const wrong = mistake && at <= mistake.at && mistake.at < at + part.length;
    return kind === "space" && !wrong ? (
      part
    ) : (
      <span
        key={at}
        className={wrong ? "mistake" : COLOR[kind]}
        {...(wrong ? { "data-slot": "mistake" } : {})}
      >
        {part}
      </span>
    );
  });
});
