import {
  BuiltInChatWidgetId,
  CHAT_WIDGET_SLOT_MAX_WIDGETS,
  type ChatWidgetRef,
  type ChatWidgetSlot,
  DEFAULT_CHAT_WIDGET_LAYOUT,
} from "@t3tools/contracts/chatWidget";
import { useGT, useMessages } from "gt-react";
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react";

import { builtInChatWidgets } from "~/chatWidgets/builtInWidgets";
import { useEnvironmentWidgets } from "~/chatWidgets/environmentWidgets";
import { updateClientSettings, useClientSettings } from "../../hooks/useSettings";
import { Button } from "../ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "../ui/menu";
import { SettingResetButton, SettingsRow, SettingsSection } from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

export function ChatWidgetSettings() {
  const gt = useGT();
  const m = useMessages();
  const searchableSetting = useSearchableSetting();
  const layout = useClientSettings((settings) => settings.chatWidgetLayout);
  const customWidgets = useEnvironmentWidgets();

  const builtInChoices = BuiltInChatWidgetId.literals.map((id) => ({
    ref: `builtin:${id}`,
    name: m(builtInChatWidgets[id].name),
  }));
  const customChoices = customWidgets.map((widget) => ({
    ref: `custom:${widget.id}`,
    name: widget.name,
  }));
  const choices = [...builtInChoices, ...customChoices];
  const names = new Map(choices.map((choice) => [choice.ref, choice.name]));
  const unplaced = choices.filter(
    (choice) => !layout.left.includes(choice.ref) && !layout.right.includes(choice.ref),
  );

  const setSlot = (slot: ChatWidgetSlot, refs: ReadonlyArray<ChatWidgetRef>) =>
    updateClientSettings({ chatWidgetLayout: { ...layout, [slot]: refs } });

  const renderSlot = (slot: ChatWidgetSlot, title: string, addLabel: string) => {
    const refs = layout[slot];
    const full = refs.length >= CHAT_WIDGET_SLOT_MAX_WIDGETS;
    const move = (from: number, to: number) => {
      const next = [...refs];
      next.splice(to, 0, ...next.splice(from, 1));
      setSlot(slot, next);
    };

    return (
      <SettingsRow
        title={title}
        description={
          full
            ? gt`This side is full. It holds up to ${{ max: CHAT_WIDGET_SLOT_MAX_WIDGETS }} widgets.`
            : unplaced.length === 0
              ? gt`Every available widget is already placed.`
              : refs.length === 0
                ? gt`No widgets on this side.`
                : undefined
        }
        resetAction={
          refs.length === 0 ? null : (
            <SettingResetButton
              ariaLabel={
                slot === "left"
                  ? gt`Remove all widgets from the left side`
                  : gt`Remove all widgets from the right side`
              }
              tooltip={gt`Remove all`}
              onClick={() => setSlot(slot, DEFAULT_CHAT_WIDGET_LAYOUT[slot])}
            />
          )
        }
        control={
          <Menu>
            <MenuTrigger
              disabled={full || unplaced.length === 0}
              render={<Button variant="outline" size="sm" aria-label={addLabel} />}
            >
              <PlusIcon aria-hidden />
              {gt`Add widget`}
            </MenuTrigger>
            <MenuPopup align="end">
              {unplaced.map((choice) => (
                <MenuItem key={choice.ref} onClick={() => setSlot(slot, [...refs, choice.ref])}>
                  {choice.name}
                </MenuItem>
              ))}
            </MenuPopup>
          </Menu>
        }
      >
        {refs.length > 0 ? (
          <ol className="mt-2 pb-1">
            {refs.map((ref, index) => {
              // A deleted file or an offline environment keeps its place so it can be removed.
              const found = names.get(ref);
              const name = found ?? ref.slice(ref.indexOf(":") + 1);
              return (
                <li key={ref} className="flex min-h-8 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground">{name}</span>
                  {found === undefined ? (
                    <span className="shrink-0 text-xs text-muted-foreground">{gt`Not found`}</span>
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
                    aria-label={gt`Remove ${{ name }}`}
                    onClick={() =>
                      setSlot(
                        slot,
                        refs.filter((_, candidate) => candidate !== index),
                      )
                    }
                  >
                    <XIcon aria-hidden />
                  </Button>
                </li>
              );
            })}
          </ol>
        ) : null}
      </SettingsRow>
    );
  };

  return (
    <SettingsSection
      {...searchableSetting("chat-widgets")}
      description={gt`Widgets appear beside the chat only when the window is wide enough. To add your own, put HTML files in the widgets folder next to the themes folder.`}
    >
      {renderSlot("left", gt`Left side`, gt`Add widget to the left side`)}
      {renderSlot("right", gt`Right side`, gt`Add widget to the right side`)}
    </SettingsSection>
  );
}
