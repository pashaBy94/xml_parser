import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('xmlEditor', {
  openXml: () => ipcRenderer.invoke('xml:open'),
  saveXml: (content: string, defaultName?: string) =>
    ipcRenderer.invoke('xml:save', content, defaultName),
});
