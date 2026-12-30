import {
  Component,
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import { createView, type MountanView, type ViewState } from "./client.js";
import styles from "./react.css";
import { drawSkeleton, idleView } from "./skeleton.js";

export type { MountanView, ViewState } from "./client.js";

export type Session<Data = Record<string, unknown>> = Omit<
  ViewState,
  "data"
> & {
  data: Data;
  view: MountanView;
};

let shared: MountanView | undefined;

const StandIn = createContext<Session | null>(null);

function useLive(): Session {
  const view = (shared ??= createView());
  const state = useSyncExternalStore(
    view.subscribe,
    view.getState,
    view.getState,
  );
  return { ...state, view };
}

export function useSession<Data = Record<string, unknown>>(): Session<Data> {
  const live = useLive();
  const session = useContext(StandIn) ?? live;
  if (session.status === "loading")
    throw new Error("The data is not here yet. Use this inside <App>");
  return session as Session<Data>;
}

document.head.prepend(
  Object.assign(document.createElement("style"), { textContent: styles }),
);

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }> {
  override state = { failed: false };

  static getDerivedStateFromError = () => ({ failed: true });

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Drawn({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => drawSkeleton(root.current!), []);

  return (
    <div ref={root} style={{ display: "contents" }}>
      {children}
    </div>
  );
}

function AppSkeleton({ children }: { children: ReactNode }) {
  const live = useLive();
  const { skeleton } = live.view.boot;
  const standIn = useMemo(
    () =>
      skeleton && {
        ...live,
        ...skeleton,
        status: "ready" as const,
        view: idleView(live.view),
      },
    [live.theme, live.locale, live.view, skeleton],
  );
  const words = <p role="status">Loading…</p>;
  if (!standIn) return words;
  return (
    <Guard fallback={words}>
      <StandIn.Provider value={standIn}>
        <Drawn>{children}</Drawn>
      </StandIn.Provider>
    </Guard>
  );
}

export function App({
  loading,
  children,
  ...props
}: ComponentProps<"main"> & { loading?: ReactNode }) {
  const { status, busy, locale } = useLive();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <main
      data-mountan="app"
      aria-busy={busy || status === "loading"}
      {...props}
    >
      {status === "ready" ? (
        children
      ) : status === "error" ? (
        <Message />
      ) : loading === undefined ? (
        <AppSkeleton>{children}</AppSkeleton>
      ) : (
        loading
      )}
    </main>
  );
}

export function Title({ children, ...props }: ComponentProps<"h1">) {
  const { view } = useLive();
  return (
    <h1
      data-mountan="title"
      data-known={children === undefined ? "" : undefined}
      {...props}
    >
      {children ?? view.boot.title}
    </h1>
  );
}

export function Message(props: Omit<ComponentProps<"p">, "children">) {
  const { message } = useLive();
  return (
    message && (
      <p role="alert" data-mountan="message" {...props}>
        {message}
      </p>
    )
  );
}
