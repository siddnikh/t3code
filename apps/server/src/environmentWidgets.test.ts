import { CHAT_WIDGET_HTML_MAX_BYTES } from "@t3tools/contracts/chatWidget";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Scope from "effect/Scope";

import * as ServerConfig from "./config.ts";
import * as EnvironmentWidgets from "./environmentWidgets.ts";

const widgetHtml = (manifest: string, body = "<p>hi</p>") =>
  `<!doctype html><html><head>${manifest}</head><body>${body}</body></html>`;

const withEnvironmentWidgets = <A, E>(
  body: (helpers: {
    readonly write: (
      fileName: string,
      contents: string,
    ) => Effect.Effect<void, PlatformError.PlatformError>;
  }) => Effect.Effect<
    A,
    E,
    EnvironmentWidgets.EnvironmentWidgetService | FileSystem.FileSystem | Path.Path | Scope.Scope
  >,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const baseDir = yield* fs.makeTempDirectoryScoped({ prefix: "t3code-environment-widgets-" });
    const layerConfig = ServerConfig.layerTest(process.cwd(), baseDir);
    const { environmentWidgetsDir } = yield* Effect.provide(ServerConfig.ServerConfig, layerConfig);
    const write = (fileName: string, contents: string) =>
      fs
        .makeDirectory(environmentWidgetsDir, { recursive: true })
        .pipe(
          Effect.andThen(fs.writeFileString(path.join(environmentWidgetsDir, fileName), contents)),
        );

    return yield* body({ write }).pipe(
      Effect.provide(
        EnvironmentWidgets.layer.pipe(
          Layer.provide(layerConfig),
          Layer.provide(Layer.succeed(FileSystem.FileSystem, fs)),
        ),
      ),
    );
  }).pipe(Effect.provide(NodeServices.layer));

const currentWidgets = Effect.flatMap(
  EnvironmentWidgets.EnvironmentWidgetService,
  (widgets) => widgets.current,
);

describe("environment widgets", () => {
  it.effect("publishes files with a valid manifest and skips the rest", () =>
    withEnvironmentWidgets(({ write }) =>
      Effect.gen(function* () {
        // Starts with no widgets directory; files appear once it exists.
        assert.deepEqual(yield* currentWidgets, []);

        yield* write(
          "pomodoro.html",
          widgetHtml(
            `<meta name="t3-widget" content='{"name":"Pomodoro","height":160,"interactive":true}'>`,
          ),
        );
        yield* write(
          "quoted.html",
          widgetHtml(`<meta content="{&quot;name&quot;:&quot;A &gt; B&quot;}" name="t3-widget">`),
        );
        yield* write("quote.html", widgetHtml(`<meta name="t3-widget" content='{"name":"Page"}'>`));
        yield* write("no-manifest.html", widgetHtml(`<meta name="viewport" content="x">`));
        yield* write("bad-json.html", widgetHtml(`<meta name="t3-widget" content='{"name":'>`));
        yield* write(
          "too-short.html",
          widgetHtml(`<meta name="t3-widget" content='{"name":"Tiny","height":1}'>`),
        );
        const valid = widgetHtml(`<meta name="t3-widget" content='{"name":"Skipped"}'>`);
        yield* write("Upper.html", valid);
        yield* write("-dash.html", valid);
        yield* write("notes.txt", valid);
        yield* write(
          "huge.html",
          widgetHtml(
            `<meta name="t3-widget" content='{"name":"Huge"}'>`,
            "x".repeat(CHAT_WIDGET_HTML_MAX_BYTES),
          ),
        );

        const view = `[{"type":"text","text":"{thread.title}"}]`;
        yield* write("pulse.json", `{"name":"Pulse","view":${view}}`);
        yield* write("quote.json", `{"name":"Wins over quote.html","view":${view}}`);
        yield* write(
          "bad-value.json",
          `{"name":"Bad","view":[{"type":"text","text":"{thread.secret}"}]}`,
        );

        const widgets = yield* currentWidgets;
        assert.deepEqual(
          widgets.map(({ revision: _revision, ...widget }) => widget),
          [
            { id: "pomodoro", name: "Pomodoro", height: 160, interactive: true },
            { id: "pulse", name: "Pulse", view: [{ type: "text", text: "{thread.title}" }] },
            {
              id: "quote",
              name: "Wins over quote.html",
              view: [{ type: "text", text: "{thread.title}" }],
            },
            { id: "quoted", name: "A > B" },
          ],
        );
      }),
    ),
  );

  it.effect("gives a widget a new revision when its file changes", () =>
    withEnvironmentWidgets(({ write }) =>
      Effect.gen(function* () {
        const manifest = `<meta name="t3-widget" content='{"name":"Clock"}'>`;
        yield* write("clock.html", widgetHtml(manifest, "one"));
        const [first] = yield* currentWidgets;
        const [unchanged] = yield* currentWidgets;
        yield* write("clock.html", widgetHtml(manifest, "two"));
        const [changed] = yield* currentWidgets;

        assert.equal(unchanged?.revision, first?.revision);
        assert.notEqual(changed?.revision, first?.revision);
      }),
    ),
  );
});
