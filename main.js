// Bining (박은빈 팬앱) — Windows 포터블 Electron 빌드
// 원본 Android v1.0.5-fix50 이식 — 세로형 앱 비율 유지
const { app, BrowserWindow, shell, Menu, session, dialog, ipcMain, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

// ── 포터블 데이터 경로 설정 (v1.0.5-portable-data 수정) ──
// 단일 EXE는 NSIS 런처가 %TEMP%에 리소스를 풀고 실행하므로, 실행 중인 exe 위치(임시 폴더)에
// 데이터를 두면 실행할 때마다 설정이 유실된다. 아래 우선순위로 안전한 위치를 결정한다.
//   ① PORTABLE_EXECUTABLE_DIR (NSIS 런처가 지정하는 실제 단일 EXE 폴더 — 쓰기 가능할 때)
//      → "포터블 실행 폴더 내 쓰기 가능 경로" (EXE 옆 data/, 완전 포터블)
//   ② %LOCALAPPDATA%\Bining\data (exe 폴더가 읽기 전용일 때 — 권한 오류 없는 일반 사용자 경로)
const os = require('os');
function resolveDataRoot() {
  const exeDir = path.dirname(app.getPath('exe'));
  const candidates = [];
  // ① 포터블 런처가 알려준 실 EXE 폴더 (있으면 최우선)
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    candidates.push(process.env.PORTABLE_EXECUTABLE_DIR);
  }
  // ①-2 zip형 포터블(Bining_Portable) — Bining.exe를 직접 실행한 경우: exe 옆 data/ 우선
  //     (기존 Bining_Portable과 동일하게 폴더를 통째로 옮겨도 설정·캐시가 함께 이동)
  //     단일 EXE 런처는 PORTABLE_EXECUTABLE_DIR을 항상 설정하므로 이 경로에 도달하지 않고,
  //     %TEMP%는 데이터가 사라지는 경로이므로 제외한다.
  if (!process.env.PORTABLE_EXECUTABLE_DIR && !/\\Temp(\\|$)/i.test(exeDir)) {
    candidates.push(exeDir);
  }
  // ② %TEMP% 추출 폴더는 후보에서 제외 — 데이터를 잃는 하위 호환 경로 (v1.0.5 이전 동작의 결함)
  // ③ 마지막 폴백: %LOCALAPPDATA%\Bining
  const localAppData = process.env.LOCALAPPDATA ||
    (os.userInfo ? (os.userInfo().homedir ? path.join(os.userInfo().homedir, 'AppData', 'Local') : null) : null);
  if (localAppData) candidates.push(path.join(localAppData, 'Bining'));
  // 후보 중 실제 쓰기 가능한 곳 선택 (쓰기 테스트로 확인)
  for (const c of candidates) {
    try {
      const probe = path.join(c, '.bining_write_test');
      fs.mkdirSync(c, { recursive: true });
      fs.writeFileSync(probe, 'ok');
      fs.unlinkSync(probe);
      return path.join(c, 'data');
    } catch (e) { /* 다음 후보로 */ }
  }
  // 그래도 없으면 exe 옆 data/ (기존 동작 유지 — 최후 폴백)
  return path.join(exeDir, 'data');
}
const PORTABLE_DIR = resolveDataRoot();
const CFG_DIR   = path.join(PORTABLE_DIR, 'config');
const CACHE_DIR = path.join(PORTABLE_DIR, 'cache');
const LOG_DIR   = path.join(PORTABLE_DIR, 'logs');
const PREFS_DIR = path.join(CFG_DIR, 'preferences'); // Chromium 사용자 데이터 (LocalStorage 등)

for (const d of [CFG_DIR, CACHE_DIR, LOG_DIR, PREFS_DIR]) {
  try { fs.mkdirSync(d, { recursive: true }); } catch (e) {}
}

// ── 포터블 배포 동봉 안내 파일(data/데이터_폴더_안내.txt)을 실제 데이터 폴더로 이월 ──
// %TEMP%에 풀린 실행 본체의 data/ 안내 파일을 영속 데이터 위치(포터블 폴더 또는 %LOCALAPPDATA%)로 복사한다.
try {
  const shippedDataDir = path.join(path.dirname(app.getPath('exe')), 'data');
  if (fs.existsSync(shippedDataDir) && path.resolve(shippedDataDir) !== path.resolve(PORTABLE_DIR)) {
    for (const f of fs.readdirSync(shippedDataDir)) {
      if (f.toLowerCase().endsWith('.txt')) {
        const dst = path.join(PORTABLE_DIR, f);
        if (!fs.existsSync(dst)) fs.copyFileSync(path.join(shippedDataDir, f), dst);
      }
    }
  }
} catch (e) {}

// 포터블 모드에서는 사용자 프로필을 실행 폴더 안에 둔다 (레지스트리/AppData 오염 방지)
app.setPath('userData', PREFS_DIR);
app.setPath('sessionData', PREFS_DIR);
app.setPath('appData', CFG_DIR);
app.setPath('temp', path.join(PORTABLE_DIR, 'temp'));
app.setPath('crashDumps', path.join(PORTABLE_DIR, 'temp'));
app.setPath('logs', LOG_DIR);

// 단일 인스턴스 잠금 (같은 폴더에서 두 번 실행 방지)
// 포터블 자동업데이트로 새 파일을 실행한 경우(BINING_UPDATE_RELAUNCH=1)는
// 기존 앱이 종료될 때까지 잠금을 재시도한다 (whenReady에서 대기).
let gotInstanceLock = app.requestSingleInstanceLock();
const isUpdateRelaunch = process.env.BINING_UPDATE_RELAUNCH === '1';
if (!gotInstanceLock && !isUpdateRelaunch) {
  app.quit();
  return;
}

const APP_VERSION = '1.2.0'; // Windows 포터블 빌드 버전

// ── 앱 로그 (포터블 폴더 내) ──
const LOG_FILE = path.join(LOG_DIR, 'bining.log');
function log(msg) {
  try {
    const ts = new Date().toISOString();
    fs.appendFileSync(LOG_FILE, `[${ts}] ${msg}\n`);
  } catch (e) {}
}

// 세로형 휴대폰 비율 창 (원본 앱 감성 유지) — 표준 창 제어 지원
function createWindow() {
  const win = new BrowserWindow({
    width: 420,          // 세로형 폭
    height: 812,          // APK 앱 영역 실측 비율(상태바·내비게이션 영역 제외 2783/1440=1.932) — 420×812
    minWidth: 340,
    minHeight: 600,
    useContentSize: true,
    backgroundColor: '#fff7fa',
    title: 'Bining',
    autoHideMenuBar: true,        // 메뉴바 숨김(Alt로 토글) — 표준 창 제어 유지
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      // 초기 설정 스냅샷을 추가 인자로 전달 (sendSync 없이 초기값 주입)
      additionalArguments: ['--bining-prefs', JSON.stringify(readSettings())]
    }
  });

  // 앱 자체 타이틀 고정 (페이지 로드 후에도 Bining 유지)
  win.on('page-title-updated', (e) => e.preventDefault());

  // 외부 링크는 기본 브라우저(시스템 기본)로 열기 — 원본 Android 인�트 동작과 동일
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) { shell.openExternal(url); return { action: 'deny' }; }
    return { action: 'deny' };
  });

  // iframe 내부 <a href> 탐색(스케줄/공지 링크 등)도 기본 브라우저로 — 페이지 자체 이동 방지
  const NAVIGATE_ALLOWED = [
    pathToFileURL(path.join(__dirname, 'renderer', 'index.html')).href,
    pathToFileURL(path.join(__dirname, 'resources', 'assets', 'schedule_page.html')).href,
    pathToFileURL(path.join(__dirname, 'resources', 'assets', 'chat_page.html')).href,
    pathToFileURL(path.join(__dirname, 'resources', 'assets', 'notice_page.html')).href,
    pathToFileURL(path.join(__dirname, 'resources', 'assets', 'weather_page.html')).href
  ];
  win.webContents.on('will-navigate', (e, url) => {
    if (/^https?:\/\//.test(url)) { e.preventDefault(); shell.openExternal(url); return; }
    if (!NAVIGATE_ALLOWED.some(u => url === u || url.startsWith(u + '?'))) e.preventDefault();
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  return win;
}

// 표준 메뉴(닫기/새로고침/전체화면 등 기본 액션이 Alt+F4, Alt+Tab과 함께 항상 동작)
Menu.setApplicationMenu(Menu.buildFromTemplate([
  { role: 'appMenu', label: 'Bining', submenu: [{ role: 'quit' }] },
  { role: 'viewMenu' }
]));

// ── 설정 저장 IPC: 포터블 폴더 data/config/settings.json ──
const SETTINGS_FILE = path.join(CFG_DIR, 'settings.json');
function readSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')); } catch (e) { return {}; }
}
ipcMain.on('prefs-set', (_e, key, val) => {
  const s = readSettings();
  s[key] = val;
  try { fs.writeFileSync(SETTINGS_FILE, JSON.stringify(s, null, 2)); } catch (e) { log('settings write err: ' + e.message); }
});
ipcMain.on('renderer-log', (_e, msg) => { log('[renderer] ' + msg); });
// 공지/스케줄 데이터 fetch — file:// 렌더러는 CORS에 막히므로 메인 프로세스가 대신 가져온다.
// 허용 호스트만 통과 (구글 시트/Apps Script).
const FETCH_HOSTS = ['docs.google.com', 'script.google.com', 'script.googleusercontent.com', 'api.github.com'];
ipcMain.handle('fetch-text', async (_e, url) => {
  const u = new URL(String(url));
  if (u.protocol !== 'https:' || !FETCH_HOSTS.includes(u.hostname)) throw new Error('host not allowed');
  const res = await net.fetch(u.toString(), { cache: 'no-store' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return await res.text();
});
// 외부 링크 — http(s)·mailto:·msedge: 모두 OS 기본 핸들러로
ipcMain.on('open-external', (_e, url) => {
  if (/^https?:\/\//.test(url) || /^mailto:/i.test(url)) {
    shell.openExternal(url).catch(err => log('openExternal err: ' + err.message));
    return;
  }
  // Edge 기준 검색 실행 (검색 화면 [네이버]/[구글] 버튼):
  // 1) msedge://edge-run-url 방식은 미지원 환경이 많아, Windows에서 Edge 직접 실행 시도
  //    → 실패 시 기본 브라우저(https) 폴백 (renderer에서 2차 폴백 호출)
  if (/^msedge:\/\//i.test(url)) {
    const m = url.match(/[?&]url=([^&]+)/i);
    const target = m ? decodeURIComponent(m[1]) : null;
    if (target && /^https?:\/\//.test(target) && process.platform === 'win32') {
      const { execFile } = require('child_process');
      // Edge 표준 설치 경로 2종 시도 (64bit Program Files ×2 + LocalAppData)
      const edgePaths = [
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ];
      const fsx = require('fs');
      let launched = false;
      for (const p of edgePaths) {
        try {
          if (!fsx.existsSync(p)) continue;
          execFile(p, ['--new-window', target], () => {});
          launched = true;
          log('Edge 실행: ' + target);
          break;
        } catch (e) { /* 다음 경로 시도 */ }
      }
      if (!launched) shell.openExternal(target).catch(err => log('fallback openExternal err: ' + err.message));
    }
  }
});


// 업데이트 다운로드 후 실행 — 전부 앱 내부 처리 (릴리즈 페이지/브라우저 연동 없음).
// 설치형: _Setup.exe를 임시 폴더에 받아 설치 파일 실행 후 앱 종료.
// 포터블: 새 포터블 exe를 실행 폴더(쓰기 불가 시 다운로드 폴더)에 받아
//         새 파일 실행 후 기존 앱 종료 (자기 교체 불가 → 새 파일로 전환).
let updateDownloading = false;
ipcMain.handle('download-and-run-update', async (e, url, fileName) => {
  if (updateDownloading) return { ok: false, error: 'busy' };
  let u;
  try { u = new URL(String(url)); } catch (err) { return { ok: false, error: 'bad url' }; }
  const host = u.hostname.toLowerCase();
  if (u.protocol !== 'https:' || !(host === 'github.com' || host.endsWith('.githubusercontent.com'))) {
    return { ok: false, error: 'host not allowed' };
  }
  const safeName = String(fileName || '').replace(/[^A-Za-z0-9._-]/g, '_');
  const isSetup = /_Setup\.exe$/i.test(safeName);
  if (!/^Bining[\w.-]*\.exe$/i.test(safeName)) return { ok: false, error: 'not bining exe' };

  // 저장 위치 결정
  let destDir;
  if (isSetup) {
    destDir = app.getPath('temp');
  } else {
    const exeDir = path.dirname(app.getPath('exe'));
    const candidates = [];
    if (process.env.PORTABLE_EXECUTABLE_DIR) candidates.push(process.env.PORTABLE_EXECUTABLE_DIR);
    if (!/\\Temp(\\|$)/i.test(exeDir)) candidates.push(exeDir);
    candidates.push(app.getPath('downloads'));
    destDir = candidates[candidates.length - 1];
    for (const c of candidates) {
      try {
        fs.mkdirSync(c, { recursive: true });
        const probe = path.join(c, '.bining_write_test');
        fs.writeFileSync(probe, 'ok'); fs.unlinkSync(probe);
        destDir = c; break;
      } catch (err) { /* 다음 후보 */ }
    }
  }
  let dest = path.join(destDir, safeName);
  // 현재 실행 중인 포터블 파일과 같은 이름이면 덮어쓰지 않고 -new로 저장
  const currentExe = process.env.PORTABLE_EXECUTABLE_FILE || '';
  if (!isSetup && currentExe &&
      path.resolve(dest).toLowerCase() === path.resolve(currentExe).toLowerCase()) {
    dest = path.join(destDir, safeName.replace(/\.exe$/i, '-new.exe'));
  }
  const partPath = dest + '.part';

  updateDownloading = true;
  try {
    const res = await net.fetch(u.toString(), { cache: 'no-store' });
    if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
    const total = Number(res.headers.get('content-length') || 0);
    const ws = fs.createWriteStream(partPath);
    const reader = res.body.getReader();
    let done = 0, lastPct = -1;
    for (;;) {
      const { done: fin, value } = await reader.read();
      if (fin) break;
      if (!ws.write(Buffer.from(value))) {
        await new Promise((resolve) => ws.once('drain', resolve));
      }
      done += value.length;
      if (total > 0) {
        const pct = Math.min(100, Math.floor(done * 100 / total));
        if (pct !== lastPct) {
          lastPct = pct;
          try { e.sender.send('update-download-progress', pct); } catch (err) {}
        }
      }
    }
    await new Promise((resolve, reject) => { ws.end(resolve); ws.on('error', reject); });
    if (!fs.existsSync(partPath) || fs.statSync(partPath).size === 0) throw new Error('empty file');
    if (total > 0 && done < total) throw new Error('incomplete download');
    try { if (fs.existsSync(dest)) fs.unlinkSync(dest); } catch (err) {}
    fs.renameSync(partPath, dest);
    try { e.sender.send('update-download-progress', 100); } catch (err) {}

    if (isSetup) {
      const openErr = await shell.openPath(dest);
      if (openErr) throw new Error(openErr);
      log('업데이트 설치 파일 실행: ' + dest);
      setTimeout(() => app.quit(), 1500);
    } else {
      const { spawn } = require('child_process');
      const child = spawn(dest, [], {
        detached: true, stdio: 'ignore', cwd: destDir,
        env: Object.assign({}, process.env, {
          BINING_UPDATE_RELAUNCH: '1',
          PORTABLE_EXECUTABLE_DIR: destDir,
          PORTABLE_EXECUTABLE_FILE: dest
        })
      });
      child.unref();
      log('업데이트 포터블 새 파일 실행: ' + dest);
      setTimeout(() => app.quit(), 800);
    }
    return { ok: true, path: dest };
  } catch (err) {
    log('업데이트 다운로드 실패: ' + err.message);
    try { if (fs.existsSync(partPath)) fs.unlinkSync(partPath); } catch (e2) {}
    return { ok: false, error: err.message };
  } finally {
    updateDownloading = false;
  }
});

app.whenReady().then(async () => {
  if (!gotInstanceLock) {
    // 포터블 업데이트 전환: 기존 앱 종료까지 최대 10초 잠금 재시도
    for (let i = 0; i < 20 && !gotInstanceLock; i++) {
      await new Promise((r) => setTimeout(r, 500));
      gotInstanceLock = app.requestSingleInstanceLock();
    }
    if (!gotInstanceLock) { app.quit(); return; }
  }
  log(`Bining v${APP_VERSION} 시작 (Electron ${process.versions.electron})`);
  log(`포터블 데이터 경로: ${PORTABLE_DIR}`);
  // 버전이 바뀌면 HTTP 캐시를 비운다 — 이전 버전 실행에서 깨진 리소스가
  // 캐시에 남아 새 버전에서도 빈 화면/깨진 이미지로 보이는 것 방지.
  // (localStorage의 닉네임·채팅 캐시·설정은 건드리지 않음)
  try {
    const marker = path.join(CFG_DIR, 'app-version.txt');
    let prev = '';
    try { prev = fs.readFileSync(marker, 'utf8').trim(); } catch (e) {}
    if (prev !== APP_VERSION) {
      await session.defaultSession.clearCache();
      fs.writeFileSync(marker, APP_VERSION);
      log(`버전 변경(${prev || '없음'} → ${APP_VERSION}) — HTTP 캐시 비움`);
    }
  } catch (e) { log('캐시 비우기 실패: ' + e.message); }
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  log('모든 창 닫힘 — 앱 종료');
  app.quit();
});

app.on('second-instance', () => {
  // 두 번째 실행 시 기존 창 활성화 (Windows 작업표시줄 클릭과 동일 경험)
  const win = BrowserWindow.getAllWindows()[0];
  if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
});
