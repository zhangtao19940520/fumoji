const { app, BrowserWindow, Menu } = require("electron");
const path = require("node:path");
app.setName("伏魔记");
if (!app.commandLine.hasSwitch("user-data-dir"))
  app.setPath("userData", path.join(app.getPath("appData"), "FumojiPC"));
function launch() {
  const win = new BrowserWindow({
    title: "伏魔记",
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#071918",
    show: false,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.once("ready-to-show", () => win.show());
  win.loadFile(path.join(__dirname, "dist/index.html"));
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(
    process.platform === "darwin"
      ? Menu.buildFromTemplate([
          { role: "appMenu" },
          { role: "windowMenu" },
          { label: "显示", submenu: [{ role: "togglefullscreen" }] },
        ])
      : null,
  );
  launch();
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) launch();
  });
});
app.on("window-all-closed", () => app.quit());
