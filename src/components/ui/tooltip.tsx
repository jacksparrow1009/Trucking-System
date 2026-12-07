"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  content?: React.ReactNode;
  side?: TooltipSide;
  delayMs?: number;
  className?: string;
  children: React.ReactNode;
}

export function Tooltip({
  content,
  side = "top",
  delayMs = 180,
  className,
  children,
}: TooltipProps) {
  const triggerRef = React.useRef<HTMLSpanElement | null>(null);
  const timerRef = React.useRef<number | null>(null);
  const [open, setOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [coords, setCoords] = React.useState<{
    top: number;
    left: number;
    actualSide: TooltipSide;
  } | null>(null);

  React.useEffect(() => {
    setMounted(true);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const updatePosition = React.useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let actualSide: TooltipSide = side;
    if (side === "top" && rect.top < 48) actualSide = "bottom";
    if (side === "bottom" && vh - rect.bottom < 48) actualSide = "top";
    if (side === "right" && vw - rect.right < 180) actualSide = "left";
    if (side === "left" && rect.left < 180) actualSide = "right";

    let top = 0;
    let left = 0;

    switch (actualSide) {
      case "top":
        top = rect.top - gap;
        left = rect.left + rect.width / 2;
        break;
      case "bottom":
        top = rect.bottom + gap;
        left = rect.left + rect.width / 2;
        break;
      case "right":
        top = rect.top + rect.height / 2;
        left = rect.right + gap;
        break;
      case "left":
        top = rect.top + rect.height / 2;
        left = rect.left - gap;
        break;
    }

    // Clamp horizontally for top/bottom placements so tooltip stays on-screen
    if (actualSide === "top" || actualSide === "bottom") {
      left = Math.max(12, Math.min(vw - 12, left));
    }

    setCoords({ top, left, actualSide });
  }, [side]);

  const show = React.useCallback(() => {
    if (!content) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setOpen(true);
    }, delayMs);
  }, [content, delayMs, updatePosition]);

  const hide = React.useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setOpen(false);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const handleDismiss = () => setOpen(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  if (!content) {
    return <>{children}</>;
  }

  const transformClass =
    coords?.actualSide === "top"
      ? "-translate-x-1/2 -translate-y-full"
      : coords?.actualSide === "bottom"
        ? "-translate-x-1/2"
        : coords?.actualSide === "right"
          ? "-translate-y-1/2"
          : "-translate-x-full -translate-y-1/2";

  return (
    <>
      <span
        ref={triggerRef}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        className={cn("inline-flex max-w-full", className)}
      >
        {children}
      </span>
      {mounted &&
        open &&
        coords &&
        createPortal(
          <div
            role="tooltip"
            style={{ top: coords.top, left: coords.left }}
            className={cn(
              "no-print pointer-events-none fixed z-[60] max-w-[260px] rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium leading-snug text-white shadow-lg",
              transformClass
            )}
          >
            {content}
          </div>,
          document.body
        )}
    </>
  );
}
