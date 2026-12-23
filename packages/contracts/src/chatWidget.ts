import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { IsoDateTime, TrimmedNonEmptyString } from "./baseSchemas.ts";

// Chat widgets fill the empty columns beside the chat on wide windows. Built-in widgets are
// native components. Custom widgets are HTML files in the environment's widgets directory and run
// in a sandboxed frame with no network, so the only data they see is `ChatWidgetSnapshot`.

export const CHAT_WIDGET_HTML_MAX_BYTES = 256 * 1024;
export const CHAT_WIDGET_MIN_HEIGHT = 48;
export const CHAT_WIDGET_MAX_HEIGHT = 960;
export const CHAT_WIDGET_SLOT_MAX_WIDGETS = 6;

export const ChatWidgetSlot = Schema.Literals(["left", "right"]);
export type ChatWidgetSlot = typeof ChatWidgetSlot.Type;

/** A custom widget's file is `<id>.html` in the widgets directory. */
export const EnvironmentWidgetId = Schema.String.check(
  Schema.isPattern(/^[a-z0-9](?:[a-z0-9-]{0,47})$/),
);
export type EnvironmentWidgetId = typeof EnvironmentWidgetId.Type;

export const BuiltInChatWidgetId = Schema.Literals(["clock", "thread", "usage"]);
export type BuiltInChatWidgetId = typeof BuiltInChatWidgetId.Type;

/** `builtin:<id>` or `custom:<id>`, as stored in the client's widget layout. */
export const ChatWidgetRef = Schema.String.check(
  Schema.isPattern(/^(?:builtin:(?:clock|thread|usage)|custom:[a-z0-9](?:[a-z0-9-]{0,47}))$/),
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

/**
 * A custom widget the environment publishes. Read from the file's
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
});
export type EnvironmentWidget = typeof EnvironmentWidget.Type;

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
