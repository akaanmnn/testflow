/** Electron ana süreç — dashboard penceresi + recorder ve dosya seçici IPC. */
import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';
import { readConfig, writeConfig } from './app-config';

// Paketli sürümde Chromium kurulum paketine gömülüdür (resources/browsers).
// Analist makinesinde ayrıca tarayıcı indirme/kurma GEREKMEZ.
if (app.isPackaged) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(process.resourcesPath, 'browsers');
}
import * as path from 'path';
import * as fs from 'fs';
import { runLocal } from './local-run';
import { startRecording } from './recorder/recorder';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1240,
    height: 800,
    minWidth: 960,
    title: 'TestFlow',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
  mainWindow.on('closed', () => (mainWindow = null));
}

function registerIpc(): void {
  ipcMain.handle('recorder:start', async (_e, args: { name: string; startUrl: string }) => {
    await startRecording({
      name: args.name,
      startUrl: args.startUrl,
      onFinished: (draft) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.show();
          mainWindow.focus();
          mainWindow.webContents.send('recorder:finished', draft);
        }
      },
    });
    return { ok: true };
  });

  /** Madde 1: çalışma zamanı yapılandırması (sunucu adresi vs.) */
  ipcMain.handle('config:get', () => readConfig());
  ipcMain.handle('config:set', (_e, patch: { apiUrl?: string; updateUrl?: string }) =>
    writeConfig(patch),
  );

  /** Faz 5: yerel hızlı koşum — ilerleme gerçek zamanlı renderer'a akar. */
  ipcMain.handle(
    'run:local',
    async (
      _e,
      args: {
        apiBase: string;
        token: string;
        scenarioId: string;
        environmentId?: string | null;
        testDataSetId?: string | null;
      },
    ) =>
      runLocal({
        ...args,
        onProgress: (u) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('run:progress', u);
          }
        },
      }),
  );

  /** Dosya içeriğini base64 okur (test verisi / kayıt dosyalarının buluta yüklenmesi için). */
  ipcMain.handle('files:read', async (_e, filePath: string) => {
    const data = await fs.promises.readFile(filePath);
    return { base64: data.toString('base64') };
  });

  /** Test verisi (file tipi) için uygulamanın kendi dosya seçicisi. */
  ipcMain.handle('files:pick', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Dosya seçin',
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const p = result.filePaths[0];
    return { path: p, name: path.basename(p) };
  });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();

  // Otomatik güncelleme (Faz 8): yalnızca paketli sürümde, arka planda ve
  // sessizce. Yayın kanalı package.json build.publish → GitHub Releases.
  if (app.isPackaged) {
    const { updateUrl } = readConfig();
    if (updateUrl) {
      // Madde 6: şirket içi generic güncelleme adresi (config.json'dan)
      autoUpdater.setFeedURL({ provider: 'generic', url: updateUrl });
      autoUpdater.checkForUpdatesAndNotify().catch(() => {
        /* güncelleme sunucusuna erişilemedi — kullanıcıyı rahatsız etme */
      });
    }
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
