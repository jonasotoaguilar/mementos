import type { ReactNode } from "react";
import "./pill.css";

export type PillTone = "paper" | "red" | "ink" | "cyan" | "gold";
export interface PillProps {
  tone?: PillTone;
  children: ReactNode;
  className?: string;
}

/** Small uppercase status chip; always pairs colour with text (never colour alone). */
export function Pill({ tone = "paper", children, className }: PillProps) {
  return (
    <span className={`m-pill-ui m-pill-ui--${tone}${className ? ` ${className}` : ""}`}>
      {children}
    </span>
  );
}
