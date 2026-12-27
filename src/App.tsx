import { useEffect, useState } from "react";
import { CornerPopup } from "./components/CornerPopup";
import { Dashboard } from "./components/Dashboard";
import { api } from "./lib/tauriApi";
import type { RuntimeSnapshot } from "./types";

export default function App() {
  const isPopup =
    typeof window !== "undefined" && window.location.hash === "#popup";
  const [snapshot, setSnapshot] = useState<RuntimeSnapshot | null>(null);

  useEffect(() => {
    let mounted = true;
    let unlisten: (() => void) | undefined;

    void api.getState().then((initial) => {
      if (mounted) setSnapshot(initial);
    });

    void api
      .subscribeState((next) => {
        if (mounted) setSnapshot(next);
      })
      .then((fn) => {
        unlisten = fn;
      });

    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, []);

  if (!snapshot) {
    if (isPopup) return null;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] text-[var(--fg-muted)] text-sm">
        Uncurling your spine…
      </div>
    );
  }

  return isPopup ? (
    <CornerPopup snapshot={snapshot} />
  ) : (
    <Dashboard snapshot={snapshot} />
  );
}
