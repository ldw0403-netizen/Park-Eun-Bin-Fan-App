// Bining 포터블 — preload: 렌더러와 네이티브 기능 다리
// 원칙: 렌더러 초기 로딩을 막지 않도록 비동기 IPC만 사용 (sendSync 금지)
const { contextBridge, ipcRenderer } = require('electron');

// 초기 설정 스냅샷: main이 additionalArguments로 주입 (sendSync 없이 즉시 사용 가능)
(function capturePrefs() {
  try {
    const arg = process.argv.find(a => a.startsWith('--bining-prefs='));
    const extra = process.argv.indexOf('--bining-prefs');
    if (arg) window.__BINING_PREFS__ = JSON.parse(arg.slice('--bining-prefs='.length));
    else if (extra >= 0 && process.argv[extra + 1]) window.__BINING_PREFS__ = JSON.parse(process.argv[extra + 1]);
    else window.__BINING_PREFS__ = {};
  } catch (e) { window.__BINING_PREFS__ = {}; }
})();

// 포터블 설정은 메인 프로세스가 data/config/settings.json 에 기록/읽기하고,
// 렌더러는 비동기 IPC만 사용한다 (렌더러 블록 방지).
contextBridge.exposeInMainWorld('bining', {
  platform: 'win32',
  appVersion: '1.2.0',
  // 포터블 단일 EXE는 NSIS 런처가 PORTABLE_EXECUTABLE_DIR을 설정한다.
  // 설치형(NSIS 설치본)은 이 값이 없어 설치형으로 구분된다.
  isPortable: !!process.env.PORTABLE_EXECUTABLE_DIR,

  // 설정 — 초기값은 주입된 스냅샷에서 즉시 반환
  prefs: {
    get(key, def) {
      return (window.__BINING_PREFS__ && (key in window.__BINING_PREFS__)) ? window.__BINING_PREFS__[key] : def;
    },
    set(key, val) {
      if (window.__BINING_PREFS__) window.__BINING_PREFS__[key] = val;
      ipcRenderer.send('prefs-set', key, val);
    }
  },

  // 로그 (포터블 폴더 내 data/logs/bining.log)
  log(msg) { ipcRenderer.send('renderer-log', String(msg)); },

  // 외부 브라우저로 열기
  openExternal(url) { ipcRenderer.send('open-external', url); },

  // 공지/스케줄 데이터 — 메인 프로세스 fetch (file:// CORS 우회)
  fetchText(url) { return ipcRenderer.invoke('fetch-text', String(url)); },

  // 업데이트 내부 처리: 설치형은 Setup 실행, 포터블은 새 exe 저장 후 실행 (진행률은 onUpdateProgress)
  downloadAndRunUpdate(url, fileName) {
    return ipcRenderer.invoke('download-and-run-update', String(url), String(fileName || ''));
  },
  onUpdateProgress(cb) {
    ipcRenderer.on('update-download-progress', (_e, pct) => { try { cb(pct); } catch (e) {} });
  }
});
