// Resolves a conflicted translation catalog: upstream's version plus the keys this fork added.
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";

const file = process.argv[2];
const read = (stage) =>
  JSON.parse(
    NodeChildProcess.execFileSync("git", ["show", `:${stage}:${file}`], {
      encoding: "utf8",
      maxBuffer: 2 ** 28,
    }),
  );
const [base, ours, theirs] = [1, 2, 3].map(read);
const added = Object.entries(ours).filter(([key]) => !(key in base) && !(key in theirs));
const merged = { ...theirs, ...Object.fromEntries(added) };
const lines = Object.entries(merged).map(
  ([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`,
);
NodeFS.writeFileSync(file, `{\n${lines.join(",\n")}\n}\n`);
