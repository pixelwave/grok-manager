import "./liveline.css";

const ROWS = [
  { title: "Scroll to the folder from a pinned name", id: "55e0c1d2", model: "grok-4.7", when: "4h" },
  { title: "Pause before the Warp resume", id: "3c91aa20", model: "grok-4.7", when: "Live", live: true },
  { title: "Quiet the overlapping day markers", id: "77a2e3f4", model: "grok-4.7", when: "5d" },
];

const VARIANTS = [
  {
    id: "type",
    name: "Type",
    note: "The row stays on the panel. Every word and icon on the active line is accent.",
  },
  {
    id: "wash",
    name: "Wash",
    note: "The whole line takes a flat accent fill. The type stays the usual colors.",
  },
  {
    id: "ink",
    name: "Ink",
    note: "Accent fill and accent type together, so the line reads as one pink sentence.",
  },
  {
    id: "solid",
    name: "Solid",
    note: "The line is a solid accent bar. The type flips to dark so it stays readable.",
  },
  {
    id: "fade",
    name: "Fade",
    note: "A wash that is stronger at the name and clears toward the pin. Only the session id and its pill turn accent.",
  },
];

function Pin() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function Sample({ variant }: { variant: string }) {
  return (
    <div className="card">
      {ROWS.map((row) => (
        <div key={row.id} className={row.live ? `row is-live is-${variant}` : "row"}>
          <input className="check" type="checkbox" readOnly tabIndex={-1} aria-label="Select session" />
          <span className="main">
            <span className="title">{row.title}</span>
            <span className="chip">{row.id}</span>
          </span>
          <span className="tail">
            <span className="when">{row.when}</span>
            <span className="model">{row.model}</span>
            <span className="pin" aria-hidden="true"><Pin /></span>
          </span>
        </div>
      ))}
    </div>
  );
}

export default function LiveLineSandbox() {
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
          The live dot is gone. These five studies mark an active session by coloring the whole line. The middle row is the active one. These sessions are examples.
        </p>
        <div className="live-line">
          {VARIANTS.map((variant) => (
            <article key={variant.id}>
              <h2>{variant.name}</h2>
              <p>{variant.note}</p>
              <Sample variant={variant.id} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
