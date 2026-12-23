// oxlint-disable effecttsgo/node-builtin-import -- widget files are read through the theme
// reader's guarded open and hashed synchronously, so the asset route can share the same helper.
import * as NodeCrypto from "node:crypto";
import * as NodePath from "node:path";

import {
  CHAT_WIDGET_HTML_MAX_BYTES,
  type EnvironmentWidget,
  EnvironmentWidgetId,
  EnvironmentWidgetManifest,
  CHAT_WIDGET_VIEW_MAX_BYTES,
  EnvironmentWidgetViewFile,
} from "@t3tools/contracts/chatWidget";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import * as ServerConfig from "./config.ts";
import { readThemeFileGuarded } from "./environmentTheme.ts";
import { watchDirectoryEntry, watchDirectoryReplacements } from "./watchDirectoryReplacements.ts";

const WIDGET_FILE_SUFFIX = ".html";
const WIDGET_VIEW_FILE_SUFFIX = ".json";
const MAX_WIDGET_FILES = 32;
// Every refresh reads and hashes each file, and refreshes run on every subscribe.
const MAX_WIDGET_TOTAL_BYTES = 2 * 1024 * 1024;
const REVISION_LENGTH = 16;

const isEnvironmentWidgetId = Schema.is(EnvironmentWidgetId);
const decodeManifestJsonExit = Schema.decodeUnknownExit(
  Schema.fromJsonString(EnvironmentWidgetManifest),
);

const decodeViewFileExit = Schema.decodeUnknownExit(
  Schema.fromJsonString(EnvironmentWidgetViewFile),
);

// The manifest belongs in the head; scanning a bounded prefix keeps parsing cheap on every read.
const MANIFEST_SCAN_LENGTH = 16 * 1024;
const ATTRIBUTE_PATTERN = /([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const ENTITIES: Readonly<Record<string, string>> = {
  "&quot;": '"',
  "&#34;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&lt;": "<",
  "&gt;": ">",
  "&amp;": "&",
};
// One pass, so `&amp;quot;` decodes to `&quot;` and not to a quote.
const decodeEntities = (value: string) =>
  value.replace(/&(?:quot|#34|apos|#39|lt|gt|amp);/g, (entity) => ENTITIES[entity] ?? entity);

/**
 * Each `<meta ...>` tag in order. A linear scan rather than a regex: quoted values may contain `>`
 * (JSON in a single-quoted content attribute often does), and a backtracking pattern for that is
 * quadratic on unclosed tags.
 */
function* metaTags(html: string): Generator<string> {
  const lower = html.toLowerCase();
  let from = 0;
  for (;;) {
    const start = lower.indexOf("<meta", from);
    if (start === -1) return;
    const next = lower.charCodeAt(start + 5);
    if (!Number.isNaN(next) && /[a-z0-9-]/.test(String.fromCharCode(next))) {
      from = start + 5;
      continue;
    }
    let quote: string | null = null;
    let end = -1;
    for (let index = start + 5; index < html.length; index++) {
      const char = html[index]!;
      if (quote !== null) {
        if (char === quote) quote = null;
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        end = index;
        break;
      }
    }
    if (end === -1) return;
    yield html.slice(start, end + 1);
    from = end + 1;
  }
}

function findManifestContent(html: string): string | null {
  for (const tag of metaTags(html.slice(0, MANIFEST_SCAN_LENGTH))) {
    const attributes = new Map<string, string>();
    for (const match of tag.matchAll(ATTRIBUTE_PATTERN)) {
      const name = match[1]!.toLowerCase();
      if (!attributes.has(name)) {
        attributes.set(name, decodeEntities(match[2] ?? match[3] ?? match[4] ?? ""));
      }
    }
    if (attributes.get("name") === "t3-widget") return attributes.get("content") ?? null;
  }
  return null;
}

type EnvironmentWidgetFile =
  | { readonly _tag: "Published"; readonly widget: EnvironmentWidget; readonly html: string }
  | { readonly _tag: "Unreadable" }
  | { readonly _tag: "NoManifest"; readonly revision: string }
  | { readonly _tag: "InvalidManifest"; readonly revision: string; readonly detail: string };

const revisionOf = (contents: string) =>
  NodeCrypto.createHash("sha256").update(contents).digest("hex").slice(0, REVISION_LENGTH);

function readEnvironmentWidgetViewFile(
  widgetsDir: string,
  widgetId: EnvironmentWidgetId,
): EnvironmentWidgetFile {
  const json = readThemeFileGuarded(
    NodePath.join(widgetsDir, `${widgetId}${WIDGET_VIEW_FILE_SUFFIX}`),
    CHAT_WIDGET_VIEW_MAX_BYTES,
  );
  if (json === null) return { _tag: "Unreadable" };
  const revision = revisionOf(json);
  const decoded = decodeViewFileExit(json);
  if (decoded._tag === "Failure") {
    return { _tag: "InvalidManifest", revision, detail: Cause.pretty(decoded.cause) };
  }
  return { _tag: "Published", html: json, widget: { id: widgetId, revision, ...decoded.value } };
}

/** Reads `<id>.html` with the theme reader's guards: no symlinked file, FIFO, or oversized file. */
export function readEnvironmentWidgetFile(
  widgetsDir: string,
  widgetId: string,
): EnvironmentWidgetFile {
  if (!isEnvironmentWidgetId(widgetId)) return { _tag: "Unreadable" };
  const html = readThemeFileGuarded(
    NodePath.join(widgetsDir, `${widgetId}${WIDGET_FILE_SUFFIX}`),
    CHAT_WIDGET_HTML_MAX_BYTES,
  );
  if (html === null) return { _tag: "Unreadable" };
  const revision = revisionOf(html);
  const content = findManifestContent(html);
  if (content === null) return { _tag: "NoManifest", revision };
  const decoded = decodeManifestJsonExit(content);
  if (decoded._tag === "Failure") {
    return { _tag: "InvalidManifest", revision, detail: Cause.pretty(decoded.cause) };
  }
  return { _tag: "Published", html, widget: { id: widgetId, revision, ...decoded.value } };
}

interface WidgetWarning {
  /** Same key on the next refresh means the same problem, which is not logged again. */
  readonly key: string;
  readonly message: string;
  readonly annotations: Readonly<Record<string, unknown>>;
}

const readPublishedWidgets = Effect.fn("EnvironmentWidgets.readPublished")(function* (
  widgetsDir: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const entries = yield* Effect.orElseSucceed(fs.readDirectory(widgetsDir), () => []);

  const widgets: Array<EnvironmentWidget> = [];
  const warnings: Array<WidgetWarning> = [];
  let examined = 0;
  let totalBytes = 0;
  const views = new Set(entries.filter((entry) => entry.endsWith(WIDGET_VIEW_FILE_SUFFIX)));
  for (const entry of entries.toSorted()) {
    const isView = views.has(entry);
    if (!isView && !entry.endsWith(WIDGET_FILE_SUFFIX)) continue;
    const id = entry.slice(0, -(isView ? WIDGET_VIEW_FILE_SUFFIX : WIDGET_FILE_SUFFIX).length);
    if (!isEnvironmentWidgetId(id)) continue;
    // An ID names one widget, and the view is the cheaper of the two.
    if (!isView && views.has(`${id}${WIDGET_VIEW_FILE_SUFFIX}`)) continue;

    // Cap examined files, not accepted widgets, to bound work on malformed directories.
    examined += 1;
    if (examined > MAX_WIDGET_FILES) {
      warnings.push({
        key: "limit:count",
        message: "ignoring environment widget files past the limit",
        annotations: { path: widgetsDir, limit: MAX_WIDGET_FILES },
      });
      break;
    }

    const path = NodePath.join(widgetsDir, entry);
    const file = isView
      ? readEnvironmentWidgetViewFile(widgetsDir, id)
      : readEnvironmentWidgetFile(widgetsDir, id);
    if (file._tag === "Unreadable") {
      warnings.push({
        key: `${id}:unreadable`,
        message: "ignoring unusable environment widget file",
        annotations: {
          path,
          limit: isView ? CHAT_WIDGET_VIEW_MAX_BYTES : CHAT_WIDGET_HTML_MAX_BYTES,
        },
      });
      continue;
    }
    if (file._tag === "NoManifest") {
      warnings.push({
        key: `${id}:${file.revision}`,
        message: 'ignoring environment widget without a <meta name="t3-widget"> manifest',
        annotations: { path },
      });
      continue;
    }
    if (file._tag === "InvalidManifest") {
      warnings.push({
        key: `${id}:${file.revision}`,
        message: "ignoring environment widget with an invalid manifest",
        annotations: { path, detail: file.detail },
      });
      continue;
    }

    totalBytes += Buffer.byteLength(file.html);
    if (totalBytes > MAX_WIDGET_TOTAL_BYTES) {
      warnings.push({
        key: "limit:total",
        message: "ignoring environment widgets past the total size limit",
        annotations: { path: widgetsDir, limit: MAX_WIDGET_TOTAL_BYTES },
      });
      break;
    }
    widgets.push(file.widget);
  }
  return { widgets, warnings };
});

interface PublishedWidgets {
  readonly seq: number;
  readonly widgets: ReadonlyArray<EnvironmentWidget>;
}

export class EnvironmentWidgetService extends Context.Service<
  EnvironmentWidgetService,
  {
    readonly current: Effect.Effect<ReadonlyArray<EnvironmentWidget>>;
    /** Subscribes before reading to retain changes during connection. */
    readonly streamChanges: Stream.Stream<ReadonlyArray<EnvironmentWidget>>;
  }
>()("t3/environmentWidgets/EnvironmentWidgetService") {}

const make = Effect.gen(function* () {
  const { environmentWidgetsDir } = yield* ServerConfig.ServerConfig;
  const fs = yield* FileSystem.FileSystem;
  // Sequence numbers let subscribers drop queued events older than their initial snapshot.
  const changes = yield* PubSub.sliding<PublishedWidgets>(1);
  const published = yield* Ref.make<PublishedWidgets>({ seq: 0, widgets: [] });
  // Serialize read/compare/publish so slow older reads cannot publish with newer sequence numbers.
  const refreshSemaphore = yield* Semaphore.make(1);
  const watcherScope = yield* Scope.make("sequential");
  yield* Effect.addFinalizer(() => Scope.close(watcherScope, Exit.void));
  let warned = new Set<string>();

  const refresh = refreshSemaphore.withPermits(1)(
    Effect.gen(function* () {
      const { widgets, warnings } = yield* readPublishedWidgets(environmentWidgetsDir).pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
      );
      const seen = new Set<string>();
      for (const warning of warnings) {
        seen.add(warning.key);
        if (!warned.has(warning.key))
          yield* Effect.logWarning(warning.message, warning.annotations);
      }
      warned = seen;

      const [changed, next] = yield* Ref.modify(
        published,
        (previous): readonly [readonly [boolean, PublishedWidgets], PublishedWidgets] => {
          if (Equal.equals(previous.widgets, widgets)) return [[false, previous], previous];
          const updated: PublishedWidgets = { seq: previous.seq + 1, widgets };
          return [[true, updated], updated];
        },
      );
      if (changed) yield* PubSub.publish(changes, next).pipe(Effect.asVoid);
      return next;
    }),
  );

  const watchDirectory = (directory: string) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const ready = yield* Deferred.make<void>();
        const markReady = () => Deferred.doneUnsafe(ready, Exit.void);
        const events = fs.watch(directory, { onReady: markReady }).pipe(
          Stream.as(undefined),
          Stream.catchIf(
            (error) => error.reason._tag === "NotFound",
            () => Stream.empty,
          ),
          Stream.ignoreCause({ log: true }),
          Stream.ensuring(Effect.sync(markReady)),
        );
        return Stream.merge(events, Stream.fromEffect(Deferred.await(ready)));
      }),
    );

  // The directory is never created here; the parent watch picks it up when it appears. Unlike the
  // theme watch this never polls: a missed symlink swap is caught by the read on the next subscribe.
  const watchEvents = watchDirectoryReplacements(
    (ready) => watchDirectoryEntry(NodePath.resolve(environmentWidgetsDir), ready),
    watchDirectory(environmentWidgetsDir),
  ).pipe(
    // A save emits several events, and fs.watch can fire before content is flushed.
    Stream.debounce(Duration.millis(100)),
  );

  yield* refresh;
  yield* Stream.runForEach(watchEvents, () => refresh.pipe(Effect.ignoreCause({ log: true }))).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.forkIn(watcherScope),
    Effect.asVoid,
  );

  return EnvironmentWidgetService.of({
    current: Effect.map(refresh, (state) => state.widgets),
    get streamChanges() {
      return Stream.unwrap(
        Effect.gen(function* () {
          const subscription = yield* PubSub.subscribe(changes);
          const snapshot = yield* refresh;
          return Stream.concat(
            Stream.make(snapshot.widgets),
            Stream.fromSubscription(subscription).pipe(
              Stream.filter((update) => update.seq > snapshot.seq),
              Stream.map((update) => update.widgets),
            ),
          );
        }),
      );
    },
  });
});

export const layer = Layer.effect(EnvironmentWidgetService, make);
