import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

const live = `${location.protocol}//${location.hostname}:18090/`;

function App() {
  return (
    <main className="shell">
      <p className="kicker">Snapshot shell</p>
      <h1>Grok Manager</h1>
      <p>The live manager is the service on port 18090. Design tries go in the lab sandboxes.</p>
      <a href={live}>Open the live manager</a>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
