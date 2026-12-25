import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import Chips50Sandbox from "./Chips50Sandbox";
import FolderUnitSandbox from "./FolderUnitSandbox";
import LiveLineSandbox from "./LiveLineSandbox";
import SessionTreeSandbox from "./SessionTreeSandbox";
import "./index.css";

const path = window.location.pathname.replace(/\/+$/, "") || "/";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {path === "/sandbox/chips-50" ? (
      <Chips50Sandbox />
    ) : path === "/sandbox/live-line" ? (
      <LiveLineSandbox />
    ) : path === "/sandbox/folder-unit" ? (
      <FolderUnitSandbox />
    ) : path === "/sandbox/session-tree" ? (
      <SessionTreeSandbox />
    ) : (
      <App />
    )}
  </StrictMode>,
);
