// Jembatan aman antara halaman aplikasi dan Windows (tanpa memberi akses Node.js penuh ke halaman).
const { contextBridge, ipcRenderer } = require('electron');
const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
contextBridge.exposeInMainWorld('methaDesktop', {
  platform: process.platform,
  sep: process.platform === 'win32' ? '\\' : '/',
  version: () => inv('app:version'),
  pickFolder: () => inv('fs:pick'),
  allowFolder: (p) => inv('fs:allow', p),
  checkUpdate: () => inv('app:update'),
  fs: {
    stat: (p) => inv('fs:stat', p),
    read: (p) => inv('fs:read', p),
    write: (p, data) => inv('fs:write', p, data),
    touch: (p) => inv('fs:touch', p),
    mkdir: (p) => inv('fs:mkdir', p),
    list: (p) => inv('fs:list', p),
    remove: (p) => inv('fs:remove', p),
  },
});
