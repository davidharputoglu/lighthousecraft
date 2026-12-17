/**
 * Bridge between the interface and the desktop app (folder picker, restart).
 */
import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("lighthousecraft", {
  chooseFolder: (current?: string) => ipcRenderer.invoke("lighthousecraft:choose-folder", current ?? "") as Promise<string | null>,
  restart: () => ipcRenderer.send("lighthousecraft:restart"),
});
