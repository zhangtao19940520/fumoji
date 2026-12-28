import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
const require = createRequire(import.meta.url);
const { version } = require("../package.json");
const runtime = dirname(require.resolve("electron"));
const win = process.argv.includes("--win");
const mac = !win && process.platform === "darwin";
const root = win
  ? "out/win32-x64"
  : "out/" + process.platform + "-" + process.arch;
const home = mac ? join(root, "伏魔记.app") : root;
const source = join(runtime, "dist", mac ? "Electron.app" : "");
if (win) {
  const electronRequire = createRequire(require.resolve("electron"));
  const { downloadArtifact } = electronRequire("@electron/get");
  const zip = await downloadArtifact({
    version: electronRequire("./package.json").version,
    platform: "win32",
    arch: "x64",
    artifactName: "electron",
    checksums: electronRequire("./checksums.json"),
  });
  await electronRequire("extract-zip")(zip, { dir: join(process.cwd(), root) });
} else {
  if (!existsSync(source)) throw Error("请先安装 Electron 运行时");
  mkdirSync(root, { recursive: true });
  cpSync(source, home, { recursive: true, verbatimSymlinks: true });
}
const dest = join(home, mac ? "Contents/Resources" : "resources", "app");
mkdirSync(dest, { recursive: true });
// Keep obsolete hashed assets out of repeated builds.
if (existsSync(join(dest, "dist")))
  renameSync(join(dest, "dist"), join(mkdtempSync("out/.previous-"), "dist"));
for (const entry of ["dist", "desktop.cjs"])
  cpSync(entry, join(dest, entry), { recursive: true });
writeFileSync(
  join(dest, "package.json"),
  JSON.stringify({
    name: "fumoji-pc",
    version,
    main: "desktop.cjs",
    productName: "伏魔记",
  }),
);
if (mac) {
  const plist = join(home, "Contents/Info.plist");
  for (const [key, value] of Object.entries({
    CFBundleShortVersionString: version,
    CFBundleVersion: version,
    CFBundleName: "伏魔记",
    CFBundleDisplayName: "伏魔记",
    CFBundleIdentifier: "cn.fumoji.desktop",
  }))
    execFileSync("plutil", ["-replace", key, "-string", value, plist]);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", home]);
} else if (win || process.platform === "win32")
  renameSync(join(root, "electron.exe"), join(root, "伏魔记.exe"));
console.log(home);
