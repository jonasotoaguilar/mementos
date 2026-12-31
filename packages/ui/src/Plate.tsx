import type { HTMLAttributes, ReactNode } from "react";
import "./plate.css";

export type PlateTone = "paper" | "ink" | "red" | "gold";
export interface PlateProps extends HTMLAttributes<HTMLElement> {
  tone?: PlateTone;
  as?: "section" | "article" | "div";
  children?: ReactNode;
  heading?: ReactNode;
}

/** Paper/ink content plate with hard offset shadow (the calm content surface). */
export function Plate({
  tone = "paper",
  as = "section",
  heading,
  children,
  className,
  ...rest
}: PlateProps) {
  const Tag = as;
  return (
    <Tag className={`m-plate m-plate--${tone}${className ? ` ${className}` : ""}`} {...rest}>
      {heading ? <h3 className="m-plate__title">{heading}</h3> : null}
      {children}
    </Tag>
  );
}
