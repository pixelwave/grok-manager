import { useEffect, useMemo, useState } from "react";
import TodoBoard from "./TodoBoard";
import SandboxIndex from "./SandboxIndex";
import type { Milestone, Registry } from "./types";
import pwaveLogo from "./assets/pwave-logo.svg";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      className={`chevron${open ? " is-open" : ""}`}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 3.5 11 8 6 12.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function versionKey(id: string) {
  const parts = id.replace(/^v/i, "").split(".").map((part) => {
    const value = Number(part);
    return Number.isInteger(value) && value >= 0 ? value : 0;
  });
  return parts.length ? parts : [0];
}

function compareVersionDesc(a: string, b: string) {
  const left = versionKey(a);
  const right = versionKey(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (right[i] ?? 0) - (left[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function MilestoneGroup({
  milestone,
  open,
  latestId,
  versionRoot,
  onToggle,
}: {
  milestone: Milestone;
  open: boolean;
  latestId: string | null;
  versionRoot: string;
  onToggle: () => void;
}) {
  const builds = [...milestone.builds].sort((a, b) => compareVersionDesc(a.id, b.id));
  const count = milestone.builds.length;
  const active = milestone.status === "active";

  return (
    <section className="milestone">
      <button
        type="button"
        className="milestone-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        <Chevron open={open} />
        <span className="milestone-title">
          <span className="milestone-id">{milestone.id}</span>
          <span className="milestone-name">{milestone.name}</span>
        </span>
        <span className={`pill${active ? " is-active" : ""}`}>
          <span className="pill-dot" />
          {active ? "Active" : "Complete"}
        </span>
        <span className="count">{count}</span>
      </button>
      <div className={`builds${open ? " is-open" : ""}`}>
        <div className="builds-inner">
          {builds.length === 0 ? (
            <p className="build-empty">No snapshots yet</p>
          ) : (
            <ul className="build-list">
              {builds.map((build) => (
                <li key={build.id}>
                  <a className="build" href={`${versionRoot}${build.id}/`}>
                    <span>
                      <span className="build-id">{build.id}</span>
                      <p className="build-meta">
                        {formatDate(build.date)}
                        {build.notes ? ` · ${build.notes}` : ""}
                      </p>
                    </span>
                    {build.id === latestId ? <span className="latest">Latest</span> : null}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function latestBuildId(data: Registry | null) {
  if (!data) return null;
  let best: string | null = null;
  for (const milestone of data.milestones) {
    for (const build of milestone.builds) {
      if (!best || compareVersionDesc(best, build.id) > 0) best = build.id;
    }
  }
  return best;
}

export default function App() {
  const [data, setData] = useState<Registry | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const latestId = useMemo(() => latestBuildId(data), [data]);
  const current = data?.milestones.find((milestone) => milestone.id === data.currentMilestone);
  const milestones = useMemo(
    () => [...(data?.milestones ?? [])].sort((a, b) => compareVersionDesc(a.id, b.id)),
    [data],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/versions.json", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load versions (${res.status})`);
        return res.json() as Promise<Registry>;
      })
      .then((registry) => {
        if (cancelled) return;
        setData(registry);
        setOpen(
          Object.fromEntries(
            registry.milestones.map((milestone) => [milestone.id, milestone.status === "active"]),
          ),
        );
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const liveManager = `${window.location.protocol}//${window.location.hostname}:18090/`;

  return (
    <div className="lab">
      <div className="lab-frame">
        <header className="lab-header">
          <div className="wordmark">Grok Manager</div>
          <a className="app-link" href={liveManager}>
            Open app
          </a>
        </header>

        <section className="lab-product" aria-label="Versions">
          {current ? (
            <p className="lab-lede">
              Current milestone <strong>{current.id} — {current.name}</strong>
            </p>
          ) : null}
          {error ? <p className="lab-status lab-error">{error}</p> : null}
          {!data && !error ? <p className="lab-status">Loading versions…</p> : null}
          {milestones.length > 0 ? (
            <div className="board">
              {milestones.map((milestone) => (
                <MilestoneGroup
                  key={milestone.id}
                  milestone={milestone}
                  open={Boolean(open[milestone.id])}
                  latestId={latestId}
                  versionRoot="/v/"
                  onToggle={() => setOpen((prev) => ({ ...prev, [milestone.id]: !prev[milestone.id] }))}
                />
              ))}
            </div>
          ) : null}
          <SandboxIndex surface="desktop" />
        </section>

        <TodoBoard />

        <footer className="lab-footer">
          <img className="avatar" src={pwaveLogo} alt="" width={18} height={18} />
          Signed in as pixelwave
        </footer>
      </div>
    </div>
  );
}
