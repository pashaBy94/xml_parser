import { app, BrowserWindow, dialog, ipcMain } from 'electron';
import path from 'node:path';
import started from 'electron-squirrel-startup';
import { readFile, writeFile } from 'node:fs/promises';

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window.
  const mainWindow = new BrowserWindow({
    width: 1100,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`),
    );
  }
};

ipcMain.handle('xml:open', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Открыть XML',
    filters: [{ name: 'XML-файлы', extensions: ['xml'] }],
    properties: ['openFile'],
  });
  console.log('xml:open result', result);
  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true };
  }

  const filePath = result.filePaths[0];
  try {
    const content = await readFile(filePath, 'utf8');
    return {
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      content,
    };
  } catch (error) {
    return {
      canceled: false,
      filePath,
      fileName: path.basename(filePath),
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

ipcMain.handle(
  'xml:save',
  async (
    _event: Electron.IpcMainInvokeEvent,
    content: string,
    defaultName = 'table.xml',
  ) => {
    const result = await dialog.showSaveDialog({
      title: 'Сохранить XML',
      defaultPath: defaultName.replace(/\.xml$/i, '') + '-исправленный.xml',
      filters: [{ name: 'XML-файлы', extensions: ['xml'] }],
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    try {
      await writeFile(result.filePath, content, 'utf8');
      return { canceled: false, filePath: result.filePath };
    } catch (error) {
      return {
        canceled: false,
        filePath: result.filePath,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },
);

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  createWindow();

  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// In this file you can include the rest of your app's specific main process
// code. You can also put them in separate files and import them here.
