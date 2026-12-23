import { useGT } from "gt-react";

import { textDirection } from "../textDirection";
import { ChatWidgetCard, ChatWidgetLabel } from "./ChatWidgetCard";
import { QUICK_NOTES_MAX_LENGTH } from "./widgetStores";

export function NotesView({
  text,
  onChange,
}: {
  readonly text: string;
  readonly onChange: (text: string) => void;
}) {
  const gt = useGT();
  const full = text.length >= QUICK_NOTES_MAX_LENGTH;
  return (
    <ChatWidgetCard aria-label={gt`Quick notes`}>
      <ChatWidgetLabel>{gt`Quick notes`}</ChatWidgetLabel>
      <textarea
        aria-label={gt`Quick notes`}
        dir={textDirection(text)}
        value={text}
        maxLength={QUICK_NOTES_MAX_LENGTH}
        rows={4}
        placeholder={gt`Jot something down…`}
        className="field-sizing-content max-h-48 min-h-16 w-full resize-none rounded-sm bg-transparent text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        onChange={(event) => onChange(event.target.value)}
      />
      <span className="text-muted-foreground">
        {full ? gt`Full. Delete something to add more.` : gt`Saved on this device`}
      </span>
    </ChatWidgetCard>
  );
}
