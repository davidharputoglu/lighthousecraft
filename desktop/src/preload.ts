/**
 * Bridge between the interface and the desktop app (folder picker, restart).
 */
import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("atelier", {
  chooseFolder: (current?: string) => ipcRenderer.invoke("atelier:choose-folder", current ?? "") as Promise<string | null>,
  restart: () => ipcRenderer.send("atelier:restart"),
});
