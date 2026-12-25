import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./chips50.css";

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
  sessions: Session[];
};

type IconName = "chevron" | "grip" | "pin" | "lock" | "unlock" | "archive" | "move" | "trash" | "more" | "pen";

const PINNED: (Session & { folder: string; path: string })[] = [
  { folder: "plannr", path: "/work/plannr", title: "Connect milestones across a week", id: "7f3a1c92-4e10-4b6a-9c21-0a11b2c3d4e5", model: "grok-4.7", when: "18m" },
  { folder: "plannr", path: "/work/plannr", title: "Glass card on the week header", id: "8a04bb17-2d55-4f01-8e66-91c0d4e5f607", model: "grok-4.7", when: "2h" },
  { folder: "wallet", path: "/work/wallet", title: "Import the March receipts file", id: "91c2de08-77ab-4c33-a190-b2e4f6a8c901", model: "grok-4.5", when: "Yesterday" },
];

const GROUPS: Group[] = [
  {
    folder: "grok-manager",
    path: "/work/grok-manager",
    sessions: [
      { title: "Pause before the Warp resume", id: "3c91aa20-1104-4d77-b812-44e0f1a2b3c4", model: "grok-4.7", when: "Live", live: true },
      { title: "Scroll to the folder from a pinned name", id: "55e0c1d2-8891-4a20-9f33-c4d5e6f70819", model: "grok-4.7", when: "4h" },
    ],
  },
  {
    folder: "notes",
    path: "/work/notes",
    sessions: [{ title: "Rewrite the weekly versioning note", id: "66f1d2e3-9902-4b31-a044-d5e6f708192a", model: "grok-4.5", when: "2d", locked: true }],
  },
  {
    folder: "calendar",
    path: "/work/calendar",
    sessions: [{ title: "Quiet the overlapping day markers", id: "77a2e3f4-0013-4c42-b155-e6f708192a3b", model: "grok-4.7", when: "5d" }],
  },
  {
    folder: "plannr",
    path: "/work/plannr",
    sessions: [
      {
        title: "A snapshot opened in the wrong week should refuse before it writes",
        id: "88b3f405-1124-4d53-c266-f708192a3b4c",
        model: "grok-4.7",
        when: "11d",
      },
    ],
  },
];

function Icon({ name }: { name: IconName }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "chevron") return <svg {...common}><path d="m6 9 6 6 6-6" /></svg>;
  if (name === "grip") {
    return (
      <svg {...common}>
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    );
  }
  if (name === "pin") {
    return (
      <svg {...common}>
        <path d="M12 17v5" />
        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
      </svg>
    );
  }
  if (name === "lock") {
    return (
      <svg {...common}>
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    );
  }
  if (name === "unlock") {
    return (
      <svg {...common}>
        <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 9.9-1" />
      </svg>
    );
  }
  if (name === "archive") {
    return (
      <svg {...common}>
        <rect width="20" height="5" x="2" y="3" rx="1" />
        <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
        <path d="M10 12h4" />
      </svg>
    );
  }
  if (name === "move") {
    return (
      <svg {...common}>
        <path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1" />
        <path d="M2 13h10" />
        <path d="m9 16 3-3-3-3" />
      </svg>
    );
  }
  if (name === "trash") {
    return (
      <svg {...common}>
        <path d="M3 6h18" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <path d="M10 11v6" />
        <path d="M14 11v6" />
      </svg>
    );
  }
  if (name === "more") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
        <circle cx="5" cy="12" r="1" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z" />
    </svg>
  );
}

function blocked(session: Session) {
  if (session.live) return "Session Active";
  if (session.locked) return "Locked";
  return "";
}

function shortId(id: string) {
  return id.slice(0, 8);
}

function slips(pinned: typeof PINNED): Group[] {
  const groups: Group[] = [];
  for (const session of pinned) {
    const last = groups[groups.length - 1];
    if (!last || last.folder !== session.folder) groups.push({ folder: session.folder, path: session.path, sessions: [session] });
    else last.sessions.push(session);
  }
  return groups;
}

async function copyResume(id: string) {
  const text = `grok --resume ${id}`;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand("copy");
    area.remove();
  }
}

function TipButton({
  label,
  icon,
  pressed,
  danger,
  disabled,
  why,
}: {
  label: string;
  icon: IconName;
  pressed?: boolean;
  danger?: boolean;
  disabled?: boolean;
  why?: string;
}) {
  const text = disabled && why ? why : label;
  return (
    <button
      type="button"
      className={`icon bare${danger ? " danger" : ""}${disabled ? " is-off" : ""}`}
      aria-label={text}
      aria-pressed={pressed ? true : undefined}
      aria-disabled={disabled ? true : undefined}
      onClick={disabled ? (event) => event.preventDefault() : undefined}
    >
      <Icon name={icon} />
      <span className="tip" role="tooltip">{text}</span>
    </button>
  );
}

function RowMenu({ session, open, onToggle }: { session: Session; open: boolean; onToggle: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const why = blocked(session);
  const items = [
    { label: "Rename", icon: "pen" as const, disabled: !!session.live, why: session.live ? "Session Active" : "" },
    { label: "Move", icon: "move" as const, disabled: !!why, why },
    {
      label: session.locked ? "Unlock" : "Lock",
      icon: (session.locked ? "lock" : "unlock") as IconName,
      disabled: !!session.live,
      why: session.live ? "Session Active" : "",
    },
  ];
  const reasons = items.filter((item) => item.disabled && item.why).map((item) => item.why);
  const shared = items.every((item) => item.disabled) && new Set(reasons).size === 1 ? reasons[0] : "";

  useLayoutEffect(() => {
    if (!open || !ref.current) {
      setFlipped(false);
      return;
    }
    const rect = ref.current.getBoundingClientRect();
    setFlipped(rect.bottom > window.innerHeight - 8);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="more"
        aria-label="More"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        <Icon name="more" />
        <span className="tip" role="tooltip">More</span>
      </button>
      <div ref={ref} className={`pop${flipped ? " is-flipped" : ""}`} hidden={!open} role="menu">
        {items.map((item) => (
          <button
            key={item.label}
            type="button"
            className={item.disabled ? "is-off" : undefined}
            aria-disabled={item.disabled ? true : undefined}
            onClick={item.disabled ? (event) => event.preventDefault() : undefined}
          >
            <span className="mi"><Icon name={item.icon} /></span>
            {item.label}
            {!shared && item.disabled && item.why ? <span className="why">{item.why}</span> : null}
          </button>
        ))}
        {shared ? <p className="menu-note">{shared}</p> : null}
      </div>
    </>
  );
}

function SessionRow({
  session,
  pinned,
  copied,
  menuOpen,
  onCopy,
  onToggleMenu,
}: {
  session: Session;
  pinned: boolean;
  copied: boolean;
  menuOpen: boolean;
  onCopy: () => void;
  onToggleMenu: () => void;
}) {
  const why = blocked(session);
  const hard = !!why;
  return (
    <div className="row" data-pinned={pinned ? "true" : "false"}>
      {pinned ? (
        <button type="button" className="grip" aria-label="Drag to reorder">
          <Icon name="grip" />
        </button>
      ) : (
        <input className="check" type="checkbox" disabled={hard} title={why || "Select session"} />
      )}
      <span className="main">
        {session.live ? <span className="dot" title="Live" /> : null}
        {session.locked ? (
          <span className="mark">
            <Icon name="lock" />
          </span>
        ) : null}
        <span className="title" title={session.title}>{session.title}</span>
        <span className="chips">
          <button type="button" className="chip id" title={`Click copies grok --resume ${session.id}`} onClick={onCopy}>
            {copied ? "Copied" : shortId(session.id)}
          </button>
        </span>
      </span>
      <span className="tail">
        <span className={session.live ? "when live" : "when"}>{session.when}</span>
        <span className="model">{session.model}</span>
        <span className="acts">
          <TipButton label={pinned ? "Unpin" : "Pin"} icon="pin" pressed={pinned} />
          {pinned ? null : (
            <>
              <TipButton label="Archive" icon="archive" disabled={hard} why={why} />
              <TipButton label="Delete" icon="trash" danger disabled={hard} why={why} />
            </>
          )}
          <RowMenu session={session} open={menuOpen} onToggle={onToggleMenu} />
        </span>
      </span>
    </div>
  );
}

export default function Chips50Sandbox() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);

  useEffect(() => {
    const close = () => setMenuId(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest(".chips50 .row")) return;
      close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, []);

  async function copy(id: string) {
    await copyResume(id);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 900);
  }

  function row(session: Session, pinned: boolean) {
    return (
      <SessionRow
        key={session.id}
        session={session}
        pinned={pinned}
        copied={copiedId === session.id}
        menuOpen={menuId === session.id}
        onCopy={() => void copy(session.id)}
        onToggleMenu={() => setMenuId((current) => (current === session.id ? null : session.id))}
      />
    );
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
          Chips, at 50px. The id stays beside the name. The model sits between the last opened time and the pin. Pin, archive, and delete have no circle. Hover shows a label. Lock, move, and rename are in the circle menu. These sessions are examples.
        </p>
        <div className="chips50">
          <h3 className="section-label"><Icon name="chevron" />Pinned</h3>
          <div className="pin-card">
            <div className="slips">
              {slips(PINNED).map((group) => (
                <div className="slip" key={group.folder}>
                  <button type="button" className="slip-name" title="Show this folder">{group.folder}</button>
                  <div className="card">{group.sessions.map((session) => row(session, true))}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="sep">All sessions</div>
          {GROUPS.map((group) => (
            <div key={group.folder}>
              <div className="folder-head">
                <button type="button" className="name">
                  <Icon name="chevron" />
                  {group.folder}
                  <span className="n">{group.sessions.length}</span>
                </button>
                <button type="button" className="path">{group.path}</button>
              </div>
              <div className="card">{group.sessions.map((session) => row(session, false))}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
