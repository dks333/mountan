import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../ui/accordion.js";

const questions = [
  {
    ask: "What is an MCP App?",
    answer:
      "An MCP App is a small screen that an AI tool opens inside the conversation. A plain MCP tool returns text, and the AI retells it in its own words. An MCP App returns something that people can look at and use: a chart to select from, a slider to drag, a board to rearrange. They see the real data, try a value, and send the change with one button, without leaving the chat. The AI sees what they applied, and it carries on from there.",
  },
  {
    ask: "Which AI tools can show these apps today?",
    answer:
      "ChatGPT, Claude, T3 Code, VS Code and Microsoft 365 Copilot show them inside the conversation. Orca shows them in its Chat UI. Codex and Antigravity show them in their desktop apps, and Grok Build in its editor window. Claude Code gets the text of your tool. This is from each project’s own documents, checked in December 2026.",
  },
  {
    ask: "Do I need my own MCP server?",
    answer:
      "Yes, to use it in an AI tool. You can build and preview an app without one. Mountan gives a view to a tool that your server has. It hosts nothing, so your data goes from your server to the AI tool, the way it does today. With the official TypeScript SDK it is one line in your tool. In another language, your server sends the file that Mountan bundles.",
  },
  {
    ask: "Can the AI change something without asking me?",
    answer:
      "That is up to your server. In the app, a person presses the button. The agent can also call the same tools without the app, so keep your own confirmation for moving money, deleting data or anything else that must not happen by itself.",
  },
  {
    ask: "Will the apps look like a part of my own product?",
    answer:
      "Yes, because they are made of your own components. Mountan bundles your React components and your styles into the app, in light mode and in dark mode. Parts that need your router or your login do not work there, so use the plain ones underneath.",
  },
];

export function Questions() {
  return (
    <div className="px-5 py-15 tab:grid tab:grid-cols-2 tab:gap-x-4 tab:px-6 tab:py-20 desk:py-30">
      <h2
        id="questions-title"
        className="self-start text-[32px] leading-[35.2px] font-[520] tracking-[-0.03em] tab:sticky tab:top-30 tab:text-[40px] tab:leading-[44px] desk:text-[48px] desk:leading-[55.2px]"
      >
        Questions people
        <br />
        ask first
      </h2>
      <Accordion
        defaultValue={[0]}
        className="border-y border-ink/8 *:border-ink/8 max-tab:mt-8"
      >
        {questions.map(({ ask, answer }, index) => (
          <AccordionItem key={ask} value={index}>
            <AccordionTrigger className="py-6 text-[16px] leading-[21.6px] font-[520] tracking-[-0.02em] transition-[padding] duration-300 ease-expo data-panel-open:pb-3">
              {ask}
            </AccordionTrigger>
            <AccordionContent className="text-lg font-[420] tracking-[-0.0125em] opacity-65">
              {answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
