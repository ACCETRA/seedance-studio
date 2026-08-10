"use client";

import { useEffect, useState } from "react";

export function WindowTitlebar() {
  const [desktop, setDesktop] = useState(false);
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    const bridge = window.seedanceDesktop;
    if (!bridge) return;
    setDesktop(true);
    void bridge.window.isMaximized().then(setMaximized);
    return bridge.window.onMaximized(setMaximized);
  }, []);

  if (!desktop) return null;

  return (
    <div className="window-titlebar">
      <div className="window-drag-region">
        <span className="window-title">Seedance Studio</span>
      </div>
      <div className="window-controls">
        <button aria-label="Minimize" onClick={() => void window.seedanceDesktop?.window.minimize()}>
          <span className="minimize-mark" />
        </button>
        <button aria-label={maximized ? "Restore" : "Maximize"} onClick={() => void window.seedanceDesktop?.window.toggleMaximize()}>
          <span className={maximized ? "restore-mark" : "maximize-mark"} />
        </button>
        <button className="window-close" aria-label="Close" onClick={() => void window.seedanceDesktop?.window.close()}>
          <span className="close-mark" />
        </button>
      </div>
    </div>
  );
}
