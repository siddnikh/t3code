import {
  BuiltInChatWidgetId,
  CHAT_WIDGET_SLOT_MAX_WIDGETS,
  type ChatWidgetRef,
  type ChatWidgetSlot,
  DEFAULT_CHAT_WIDGET_LAYOUT,
} from "@t3tools/contracts/chatWidget";
import { useGT, useMessages } from "gt-react";
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";

import {
  builtInChatWidgets,
  CHAT_WIDGET_CATEGORIES,
  type ChatWidgetCategory,
  chatWidgetCategoryNames,
} from "~/chatWidgets/builtInWidgets";
import { useEnvironmentWidgets } from "~/chatWidgets/environmentWidgets";
import { updateClientSettings, useClientSettings } from "../../hooks/useSettings";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { SettingResetButton, SettingsPageContainer, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const loadPreviews = () => import("~/chatWidgets/ChatWidgetPreview");
const ChatWidgetPreview = lazy(loadPreviews);
const ChatWidgetViewPreview = lazy(() =>
  loadPreviews().then((module) => ({ default: module.ChatWidgetViewPreview })),
);

const SIDES: ReadonlyArray<ChatWidgetSlot> = ["left", "right"];

interface WidgetChoice {
  readonly ref: ChatWidgetRef;
  readonly name: string;
  readonly description: string;
  readonly preview: ReactNode;
  readonly category: ChatWidgetCategory;
}

export function ChatWidgetSettings() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const layout = useClientSettings((settings) => settings.chatWidgetLayout);
  const customWidgets = useEnvironmentWidgets();
  const [filter, setFilter] = useState<ChatWidgetCategory | "all">("all");

  const choices: ReadonlyArray<WidgetChoice> = [
    ...BuiltInChatWidgetId.literals.map((id) => ({
      ref: `builtin:${id}`,
      name: m(builtInChatWidgets[id].name),
      description: m(builtInChatWidgets[id].description),
      category: builtInChatWidgets[id].category,
      preview: <ChatWidgetPreview id={id} />,
    })),
    ...customWidgets.map((widget) => ({
      ref: `custom:${widget.id}`,
      name: widget.name,
      description: gt`Your own widget, from the widgets folder.`,
      category: "custom" as const,
      preview:
        widget.view === undefined ? (
          <p className="text-muted-foreground text-xs">{gt`HTML widgets have no preview.`}</p>
        ) : (
          <ChatWidgetViewPreview name={widget.name} view={widget.view} />
        ),
    })),
  ];
  const names = new Map(choices.map((choice) => [choice.ref, choice.name]));

  const setSlot = (slot: ChatWidgetSlot, refs: ReadonlyArray<ChatWidgetRef>) =>
    updateClientSettings({ chatWidgetLayout: { ...layout, [slot]: refs } });
  const full = (slot: ChatWidgetSlot) => layout[slot].length >= CHAT_WIDGET_SLOT_MAX_WIDGETS;
  const slotTitle = (slot: ChatWidgetSlot) =>
    slot === "left" ? gt`Left of the chat` : gt`Right of the chat`;

  const renderSlot = (slot: ChatWidgetSlot) => {
    const refs = layout[slot];
    const other: ChatWidgetSlot = slot === "left" ? "right" : "left";
    const move = (from: number, to: number) => {
      const next = [...refs];
      next.splice(to, 0, ...next.splice(from, 1));
      setSlot(slot, next);
    };
    const without = (index: number) => refs.filter((_, candidate) => candidate !== index);
    return (
      <section
        aria-label={slotTitle(slot)}
        className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground"
      >
        <div className="flex min-h-6 items-center gap-2">
          <h3 className="min-w-0 flex-1 truncate font-medium text-sm">{slotTitle(slot)}</h3>
          <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
            {refs.length}/{CHAT_WIDGET_SLOT_MAX_WIDGETS}
          </span>
          {refs.length === 0 ? null : (
            <SettingResetButton
              ariaLabel={
                slot === "left"
                  ? gt`Remove all widgets from the left side`
                  : gt`Remove all widgets from the right side`
              }
              tooltip={gt`Remove all`}
              onClick={() => setSlot(slot, DEFAULT_CHAT_WIDGET_LAYOUT[slot])}
            />
          )}
        </div>
        {refs.length === 0 ? (
          <p className="text-muted-foreground text-xs">
            {gt`Nothing here yet. Add a widget from the library below.`}
          </p>
        ) : (
          <ol className="flex flex-col gap-1">
            {refs.map((ref, index) => {
              // A deleted file or an offline environment keeps its place so it can be removed.
              const found = names.get(ref);
              const name = found ?? ref.slice(ref.indexOf(":") + 1);
              return (
                <li
                  key={ref}
                  className="flex min-w-0 flex-wrap items-center gap-x-1 rounded-md border bg-background px-2 py-1"
                >
                  <span className="min-w-24 flex-1 truncate text-sm">{name}</span>
                  {found === undefined ? (
                    <span className="shrink-0 text-muted-foreground text-xs">{gt`Not found`}</span>
                  ) : null}
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={gt`Move ${{ name }} up`}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUpIcon aria-hidden />
                  </Button>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={gt`Move ${{ name }} down`}
                    disabled={index === refs.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDownIcon aria-hidden />
                  </Button>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={
                      other === "left"
                        ? gt`Move ${{ name }} to the left side`
                        : gt`Move ${{ name }} to the right side`
                    }
                    disabled={full(other) || layout[other].includes(ref)}
                    onClick={() =>
                      updateClientSettings({
                        chatWidgetLayout: {
                          ...layout,
                          [slot]: without(index),
                          [other]: [...layout[other], ref],
                        },
                      })
                    }
                  >
                    {other === "left" ? (
                      <ArrowLeftIcon aria-hidden />
                    ) : (
                      <ArrowRightIcon aria-hidden />
                    )}
                  </Button>
                  <Button
                    variant="ghost-muted"
                    size="icon-xs"
                    aria-label={gt`Remove ${{ name }}`}
                    onClick={() => setSlot(slot, without(index))}
                  >
                    <XIcon aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ol>
        )}
        {full(slot) ? (
          <p className="text-muted-foreground text-xs">
            {gt`This side is full. It holds up to ${{ max: CHAT_WIDGET_SLOT_MAX_WIDGETS }} widgets.`}
          </p>
        ) : null}
      </section>
    );
  };

  const renderCard = (choice: WidgetChoice) => {
    const placed = SIDES.find((slot) => layout[slot].includes(choice.ref));
    return (
      <li
        key={choice.ref}
        className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground"
      >
        <div className="flex min-w-0 flex-col gap-0.5">
          <h4 className="truncate font-medium text-sm">{choice.name}</h4>
          <p className="text-muted-foreground text-xs">{choice.description}</p>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-md bg-muted/50 p-2">
          <span className="text-muted-foreground text-xs">{gt`Preview with sample data`}</span>
          <div inert aria-hidden className="max-h-72 min-w-0 overflow-hidden">
            <Suspense fallback={<Skeleton className="h-20 w-full" />}>{choice.preview}</Suspense>
          </div>
        </div>
        <div className="flex min-h-7 flex-wrap items-center gap-2">
          {placed === undefined ? (
            SIDES.map((slot) => (
              <Button
                key={slot}
                variant="outline"
                size="sm"
                disabled={full(slot)}
                title={full(slot) ? gt`This side is full. Remove a widget first.` : undefined}
                aria-label={
                  slot === "left"
                    ? gt`Add ${{ name: choice.name }} to the left side`
                    : gt`Add ${{ name: choice.name }} to the right side`
                }
                onClick={() => setSlot(slot, [...layout[slot], choice.ref])}
              >
                {slot === "left" ? <ArrowLeftIcon aria-hidden /> : <ArrowRightIcon aria-hidden />}
                {slot === "left" ? gt`Add left` : gt`Add right`}
              </Button>
            ))
          ) : (
            <>
              <span className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
                <CheckIcon aria-hidden className="size-4 shrink-0 text-success-foreground" />
                {placed === "left" ? gt`On the left side` : gt`On the right side`}
              </span>
              <Button
                variant="ghost"
                size="sm"
                aria-label={gt`Remove ${{ name: choice.name }}`}
                onClick={() =>
                  setSlot(
                    placed,
                    layout[placed].filter((ref) => ref !== choice.ref),
                  )
                }
              >
                {gt`Remove`}
              </Button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <SettingsPageContainer>
      <SettingsSection
        {...searchableSetting("chat-widgets")}
        variant="plain"
        description={gt`Widgets sit in the empty space beside the chat. They hide while the window is too narrow or another panel needs the room.`}
      >
        <div className="grid min-w-0 items-start gap-3 sm:grid-cols-[minmax(0,1fr)_3.5rem_minmax(0,1fr)]">
          {renderSlot("left")}
          <div
            aria-hidden
            className="hidden self-stretch rounded-lg border border-dashed text-muted-foreground text-xs sm:flex sm:items-center sm:justify-center"
          >
            {gt`Chat`}
          </div>
          {renderSlot("right")}
        </div>
      </SettingsSection>
      <SettingsSection
        title={gt`Widget library`}
        variant="plain"
        description={gt`A widget loads and runs only while it is on a side.`}
      >
        <ToggleGroup
          aria-label={gt`Widget category`}
          className="max-w-full flex-wrap"
          value={[filter]}
          onValueChange={(next) => {
            const selected = (["all", ...CHAT_WIDGET_CATEGORIES] as const).find(
              (category) => category === next[0],
            );
            if (selected) setFilter(selected);
          }}
        >
          <Toggle value="all">{gt`All`}</Toggle>
          {CHAT_WIDGET_CATEGORIES.map((category) => (
            <Toggle key={category} value={category}>
              {m(chatWidgetCategoryNames[category])}
            </Toggle>
          ))}
        </ToggleGroup>
        {CHAT_WIDGET_CATEGORIES.filter((category) => filter === "all" || filter === category).map(
          (category) => {
            const inCategory = choices.filter((choice) => choice.category === category);
            return (
              <section key={category} className="mt-4 flex min-w-0 flex-col gap-2">
                <h3 className="font-medium text-muted-foreground text-xs">
                  {m(chatWidgetCategoryNames[category])}
                </h3>
                {category === "custom" ? (
                  <p className="text-muted-foreground text-xs">
                    {inCategory.length === 0
                      ? gt`None yet. Put a widget file in the widgets folder next to the themes folder, or ask an agent to write one.`
                      : gt`Files from the widgets folder next to the themes folder.`}
                  </p>
                ) : null}
                <ul className="grid min-w-0 gap-3 sm:grid-cols-2">{inCategory.map(renderCard)}</ul>
              </section>
            );
          },
        )}
      </SettingsSection>
    </SettingsPageContainer>
  );
}
