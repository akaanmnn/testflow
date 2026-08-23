/** Renderer ↔ ana süreç köprüsü — yalnızca ihtiyaç duyulan dar API açılır. */
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('testflow', {
  startRecording: (args: { name: string; startUrl: string }) =>
    ipcRenderer.invoke('recorder:start', args),
  onRecordingFinished: (cb: (draft: unknown) => void) => {
    const listener = (_e: unknown, draft: unknown) => cb(draft);
    ipcRenderer.on('recorder:finished', listener);
    return () => ipcRenderer.removeListener('recorder:finished', listener);
  },
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch: unknown) => ipcRenderer.invoke('config:set', patch),
  pickFile: () => ipcRenderer.invoke('files:pick'),
  readFile: (filePath: string) => ipcRenderer.invoke('files:read', filePath),
  runLocal: (args: unknown) => ipcRenderer.invoke('run:local', args),
  onRunProgress: (cb: (u: unknown) => void) => {
    const listener = (_e: unknown, u: unknown) => cb(u);
    ipcRenderer.on('run:progress', listener);
    return () => ipcRenderer.removeListener('run:progress', listener);
  },
});
