import type { ComponentProps } from "react";

import { cn } from "../lib/utils";

export function ChatWidgetCard({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-lg border bg-card px-3 py-2.5 text-card-foreground text-xs",
        className,
      )}
      {...props}
    />
  );
}

export function ChatWidgetLabel({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      className={cn("truncate font-medium text-muted-foreground text-xs", className)}
      {...props}
    />
  );
}
