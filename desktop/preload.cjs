const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("seedanceDesktop", {
  platform: process.platform,
  window: {
    minimize: () => ipcRenderer.invoke("window:minimize"),
    toggleMaximize: () => ipcRenderer.invoke("window:toggle-maximize"),
    close: () => ipcRenderer.invoke("window:close"),
    isMaximized: () => ipcRenderer.invoke("window:is-maximized"),
    onMaximized: (callback) => {
      const listener = (_event, value) => callback(Boolean(value));
      ipcRenderer.on("window:maximized", listener);
      return () => ipcRenderer.removeListener("window:maximized", listener);
    },
  },
  connections: {
    list: () => ipcRenderer.invoke("connections:list"),
    save: (connection) => ipcRenderer.invoke("connections:save", connection),
    remove: (id) => ipcRenderer.invoke("connections:remove", id),
  },
  openOutputFolder: () => ipcRenderer.invoke("app:open-output"),
});
