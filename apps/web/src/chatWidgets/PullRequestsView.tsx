import type { PullRequestChecksState } from "@t3tools/contracts/pullRequest";
import { useGT } from "gt-react";
import { CircleCheckIcon, CircleDotIcon, CircleXIcon } from "lucide-react";

import { PullRequestGlyph } from "../components/pullRequest/pullRequestIcons";

import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { ChatWidgetRow } from "./widgetParts";

export interface PullRequestItem {
  readonly key: string;
  readonly threadKey: string;
  readonly number: number;
  /** The title is unknown until the server has read the pull request once. */
  readonly title: string | null;
  readonly repository: string;
  readonly draft: boolean;
  readonly checks: PullRequestChecksState | null;
  readonly current: boolean;
}

const LIMIT = 4;

function Checks({ checks }: { readonly checks: PullRequestChecksState }) {
  const gt = useGT();
  switch (checks) {
    case "passing":
      return (
        <span className="flex shrink-0 items-center gap-1 text-success-foreground">
          <CircleCheckIcon aria-hidden className="size-3" />
          {gt`Checks pass`}
        </span>
      );
    case "failing":
      return (
        <span className="flex shrink-0 items-center gap-1 text-destructive">
          <CircleXIcon aria-hidden className="size-3" />
          {gt`Checks fail`}
        </span>
      );
    default:
      return (
        <span className="flex shrink-0 items-center gap-1 text-warning-foreground">
          <CircleDotIcon aria-hidden className="size-3" />
          {gt`Checks running`}
        </span>
      );
  }
}

export function PullRequestsView({
  items,
  onOpen,
}: {
  readonly items: ReadonlyArray<PullRequestItem>;
  readonly onOpen: (threadKey: string) => void;
}) {
  const gt = useGT();
  const hidden = items.length - LIMIT;
  return (
    <ChatWidgetCard aria-label={gt`Pull requests`}>
      <ChatWidgetLabel>{gt`Pull requests`}</ChatWidgetLabel>
      {items.length === 0 ? (
        <>
          <span className="text-foreground">{gt`No open pull requests`}</span>
          <span className="text-muted-foreground">
            {gt`Pull requests linked to a thread appear here. Ask an agent to open one.`}
          </span>
        </>
      ) : (
        items.slice(0, LIMIT).map((item) => (
          <ChatWidgetRow
            key={item.key}
            aria-current={item.current || undefined}
            title={item.repository}
            onClick={() => onOpen(item.threadKey)}
          >
            <span className="flex min-w-0 items-center gap-1.5 text-foreground">
              {item.draft ? (
                <PullRequestGlyph.draft aria-hidden className="size-3 shrink-0" />
              ) : (
                <PullRequestGlyph.pullRequest aria-hidden className="size-3 shrink-0" />
              )}
              <span dir={textDirection(item.title ?? item.repository)} className="truncate">
                {item.title ?? item.repository}
              </span>
            </span>
            <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
              <span className="shrink-0 tabular-nums">#{item.number}</span>
              {item.draft ? <span className="shrink-0">{gt`Draft`}</span> : null}
              {item.checks === null ? null : <Checks checks={item.checks} />}
            </span>
          </ChatWidgetRow>
        ))
      )}
      {hidden > 0 ? (
        <span className="text-muted-foreground">{gt`+${{ count: hidden }} more`}</span>
      ) : null}
    </ChatWidgetCard>
  );
}
