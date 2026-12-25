import { useState } from "react";
import { sandboxesFor, type SandboxSurface } from "./sandboxes";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export default function SandboxIndex({ surface }: { surface: SandboxSurface }) {
  const [open, setOpen] = useState(false);
  const sandboxes = sandboxesFor(surface);
  const headingId = `${surface}-sandboxes`;

  return (
    <section className="sandbox-index" aria-labelledby={headingId}>
      <button
        type="button"
        className="sandbox-index-toggle"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <svg className={`chevron${open ? " is-open" : ""}`} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M6 3.5 11 8 6 12.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <h2 id={headingId} className="sandbox-index-heading">
          Sandboxes
        </h2>
        <span className="count">{sandboxes.length}</span>
      </button>
      <div className={`sandbox-index-wrap${open ? " is-open" : ""}`}>
        <div className="sandbox-index-inner">
          <ul className="sandbox-index-list">
            {sandboxes.map((sandbox) => (
              <li key={sandbox.path}>
                <a className="sandbox-index-link" href={sandbox.path}>
                  <span className="sandbox-index-copy">
                    <span className="sandbox-index-name">{sandbox.name}</span>
                    <span className="sandbox-index-note">{sandbox.note}</span>
                  </span>
                  <span className="sandbox-index-date">{formatDate(sandbox.created)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
