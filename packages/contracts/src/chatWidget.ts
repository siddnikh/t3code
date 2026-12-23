import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { IsoDateTime, TrimmedNonEmptyString } from "./baseSchemas.ts";

// Chat widgets fill the empty columns beside the chat on wide windows. Built-in widgets are
// native components. Custom widgets are files in the environment's widgets directory: `<id>.json`
// describes a view the client draws itself, and `<id>.html` is a page run in a sandboxed frame with
// no network. Either way the only data they see is `ChatWidgetSnapshot`.

export const CHAT_WIDGET_HTML_MAX_BYTES = 256 * 1024;
export const CHAT_WIDGET_MIN_HEIGHT = 48;
export const CHAT_WIDGET_MAX_HEIGHT = 960;
export const CHAT_WIDGET_SLOT_MAX_WIDGETS = 6;

export const ChatWidgetSlot = Schema.Literals(["left", "right"]);
export type ChatWidgetSlot = typeof ChatWidgetSlot.Type;

/** A custom widget's file is `<id>.json` or `<id>.html` in the widgets directory. */
export const EnvironmentWidgetId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9](?:[a-z0-9-]{0,47})$/),
);
export type EnvironmentWidgetId = typeof EnvironmentWidgetId.Type;

export const BuiltInChatWidgetId = Schema.Literals([
  "waiting",
  "agents",
  "agent-pulse",
  "usage",
  "limits",
  "thread",
  "pull-requests",
  "scheduled",
  "timer",
  "notes",
  "clock",
]);
export type BuiltInChatWidgetId = typeof BuiltInChatWidgetId.Type;

/** `builtin:<id>` or `custom:<id>`, as stored in the client's widget layout. */
export const ChatWidgetRef = Schema.String.check(
  Schema.isPattern(
    new RegExp(
      `^(?:builtin:(?:${BuiltInChatWidgetId.literals.join("|")})|custom:[a-z0-9](?:[a-z0-9-]{0,47}))$`,
    ),
  ),
);
export type ChatWidgetRef = typeof ChatWidgetRef.Type;

export const ChatWidgetLayout = Schema.Struct({
  left: Schema.Array(ChatWidgetRef).check(Schema.isMaxLength(CHAT_WIDGET_SLOT_MAX_WIDGETS)),
  right: Schema.Array(ChatWidgetRef).check(Schema.isMaxLength(CHAT_WIDGET_SLOT_MAX_WIDGETS)),
});
export type ChatWidgetLayout = typeof ChatWidgetLayout.Type;

export const DEFAULT_CHAT_WIDGET_LAYOUT: ChatWidgetLayout = { left: [], right: [] };

export const ChatWidgetLayoutSetting = ChatWidgetLayout.pipe(
  Schema.withDecodingDefault(Effect.succeed(DEFAULT_CHAT_WIDGET_LAYOUT)),
);

export const CHAT_WIDGET_VIEW_MAX_BYTES = 8 * 1024;

/** What `{...}` in a view's text can name. `item.*` is only set inside a `usage` block. */
const CHAT_WIDGET_VIEW_VALUES = [
  "thread.title",
  "thread.status",
  "thread.provider",
  "thread.model",
  "thread.branch",
  "activity.running",
  "activity.waiting",
  "item.label",
  "item.usedPercent",
  "item.leftPercent",
] as const;
export type ChatWidgetViewValue = (typeof CHAT_WIDGET_VIEW_VALUES)[number];

const ChatWidgetViewText = Schema.String.check(
  Schema.isMaxLength(200),
  Schema.isPattern(
    new RegExp(
      `^(?:[^{}]|\\{(?:${CHAT_WIDGET_VIEW_VALUES.join("|").replaceAll(".", "\\.")})\\})*$`,
    ),
  ),
);

/** `status` follows the open thread's status. */
export const ChatWidgetViewTone = Schema.Literals([
  "default",
  "muted",
  "primary",
  "warning",
  "destructive",
  "status",
]);
export type ChatWidgetViewTone = typeof ChatWidgetViewTone.Type;

const ChatWidgetViewLeaf = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("text"),
    text: ChatWidgetViewText,
    /** Shown when a value in `text` is missing. Without it the line is left out. */
    fallback: Schema.optional(ChatWidgetViewText),
    size: Schema.optional(Schema.Literals(["small", "large"])),
    tone: Schema.optional(ChatWidgetViewTone),
    mono: Schema.optional(Schema.Boolean),
    /** Takes the spare width of its row. */
    grow: Schema.optional(Schema.Boolean),
  }),
  Schema.Struct({
    type: Schema.Literal("stat"),
    value: ChatWidgetViewText,
    label: ChatWidgetViewText,
  }),
  Schema.Struct({ type: Schema.Literal("dot"), tone: Schema.optional(ChatWidgetViewTone) }),
  Schema.Struct({
    type: Schema.Literal("bar"),
    percent: Schema.Literals(["item.usedPercent", "item.leftPercent"]),
    tone: Schema.optional(ChatWidgetViewTone),
  }),
  /** How long the open thread's turn has run. Left out while it is idle. */
  Schema.Struct({ type: Schema.Literal("elapsed") }),
]);
export type ChatWidgetViewLeaf = typeof ChatWidgetViewLeaf.Type;

const ChatWidgetViewRow = Schema.Struct({
  type: Schema.Literal("row"),
  children: Schema.Array(ChatWidgetViewLeaf).check(Schema.isMaxLength(8)),
});
const ChatWidgetViewLine = Schema.Union([ChatWidgetViewLeaf, ChatWidgetViewRow]);
export type ChatWidgetViewLine = typeof ChatWidgetViewLine.Type;

/** Not recursive, so a file's size bounds what it can draw. */
export const ChatWidgetView = Schema.Array(
  Schema.Union([
    ChatWidgetViewLine,
    Schema.Struct({ type: Schema.Literal("divider") }),
    /** Repeats its lines for each usage limit. */
    Schema.Struct({
      type: Schema.Literal("usage"),
      children: Schema.Array(ChatWidgetViewLine).check(Schema.isMaxLength(8)),
    }),
  ]),
).check(Schema.isMaxLength(24));
export type ChatWidgetView = typeof ChatWidgetView.Type;

/**
 * A custom widget the environment publishes. An HTML widget's fields are read from the file's
 * `<meta name="t3-widget" content="{...}">`; `revision` changes whenever the file does.
 */
export const EnvironmentWidget = Schema.Struct({
  id: EnvironmentWidgetId,
  name: TrimmedNonEmptyString.check(Schema.isMaxLength(48)),
  revision: TrimmedNonEmptyString.check(Schema.isMaxLength(64)),
  /** Fixed frame height in CSS pixels. Absent means the widget reports its own height. */
  height: Schema.optional(
    Schema.Int.check(
      Schema.isGreaterThanOrEqualTo(CHAT_WIDGET_MIN_HEIGHT),
      Schema.isLessThanOrEqualTo(CHAT_WIDGET_MAX_HEIGHT),
    ),
  ),
  /** Receives pointer input. Off by default so the gutters never swallow scrolling. */
  interactive: Schema.optional(Schema.Boolean),
  /** Set for a `.json` widget, which has no page to load. */
  view: Schema.optional(ChatWidgetView),
});
export type EnvironmentWidget = typeof EnvironmentWidget.Type;

/** The contents of a `.json` widget file. */
export const EnvironmentWidgetViewFile = Schema.Struct({
  name: EnvironmentWidget.fields.name,
  view: ChatWidgetView,
});

/** The metadata a widget file declares in its `t3-widget` meta tag. */
export const EnvironmentWidgetManifest = Schema.Struct({
  name: EnvironmentWidget.fields.name,
  height: EnvironmentWidget.fields.height,
  interactive: EnvironmentWidget.fields.interactive,
});
export type EnvironmentWidgetManifest = typeof EnvironmentWidgetManifest.Type;

export const ChatWidgetThreadStatus = Schema.Literals(["idle", "running", "waiting", "error"]);
export type ChatWidgetThreadStatus = typeof ChatWidgetThreadStatus.Type;

/** Everything a custom widget can read. Keep it small: it is posted to every frame on change. */
export const ChatWidgetSnapshot = Schema.Struct({
  version: Schema.Literal(1),
  appearance: Schema.Literals(["light", "dark"]),
  /** Resolved theme colors by CSS variable name without `--`, e.g. `background`, `primary`. */
  palette: Schema.Record(Schema.String, Schema.String),
  thread: Schema.NullOr(
    Schema.Struct({
      title: Schema.String,
      status: ChatWidgetThreadStatus,
      provider: Schema.NullOr(Schema.String),
      model: Schema.NullOr(Schema.String),
      branch: Schema.NullOr(Schema.String),
      /** When the running turn started; null while idle. */
      turnStartedAt: Schema.NullOr(IsoDateTime),
    }),
  ),
  usage: Schema.Array(
    Schema.Struct({
      label: Schema.String,
      usedPercent: Schema.NullOr(Schema.Number),
      resetsAt: Schema.NullOr(IsoDateTime),
    }),
  ),
  /** Threads across every connected environment. */
  activity: Schema.Struct({
    running: Schema.Int,
    waiting: Schema.Int,
  }),
});
export type ChatWidgetSnapshot = typeof ChatWidgetSnapshot.Type;

/** Host to frame. */
export type ChatWidgetHostMessage =
  | { readonly type: "t3-widget:snapshot"; readonly snapshot: ChatWidgetSnapshot }
  | { readonly type: "t3-widget:visibility"; readonly visible: boolean };

/** Frame to host. Anything else, or a message from another window, is ignored. */
export const ChatWidgetFrameMessage = Schema.Union([
  Schema.Struct({ type: Schema.Literal("t3-widget:ready") }),
  Schema.Struct({
    type: Schema.Literal("t3-widget:resize"),
    height: Schema.Number,
  }),
]);
export type ChatWidgetFrameMessage = typeof ChatWidgetFrameMessage.Type;
