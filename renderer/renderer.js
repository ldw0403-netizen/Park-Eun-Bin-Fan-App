// Bining 렌더러 — 원본 Android v1.0.5-fix50 UI/기능 재현 (Electron 포터블)
// 수정본: 홈 그리드 재배치 / 드로어·검색 복구 / 탭 격리 / PikPak 링크 수정 / 비율 고정
/* global bining */
'use strict';

// ═══════════════════ 0. 노스크롤·드래그 완전 차단 (마우스 끌기·화면 밀림 금지) ═══════════════════
// - dragstart: 이미지/링크/요소를 마우스로 끌어당기는 동작 자체를 취소 (고스트 이미지·끌기 이동 없음)
// - drop: 드롭(파일 끌어놓기 등 화면 침범) 차단
// - selectstart: 마우스 누른 채 끌어 텍스트를 선택·끌어당기는 동작 차단 (버튼 클릭은 영향 없음)
// - 마우스 끌기로 문서가 밀리는 것은 CSS(overscroll-behavior:none)와 html/body overflow:hidden으로 차단됨
document.addEventListener('dragstart', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());
document.addEventListener('selectstart', (e) => {
  // 입력창 안의 선택은 허용 (검색·지역 검색 입력 불편 방지)
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
  e.preventDefault();
});
// 마우스 휠·터치 끌기로 인한 화면(배너·히어로) 밀림·스크롤 완전 차단 — APK 기준 위치 고정
// 휠: 실제로 스크롤 가능한 목록 컨테이너(더보기·드로어·검색 결과 등)가 아닌 곳에서는 기본 동작 취소
document.addEventListener('wheel', (e) => {
  let el = e.target;
  let scrollable = null;
  while (el && el !== document.body) {
    const st = getComputedStyle(el);
    if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) { scrollable = el; break; }
    el = el.parentElement;
  }
  if (!scrollable) e.preventDefault();   // 스크롤할 곳 없으면 화면 밀림 차단
}, { passive: false });
// 터치/마우스 드래그 팬: 홈 화면(노스크롤 고정 영역)에서 touchmove 자체 차단
document.addEventListener('touchmove', (e) => {
  let el = e.target;
  let scrollable = null;
  while (el && el !== document.body) {
    const st = getComputedStyle(el);
    if (/(auto|scroll)/.test(st.overflowY) && el.scrollHeight > el.clientHeight + 1) { scrollable = el; break; }
    el = el.parentElement;
  }
  if (!scrollable) e.preventDefault();   // 끌어당김(팬) 차단 — 요소가 APK 위치에 고정
}, { passive: false });

// ═══════════════════ 1. 다국어 (원본 LangStrings에서 추출) ═══════════════════
const LANG = {
  ko: {
    home: '홈', schedule: '스케줄', chat: '채팅', notice: '공지사항', more: '더보기',
    weatherPopupTitle: '🌸Bining🌿 날씨', currentTemp: '현재 온도', tomorrow: '내일 예보',
    tomorrowSuffix: ' 예보', close: '닫기', retry: '다시 불러오기',
    noNotice: '등록된 앱 공지가 없습니다.', loadingNotice: '공지사항을 불러오는 중…',
    noticeErr: '공지를 불러오지 못했어요.', weatherSetTo: ' 날씨로 설정됐습니다',
    weatherRegion: '날씨 지역 설정', defaultRegion: '시흥시 신천동',
    settings: '날씨 지역 설정', language: '언어 / Language',
    appInfo: '앱 정보', version: '버전',
    links: '링크 모음', contact: '문의 / 제안',
    updateCheck: '업데이트 확인', updateChecking: '확인 중…',
    updateLatest: '최신 버전입니다', updateNew: '새 버전', updateFail: '확인 실패 — 다시 눌러주세요',
    updateTap: '눌러서 업데이트', updateDownloading: '업데이트 다운로드 중', updateDlFail: '다운로드 실패 — 다시 눌러주세요', updateAllowInstall: '설치 권한을 허용해 주세요',
    weatherLoading: '날씨 수신 중…', setRegionPrompt: '날씨 지역을 설정해 주세요',
    gpsFail: 'GPS·IP 위치 조회 실패', emailInquiry: '이메일 문의', telegram: 'Telegram',
    contactIntro: '문의나 앱에 대한 의견을 편하게 보내주세요.',
    copied: '주소가 클립보드에 복사됐습니다 📋', copyFail: '복사 실패 — 주소를 직접 선택해 주세요',
    addMyLink: '＋  내 링크 추가', noLinks: '아직 등록한 링크가 없어요.',
    linkNamePh: '이름', linkUrlPh: 'URL', save: '저장', cancel: '취소', delete: '삭제', confirmDelete: '삭제하시겠습니까?',
    linkCollection: '링크 모음', favorite: 'Favorite',
    menuTitle: '메뉴', searchPlaceholder: '박은빈 검색…',
    cafeTitle: '박은빈 공식 팬카페', cafeDesc: '최신 소식과 팬 카페 바로가기',
    searchHint: '검색어를 입력하고 [네이버] 또는 [구글] 버튼을 누르세요.<br>Microsoft Edge(엣지) 브라우저로 검색이 열립니다.',
    searchBannerAlt: '박은빈 Bining 투명 이미지',
    greetings: '언제나 박은빈 배우를 응원하고 사랑하는 마음으로. 💌',
    intro: '좋아하는 순간들을 조금 더 편하게,\n오래 간직할 수 있도록 만든 작은 팬앱입니다.',
    features: '사진, GIF, 영상, 음악부터 SNS와 공식 팬카페까지\n박은빈 배우와 관련된 다양한 콘텐츠를 한곳에서 만나보세요.'
  },
  en: {
    home: 'Home', schedule: 'Schedule', chat: 'Chat', notice: 'Notice', more: 'More',
    weatherPopupTitle: '🌸Bining🌿 Weather', currentTemp: 'Current Temp', tomorrow: 'Tomorrow',
    tomorrowSuffix: ' forecast', close: 'Close', retry: 'Reload',
    noNotice: 'No app notices yet.', loadingNotice: 'Loading notices…',
    noticeErr: 'Could not load notices.', weatherSetTo: ' weather applied',
    weatherRegion: 'Weather Region', defaultRegion: 'Siheung Sincheon-dong',
    settings: 'Weather Region Settings', language: 'Language',
    appInfo: 'App Info', version: 'Version',
    links: 'Link Collection', contact: 'Contact / Feedback',
    updateCheck: 'Check for Updates', updateChecking: 'Checking…',
    updateLatest: 'You are up to date', updateNew: 'New version', updateFail: 'Check failed — tap to retry',
    updateTap: 'Tap to update', updateDownloading: 'Downloading update', updateDlFail: 'Download failed — tap to retry', updateAllowInstall: 'Please allow install permission',
    weatherLoading: 'Loading weather…', setRegionPrompt: 'Set a region to show weather here',
    gpsFail: 'GPS/IP location failed', emailInquiry: 'Email Inquiry', telegram: 'Telegram',
    contactIntro: 'Send us your questions or feedback about the app.',
    copied: 'Address copied to clipboard 📋', copyFail: 'Copy failed — please select the address manually',
    addMyLink: '＋  Add My Link', noLinks: 'No links registered yet.',
    linkNamePh: 'Name', linkUrlPh: 'URL', save: 'Save', cancel: 'Cancel', delete: 'Delete', confirmDelete: 'Delete this link?',
    linkCollection: 'Link Collection', favorite: 'Favorite',
    menuTitle: 'Menu', searchPlaceholder: 'Search Park Eun-bin…',
    cafeTitle: 'Park Eun-bin Official Fancafe', cafeDesc: 'Latest news & fancafe link',
    searchHint: 'Type a query and press [Naver] or [Google].<br>The search opens in Microsoft Edge.',
    searchBannerAlt: 'Park Eun-bin Bining banner',
    greetings: 'Always cheering for actress Park Eun-bin with love. 💌',
    intro: 'A small fan app to keep your favorite moments\nhandy and close for a long time.',
    features: 'Photos, GIFs, videos, music, SNS and the official fan cafe —\nall about Park Eun-bin in one place.'
  },
  ja: {
    home: 'ホーム', schedule: 'スケジュール', chat: 'チャット', notice: 'お知らせ', more: 'もっと',
    weatherPopupTitle: '🌸Bining🌿 天気', currentTemp: '現在の気温', tomorrow: '明日',
    tomorrowSuffix: 'の天気', close: '閉じる', retry: '再読み込み',
    noNotice: 'アプリのお知らせはまだありません。', loadingNotice: 'お知らせを読み込み中…',
    noticeErr: 'お知らせを読み込めませんでした。', weatherSetTo: ' の天気に設定されました',
    weatherRegion: '天気・地域設定', defaultRegion: 'シフン市 新川洞',
    settings: '天気・地域設定', language: '言語 / Language',
    appInfo: 'アプリ情報', version: 'バージョン',
    links: 'リンク集', contact: 'お問い合わせ / ご提案',
    updateCheck: 'アップデート確認', updateChecking: '確認中…',
    updateLatest: '最新バージョンです', updateNew: '新バージョン', updateFail: '確認失敗 — もう一度押してください',
    updateTap: 'タップして更新', updateDownloading: '更新をダウンロード中', updateDlFail: 'ダウンロード失敗 — もう一度押してください', updateAllowInstall: 'インストール許可を有効にしてください',
    weatherLoading: '天気取得中…', setRegionPrompt: '地域を設定すると天気を表示します',
    gpsFail: 'GPS・IP位置情報の取得に失敗', emailInquiry: 'メールでのお問い合わせ', telegram: 'Telegram',
    contactIntro: 'ご質問やアプリへのご意見をお気軽にお寄せください。',
    copied: 'アドレスをクリップボードにコピーしました 📋', copyFail: 'コピー失敗 — アドレスを直接選択してください',
    addMyLink: '＋  マイリンクを追加', noLinks: 'まだ登録したリンクはありません。',
    linkNamePh: '名前', linkUrlPh: 'URL', save: '保存', cancel: 'キャンセル', delete: '削除', confirmDelete: '削除しますか？',
    linkCollection: 'リンク集', favorite: 'Favorite',
    menuTitle: 'メニュー', searchPlaceholder: 'パク・ウンピンを検索…',
    cafeTitle: 'パク・ウンピン公式ファンカフェ', cafeDesc: '最新ニュースとファンカフェへ',
    searchHint: '検索語を入力して [네이バー]/[구글] ボタンを押してください。<br>Microsoft Edge（エッジ）で検索が開きます。',
    searchBannerAlt: 'パク・ウンピン Bining バナー',
    greetings: 'いつも女優パク・ウンピンを愛する気持ちとともに。💌',
    intro: '好きな瞬間を、もう少し便利に、\n長く大切に残せるように作った小さなファンアプリです。',
    features: '写真・GIF・映像・音楽からSNSや公式ファンカフェまで\nパク・ウンピンに関わるさまざまなコンテンツをひとつに。'
  },
  zh: {
    home: '首页', schedule: '日程', chat: '聊天', notice: '公告', more: '更多',
    weatherPopupTitle: '🌸Bining🌿 天气', currentTemp: '当前温度', tomorrow: '明日',
    tomorrowSuffix: '预报', close: '关闭', retry: '重新加载',
    noNotice: '暂无应用公告。', loadingNotice: '正在加载公告…',
    noticeErr: '公告加载失败。', weatherSetTo: ' 天气已设置',
    weatherRegion: '天气 · 地区设置', defaultRegion: '始兴市 新川洞',
    settings: '天气 · 地区设置', language: '语言 / Language',
    appInfo: '应用信息', version: '版本',
    links: '链接汇总', contact: '咨询 / 建议',
    updateCheck: '检查更新', updateChecking: '检查中…',
    updateLatest: '已是最新版本', updateNew: '新版本', updateFail: '检查失败 — 请再点一次',
    updateTap: '点击更新', updateDownloading: '正在下载更新', updateDlFail: '下载失败 — 请再点一次', updateAllowInstall: '请允许安装权限',
    weatherLoading: '天气接收中…', setRegionPrompt: '设置地区后此处将显示天气',
    gpsFail: 'GPS/IP 定位失败', emailInquiry: '邮件咨询', telegram: 'Telegram',
    contactIntro: '请随时发送您的问题或对应用的意见。',
    copied: '地址已复制到剪贴板 📋', copyFail: '复制失败 — 请手动选择地址',
    addMyLink: '＋  添加我的链接', noLinks: '还没有注册的链接。',
    linkNamePh: '名称', linkUrlPh: 'URL', save: '保存', cancel: '取消', delete: '删除', confirmDelete: '确定删除吗？',
    linkCollection: '链接汇总', favorite: 'Favorite',
    menuTitle: '菜单', searchPlaceholder: '搜索朴恩斌…',
    cafeTitle: '朴恩斌官方粉丝咖啡厅', cafeDesc: '最新消息与粉丝咖啡厅入口',
    searchHint: '输入关键词后按 [네이버]/[구글] 按钮。<br>搜索将在 Microsoft Edge（Edge 浏览器）中打开。',
    searchBannerAlt: '朴恩斌 Bining 横幅',
    greetings: '始终以爱与支持陪伴演员朴恩斌。💌',
    intro: '为了把喜欢的瞬间保存得更方便、\n更长久而制作的小小粉丝应用。',
    features: '照片、GIF、视频、音乐到SNS和官方粉丝咖啡厅\n与朴恩斌相关的各种内容一网打尽。'
  }
};
let lang = 'ko';
const T = () => LANG[lang] || LANG.ko;

// ═══════════════════ 2. 상수/데이터 (원본에서 추출) ═══════════════════
const IMG = '../resources/img/';
const APP_VERSION = '1.2.0';   // 빌드 버전 (EXE/APK 공통)

// 홈 카드 6장 (원본 CardItem 순서·타겟 그대로)
const CARDS = [
  { img: 'photo_card.jpg',      target: 1 },  // 사진
  { img: 'gif_card.jpg',        target: 2 },  // GIF
  { img: 'music_card.jpg',      target: 4 },  // 음악
  { img: 'video_card.jpg',      target: 3 },  // 영상
  { img: 'instagram_card.jpg',  target: 5 },  // 인스타
  { img: 'youtube_card.jpg',    target: 6 },  // 유튜브
];
// openParkEunBinFeature 타겟 → URL (원본 그대로, 7=스페셜 동영상 PikPak)
const FEATURE_URLS = {
  1: 'https://photos.app.goo.gl/9u38mVGa51tCydoe9',
  2: 'https://photos.app.goo.gl/mmjan4SJjbBsyAAPA',
  3: 'https://photos.app.goo.gl/Ajxu2dMww8pcz1t5A',
  4: 'https://drive.google.com/drive/folders/1SQseAFS_F5vD9SAaDzrDmc7IcXU44nHU?usp=sharing',
  5: 'https://www.instagram.com/eunbining0904/',
  6: 'https://www.youtube.com/channel/UCeuKxfrq4aGh67g9j-GIYZw',
  7: 'https://mypikpak.com/s/VP65WvZRvgk8y08Hc8T4rr-Ro2'
};

// 사이드 메뉴(드로어) — 원본 Menu21 구성 그대로: 세로 리스트 [원형 아이콘 + 메뉴명(4개국어) + '›']
// 메뉴명은 원본 LangStrings(mHome/mPhoto/...) 값 그대로 (ko/en/ja/zh)
// 항목 클릭 → 메뉴 닫힘 후 동작 (원본 폰 UX: 메뉴 선택 시 드로어 닫힘)
const CIRCLE_BTNS = [
  { img: 'menu_home_circle.png',             act: () => { closeDrawer(); switchTab(0); },   name: { ko: '홈 화면으로 바로가기', en: 'Go to Home Screen', ja: 'ホーム画面へ', zh: '前往首页' } },
  { img: 'menu_photo_circle.png',            act: () => { closeDrawer(); openFeature(1); }, name: { ko: '비닝 사진', en: 'Bining Photos', ja: 'ビニングの写真', zh: 'Bining照片' } },
  { img: 'menu_gif_circle.png',              act: () => { closeDrawer(); openFeature(2); }, name: { ko: '비닝 GIF', en: 'Bining GIFs', ja: 'ビニングのGIF', zh: 'Bining GIF' } },
  { img: 'menu_music_circle.png',            act: () => { closeDrawer(); openFeature(4); }, name: { ko: '비닝 음악', en: 'Bining Music', ja: 'ビニングの音楽', zh: 'Bining音乐' } },
  { img: 'menu_video_circle.png',            act: () => { closeDrawer(); openFeature(3); }, name: { ko: '비닝 영상', en: 'Bining Videos', ja: 'ビニングの映像', zh: 'Bining视频' } },
  { img: 'menu_instagram_circle.png',        act: () => { closeDrawer(); openFeature(5); }, name: { ko: '비닝 인스타', en: 'Bining Instagram', ja: 'ビニングのInstagram', zh: 'Bining Instagram' } },
  { img: 'menu_youtube_circle.png',          act: () => { closeDrawer(); openFeature(6); }, name: { ko: '비닝 유튜브', en: 'Bining YouTube', ja: 'ビニングのYouTube', zh: 'Bining YouTube' } },
  { img: 'namooactors_official_circle.png',  act: () => { closeDrawer(); ext('https://www.instagram.com/namooactors/'); }, name: { ko: '나무액터스 인스타', en: 'Namoo Actors Instagram', ja: 'ナムーアクターズ Instagram', zh: 'NAMOO ACTORS Instagram' } },
  { img: 'namooactors_x_clean_final.png',    act: () => { closeDrawer(); ext('https://x.com/NAMOOACTORS2004'); },               name: { ko: '나무액터스 X 트위터', en: 'Namoo Actors X (Twitter)', ja: 'ナムーアクターズ X', zh: 'NAMOO ACTORS X' } },
  { img: 'menu_youtube_circle.png',          act: () => { closeDrawer(); ext('https://www.youtube.com/channel/UC6Tk38ZGAYsOdou2X0pLChA'); }, name: { ko: '나무액터스 유투브', en: 'Namoo Actors YouTube', ja: 'ナムーアクターズ YouTube', zh: 'NAMOO ACTORS YouTube' } },
  { img: 'menu_story_circle.png',            act: () => { closeDrawer(); ext('https://namu.wiki/w/%EB%B0%95%EC%9D%80%EB%B9%88'); }, name: { ko: '비닝 이야기', en: 'Bining Stories', ja: 'ビニングのお話', zh: 'Bining故事' } },
];

const CAFE_URL     = 'https://cafe.daum.net/parkeunbinofficial';
const NOTICE_URL   = 'https://cafe.daum.net/parkeunbinofficial/aDsh';
const SCHEDULE_URL = 'https://docs.google.com/spreadsheets/d/1jlFVjZbiRodUWxuZnyfVcpRCKafQiLayVCQBQkhEaF4/gviz/tq?tqx=out:json&gid=0'; // 은빈이 스케줄 시트 (공지 시트와 혼동 주의)
const PIKPAK_URL   = FEATURE_URLS[7];           // 스페셜 동영상 (원본 target 7)
const PIKPAK_SIG_URL = 'https://mypikpak.com/s/VP6VXRcHsV8nHIdKmWWvTlAWo2';  // 최하단 시그니처 ('언제나 내 길을 밝혀주는 은빛, 그리고 빙고.')
const CONTACT_EMAILS = ['cjwml@naver.com', 'ldw0403@gmail.com'];   // 원본 ContactPage 이메일 문의 2건

// ═══════════════════ 3. 저장소 (preload → 포터블 data/config/settings.json) ═══════════════════
const store = {
  get(k, d) { try { return bining.prefs.get(k, d); } catch (e) { return d; } },
  set(k, v) { try { bining.prefs.set(k, v); } catch (e) {} }
};

// ═══════════════════ 4. 다국어 초기화 ═══════════════════
lang = store.get('lang', 'ko');
if (!LANG[lang]) lang = 'ko';

function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

function ext(url, cb) {
  // 외부 링크 — OS 기본 브라우저 (preload IPC open-external)
  // cb(실행결과) 선택 인자 — msedge:// 시도 후 실패 시 폴백 분기에 사용
  if (window.bining && bining.openExternal) {
    bining.openExternal(url);
    if (cb) cb(true);      // IPC open-external은 내부에서 프로토콜 검증 후 처리
  } else {
    window.open(url, '_blank');
    if (cb) cb(true);
  }
}
function openFeature(n) {
  const u = FEATURE_URLS[n];
  if (u) ext(u);
}

// ═══════════════════ 5. 하단 탭바 (원본: 언어별 스트립 이미지, 5개 탭) ═══════════════════
const NAV_TABS = ['home', 'schedule', 'chat', 'notice', 'more'];
let currentTab = 0;

function navStripFor(tabIdx) {
  const prefix = (lang === 'ko' || lang === 'ja' || lang === 'zh') ? `final_bottom_nav_${lang}_` : 'final_bottom_nav_selected_';
  return IMG + prefix + tabIdx + '.png';
}

// 탭바 스트립 프리로드 — 전환 시 로딩 중 alt 텍스트가 보이는 것 방지
const navStripCache = {};
function preloadNavStrips() {
  for (let i = 0; i < 5; i++) {
    const src = navStripFor(i);
    if (!navStripCache[src]) { const im = new Image(); im.src = src; navStripCache[src] = im; }
  }
}
// 새 스트립이 실제로 로드된 뒤에만 교체하고, 실패하면 선택 스트립→ko_0 순으로 폴백
function setTabbarStrip(idx) {
  const img = document.getElementById('tabbarImg');
  const want = navStripFor(idx);
  if (img.dataset.strip === want) return;
  const probe = new Image();
  probe.onload = () => { img.src = want; img.dataset.strip = want; };
  probe.onerror = () => {
    const fb = IMG + 'final_bottom_nav_selected_' + idx + '.png';
    const p2 = new Image();
    p2.onload = () => { img.src = fb; img.dataset.strip = fb; };
    p2.onerror = () => { img.src = IMG + 'final_bottom_nav_ko_0.png'; img.dataset.strip = ''; };
    p2.src = fb;
  };
  probe.src = want;
}

function switchTab(idx) {
  currentTab = idx;
  // ① 모든 페이지를 확실히 비활성화 (조건부 렌더링 — display:none 격리)
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.display = '';          // 인라인 스타일 잔여물 제거
  });
  // ② 선택한 탭만 활성화
  const page = document.getElementById(NAV_TABS[idx]);
  page.classList.add('active');
  setTabbarStrip(idx);
  // ③ 오버레이(드로어/검색)가 열려 있으면 닫기
  closeDrawer();
  closeSearch();
  // 지연 로드 (스케줄/채팅/공지 webview는 처음 열 때 로드)
  if (idx === 1) loadSchedulePage();
  if (idx === 2) loadChatPage();
  if (idx === 3) loadNoticePage();
  if (idx === 4) renderMorePage();
}

// 탭바 이미지 클릭 → 5분할 히트 영역 (원본 탭 동작)
// 히트존은 #tabbar(외부 패딩 포함)가 아니라 이미지 자체를 기준으로 나눈다 —
// 스트립 내 탭이 이미지 균등 5분할 위치(중심 10~90%)에 재구성되어 있어 시각·클릭 1:1 대응.
document.getElementById('tabbar').addEventListener('click', (e) => {
  const rect = document.getElementById('tabbarImg').getBoundingClientRect();
  if (e.clientX < rect.left || e.clientX > rect.right) return;   // 이미지 밖 좌우 패딩은 무시
  const x = (e.clientX - rect.left) / rect.width;
  switchTab(Math.min(4, Math.max(0, Math.floor(x * 5))));
});

// ═══════════════════ 6. 홈: APK 원본 구성 ═══════════════════
// APK 홈 구조: 헤더 → 히어로(크로스페이드) → 팬카페 → 6카드그리드(중앙 원형) → 시그니처 — 끝.
// ※ 이전 판의 '포스터'(hero_fade 프레임을 하단에 한 번 더 순환)는 APK에 없는 이중 페이드라 제거.

// ═══════════════════ 6-1. 노스크롤 피트 스케일러 (지시 1번) ═══════════════════
// 홈 전체(#homeScale)를 420px 설계 폭 스테이지에 두고, 현재 창의 가용 영역에 맞춰
// 등비 스케일(min(가로비, 세로비, 1.3))을 적용·수평 중앙 정렬.
// → 어떤 창 크기·비율에서도 홈이 '한 화면'에 들어오고 세로/가로 스크롤바가 생기지 않음.
//    요소 배치·비율은 설계값(420px) 그대로라 시각적 구성이 흐트러지지 않음.
const homeScaleEl = document.getElementById('homeScale');
function fitHome() {
  const home = document.getElementById('home');
  if (!home || !homeScaleEl) return;
  const availW = home.clientWidth, availH = home.clientHeight;
  if (availW <= 0 || availH <= 0) return;
  const designW = 420;                       // 설계 폭 (index.html #homeScale width)
  const designH = homeScaleEl.offsetHeight;  // 420px 폭에서의 자연 높이 (섹션 aspect-ratio 합)
  if (designH <= 0) return;
  const s = Math.min(availW / designW, availH / designH, 1.30);   // 1.3 상한: 비트맵 선명도 보호
  homeScaleEl.style.transform = `scale(${s})`;
  homeScaleEl.style.left = `${Math.max(0, (availW - designW * s) / 2)}px`;   // 수평 중앙 정렬
}
window.addEventListener('resize', fitHome);
if (window.ResizeObserver) new ResizeObserver(fitHome).observe(document.getElementById('home'));
fitHome();

// ═══════════════════ 6-2. 6카드 피처 그리드 + 중앙 원형 (APK 원본 FeatureGrid) ═══════════════════
// final_features.png 컴포지트 위 투명 히트 영역 6종 + 중앙 원형 → 원본 openParkEunBinFeature 타겟 그대로.
// 카드 배치(APK 그대로): 사진(1)·GIF(2) / 음악(4)·영상(3) / 인스타(5)·유튜브(6), 중앙 원형 = 스페셜 동영상(7).
document.querySelectorAll('.feature-grid .grid-hit, .feature-grid .grid-circle').forEach(btn => {
  const target = parseInt(btn.dataset.feature, 10);
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    openFeature(target);   // FEATURE_URLS 타겟 — 원본 그대로
  });
});

// 시그니처('언제나 내 길을 밝혀주는 은빈, 그리고 빙고.') → PikPak (원본 PikPakOpenLambda — 시그니처 전용 링크)
document.getElementById('signatureImg').addEventListener('click', () => ext(PIKPAK_SIG_URL));
document.getElementById('signatureImg').style.cursor = 'pointer';

// 팬카페 배너 (APK 원본 에셋 final_cafe.png 일체형 — 클릭 시 팬카페로)
document.getElementById('cafeLink').addEventListener('click', (e) => { e.preventDefault(); ext(CAFE_URL); });

// ═══════════════════ 7. 히어로 크로스페이드 (원본: 3.5초 간격, hero_fade_###.jpg) ═══════════════════
let heroIdx = 0, heroFront = true; // 시작 위치는 아래에서 랜덤 지정 (켤 때마다 같은 사진 방지)
/* 총 1000장 순환: 기존 안전 목록 455장(원본 488장 중 눈·이마가 잘린 33장 제외)
   + 2026-12-25 추가 545장(489~1033, 깨끗한 합본에서 얼굴 안 잘리게 720x409 크롭 선별).
   제외 번호 33개: 2,3,4,41,81,111,112,145,153,161,173,184,192,198,206,219,230,236,
                   249,258,288,289,339,378,391,392,396,406,407,421,448,465,476 */
const HERO_SAFE = [
1,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,
65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,82,83,84,85,86,87,88,89,90,91,92,93,94,95,96,97,98,99,100,101,102,103,104,105,106,107,108,109,110,113,114,115,116,117,118,119,120,121,122,123,124,125,126,127,
128,129,130,131,132,133,134,135,136,137,138,139,140,141,142,143,144,146,147,148,149,150,151,152,154,155,156,157,158,159,160,162,163,164,165,166,167,168,169,170,171,172,174,175,176,177,178,179,180,181,182,183,185,186,187,188,189,190,191,193,
194,195,196,197,199,200,201,202,203,204,205,207,208,209,210,211,212,213,214,215,216,217,218,220,221,222,223,224,225,226,227,228,229,231,232,233,234,235,237,238,239,240,241,242,243,244,245,246,247,248,250,251,252,253,254,255,256,257,259,260,
261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287,290,291,292,293,294,295,296,297,298,299,300,301,302,303,304,305,306,307,308,309,310,311,312,313,314,315,316,317,318,319,320,321,322,
323,324,325,326,327,328,329,330,331,332,333,334,335,336,337,338,340,341,342,343,344,345,346,347,348,349,350,351,352,353,354,355,356,357,358,359,360,361,362,363,364,365,366,367,368,369,370,371,372,373,374,375,376,377,379,380,381,382,383,384,
385,386,387,388,389,390,393,394,395,397,398,399,400,401,402,403,404,405,408,409,410,411,412,413,414,415,416,417,418,419,420,422,423,424,425,426,427,428,429,430,431,432,433,434,435,436,437,438,439,440,441,442,443,444,445,446,447,449,450,451,
452,453,454,455,456,457,458,459,460,461,462,463,464,466,467,468,469,470,471,472,473,474,475,477,478,479,480,481,482,483,484,485,486,487,488,
489,490,491,492,493,494,495,496,497,498,499,500,501,502,503,504,505,506,507,508,509,510,511,512,513,514,515,516,517,518,519,520,521,522,523,524,525,526,527,528,529,530,531,532,533,534,535,536,537,538,539,540,541,542,543,544,545,546,547,548,549,550,551,552,
553,554,555,556,557,558,559,560,561,562,563,564,565,566,567,568,569,570,571,572,573,574,575,576,577,578,579,580,581,582,583,584,585,586,587,588,589,590,591,592,593,594,595,596,597,598,599,600,601,602,603,604,605,606,607,608,609,610,611,612,613,614,615,616,
617,618,619,620,621,622,623,624,625,626,627,628,629,630,631,632,633,634,635,636,637,638,639,640,641,642,643,644,645,646,647,648,649,650,651,652,653,654,655,656,657,658,659,660,661,662,663,664,665,666,667,668,669,670,671,672,673,674,675,676,677,678,679,680,
681,682,683,684,685,686,687,688,689,690,691,692,693,694,695,696,697,698,699,700,701,702,703,704,705,706,707,708,709,710,711,712,713,714,715,716,717,718,719,720,721,722,723,724,725,726,727,728,729,730,731,732,733,734,735,736,737,738,739,740,741,742,743,744,
745,746,747,748,749,750,751,752,753,754,755,756,757,758,759,760,761,762,763,764,765,766,767,768,769,770,771,772,773,774,775,776,777,778,779,780,781,782,783,784,785,786,787,788,789,790,791,792,793,794,795,796,797,798,799,800,801,802,803,804,805,806,807,808,
809,810,811,812,813,814,815,816,817,818,819,820,821,822,823,824,825,826,827,828,829,830,831,832,833,834,835,836,837,838,839,840,841,842,843,844,845,846,847,848,849,850,851,852,853,854,855,856,857,858,859,860,861,862,863,864,865,866,867,868,869,870,871,872,
873,874,875,876,877,878,879,880,881,882,883,884,885,886,887,888,889,890,891,892,893,894,895,896,897,898,899,900,901,902,903,904,905,906,907,908,909,910,911,912,913,914,915,916,917,918,919,920,921,922,923,924,925,926,927,928,929,930,931,932,933,934,935,936,
937,938,939,940,941,942,943,944,945,946,947,948,949,950,951,952,953,954,955,956,957,958,959,960,961,962,963,964,965,966,967,968,969,970,971,972,973,974,975,976,977,978,979,980,981,982,983,984,985,986,987,988,989,990,991,992,993,994,995,996,997,998,999,1000,
1001,1002,1003,1004,1005,1006,1007,1008,1009,1010,1011,1012,1013,1014,1015,1016,1017,1018,1019,1020,1021,1022,1023,1024,1025,1026,1027,1028,1029,1030,1031,1032,1033
];
const HERO_TOTAL = HERO_SAFE.length; // 1000장 순환
function heroName(i) {
  const n = String(HERO_SAFE[((i % HERO_TOTAL) + HERO_TOTAL) % HERO_TOTAL]).padStart(3, '0');
  return `../resources/assets/hero_fade/hero_fade_${n}.jpg`;
}
const imgA = document.getElementById('heroImgA');
const imgB = document.getElementById('heroImgB');
const blurA = document.getElementById('heroBlurA');
const blurB = document.getElementById('heroBlurB');
const HERO_FIT_TOL = 0.02; // ±2% 이내만 cover 허용
/* v1.0.5-adaptive: 자동 페이드 전환·초기 로드·창 크기 조절·화면 회전 시마다
   현재 히어로 프레임 비율과 사진 원본 비율(naturalWidth/naturalHeight)을 비교해 적용.
   ① 비율 차가 거의 없을 때(±2%)만 꽉 채움(cover)
   ② 차이가 있으면 전체 보기(contain)로 자동 전환 — 얼굴·머리·주요 피사체 잘림 방지
   ③ contain일 때 남는 좌우/상하 여백은 같은 사진을 확대한 블러 배경으로 채움
   ④ 블러 배경은 사진 레이어와 1:1 페어로 함께 페이드 — 이전 사진의 블러/맞춤 잔여 없음
   ⑤ EXIF 회전(image-orientation:from-image) 반영 — 가로/세로 방향 틀어짐 방지 */
function heroFrame() {
  const r = document.getElementById('heroBox').getBoundingClientRect();
  return { w: Math.max(1, r.width), h: Math.max(1, r.height) };
}
function fitFor(nw, nh) {
  if (!nw || !nh) return 'cover';
  const f = heroFrame(), fr = f.w / f.h, pr = nw / nh;
  return Math.abs(pr - fr) / fr <= HERO_FIT_TOL ? 'cover' : 'contain';
}
function applyHeroFit(img, nw, nh) {
  const fit = fitFor(nw || img.naturalWidth, nh || img.naturalHeight);
  img.style.objectFit = fit;
  img.style.objectPosition = 'center center';
  const blur = img === imgA ? blurA : blurB;
  if (fit === 'contain') {
    blur.src = img.src; // 같은 사진 확대 블러 배경 — .hero overflow:hidden으로 프레임 내에 가둠
    blur.style.objectFit = 'cover';
    blur.style.objectPosition = 'center center';
    if (img.classList.contains('show')) blur.classList.add('show');
  } else {
    blur.classList.remove('show');
  }
}
function refitHero() { applyHeroFit(imgA); applyHeroFit(imgB); }
window.addEventListener('resize', refitHero, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(refitHero, 80), { passive: true });
imgA.addEventListener('load', () => applyHeroFit(imgA));
imgB.addEventListener('load', () => applyHeroFit(imgB));
heroIdx = Math.floor(Math.random() * HERO_TOTAL);
imgA.src = heroName(heroIdx); // 시작 프레임 (랜덤 위치부터 순차 순환)
setInterval(() => {
  if (document.hidden || currentTab !== 0) return; // 다른 탭·백그라운드에서는 페이드 정지 (배터리·데이터 절약)
  heroIdx = (heroIdx + 1) % HERO_TOTAL;
  const next = heroName(heroIdx);
  const showEl = heroFront ? imgB : imgA;
  const hideEl = heroFront ? imgA : imgB;
  const showBlur = heroFront ? blurB : blurA;
  const hideBlur = heroFront ? blurA : blurB;
  const preload = new Image();
  preload.onload = () => {
    showEl.src = next;
    showEl.classList.add('show');
    applyHeroFit(showEl, preload.naturalWidth, preload.naturalHeight);
    hideEl.classList.remove('show');
    hideBlur.classList.remove('show');
    heroFront = !heroFront;
  };
  preload.onerror = () => { /* 파일 없으면 스킵 */ };
  preload.src = next;
}, 3500);

// ═══════════════════ 8. 날씨 (원본 로직: Open-Meteo → wttr.in 폴백) ═══════════════════
const WEATHER = { region: null, lat: null, lon: null, temp: null, icon: '', tomorrow: null, tomorrowIcon: '' };
const WEATHER_DEFAULT = { name: '시흥시 신천동', lat: 37.0803, lon: 126.7988 }; // 원본 기본 지역

function weatherEmoji(code) {
  if (code === 0) return '☀️';
  if (code === 1 || code === 2) return '🌤️';
  if (code === 3) return '☁️';
  if (code === 45 || code === 48) return '🌫️';
  if (code >= 51 && code <= 57) return '🌦️';
  if (code >= 61 && code <= 67) return '🌧️';
  if (code >= 71 && code <= 77) return '🌨️';
  if (code >= 80 && code <= 82) return '🌧️';
  if (code >= 85 && code <= 86) return '🌨️';
  if (code >= 95) return '⛈️';
  return '🌡️';
}

async function fetchWeather() {
  const lat = WEATHER.lat ?? WEATHER_DEFAULT.lat;
  const lon = WEATHER.lon ?? WEATHER_DEFAULT.lon;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
              `&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
              `&timezone=auto&forecast_days=2`;
    const r = await fetch(u);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    WEATHER.temp = Math.round(j.current.temperature_2m);
    WEATHER.icon = weatherEmoji(j.current.weather_code);
    const d = j.daily;
    if (d && d.time && d.time.length >= 2) {
      WEATHER.tomorrowIcon = weatherEmoji(d.weather_code[1]);
      WEATHER.tomorrow = `${Math.round(d.temperature_2m_min[1])}° / ${Math.round(d.temperature_2m_max[1])}°`;
    }
    updateWeatherUI();
  } catch (e) {
    try {
      const r2 = await fetch(`https://wttr.in/${lat},${lon}?format=j1`);
      const j2 = await r2.json();
      WEATHER.temp = Math.round(parseFloat(j2.current_condition[0].temp_C));
      WEATHER.icon = '🌡️';
      WEATHER.tomorrow = j2.weather && j2.weather[1] ? `${j2.weather[1].mintempC}° / ${j2.weather[1].maxtempC}°` : null;
      WEATHER.tomorrowIcon = '📅';
      updateWeatherUI();
    } catch (e2) {
      updateWeatherUI(true);
    }
  }
}

function updateWeatherUI(isErr) {
  const t = T();
  const loc = WEATHER.region || t.defaultRegion;
  if (isErr) {
    document.getElementById('wIcon').textContent = '📡';
    document.getElementById('wText').textContent = `${t.weatherLoading}`;
    return;
  }
  document.getElementById('wIcon').textContent = WEATHER.icon;
  document.getElementById('wText').textContent = WEATHER.temp == null ? loc : `${loc} ${WEATHER.temp}°`;

  document.getElementById('wpIcon').textContent = WEATHER.icon;
  document.getElementById('wpNow').textContent = WEATHER.temp == null ? '--°' : `${WEATHER.temp}°`;
  document.getElementById('wpLoc').textContent = loc;
  document.getElementById('wpTIcon').textContent = WEATHER.tomorrowIcon || '📅';
  document.getElementById('wpTomorrow').textContent =
    WEATHER.tomorrow ? `${t.tomorrow}: ${WEATHER.tomorrow}` : `${t.tomorrow}: —`;
}

// ═══════════════════ 9. 날씨 간소화 팝업 (앱 시작 시 1회만) ═══════════════════
let _popupShownThisRun = false;
async function showWeatherPopupOnce() {
  if (_popupShownThisRun) return;
  _popupShownThisRun = true;        // 앱(프로세스) 시작마다 1회 표시 — 원본 동작 유지
  const wp = document.getElementById('weatherPopup');
  document.getElementById('wpTitle').textContent = T().weatherPopupTitle;
  wp.classList.add('show');
  // 자동 닫기 없음 — 사용자가 ✕ 버튼으로 닫음 (원본: 닫기 버튼)
}

document.getElementById('wpClose').addEventListener('click', () => {
  document.getElementById('weatherPopup').classList.remove('show');
});

// 날씨·시계 위젯 클릭 → 원본 '날씨 지역 설정' 대화상자(웹뷰) 열기 (시계+날씨가 한 세트이므로 세트 전체 클릭)
document.getElementById('heroWidget').addEventListener('click', openWeatherSettings);

// ═══════════════════ 9-2. 시계 위젯 (원본 HeroWidget.clockText/dateText — 시계 위·날씨 아래 세트) ═══════════════════
// 원본 형식: 시계 "HH:mm" + 날짜 "M월 d일 (E)" (ko) / "M/d (E)" (en 등) — 1분마다 갱신
const LOCALE_MAP = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP', zh: 'zh-CN' };
function updateClock() {
  const now = new Date();
  const loc = LOCALE_MAP[lang] || 'ko-KR';
  const timeStr = now.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit', hour12: false });
  // 원본 dateText: ko는 "M월 d일 (E)", 그 외 "M/d (E)"
  let dateStr;
  if (lang === 'ko') {
    const wd = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
    dateStr = `${now.getMonth() + 1}월 ${now.getDate()}일 (${wd})`;
  } else {
    dateStr = now.toLocaleDateString(loc, { month: 'numeric', day: 'numeric', weekday: 'short' });
  }
  const tEl = document.getElementById('clockTime');
  const dEl = document.getElementById('clockDate');
  if (tEl) tEl.textContent = timeStr;
  if (dEl) dEl.textContent = dateStr;
}
updateClock();
setInterval(updateClock, 30000);   // 30초 갱신 (분 단위 시계)

// ═══════════════════ 10. 날씨 지역 설정 (원본 weather_page.html 풀페이지 — 지역 검색·GPS/IP 폴백·격자좌표) ═══════════════════
// 원본 APK의 '날씨 지역 설정' 대화상자(웹뷰)를 그대로 사용: 지역 검색 후 선택하면
// postMessage로 렌더러에 {name, lat, lon}을 전달 → WEATHER 갱신·저장·위젯 즉시 반영 (신천동 고착 해결)
let weatherSettingsOpen = false;
function openWeatherSettings() {
  if (weatherSettingsOpen) return;
  weatherSettingsOpen = true;
  const dlg = document.createElement('div');
  dlg.id = 'weatherDlg';
  dlg.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(58,26,46,.35);display:flex;align-items:center;justify-content:center;padding:16px;';
  dlg.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:360px;width:100%;height:86%;overflow:hidden;box-shadow:0 10px 30px rgba(250,5,135,.25);border:1.5px solid #ffd6e8;display:flex;flex-direction:column;">
      <iframe id="weatherFrame" allow="geolocation" style="flex:1;border:0;width:100%;min-height:0;"></iframe>
      <button id="weatherDlgClose" style="flex:0 0 auto;border:none;background:#fff0f6;color:#e91b7d;font-weight:700;font-size:13px;padding:10px 0;width:100%;cursor:pointer;border-radius:0 0 16px 16px;">✕ 닫기</button>
    </div>`;
  document.body.appendChild(dlg);
  setFrameContent(dlg.querySelector('#weatherFrame'), 'weather');
  const close = () => { dlg.remove(); weatherSettingsOpen = false; };
  dlg.querySelector('#weatherDlgClose').onclick = close;
  // weather_page가 저장 지역을 요청하면 현재 값 전달 (현재 적용 표시용)
  window.addEventListener('message', (e) => {
    const d = e.data || {};
    if (d.type === 'bining-request-region') {
      const saved = store.get('weatherRegion', null);
      try {
        document.getElementById('weatherFrame').contentWindow.postMessage({
          type: 'bining-region', region: saved || { name: WEATHER.region, lat: WEATHER.lat, lon: WEATHER.lon, source: 'manual' }
        }, '*');
      } catch (err) {}
    }
    if (d.type === 'bining-region-set') {
      // 지역 선택 저장 → 위젯 즉시 반영 (검색 지역·위경도·격자 전부 갱신)
      applyRegion(d.name, d.lat, d.lon, d.source || 'manual');
    }
  });
}

// GPS 1차 → IP 위치 2차 폴백 (원본 3단계 GPS + Windows 포터블 IP 폴백)
// 둘 다 실패 시 기존 지역·날씨 유지 + 안내 메시지 (재검색 유도)
async function detectLocation() {
  // 1차: GPS (고정밀 → 네트워크 위치 2단계, 각 5초/10초)
  const tryGps = (highAccuracy, timeout) => new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: highAccuracy, timeout, maximumAge: highAccuracy ? 60000 : 300000 }
    );
  });
  let pos = await tryGps(true, 5000);
  if (!pos) pos = await tryGps(false, 10000);
  // 2차: IP 위치 감지 폴백 (GPS 실패/미지원/타임아웃 시)
  if (!pos) {
    try {
      const r = await fetch('https://ipapi.co/json/', { signal: AbortSignal.timeout(6000) });
      if (r.ok) {
        const j = await r.json();
        if (j && isFinite(j.latitude) && isFinite(j.longitude)) pos = { lat: j.latitude, lon: j.longitude };
      }
    } catch (e) {
      try {
        const r2 = await fetch('https://ip-api.com/json/?fields=lat,lon,city,regionName', { signal: AbortSignal.timeout(6000) });
        if (r2.ok) {
          const j2 = await r2.json();
          if (j2 && isFinite(j2.lat)) pos = { lat: j2.lat, lon: j2.lon, ipName: [j2.regionName, j2.city].filter(Boolean).join(' ') };
        }
      } catch (e2) {}
    }
  }
  if (!pos) {
    // 둘 다 실패 — 기존 지역·날씨 유지 + 재시도/검색 유도 안내
    const keep = WEATHER.region || T().defaultRegion;
    toast(`${T().gpsFail} — ${keep}`, 3600);
    return;
  }
  // 좌표 → 지역명 역지오코딩
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?localityLanguage=ko&latitude=${pos.lat}&longitude=${pos.lon}`, { signal: AbortSignal.timeout(7000) });
    const j = await r.json();
    const parts = [j.principalSubdivision, j.city !== j.principalSubdivision ? j.city : null, j.locality !== j.city ? j.locality : null].filter(Boolean);
    const name = [...new Set(parts)].join(' ') || pos.ipName || '현재 위치';
    applyRegion(name, pos.lat, pos.lon, 'gps');
  } catch (e) {
    applyRegion(pos.ipName || '현재 위치', pos.lat, pos.lon, 'gps');
  }
}

async function geocodeAndApply(name) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ko&q=${encodeURIComponent(name)}`);
    const j = await r.json();
    if (j && j.length) {
      applyRegion(name, parseFloat(j[0].lat), parseFloat(j[0].lon), 'manual');
      return true;
    }
    return false;
  } catch (e) { return false; }
}

function applyRegion(name, lat, lon, source) {
  WEATHER.region = name; WEATHER.lat = lat; WEATHER.lon = lon;
  store.set('weatherRegion', { name, lat, lon, source });
  toast(`${name} ${T().weatherSetTo}`);
  fetchWeather();
}

// 저장된 지역 복원 (원본: bining_prefs/weather_region_json)
(function restoreRegion() {
  const saved = store.get('weatherRegion', null);
  if (saved && saved.lat != null) {
    WEATHER.region = saved.name; WEATHER.lat = saved.lat; WEATHER.lon = saved.lon;
  } else {
    WEATHER.region = null;
  }
})();

// ═══════════════════ 11. 사이드 메뉴(드로어) — 원본 Menu21 ═══════════════════
const drawer = document.getElementById('drawer');
const drawerOverlay = document.getElementById('drawerOverlay');

function openDrawer() {
  drawer.classList.add('show');
  drawerOverlay.classList.add('show');
}
function closeDrawer() {
  drawer.classList.remove('show');
  drawerOverlay.classList.remove('show');
}

// 헤더 좌측 햄버거(≡) 버튼 — no-drag·z-index·pointer-events 적용됨 (index.html)
document.getElementById('menuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  openDrawer();
});
document.getElementById('drawerClose').addEventListener('click', closeDrawer);
drawerOverlay.addEventListener('click', closeDrawer);
// 드로어 열릴 때 ESC로도 닫기
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeDrawer(); closeSearch(); } });

// 드로어 메뉴 — 원본 Menu21 세로 리스트: [원형 아이콘 + 메뉴명 + '›'] 11행 (폰 원본 레이아웃)
const circleGrid = document.getElementById('circleGrid');
CIRCLE_BTNS.forEach(b => {
  const el = document.createElement('button');
  el.className = 'menu-item';
  el.title = (b.name && b.name[lang]) || '';
  el.innerHTML = `<img draggable="false" src="${IMG}${b.img}" alt="${el.title}"><span class="m-name">${el.title}</span><span class="m-arr">›</span>`;
  el.addEventListener('click', b.act);
  circleGrid.appendChild(el);
});

// ═══════════════════ 12. 검색 오버레이 — 원본 IntegratedSearchPage ═══════════════════
const searchOverlay = document.getElementById('searchOverlay');
const searchInput = document.getElementById('searchInput');

function openSearch() {
  searchOverlay.classList.add('show');
  searchInput.placeholder = T().searchPlaceholder;
  setTimeout(() => searchInput.focus(), 120);
}
function closeSearch() {
  searchOverlay.classList.remove('show');
}

// 헤더 우측 돋보기 버튼 — no-drag·z-index·pointer-events 적용됨 (index.html)
document.getElementById('searchBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  openSearch();
});
document.getElementById('searchBack').addEventListener('click', closeSearch);

// 검색 실행 — [네이버] / [구글] 두 개 버튼 (엔터 시 기본: 언어별 원본 기본 엔진)
// Edge 기준 실행: msedge:// 프로토콜로 OS 기본 핸들러 호출 → Windows에서 Microsoft Edge가 검색을 엶
function searchUrl(engine, query) {
  if (engine === 'naver') return `https://m.search.naver.com/search.naver?query=${encodeURIComponent(query)}`;
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}
function runSearchWith(engine, q) {
  const query = (q || '').trim();
  if (!query) return toast(T().searchPlaceholder);
  const url = searchUrl(engine, query);
  // Edge 기준 실행 — 1차: msedge:// URL 핸들러 (Windows Edge 등록 시 Edge로 열림)
  ext('msedge:///?url=' + encodeURIComponent(url), (ok) => {
    if (!ok) ext(url);   // 2차 폴백: 기본 브라우저(https)로 실행
  });
}
document.getElementById('btnNaver').addEventListener('click', () => runSearchWith('naver', searchInput.value));
document.getElementById('btnGoogle').addEventListener('click', () => runSearchWith('google', searchInput.value));
searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { runSearchWith(lang === 'ko' ? 'naver' : 'google', searchInput.value); }
});
// 퀵 키워드 버튼 → 현재 기본 엔진(언어별)으로 검색
document.querySelectorAll('#searchOverlay .quick-row button').forEach(btn => {
  btn.addEventListener('click', () => runSearchWith(lang === 'ko' ? 'naver' : 'google', btn.dataset.q));
});

// ═══════════════════ 13. 스케줄/채팅/공지 페이지 (원본 HTML을 iframe으로, 풀페이지) ═══════════════════
let scheduleLoaded = false, chatLoaded = false, noticeLoaded = false;

// 서브페이지 HTML은 inline-assets.js에 내장해 srcdoc으로 띄운다.
// (포터블 추출 파일 로드가 일부 실패해도 채팅/공지/스케줄이 빈 화면이 되지 않게)
// 내장본이 없으면 기존 파일 경로로 폴백.
function setFrameContent(frame, key) {
  const inline = window.__BINING_INLINE__ && window.__BINING_INLINE__[key];
  if (inline) frame.srcdoc = inline;
  else frame.src = `../resources/assets/${key}_page.html`;
  return frame;
}
// iframe 문서가 실제로 그려졌는지 감시 — 비어 있으면 오류 오버레이+재시도 표시
function watchFrame(wrap, frame, title, retry) {
  let err = wrap.querySelector('.frame-error');
  if (!err) {
    err = document.createElement('div');
    err.className = 'frame-error';
    err.innerHTML = `<div>${title}</div><div style="font-size:12px;color:#9aa0a6;font-weight:600;">화면을 불러오지 못했어요.</div><button type="button">다시 불러오기</button>`;
    err.querySelector('button').addEventListener('click', () => { err.classList.remove('show'); retry(); });
    wrap.appendChild(err);
  }
  setTimeout(() => {
    let ok = false;
    try { ok = !!(frame.contentDocument && frame.contentDocument.body && frame.contentDocument.body.innerText.trim()); } catch (e) { ok = true; }
    if (!ok) err.classList.add('show');
  }, 4000);
}

// 데이터 fetch: Electron은 메인 프로세스 IPC(fetchText)로 CORS 우회, APK WebView는
// AllowUniversalAccessFromFileURLs 덕에 직접 fetch 가능. 둘 다 실패하면 throw.
async function bridgeFetchText(url) {
  if (window.bining && typeof bining.fetchText === 'function') {
    try { return await bining.fetchText(url); } catch (e) { /* 직접 fetch 폴백 */ }
  }
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.text();
}
const NOTICE_GVIZ_URL = 'https://docs.google.com/spreadsheets/d/1tdo7SLw5Bj6ABD424rot2Lc7Aj3pqbNtaWHHLTmozOA/gviz/tq?tqx=out:json&headers=0';
const NOTICE_GS_URL = 'https://script.google.com/macros/s/AKfycbwuh2yjNITk9zn8jGa1UB3GqEt1c8LXVFFq-pKeJxs_paw30LCJHjglW2pQ3KjE4YA_/exec';

function loadSchedulePage() {
  if (scheduleLoaded) return;
  scheduleLoaded = true;
  const wrap = document.querySelector('#schedule .webview-wrap');
  wrap.innerHTML = `<iframe id="schedFrame"></iframe>`;
  setFrameContent(document.getElementById('schedFrame'), 'schedule');
  watchFrame(wrap, document.getElementById('schedFrame'), '📅 스케줄', () => { scheduleLoaded = false; loadSchedulePage(); });
  bridgeFetchText(SCHEDULE_URL)
    .then(txt => {
      const m = txt.match(/setResponse\(([\s\S]+)\);?\s*$/);
      const json = m ? m[1] : txt;
      const f = document.getElementById('schedFrame');
      const send = () => { try { f.contentWindow.postMessage({ type: 'scheduleData', raw: json }, '*'); } catch (e) {} };
      f.addEventListener('load', () => setTimeout(send, 200));
      setTimeout(send, 500);
    })
    .catch(() => toast(T().noticeErr));
}

function loadChatPage() {
  if (chatLoaded) return;
  chatLoaded = true;
  const wrap = document.querySelector('#chat .webview-wrap');
  wrap.innerHTML = `<iframe id="chatFrame"></iframe>`;
  setFrameContent(document.getElementById('chatFrame'), 'chat');
  watchFrame(wrap, document.getElementById('chatFrame'), '🌸 Bining 팬채팅', () => { chatLoaded = false; loadChatPage(); });
  // 채팅은 Firestore SDK/REST를 직접 사용하는 원본 HTML 그대로 (인라인 내장본)
}

function loadNoticePage() {
  if (noticeLoaded) return;
  noticeLoaded = true;
  const wrap = document.querySelector('#notice .webview-wrap');
  wrap.innerHTML = `<iframe id="noticeFrame"></iframe>`;
  const f = document.getElementById('noticeFrame');
  setFrameContent(f, 'notice');
  watchFrame(wrap, f, '📢 공지사항', () => { noticeLoaded = false; loadNoticePage(); });
  const send = (msg) => { try { f.contentWindow.postMessage(msg, '*'); } catch (e) {} };
  // 공지 시트 gviz(본문 포함)를 1순위, Apps Script JSON을 폴백으로 iframe에 전달.
  // iframe이 늦게 뜨는 경우를 대비해 load 시점과 지연 시점 양쪽에서 보낸다.
  let delivered = false;
  const deliver = async () => {
    if (delivered) return;
    delivered = true;
    try {
      const raw = await bridgeFetchText(NOTICE_GVIZ_URL);
      send({ type: 'noticeGviz', raw });
      return;
    } catch (e) { /* Apps Script 폴백 */ }
    try {
      const txt = await bridgeFetchText(NOTICE_GS_URL);
      const d = JSON.parse(txt);
      if (d && d.items) { send({ type: 'noticeItems', items: d.items }); return; }
      throw new Error('no items');
    } catch (e) {
      send({ type: 'noticeError' });
      toast(T().noticeErr);
    }
  };
  f.addEventListener('load', () => setTimeout(deliver, 200));
  setTimeout(deliver, 1200);
}
// 공지 오류 화면의 '다시 시도' → iframe 재생성 + 데이터 재전달
window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'noticeRetry') { noticeLoaded = false; loadNoticePage(); }
});

// ═══════════════════ 14. 더보기 페이지 (원본 MorePage 구성) ═══════════════════
function renderMorePage() {
  const more = document.getElementById('more');
  if (more.dataset.rendered) return;
  more.dataset.rendered = '1';
  const t = T();
  const rows = [];
  const row = (icon, label, act) => {
    rows.push(`<div class="more-row" data-act="${act}"><span class="mi">${icon}</span><span class="mt">${label}</span><span class="chev">›</span></div>`);
  };
  row('⚙️', t.settings, 'weather');
  row('🌐', t.language, 'lang');
  row('🔗', t.links, 'links');
  row('📣', t.notice, 'notice');
  row('ℹ️', t.appInfo, 'info');
  const updInit = (updateState === 'new' && updateInfo) ? `${t.updateNew} v${updateInfo.latest} ⬇` : '';
  rows.push(`<div class="more-row" data-act="update"><span class="mi">🔄</span><span class="mt">${t.updateCheck}</span><span class="upd-status">${updInit}</span><span class="chev">›</span></div>`);
  row('✉️', t.contact, 'contact');
  more.innerHTML = `
    <div class="more-hero">
      <img src="${(window.__BINING_INLINE__ && window.__BINING_INLINE__.moreLogo) || (IMG + 'menu_bining_logo.png')}" alt="Bining">
    </div>
    <div class="more-card">
      <div class="more-intro">
        <div class="intro-title">${t.greetings}</div>
        <div class="intro-sub">${t.intro.replace(/\n/g, '<br>')}</div>
      </div>
      ${rows.join('')}
      <div class="ver">Bining v${APP_VERSION} · © 2026</div>
    </div>
    <style>
      /* 최상단 로고 꽉 찬 표시 (4차 지시 2번): 폭 64%→100%(좌우 18px 패딩 영역까지 채움),
         상한 420px(설계 폭) — 블랙바 제거·콘텐트 재크롭한 에셋(665×181) 비율 그대로 */
      .more-hero { padding: 20px 16px 10px; text-align: center; }
      .more-hero img { width: 100%; max-width: 420px; }
      .more-card { background: #fff; margin: 8px 14px 24px; border-radius: 16px; border: 1px solid #ffd6e8; box-shadow: 0 2px 10px rgba(250,5,135,.08); padding: 14px 6px 10px; overflow: hidden; }
      .more-intro { padding: 6px 14px 14px; border-bottom: 1px dashed #ffeaf2; margin-bottom: 8px; }
      .intro-title { font-size: 14.5px; font-weight: 800; color: #3a3a3a; line-height: 1.5; }
      .intro-sub { font-size: 12px; color: #9aa0a6; margin-top: 7px; line-height: 1.55; }
      /* 행 아이콘 확대 (지시 4번): 17px→23px + 32px 정렬 폭 — 안내 문구 아래 아이콘이
         행 텍스트(14px)보다 또렷하게 크면서 행 높이·간격과 자연스럽게 어울리는 균형 */
      .more-row { display: flex; align-items: center; gap: 14px; padding: 14px 16px; cursor: pointer; border-radius: 12px; }
      .more-row:hover { background: #fff0f6; }
      .more-row:active { background: #ffe4ef; }
      .more-row .mi { font-size: 23px; width: 32px; text-align: center; line-height: 1.15; }
      .more-row .mt { flex: 1; font-size: 14px; font-weight: 600; color: #3a3a3a; }
      .more-row .chev { color: #e0a8c4; font-size: 18px; font-weight: 700; }
      .upd-status { font-size: 11.5px; font-weight: 700; color: #fa0587; text-align: right; }
      .ver { text-align: center; font-size: 10.5px; color: #c9c2c7; padding: 10px 0 6px; border-top: 1px dashed #ffeaf2; margin-top: 4px; }
    </style>`;
  more.querySelectorAll('.more-row').forEach(r => {
    r.addEventListener('click', () => {
      const act = r.dataset.act;
      if (act === 'weather') openWeatherSettings();
      if (act === 'lang') chooseLanguage();
      if (act === 'notice') switchTab(3);
      if (act === 'info') showAppInfo();
      if (act === 'update') checkForUpdate(r);
      if (act === 'contact') openContactPage();      // 문의/제안 → 이메일 복사 + Telegram (원본 ContactPage)
      if (act === 'links') openLinks();              // 링크 모음 → 사이트 등록·관리 화면 (원본 CustomLinksPage 복구)
    });
  });
}

// ═══════════════════ 14-1. 문의/제안 (원본 ContactPage: 이메일 2건 + Telegram) ═══════════════════
// 이메일 항목 클릭 → mailto(아웃룩 등 메일 앱) 대신 클립보드 복사 + 복사 완료 안내 (지시서 항목 8)
// Telegram @ldw0403 항목은 외부 링크 그대로 유지
function openContactPage() {
  const t = T();
  const dlg = document.createElement('div');
  dlg.style.cssText = 'position:fixed;inset:0;background:rgba(58,26,46,.35);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;';
  // 원본 ContactPage 구성: ‹ 뒤로 / 문의·제안 타이틀(20sp Bold Pink) / 안내 문구 /
  //   📩 이메일 문의 헤더 → 이메일 2건(✉️ 아이콘 + 15sp) 클릭 시 클립보드 복사 / 💬 Telegram → t.me/ldw0403
  dlg.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:330px;width:100%;padding:16px 18px;max-height:80%;overflow:auto;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">
        <span style="color:#fa0587;font-weight:700;font-size:20px;cursor:pointer;line-height:1;" class="cp-back">‹</span>
        <div style="font-size:20px;font-weight:800;color:#fa0587;">${t.contact}</div>
      </div>
      <div style="font-size:12.5px;color:#9aa0a6;margin:4px 2px 14px;line-height:1.5;">${t.contactIntro}</div>
      <div style="font-size:15px;font-weight:700;color:#3a3a3a;margin:0 2px 8px;">📩  ${t.emailInquiry}</div>
      ${CONTACT_EMAILS.map(em => `
        <div class="cp-mail" data-mail="${em}" style="display:flex;align-items:center;gap:10px;padding:12px 12px;border-radius:12px;cursor:pointer;border:1.5px solid #ffeaf2;margin-bottom:7px;">
          <span style="font-size:22px;width:32px;text-align:center;">✉️</span>
          <span style="font-size:15px;color:#5f6368;">${em}</span>
        </div>`).join('')}
      <div class="cp-tg" style="display:flex;align-items:center;gap:10px;padding:12px 12px;border-radius:12px;cursor:pointer;border:1.5px solid #ffeaf2;margin-top:12px;">
        <span style="font-size:22px;width:32px;text-align:center;">💬</span>
        <span style="font-size:15px;color:#5f6368;">Telegram  <b style="color:#3a3a3a;">@ldw0403</b></span>
      </div>
    </div>`;
  document.body.appendChild(dlg);
  dlg.querySelector('.cp-back').onclick = () => dlg.remove();
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.remove(); });
  // 이메일 클릭 → 클립보드 복사 (아웃룩/mailto 연동 안 함) + 복사 완료 안내
  dlg.querySelectorAll('.cp-mail').forEach(m => {
    m.addEventListener('click', async () => {
      const em = m.dataset.mail;
      let ok = false;
      try { await navigator.clipboard.writeText(em); ok = true; } catch (e1) {
        // 클립보드 API 실패 시 — execCommand 폴백 (포터블 일부 환경)
        try {
          const ta = document.createElement('textarea');
          ta.value = em; ta.style.cssText = 'position:fixed;opacity:0;';
          document.body.appendChild(ta); ta.select();
          ok = document.execCommand('copy');
          ta.remove();
        } catch (e2) { ok = false; }
      }
      toast(ok ? (em + ' ' + (T().copied || '📋 복사됐습니다')) : (T().copyFail || '복사 실패 — 직접 선택해 주세요'), 3200);
    });
  });
  dlg.querySelector('.cp-tg').addEventListener('click', () => ext('https://t.me/ldw0403'));
}

function showAppInfo() {
  const t = T();
  toast(`${t.appInfo} — Bining v${APP_VERSION} (Electron Portable)`, 4000);
}

// ═══════════════════ 14-1b. 업데이트 확인/자동체크 (GitHub 최신 릴리즈) ═══════════════════
// 실행할 때마다 조용히 자동체크하고, 새 버전이면 하단 배너를 띄운다.
// 배너/더보기 행을 누르면 전부 앱 내부에서 처리한다 (릴리즈 페이지/브라우저 연동 없음):
// APK는 네이티브 브리지로 .apk를 받아 설치 화면을 열고, Windows 설치형은 Setup을
// 받아 실행하며, 포터블은 새 exe를 앱 안에서 받아 저장하고 새 파일을 실행한다.
const UPDATE_API_URL = 'https://api.github.com/repos/ldw0403-netizen/Park-Eun-Bin-Fan-App/releases/latest';
let updateState = 'idle'; // idle | checking | latest | new | fail | downloading
let updateInfo = null;    // { latest, apkUrl, apkName, exeUrl, exeName, setupUrl, setupName }
function cmpVersion(a, b) {
  const pa = String(a).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}
async function fetchLatestRelease() {
  const txt = await bridgeFetchText(UPDATE_API_URL);
  const d = JSON.parse(txt);
  const tag = d && d.tag_name ? String(d.tag_name) : '';
  if (!tag) throw new Error('no tag');
  const assets = Array.isArray(d.assets) ? d.assets : [];
  const pick = (re) => assets.find(a => a && a.browser_download_url && re.test(String(a.name || '')));
  const apk = pick(/\.apk$/i);
  const setup = pick(/_Setup\.exe$/i);
  const exe = assets.find(a => a && a.browser_download_url &&
    /\.exe$/i.test(String(a.name || '')) && !/_Setup\.exe$/i.test(String(a.name || '')));
  return {
    latest: tag.replace(/^v/i, ''),
    apkUrl: apk ? apk.browser_download_url : '',
    apkName: apk ? String(apk.name) : 'Bining_update.apk',
    exeUrl: exe ? exe.browser_download_url : '',
    exeName: exe ? String(exe.name) : 'Bining_Windows.exe',
    setupUrl: setup ? setup.browser_download_url : '',
    setupName: setup ? String(setup.name) : 'Bining_Setup.exe'
  };
}
function setMoreUpdateStatus(txt) {
  const el = document.querySelector('#more .upd-status');
  if (el) el.textContent = txt;
}
function showUpdateBanner() {
  if (!updateInfo || document.getElementById('updateBanner')) return;
  const t = T();
  const tabbar = document.getElementById('tabbar');
  const bottom = (tabbar ? tabbar.offsetHeight : 56) + 10;
  const banner = document.createElement('div');
  banner.id = 'updateBanner';
  banner.style.cssText = 'position:fixed;left:12px;right:12px;bottom:' + bottom + 'px;z-index:98;' +
    'background:linear-gradient(135deg,#fa0587,#ff7fbf);color:#fff;border-radius:16px;' +
    'padding:13px 14px;display:flex;align-items:center;gap:10px;cursor:pointer;' +
    'box-shadow:0 8px 24px rgba(250,5,135,.35);font-size:14px;font-weight:700;';
  banner.innerHTML =
    '<span style="font-size:20px;">🔄</span>' +
    '<span class="ub-text" style="flex:1;line-height:1.35;">' +
      t.updateNew + ' v' + updateInfo.latest + ' — ' + t.updateTap + '</span>' +
    '<span class="ub-close" style="font-size:18px;padding:2px 6px;opacity:.9;">×</span>';
  banner.addEventListener('click', () => startUpdateInstall());
  banner.querySelector('.ub-close').addEventListener('click', (e) => {
    e.stopPropagation();
    banner.remove();
  });
  document.body.appendChild(banner);
}
function setBannerText(txt) {
  const el = document.querySelector('#updateBanner .ub-text');
  if (el) el.textContent = txt;
}
let updateProgressHooked = false;
function startUpdateInstall() {
  if (!updateInfo || updateState === 'downloading') return;
  const t = T();
  const isAndroid = !!(window.bining && bining.platform === 'android');
  if (isAndroid) {
    if (typeof bining.downloadAndInstallApk !== 'function' || !updateInfo.apkUrl) {
      setBannerText(t.updateDlFail); setMoreUpdateStatus(t.updateDlFail); return;
    }
    updateState = 'downloading';
    showUpdateBanner();
    setBannerText(t.updateDownloading + '… 0%');
    setMoreUpdateStatus(t.updateDownloading + '…');
    try {
      bining.downloadAndInstallApk(updateInfo.apkUrl, updateInfo.apkName);
    } catch (e) {
      updateState = 'new';
      setBannerText(t.updateDlFail);
      setMoreUpdateStatus(t.updateDlFail);
    }
    return;
  }
  // Windows: 설치형은 Setup, 포터블은 새 exe — 둘 다 앱 내부 다운로드 후 실행
  const portable = !!(window.bining && bining.isPortable);
  const dlUrl = portable ? updateInfo.exeUrl : updateInfo.setupUrl;
  const dlName = portable ? updateInfo.exeName : updateInfo.setupName;
  if (!window.bining || typeof bining.downloadAndRunUpdate !== 'function' || !dlUrl) {
    setBannerText(t.updateDlFail); setMoreUpdateStatus(t.updateDlFail); return;
  }
  if (!updateProgressHooked && typeof bining.onUpdateProgress === 'function') {
    updateProgressHooked = true;
    bining.onUpdateProgress((pct) => {
      if (updateState !== 'downloading') return;
      setBannerText(T().updateDownloading + '… ' + pct + '%');
      setMoreUpdateStatus(T().updateDownloading + '… ' + pct + '%');
    });
  }
  updateState = 'downloading';
  showUpdateBanner();
  setBannerText(t.updateDownloading + '… 0%');
  setMoreUpdateStatus(t.updateDownloading + '… 0%');
  bining.downloadAndRunUpdate(dlUrl, dlName)
    .then((r) => {
      if (!r || !r.ok) {
        updateState = 'new';
        setBannerText(t.updateDlFail);
        setMoreUpdateStatus(t.updateDlFail);
      }
      // 성공 시 메인 프로세스가 새 파일/설치 실행 후 앱을 종료한다
    })
    .catch(() => {
      updateState = 'new';
      setBannerText(t.updateDlFail);
      setMoreUpdateStatus(t.updateDlFail);
    });
}
// 네이티브(APK) 다운로드 진행/결과 콜백
window.__biningUpdateProgress = function (pct) {
  const t = T();
  if (pct >= 100) setBannerText(t.updateDownloading + '… 100%');
  else setBannerText(t.updateDownloading + '… ' + pct + '%');
};
window.__biningUpdateError = function () {
  updateState = 'new';
  setBannerText(T().updateDlFail);
  setMoreUpdateStatus(T().updateDlFail);
};
window.__biningUpdateNeedPermission = function () {
  // 설치 권한 화면으로 이동한 상태 — 허용 후 돌아오면 네이티브가 설치 화면을 연다
  updateState = 'new';
  setBannerText(T().updateAllowInstall);
  toast(T().updateAllowInstall, 4200);
};
async function checkForUpdate(rowEl) {
  const t = T();
  const status = rowEl ? rowEl.querySelector('.upd-status') : null;
  const setStatus = (txt) => { if (status) status.textContent = txt; };
  if (updateState === 'new') { startUpdateInstall(); return; } // 새 버전 표시 상태에선 설치 시작
  if (updateState === 'checking' || updateState === 'downloading') return;
  updateState = 'checking';
  setStatus(t.updateChecking);
  try {
    updateInfo = await fetchLatestRelease();
    if (cmpVersion(updateInfo.latest, APP_VERSION) > 0) {
      updateState = 'new';
      setStatus(`${t.updateNew} v${updateInfo.latest} ⬇`);
      showUpdateBanner();
    } else {
      updateState = 'latest';
      setStatus(`${t.updateLatest} (v${APP_VERSION})`);
      toast(`${t.updateLatest} (v${APP_VERSION})`, 3200);
    }
  } catch (e) {
    updateState = 'fail';
    setStatus(t.updateFail);
    toast(t.updateFail, 3600);
  }
}
// 실행 시 자동체크: 실패/최신이면 아무것도 띄우지 않음
async function autoCheckUpdate() {
  if (updateState !== 'idle') return;
  try {
    const info = await fetchLatestRelease();
    if (cmpVersion(info.latest, APP_VERSION) > 0) {
      updateInfo = info;
      updateState = 'new';
      setMoreUpdateStatus(`${T().updateNew} v${info.latest} ⬇`);
      showUpdateBanner();
    } else {
      updateState = 'latest';
    }
  } catch (e) { /* 조용히 무시 */ }
}

// ═══════════════════ 14-2. 링크 모음 — 원본 CustomLinksPage (사이트 등록·삭제·저장 화면) ═══════════════════
// 원본: SharedPreferences "parkeunbin_custom_links".items = [{"title":"..","url":".."}]
// 포터블: data/config/settings.json 의 customLinks 키로 저장 (같은 JSON 구조)
function loadCustomLinks() {
  const v = store.get('customLinks', null);
  if (Array.isArray(v)) return v.filter(x => x && x.title && x.url);
  try { return JSON.parse(store.get('customLinksJson', '[]')) || []; } catch (e) { return []; }
}
function saveCustomLinks(list) { store.set('customLinks', list); }

function openLinks() {
  const t = T();
  const dlg = document.createElement('div');
  dlg.style.cssText = 'position:fixed;inset:0;background:rgba(58,26,46,.35);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;';
  dlg.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:340px;width:100%;padding:16px 16px 12px;max-height:82%;display:flex;flex-direction:column;box-shadow:0 10px 30px rgba(250,5,135,.25);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:4px;">
        <span class="lk-back" style="color:#fa0587;font-weight:700;font-size:20px;cursor:pointer;line-height:1;">‹</span>
        <div style="font-size:20px;font-weight:800;color:#fa0587;">${t.links}</div>
      </div>
      <div style="font-size:12.5px;color:#9aa0a6;margin:2px 2px 12px;">${T().linkCollectionIntro || '원하는 이름과 URL을 직접 등록해 보세요.'}</div>
      <div class="lk-add" style="display:flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(135deg,#fa0587,#ff7fbf);color:#fff;font-weight:700;font-size:16px;border-radius:14px;padding:12px 0;cursor:pointer;margin-bottom:12px;">＋  ${t.addMyLink.replace('＋  ', '').trim()}</div>
      <div class="lk-list" style="flex:1;min-height:0;overflow-y:auto;"></div>
    </div>`;
  document.body.appendChild(dlg);
  const renderList = () => {
    const listEl = dlg.querySelector('.lk-list');
    const links = loadCustomLinks();
    if (!links.length) {
      listEl.innerHTML = `<div style="text-align:center;color:#c9c2c7;font-size:13px;padding:26px 8px;">${t.noLinks}</div>`;
      return;
    }
    listEl.innerHTML = links.map((l, i) => `
      <div class="lk-item" style="display:flex;align-items:center;gap:8px;padding:11px 10px;border:1.5px solid #ffeaf2;border-radius:12px;margin-bottom:7px;">
        <span class="lk-name" style="flex:1;min-width:0;font-size:14px;font-weight:700;color:#fa0587;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${l.title}</span>
        <span style="color:#9aa0a6;font-size:10.5px;max-width:38%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${l.url.replace(/^https?:\/\//, '')}</span>
        <span class="lk-open" data-i="${i}" style="font-size:16px;cursor:pointer;padding:2px 4px;">↗</span>
        <span class="lk-del" data-i="${i}" style="font-size:15px;color:#e91b7d;cursor:pointer;padding:2px 4px;">×</span>
      </div>`).join('');
    listEl.querySelectorAll('.lk-open').forEach(o => o.addEventListener('click', () => ext(links[+o.dataset.i].url)));
    listEl.querySelectorAll('.lk-del').forEach(d => d.addEventListener('click', () => {
      if (confirm(t.confirmDelete)) {
        const cur = loadCustomLinks(); cur.splice(+d.dataset.i, 1);
        saveCustomLinks(cur); renderList();
      }
    }));
    // 링크 이름 클릭 → 열기
    listEl.querySelectorAll('.lk-name').forEach(n => n.addEventListener('click', () => ext(links[+n.closest('.lk-item').querySelector('.lk-open').dataset.i].url)));
  };
  renderList();
  dlg.querySelector('.lk-back').onclick = () => dlg.remove();
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.remove(); });

  // ＋ 내 링크 추가 → 이름/URL 입력 폼 (원본: OutlinedTextField 2개 + 추가)
  dlg.querySelector('.lk-add').addEventListener('click', () => {
    const form = document.createElement('div');
    form.style.cssText = 'position:fixed;inset:0;background:rgba(58,26,46,.45);z-index:70;display:flex;align-items:center;justify-content:center;padding:20px;';
    form.innerHTML = `
      <div style="background:#fff;border-radius:16px;max-width:300px;width:100%;padding:18px 16px;">
        <div style="font-size:16px;font-weight:800;color:#fa0587;margin-bottom:10px;">${t.addMyLink.replace('＋  ', '').trim()}</div>
        <input id="lkName" placeholder="${t.linkNamePh}" maxlength="30" style="width:100%;border:1.5px solid #ffd6e8;border-radius:12px;padding:10px 12px;font-size:13.5px;outline:none;margin-bottom:8px;">
        <input id="lkUrl" placeholder="${t.linkUrlPh}" maxlength="200" style="width:100%;border:1.5px solid #ffd6e8;border-radius:12px;padding:10px 12px;font-size:13px;outline:none;">
        <div style="display:flex;gap:8px;margin-top:12px;">
          <button id="lkSave" style="flex:1;border:none;border-radius:12px;background:linear-gradient(135deg,#fa0587,#ff7fbf);color:#fff;font-weight:700;font-size:13px;padding:10px 0;cursor:pointer;">${t.save}</button>
          <button id="lkCancel" style="flex:1;border:1.5px solid #ffd6e8;border-radius:12px;background:#fff;color:#7a6b72;font-weight:700;font-size:13px;padding:10px 0;cursor:pointer;">${t.cancel}</button>
        </div>
      </div>`;
    document.body.appendChild(form);
    form.querySelector('#lkCancel').onclick = () => form.remove();
    form.addEventListener('click', (e) => { if (e.target === form) form.remove(); });
    form.querySelector('#lkSave').onclick = () => {
      const name = form.querySelector('#lkName').value.trim();
      let url = form.querySelector('#lkUrl').value.trim();
      if (!name || !url) return toast(t.linkNamePh + '·' + t.linkUrlPh + ' ' + (T().inputRequired || '!'));
      if (!/^https?:\/\//.test(url)) url = 'https://' + url;   // 원본 로직: http(s) 없으면 https:// 접두
      const cur = loadCustomLinks();
      cur.push({ title: name, url });
      saveCustomLinks(cur);          // 저장 → settings.json (영구 저장)
      form.remove(); renderList();
      toast(name + ' ✓');
    };
  });
}

// ═══════════════════ 15. 언어 선택 (원본: 4개국) ═══════════════════
function chooseLanguage() {
  const t = T();
  const dlg = document.createElement('div');
  dlg.style.cssText = 'position:fixed;inset:0;background:rgba(58,26,46,.35);z-index:60;display:flex;align-items:center;justify-content:center;padding:20px;';
  const opt = (code, label) => `<div class="lo" data-l="${code}" style="padding:12px 18px;border-radius:12px;cursor:pointer;font-size:14px;font-weight:700;color:${code === lang ? '#fff' : '#3a3a3a'};background:${code === lang ? 'linear-gradient(135deg,#fa0587,#ff7fbf)' : '#fff'};border:1.5px solid ${code === lang ? 'transparent' : '#ffd6e8'};text-align:center;">${label}</div>`;
  dlg.innerHTML = `<div style="background:#fff5f9;border-radius:16px;max-width:300px;width:100%;padding:18px 16px;display:flex;flex-direction:column;gap:8px;">
    <div style="font-size:14px;font-weight:800;color:#e91b7d;text-align:center;margin-bottom:4px;">${t.language}</div>
    ${opt('ko', '한국어')}
    ${opt('en', 'English')}
    ${opt('zh', '中文')}
    ${opt('ja', '日本語')}
  </div>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return dlg.remove();
    const o = e.target.closest('.lo');
    if (o) {
      lang = o.dataset.l;
      store.set('lang', lang);
      dlg.remove();
      applyLanguage();
    }
  });
}

function applyLanguage() {
  preloadNavStrips();
  document.getElementById('tabbarImg').dataset.strip = '';
  setTabbarStrip(currentTab);
  document.getElementById('wText').textContent =
    WEATHER.temp != null ? `${WEATHER.region || T().defaultRegion} ${WEATHER.temp}°` : T().setRegionPrompt;
  searchInput.placeholder = T().searchPlaceholder;
  // 더보기 페이지 재렌더 (언어 변경 반영) — 팬카페 배너는 APK 원본 에셋 이미지(텍스트 없음)라 재렌더 불필요
  // 더보기 페이지 재렌더 (언어 변경 반영)
  const more = document.getElementById('more');
  more.dataset.rendered = '';
  more.innerHTML = '';
  if (currentTab === 4) renderMorePage();
  toast('Language: ' + lang.toUpperCase(), 1800);
}

// ═══════════════════ 16. 초기화 ═══════════════════
preloadNavStrips();
setTabbarStrip(0);
// 실행할 때마다 업데이트 자동체크 (첫 화면 뜬 뒤 조용히)
if (window.bining && typeof bining.onUpdateProgress === 'function') {
  bining.onUpdateProgress((pct) => window.__biningUpdateProgress(pct));
}
setTimeout(autoCheckUpdate, 1500);
updateWeatherUI();
fetchWeather().then(() => showWeatherPopupOnce());
// 10분마다 날씨 갱신 (원본 주기적 새로고침)
setInterval(fetchWeather, 10 * 60 * 1000);
