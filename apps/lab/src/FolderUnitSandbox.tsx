import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./folderunit.css";

type Session = {
  title: string;
  id: string;
  model: string;
  when: string;
  live?: boolean;
  locked?: boolean;
};

type Group = {
  folder: string;
  path: string;
  open: boolean;
  sessions: Session[];
};

const GROUPS: Group[] = [
  {
    folder: "plannr",
    path: "/work/plannr",
    open: true,
    sessions: [
      { title: "Connect milestones across a week", id: "7f3a1c92-4e10-4b6a-9c21-0a11b2c3d4e5", model: "grok-4.7", when: "18m" },
      { title: "Glass card on the week header", id: "8a04bb17-2d55-4f01-8e66-91c0d4e5f607", model: "grok-4.7", when: "2h" },
    ],
  },
  {
    folder: "wallet",
    path: "/work/wallet",
    open: false,
    sessions: [
      { title: "Import the March receipts file", id: "91c2de08-77ab-4c33-a190-b2e4f6a8c901", model: "grok-4.5", when: "Yesterday" },
    ],
  },
  {
    folder: "grok-manager",
    path: "/work/grok-manager",
    open: true,
    sessions: [
      { title: "Pause before the Warp resume", id: "3c91aa20-1104-4d77-b812-44e0f1a2b3c4", model: "grok-4.7", when: "Live", live: true },
      { title: "Scroll to the folder from a pinned name", id: "55e0c1d2-8891-4a20-9f33-c4d5e6f70819", model: "grok-4.7", when: "4h" },
    ],
  },
  {
    folder: "notes",
    path: "/work/notes",
    open: true,
    sessions: [
      { title: "Rewrite the weekly versioning note", id: "66f1d2e3-9902-4b31-a044-d5e6f708192a", model: "grok-4.5", when: "2d", locked: true },
    ],
  },
];

function Chevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function Folder() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function Pin() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function Archive() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="5" x="2" y="3" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

function Trash() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function More() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  );
}

function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const measure = () => setHeight(open ? inner.scrollHeight : 0);
    measure();
    setReady(true);
    if (!open) return;
    const observer = new ResizeObserver(measure);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [open]);

  return (
    <div className={`unit-children${open ? " is-open" : ""}${ready ? " is-ready" : ""}`} style={{ height }}>
      <div className="unit-children-inner" ref={innerRef}>{children}</div>
    </div>
  );
}

export default function FolderUnitSandbox() {
  const [open, setOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUPS.map((group) => [group.folder, group.open])),
  );
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  function flash(key: string) {
    setCopied(key);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 900);
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* The label still confirms the click when the page cannot write the clipboard. */
    }
    flash(key);
  }

  return (
    <div className="lab">
      <div className="sandbox-frame">
        <header className="lab-header">
          <div className="wordmark">Grok Manager</div>
          <div className="lab-header-right">
            <a className="app-link" href="/">Back to lab</a>
            <div className="lab-kicker">Sandbox</div>
          </div>
        </header>
        <p className="lab-lede">
          Each project folder is one card, in the same shape as a RAVN section. The arrow folds the sessions inside that card. The folder name copies a cd command. These sessions are examples.
        </p>
        <div className="folder-units">
          {GROUPS.map((group) => {
            const isOpen = open[group.folder];
            const live = group.sessions.some((session) => session.live);
            return (
              <section
                key={group.folder}
                className={`unit${isOpen ? " is-open" : ""}${live ? " is-live" : ""}`}
                aria-label={group.folder}
                data-folder={group.folder}
              >
                <div className="unit-head">
                  <button
                    type="button"
                    className={`twist${isOpen ? " is-open" : ""}`}
                    aria-expanded={isOpen}
                    aria-label={`${isOpen ? "Hide" : "Show"} sessions in ${group.folder}`}
                    onClick={() => setOpen((current) => ({ ...current, [group.folder]: !current[group.folder] }))}
                  >
                    <Chevron />
                  </button>
                  <Folder />
                  <span className="unit-label">
                    <button
                      type="button"
                      className="unit-name"
                      aria-label={`Copy cd ${group.path}`}
                      onClick={() => void copyText(group.folder, `cd ${group.path}`)}
                    >
                      {copied === group.folder ? "Copied" : group.folder}
                    </button>
                    <span className="unit-count">{group.sessions.length}</span>
                  </span>
                  <span />
                </div>
                <Fold open={isOpen}>
                  {group.sessions.map((session) => (
                    <div key={session.id} className={session.live ? "row is-live" : "row"}>
                      <span className="gutter" />
                      <input className="check" type="checkbox" readOnly tabIndex={-1} aria-label="Select session" />
                      <span className="main">
                        <span className="title">{session.title}</span>
                        <button
                          type="button"
                          className="chip"
                          onClick={() => void copyText(session.id, `grok --resume ${session.id}`)}
                        >
                          {copied === session.id ? "Copied" : session.id.slice(0, 8)}
                        </button>
                        {session.locked ? <span className="mark"><Lock /></span> : null}
                      </span>
                      <span className="tail">
                        <span className={session.live ? "when live" : "when"}>{session.when}</span>
                        <span className="model">{session.model}</span>
                        <span className="acts">
                          <button type="button" className="bare" aria-label="Pin"><Pin /></button>
                          <button type="button" className="bare" aria-label="Archive"><Archive /></button>
                          <button type="button" className="bare" aria-label="Delete"><Trash /></button>
                          <button type="button" className="more" aria-label="More"><More /></button>
                        </span>
                      </span>
                    </div>
                  ))}
                </Fold>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
