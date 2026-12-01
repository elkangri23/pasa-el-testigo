"use client";

import type { KeyboardEvent, ReactNode } from "react";

const KEYBOARD_SCROLL_STEP = 48;

export function KeyboardScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    event.currentTarget.scrollLeft += event.key === "ArrowRight" ? KEYBOARD_SCROLL_STEP : -KEYBOARD_SCROLL_STEP;
  }

  return (
    <div
      className="table-scroll"
      role="region"
      aria-label={label}
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      {children}
    </div>
  );
}
