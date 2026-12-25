import { useEffect, useRef, useState, type ReactNode } from "react";
import "./sessiontree.css";

type Session = {
  id: string;
  title: string;
  updatedAt: string;
  model: string | null;
  live: boolean;
  locked: boolean;
  pinned: boolean;
  archived: boolean;
};

type Folder = {
  cwd: string;
  label: string;
  locked: boolean;
  sessions: Session[];
};

function openSessions(folder: Folder) {
  return folder.sessions.filter((session) => !session.archived);
}

function archivedSessions(folder: Folder) {
  return folder.sessions.filter((session) => session.archived);
}

function hasLive(folder: Folder) {
  return folder.sessions.some((session) => session.live);
}

function relTime(iso: string) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "";
  const seconds = Math.round((Date.now() - then) / 1000);
  if (seconds < 60) return "just now";
  const steps: [number, string, number][] = [
    [3600, "m", 60],
    [86400, "h", 3600],
    [86400 * 30, "d", 86400],
    [86400 * 365, "mo", 86400 * 30],
    [Infinity, "y", 86400 * 365],
  ];
  for (const [limit, unit, size] of steps) {
    if (Math.abs(seconds) < limit) return `${Math.round(seconds / size)}${unit} ago`;
  }
  return "";
}

function FolderIcon() {
  return (
    <svg className="st-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg className="st-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="5" x="2" y="3" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg className={open ? "st-chev is-open" : "st-chev"} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
    </svg>
  );
}

function IconButton({
  label,
  pressed,
  off,
  why,
  danger,
  children,
}: {
  label: string;
  pressed?: boolean;
  off?: boolean;
  why?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const text = off && why ? why : label;
  return (
    <button
      type="button"
      className={["st-icon", pressed ? "is-on" : "", off ? "is-off" : "", danger ? "is-danger" : ""].filter(Boolean).join(" ")}
      aria-label={text}
      aria-pressed={pressed ? "true" : undefined}
      aria-disabled={off ? "true" : undefined}
      onClick={(event) => {
        if (off) event.preventDefault();
      }}
    >
      {children}
      <Tip text={text} />
    </button>
  );
}

function Tip({ text }: { text: string }) {
  return <span className="tip" role="tooltip">{text}</span>;
}

function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  async function copy(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* The label still confirms the click when the page cannot write the clipboard. */
    }
    setCopied(key);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(null), 900);
  }

  return { copied, copy };
}

function SessionRow({
  session,
  copied,
  onCopy,
  picked,
  onPick,
  folderLocked,
}: {
  session: Session;
  copied: string | null;
  onCopy: (key: string, text: string) => void;
  picked: boolean;
  onPick: (id: string, on: boolean) => void;
  folderLocked: boolean;
}) {
  const command = `grok --resume ${session.id}`;
  const hint = `Copy: ${command}`;
  const hard = session.live || session.locked || folderLocked;
  const why = session.live ? "Session Active" : hard ? "Locked" : "";
  return (
    <li className={session.live ? "is-live" : undefined}>
      <div className="st-session">
        <input
          className="st-check"
          type="checkbox"
          checked={picked}
          disabled={hard}
          aria-label={hard ? why : "Select session"}
          onChange={(event) => onPick(session.id, event.target.checked)}
        />
        <span className="st-main">
          <span className="st-session-title">{session.title}</span>
          <button
            type="button"
            className="st-id"
            aria-label={hint}
            onClick={() => void onCopy(session.id, command)}
          >
            <span>{copied === session.id ? "Copied" : session.id.slice(0, 8)}</span>
            <Tip text={hint} />
          </button>
          {session.locked ? <span className="st-lock"><LockIcon /></span> : null}
        </span>
        <span className="st-tail">
          <span className={session.live ? "st-when is-live" : "st-when"}>
            {session.live ? "Live" : relTime(session.updatedAt)}
          </span>
          {session.model ? <span className="st-model">{session.model}</span> : null}
          <span className="st-acts">
            <IconButton label={session.pinned ? "Unpin" : "Pin"} pressed={session.pinned}>
              <PinIcon />
            </IconButton>
            <IconButton
              label={session.archived ? "Restore" : "Archive"}
              pressed={session.archived}
              off={hard && !session.archived}
              why={why}
            >
              <ArchiveIcon />
            </IconButton>
            <IconButton label="Delete" danger off={hard} why={why}>
              <TrashIcon />
            </IconButton>
            <button type="button" className="st-more" aria-label="More">
              <MoreIcon />
              <Tip text="More" />
            </button>
          </span>
        </span>
      </div>
    </li>
  );
}

function FolderDetail({ folder }: { folder: Folder }) {
  const { copied, copy } = useCopy();
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [archiveOpen, setArchiveOpen] = useState(false);
  const open = openSessions(folder);
  const archived = archivedSessions(folder);
  const command = `cd ${folder.cwd}`;
  const hint = `Copy: ${command}`;
  function pick(id: string, on: boolean) {
    setPicked((current) => ({ ...current, [id]: on }));
  }

  return (
    <article className="st-detail">
      <div className="st-head">
        <button
          type="button"
          className="st-title"
          aria-label={hint}
          onClick={() => void copy(folder.cwd, command)}
        >
          <span>{copied === folder.cwd ? "Copied" : folder.label}</span>
          {folder.locked ? <LockIcon /> : null}
          <Tip text={hint} />
        </button>
      </div>
      {open.length ? (
        <ul className="st-sessions">
          {open.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              copied={copied}
              onCopy={copy}
              picked={Boolean(picked[session.id])}
              onPick={pick}
              folderLocked={folder.locked}
            />
          ))}
        </ul>
      ) : (
        <p className="st-empty">No open sessions.</p>
      )}
      {archived.length ? (
        <div className="st-archive">
          <div className="st-archive-head">
            <button
              type="button"
              className="st-fold"
              aria-expanded={archiveOpen}
              aria-label={`${archiveOpen ? "Collapse" : "Expand"} Archive`}
              onClick={() => setArchiveOpen((current) => !current)}
            >
              <Chevron open={archiveOpen} />
              <ArchiveIcon />
              Archive
            </button>
            <span className="st-archive-count">{archived.length}</span>
          </div>
          {archiveOpen ? (
            <ul className="st-sessions">
              {archived.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  copied={copied}
                  onCopy={copy}
                  picked={Boolean(picked[session.id])}
                  onPick={pick}
                  folderLocked={folder.locked}
                />
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

function FolderRow({
  item,
  on,
  favorite,
  onSelect,
  onFavorite,
}: {
  item: Folder;
  on: boolean;
  favorite: boolean;
  onSelect: (cwd: string) => void;
  onFavorite: (cwd: string) => void;
}) {
  return (
    <li className={on ? "st-row is-on" : "st-row"}>
      <button
        type="button"
        className={favorite ? "st-glyph is-on" : "st-glyph"}
        aria-pressed={favorite}
        aria-label={favorite ? `Unfavorite ${item.label}` : `Favorite ${item.label}`}
        onClick={() => onFavorite(item.cwd)}
      >
        {favorite ? <StarIcon filled /> : <FolderIcon />}
        {favorite ? null : <span className="st-glyph-star"><StarIcon filled={false} /></span>}
      </button>
      <button
        type="button"
        className="st-node"
        aria-current={on ? "true" : undefined}
        onClick={() => onSelect(item.cwd)}
      >
        <span className="st-name">
          <span className="st-label">{item.label}</span>
          {item.locked ? <LockIcon /> : null}
        </span>
        {hasLive(item) ? <small className="st-live">live</small> : null}
        <span className="st-count">{openSessions(item).length}</span>
      </button>
    </li>
  );
}

function Beside({
  folders,
  cwd,
  onSelect,
  favorites,
  onFavorite,
}: {
  folders: Folder[];
  cwd: string;
  onSelect: (cwd: string) => void;
  favorites: ReadonlySet<string>;
  onFavorite: (cwd: string) => void;
}) {
  const folder = folders.find((item) => item.cwd === cwd) ?? folders[0];
  const favored = folders.filter((item) => favorites.has(item.cwd));
  const rest = folders.filter((item) => !favorites.has(item.cwd));
  const row = (item: Folder) => (
    <FolderRow
      key={item.cwd}
      item={item}
      on={item.cwd === folder.cwd}
      favorite={favorites.has(item.cwd)}
      onSelect={onSelect}
      onFavorite={onFavorite}
    />
  );
  return (
    <div className={hasLive(folder) ? "st-split is-live" : "st-split"}>
      <nav className="st-nav" aria-label="All sessions">
        {favored.length ? <ul className="st-roots">{favored.map(row)}</ul> : null}
        {favored.length && rest.length ? <hr className="st-divider" /> : null}
        {rest.length ? <ul className="st-roots">{rest.map(row)}</ul> : null}
      </nav>
      <FolderDetail key={folder.cwd} folder={folder} />
    </div>
  );
}

export default function SessionTreeSandbox() {
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [cwd, setCwd] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(() => new Set());

  function toggleFavorite(id: string) {
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/sessions", { cache: "no-store" });
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as { groups?: Folder[] };
        if (cancelled) return;
        const groups = data.groups ?? [];
        setFolders(groups);
        setCwd((current) => {
          if (current && groups.some((group) => group.cwd === current)) return current;
          const live = groups.find((group) => hasLive(group));
          return (live ?? groups[0])?.cwd ?? null;
        });
        setFailed(false);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <div className="lab">
      <div className="sandbox-frame session-tree">
        <header className="lab-header">
          <div className="wordmark">Grok Manager</div>
          <div className="lab-header-right">
            <a className="app-link" href="/">Back to lab</a>
            <div className="lab-kicker">Sandbox</div>
          </div>
        </header>
        <h1>Beside</h1>
        <p className="lab-lede">
          Folders from this machine sit in the tree. Hover a folder icon to favorite it. Favorites stay above the line.
        </p>
        {folders && cwd ? (
          <Beside folders={folders} cwd={cwd} onSelect={setCwd} favorites={favorites} onFavorite={toggleFavorite} />
        ) : (
          <p className="st-wait">{failed ? "Sessions could not be loaded." : folders ? "No sessions on this machine." : "Loading sessions."}</p>
        )}
      </div>
    </div>
  );
}
