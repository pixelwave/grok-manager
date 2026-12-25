export type SandboxSurface = "desktop" | "mobile";

export type SandboxEntry = {
  path: string;
  name: string;
  note: string;
  created: string;
  surface?: SandboxSurface;
};

export const SANDBOXES: SandboxEntry[] = [
  {
    path: "/sandbox/chips-50",
    name: "Chips 50",
    note: "50px rows. The id is a chip, the model sits before the pin, and lock, move, and rename are in the menu.",
    created: "2026-12-25",
  },
  {
    path: "/sandbox/live-line",
    name: "Live line",
    note: "Five ways to mark an active session by coloring the whole row.",
    created: "2026-12-25",
  },
  {
    path: "/sandbox/folder-unit",
    name: "Folder unit",
    note: "Each project folder is one card, in the RAVN section style. The chevron folds the sessions inside it.",
    created: "2026-12-25",
  },
  {
    path: "/sandbox/session-tree",
    name: "Session tree",
    note: "Beside. The folder list is #131416. Hover a folder icon to favorite it; favorites stay above the line.",
    created: "2026-12-25",
  },
];

export function sandboxesNewestFirst() {
  return [...SANDBOXES].sort((a, b) => {
    const byDate = b.created.localeCompare(a.created);
    if (byDate) return byDate;
    return SANDBOXES.indexOf(b) - SANDBOXES.indexOf(a);
  });
}

export function sandboxesFor(surface: SandboxSurface) {
  return sandboxesNewestFirst().filter((sandbox) => {
    const kind = sandbox.surface ?? "desktop";
    return kind === surface;
  });
}
