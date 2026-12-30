import { useEffect, useRef, useState } from "react";
import type { AgentId, AgentInfo, Sent } from "../cli/agents.js";
import { useAddress } from "./address.js";
import {
  exampleOf,
  listAgents,
  messageOf,
  removeFrom,
  send,
  useInfo,
  type App,
} from "./project.js";

export type SendStatus =
  | { state: "idle" }
  | { state: "sending" }
  | { state: "failed"; text: string }
  | { state: "opened"; text: string }
  | Sent;

const CHECK_EVERY = 1000;
const LAST = "mountan-send-to";

export function messageFor(app: App) {
  const { prompt = `Show me ${app.title}` } = exampleOf(app).example;
  return `${prompt}\n\nUse the tool ${app.tool} from mountan-preview.`;
}

export function useSend(app: App) {
  const { opened } = useInfo();
  const [agents, setAgents] = useState<AgentInfo[]>();
  const { on } = useAddress();
  const [picked, setPicked] = useState<{ on: string; id: AgentId }>();
  const [last, setLast] = useState<{
    to?: AgentId | undefined;
    status: SendStatus;
  }>({
    status: { state: "idle" },
  });
  const [before, setBefore] = useState(0);

  const one = (id: string | null | undefined) =>
    agents?.find((a) => a.id === id);

  const agent =
    one(picked?.on === on ? picked.id : on) ??
    one(localStorage.getItem(LAST)) ??
    one("codex") ??
    agents?.find(({ connected }) => connected) ??
    agents?.at(0);
  const status: SendStatus =
    last.to && last.to !== agent?.id ? { state: "idle" } : last.status;

  const setStatus = (now: SendStatus, to?: AgentId) => {
    setLast({ status: now, to });
  };

  const load = async () => {
    try {
      const all = await listAgents();
      setAgents(all.filter(({ installed }) => installed));
    } catch (error) {
      setLast({ status: { state: "failed", text: messageOf(error) } });
    }
  };

  useEffect(() => void load(), []);

  const text = useRef("");

  const start = async (message: string) => {
    if (!agent) return;
    text.current = message;
    localStorage.setItem(LAST, agent.id);
    setStatus({ state: "sending" }, agent.id);
    setBefore(opened[agent.callsAs]?.times ?? 0);
    try {
      const { args, data, answers } = exampleOf(app).example;
      const sent = await send({
        agent: agent.id,
        app: app.name,
        text: message,
        example: { args, data, answers },
      });
      if (sent.state === "copied") await navigator.clipboard.writeText(message);
      setStatus(sent, agent.id);
      await load();
    } catch (error) {
      setStatus({ state: "failed", text: messageOf(error) }, agent.id);
    }
  };

  const remove = async () => {
    if (!agent) return;
    try {
      await removeFrom(agent.id);
      setStatus({ state: "idle" });
      await load();
    } catch (error) {
      setStatus({ state: "failed", text: messageOf(error) }, agent.id);
    }
  };

  const again = useRef(start);
  again.current = start;
  const waitingFor = status.state === "setup" ? agent?.id : undefined;

  useEffect(() => {
    if (!waitingFor) return;
    let over = false;

    const check = async () => {
      const all = await listAgents().catch(() => []);
      if (over) return;
      if (all.some((a) => a.id === waitingFor && a.connected))
        void again.current(text.current);
      else timer = setTimeout(() => void check(), CHECK_EVERY);
    };

    let timer = setTimeout(() => void check(), CHECK_EVERY);
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [waitingFor]);

  const call = agent && opened[agent.callsAs];

  const arrived =
    !!agent &&
    status.state !== "idle" &&
    status.state !== "failed" &&
    status.state !== "setup" &&
    call?.app === app.name &&
    call.times > before;

  return {
    agents,
    agent,
    status: arrived
      ? {
          state: "opened" as const,
          text:
            agent.callsAs === agent.id
              ? `${agent.name} called ${app.tool}. Your app is in the chat`
              : `${app.tool} was called. Your app is in the chat`,
        }
      : status,
    pick: (id: AgentId) => {
      localStorage.setItem(LAST, id);
      setPicked({ on, id });
      setStatus({ state: "idle" });
    },
    send: (message: string) => void start(message),
    remove: () => void remove(),
  };
}
