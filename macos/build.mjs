import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { build, loadEnv } from "vite";

if (process.platform !== "darwin") throw new Error("Build this app on macOS.");
const { VITE_CONVEX_URL } = loadEnv("production", process.cwd());
if (!VITE_CONVEX_URL?.startsWith("https://")) {
  throw new Error("Set VITE_CONVEX_URL to your hosted Convex URL first.");
}

// Cloud-synced Desktop folders add Finder metadata that invalidates signing.
const stage = mkdtempSync(`${tmpdir()}/agent-inbox-`);
process.on("exit", () => rmSync(stage, { recursive: true, force: true }));
const app = `${stage}/Agent Inbox.app`;
const resources = `${app}/Contents/Resources`;
const icons = `${stage}/AgentInbox.iconset`;
const run = (tool, ...args) => execFileSync(tool, args, { stdio: "inherit" });
mkdirSync(`${app}/Contents/MacOS`, { recursive: true });
mkdirSync(icons, { recursive: true });

// A classic script works from file:// without disabling WebKit's origin checks.
await build({
  base: "./",
  build: {
    target: "safari17",
    outDir: `${resources}/web`,
    emptyOutDir: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    rolldownOptions: {
      input: "src/main.tsx",
      output: {
        format: "iife",
        entryFileNames: "inbox.js",
        assetFileNames: "[name][extname]",
      },
    },
  },
});
writeFileSync(
  `${resources}/web/index.html`,
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Agent Inbox</title>
    <link rel="stylesheet" href="style.css">
    <script defer src="inbox.js"></script>
  </head>
  <body><div id="root"></div></body>
</html>`,
);
copyFileSync("macos/Info.plist", `${app}/Contents/Info.plist`);
run("swift", "macos/Icon.swift", icons);
run("iconutil", "-c", "icns", icons, "-o", `${resources}/AgentInbox.icns`);
run(
  "swiftc",
  "-parse-as-library",
  "-O",
  "-target",
  `${process.arch === "arm64" ? "arm64" : "x86_64"}-apple-macosx14.0`,
  "macos/AgentInbox.swift",
  "-o",
  `${app}/Contents/MacOS/AgentInbox`,
);
run("codesign", "--force", "--sign", "-", app);
run("codesign", "--verify", "--strict", app);
mkdirSync("dist", { recursive: true });
run("ditto", "-c", "-k", "--keepParent", app, "dist/Agent Inbox.zip");
