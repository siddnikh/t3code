// Gives a checkout this fork's own name, icon and app identity, so its build installs beside the
// official app. CI runs it on a throwaway checkout; the edits are never committed, which keeps
// upstream merges free of conflicts.
//
//   node scripts/fork/brand.mjs           rewrite the checkout
//   node scripts/fork/brand.mjs --check   only confirm every edit still applies
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";

const APP_NAME = "Margin";
const APP_ID = "io.github.siddnikh.margin";
const PROFILE = "margin";
const NOTICE = "Unofficial fork of T3 Code. Not made or supported by T3 Tools.";
const REPOSITORY = "https://github.com/siddnikh/t3code";

const root = NodePath.resolve(import.meta.dirname, "../..");
const checkOnly = process.argv.includes("--check");
const problems = [];

/** Each edit is [text, replacement, expected count]; upstream changing any of them must fail. */
const edit = (file, edits) => {
  const path = NodePath.join(root, file);
  let text = NodeFS.existsSync(path) ? NodeFS.readFileSync(path, "utf8") : "";
  for (const [from, to, count = 1] of edits) {
    const found = text.split(from).length - 1;
    if (count === "any" ? found === 0 : found !== count) {
      problems.push(`${file}: expected ${count} of ${JSON.stringify(from)}, found ${found}`);
    }
    text = text.replaceAll(from, () => to);
  }
  if (!checkOnly && problems.length === 0) NodeFS.writeFileSync(path, text);
};

edit("scripts/build-desktop-artifact.ts", [
  [`const DESKTOP_APP_ID = "com.t3tools.t3code";`, `const DESKTOP_APP_ID = "${APP_ID}";`],
  [
    `? "T3 Code (Nightly)"\n    : (desktopPackageJson.productName ?? "T3 Code")`,
    `? "${APP_NAME}"\n    : "${APP_NAME}"`,
  ],
  [`artifactName: "T3-Code-`, `copyright: "${NOTICE}",\n    artifactName: "${APP_NAME}-`],
  [`[target, "zip"]`, `[target]`],
  [`"T3 Code connects to devices`, `"${APP_NAME} connects to devices`],
  [`Commands you run in T3 Code may`, `Commands you run in ${APP_NAME} may`, 3],
  [`"T3 Code captures the`, `"${APP_NAME} captures the`],
  [`"T3 Code lets commands`, `"${APP_NAME} lets commands`, 3],
  [`"T3 Code transcribes`, `"${APP_NAME} transcribes`],
  // Being offered as a web browser is the official app's business.
  [
    `        CFBundleDocumentTypes: [
          {
            CFBundleTypeName: "Web page",
            CFBundleTypeRole: "Viewer",
            LSHandlerRank: "Alternate",
            LSItemContentTypes: ["public.html", "public.xhtml"],
          },
        ],
`,
    "",
  ],
  [
    `        {
          name: "T3 Code",
          schemes: ["t3code", "t3code-dev"],
        },
        {
          name: "Web site URL",
          schemes: ["http", "https"],
          role: "Viewer",
        },
`,
    `        {
          name: "${APP_NAME}",
          schemes: ["t3code"],
        },
`,
  ],
  // macOS files the app's encryption key under this name. Sharing the official app's entry would
  // block startup on a password prompt.
  [
    `    name: "t3code",\n    version: appVersion,\n    buildVersion`,
    `    name: "${PROFILE}",\n    version: appVersion,\n    buildVersion`,
  ],
  [`homepage: "https://t3.codes"`, `homepage: "${REPOSITORY}"`],
  [`author: "T3 Tools"`, `author: "siddnikh"`],
  [`      "T3 Code is an open-source desktop app for coding agents. `, `      "${NOTICE} `],
]);

// The bundler can also name a chunk after the contracts' server.ts. The server itself is far larger.
edit("scripts/lib/server-compile-cache.ts", [
  [
    `if (servers.length > 1) throw new Error("Ambiguous bundled server entry");`,
    `servers.sort(
    (a, b) =>
      NodeFS.statSync(NodePath.join(dist, b)).size - NodeFS.statSync(NodePath.join(dist, a)).size,
  );`,
  ],
]);

edit("apps/desktop/src/app/DesktopEnvironment.ts", [
  [`const APP_BASE_NAME = "T3 Code";`, `const APP_BASE_NAME = "${APP_NAME}";`],
  ["displayName: `${APP_BASE_NAME} (${stageLabel})`", "displayName: APP_BASE_NAME"],
]);
// Chromium's profile holds a lock and cannot be shared by two running apps.
edit("apps/desktop/src/app/DesktopUserData.ts", [[`"t3code-v2"`, `"${PROFILE}"`]]);
// Saved connections are encrypted with a per-app key. Writing the official app's file would
// make its connections unreadable to it.
edit("apps/desktop/src/app/DesktopConnectionCatalogStore.ts", [
  [`"connection-catalog.json"`, `"connection-catalog-${PROFILE}.json"`],
]);
edit("apps/web/src/branding.ts", [[`?? "T3 Code"`, `?? "${APP_NAME}"`]]);
edit("apps/web/index.html", [["T3 Code", APP_NAME, "any"]]);
edit("apps/web/public/manifest.webmanifest", [["T3 Code", APP_NAME, "any"]]);
edit("apps/web/src/components/T3Wordmark.tsx", [
  [`viewBox="15.5309 37 94.3941 56.96"`, `viewBox="236 276 552 472"`],
]);
if (!checkOnly && problems.length === 0) {
  const path = NodePath.join(root, "apps/web/src/components/T3Wordmark.tsx");
  const glyph = `<g fill="currentColor">
        <rect x="388" y="276" width="248" height="472" rx="44" />
        <rect x="236" y="276" width="104" height="216" rx="36" />
        <rect x="236" y="540" width="104" height="208" rx="36" />
        <rect x="684" y="276" width="104" height="312" rx="36" />
      </g>`;
  const text = NodeFS.readFileSync(path, "utf8");
  const branded = text.replace(/<path[\s\S]*?\/>/, glyph);
  if (branded === text) problems.push("T3Wordmark.tsx: the logo path was not found");
  NodeFS.writeFileSync(path, branded);
}
edit("apps/web/src/components/ui/standalone-page.tsx", [
  [`aria-label="T3 Code"`, `aria-label="${APP_NAME}"`],
  [`tracking-tight">Code</span>`, `tracking-tight">${APP_NAME}</span>`],
]);
edit("apps/web/src/components/sidebar/SidebarChrome.tsx", [
  [`<T3Wordmark aria-label="T3"`, `<T3Wordmark aria-hidden`],
  [`{"Code"}`, `{"${APP_NAME}"}`],
]);

const ICON = NodePath.join(import.meta.dirname, "app/icon.svg");
/** Files that hold the official icon, and the size to draw ours at. */
const icons = [];
for (const [directory, names] of [
  ["assets/prod", ["black", "t3-black"]],
  ["assets/nightly", ["nightly", "nightly"]],
]) {
  for (const [name, size] of [
    [`${names[0]}-ios-1024.png`, 1024],
    [`${names[0]}-macos-1024.png`, 1024],
    [`${names[0]}-universal-1024.png`, 1024],
    [`${names[1]}-web-apple-touch-180.png`, 180],
    [`${names[1]}-web-favicon-16x16.png`, 16],
    [`${names[1]}-web-favicon-32x32.png`, 32],
    [`${names[1]}-web-icon-192x192.png`, 192],
    [`${names[1]}-web-icon-512x512.png`, 512],
    [`${names[1]}-web-favicon.ico`, 48],
    [`${names[1]}-windows.ico`, 256],
  ]) {
    icons.push([NodePath.join(root, directory, name), size]);
  }
}
const backgrounds = ["latest", "nightly"].map((channel) =>
  NodePath.join(root, `apps/desktop/resources/dmg/dmg-background-${channel}.svg`),
);
for (const path of [...icons.map(([path]) => path), ...backgrounds]) {
  if (!NodeFS.existsSync(path)) problems.push(`${NodePath.relative(root, path)}: missing`);
}

const icoHeader = (size, length) => {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size % 256, 6);
  header.writeUInt8(size % 256, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(length, 14);
  header.writeUInt32LE(22, 18);
  return header;
};

if (problems.length > 0) {
  console.error(`Upstream moved something the fork's branding edits:\n${problems.join("\n")}`);
  process.exit(1);
}
if (checkOnly) {
  console.log("Every branding edit still applies.");
  process.exit(0);
}
for (const [path, size] of icons) {
  NodeChildProcess.execFileSync(
    "sips",
    ["-s", "format", "png", "-z", String(size), String(size), ICON, "--out", path],
    { stdio: "ignore" },
  );
  if (path.endsWith(".ico")) {
    const png = NodeFS.readFileSync(path);
    NodeFS.writeFileSync(path, Buffer.concat([icoHeader(size, png.length), png]));
  }
}
for (const path of backgrounds) {
  NodeFS.copyFileSync(NodePath.join(import.meta.dirname, "app/dmg-background.svg"), path);
}
console.log(`Branded this checkout as ${APP_NAME}.`);
