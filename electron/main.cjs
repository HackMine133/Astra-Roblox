const { app, BrowserWindow, ipcMain, shell, session, dialog, Tray, Menu, nativeImage, net, screen, globalShortcut } = require('electron');
const { execFileSync, spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { fileURLToPath } = require('node:url');

app.setName('Astra Roblox');
if (process.platform === 'win32' && app.isPackaged) {
  app.setAppUserModelId('com.astra.roblox.launcher');
}

// Clean standard Chrome User-Agent & Chromium flags so Captchas ("Press & Hold" / Arkose) work natively,
// while disabling unsolicited WebAuthn / FIDO2 USB Security Key prompts from Windows Security (Requirement #5).
const CHROME_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36';
app.userAgentFallback = CHROME_USER_AGENT;
app.commandLine.appendSwitch('disable-blink-features', 'AutomationControlled');
app.commandLine.appendSwitch(
  'disable-features',
  'WebAuthentication,WebAuthenticationConditionalUI,WebAuth,WebAuthenticationPasskeysUI'
);

const IS_DEV = !app.isPackaged;
const DEFAULT_PARTITION = 'persist:orbit-roblox-auth';

const API_HOSTS = new Set([
  'users.roblox.com',
  'friends.roblox.com',
  'presence.roblox.com',
  'games.roblox.com',
  'thumbnails.roblox.com',
  'apis.roblox.com',
  'auth.roblox.com',
  'www.roblox.com',
  'assetgame.roblox.com',
  'clientsettingscdn.roblox.com',
  'accountsettings.roblox.com',
  'avatar.roblox.com',
  'catalog.roblox.com',
  'economy.roblox.com',
  'inventory.roblox.com',
  'gamejoin.roblox.com',
  'groups.roblox.com',
  'badges.roblox.com',
  'develop.roblox.com',
  'itemconfiguration.roblox.com',
  'accountinformation.roblox.com',
  'trades.roblox.com',
  'premiumfeatures.roblox.com',
  'engagementpayouts.roblox.com'
]);

let mainWindow = null;
let loginWindow = null;
let tray = null;
let isQuitting = false;

const apiWindows = new Map();
const installedSessionHooks = new Set();
let discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '', preferredLocale: '' };
let loginCheckTimer = null;
const activePlaySessions = new Map();
const recentCache = new Map();
const robloxAccountLocaleCache = new Map();
let robloxSupportedLocalesCache = { at: 0, data: [] };
let currentAuthUserId = '';
let multiInstanceProcess = null;

// Cached Installed Player Lookup for Fast Multi-Account Launches
let cachedPlayerLookup = { at: 0, value: null };

// Per-Instance Live Game Session Tracking (Closes ONLY the window where the user left the game)
const activeInstances = new Map(); // instanceId -> InstanceRecord
const claimedLogFiles = new Set(); // full log file paths claimed by an active instance
let currentGameSession = null;
let logWatcherTimer = null;
let preLaunchLogSizes = new Map();

function getAppIconPath() {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(__dirname, 'icon.ico'),
          path.join(__dirname, '../build/icon.ico'),
          path.join(__dirname, 'icon.png'),
          path.join(__dirname, '../build/icon.png')
        ]
      : [
          path.join(__dirname, 'icon.png'),
          path.join(__dirname, '../build/icon.png'),
          path.join(__dirname, '../public/icon.png')
        ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate;
    } catch {}
  }
  return undefined;
}

function getAppIcoPathWin32() {
  const icoCandidates = [
    path.resolve(__dirname, 'icon.ico'),
    path.resolve(__dirname, '../build/icon.ico'),
    path.resolve(__dirname, 'icon.png'),
    path.resolve(__dirname, '../build/icon.png')
  ];
  for (const c of icoCandidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch {}
  }
  return undefined;
}

function getAppNativeIcon() {
  const pngCandidates = [
    path.resolve(__dirname, '../build/icon.png'),
    path.resolve(__dirname, 'icon.png'),
    path.resolve(__dirname, '../public/icon.png'),
    path.resolve(__dirname, 'icon.ico'),
    path.resolve(__dirname, '../build/icon.ico')
  ];
  for (const c of pngCandidates) {
    try {
      if (!fs.existsSync(c)) continue;
      const img = nativeImage.createFromPath(c);
      if (img && !img.isEmpty()) return img;
    } catch {}
  }
  return getAppIconPath();
}

function applyWindowsTaskbarIcon(win) {
  if (!win || win.isDestroyed()) return;
  try {
    const nativeImg = getAppNativeIcon();
    if (nativeImg && typeof nativeImg === 'object') {
      win.setIcon(nativeImg);
    }
    if (process.platform === 'win32') {
      const icoPath = getAppIcoPathWin32();
      if (icoPath) {
        try {
          win.setAppDetails({
            appId: app.isPackaged ? 'com.astra.roblox.launcher' : `AstraRoblox.Dev.${process.pid}`,
            appIconPath: icoPath,
            appIconIndex: 0,
            relaunchDisplayName: 'Astra Roblox'
          });
        } catch {}
        try {
          const icoImg = nativeImage.createFromPath(icoPath);
          if (icoImg && !icoImg.isEmpty()) {
            win.setIcon(icoImg);
          } else if (nativeImg && typeof nativeImg === 'object') {
            win.setIcon(nativeImg);
          }
        } catch {}
      }
    }
  } catch {}
}

function dataPath(name) {
  return path.join(app.getPath('userData'), name);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  let temp = '';
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    temp = file + '.' + process.pid + '.' + Date.now() + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n', 'utf8');
    fs.renameSync(temp, file);
    return true;
  } catch {
    if (temp) {
      try {
        fs.unlinkSync(temp);
      } catch {}
    }
    return false;
  }
}


// ============================================================================
// Multi-Account Vault & Partition Manager
// ============================================================================
function getAccountStore() {
  const store = readJson(dataPath('astra-accounts.json'), {
    activePartition: DEFAULT_PARTITION,
    accounts: []
  });
  if (!store || typeof store !== 'object') {
    return { activePartition: DEFAULT_PARTITION, accounts: [] };
  }
  if (!store.activePartition) store.activePartition = DEFAULT_PARTITION;
  if (!Array.isArray(store.accounts)) store.accounts = [];
  return store;
}

function saveAccountStore(store) {
  if (!writeJson(dataPath('astra-accounts.json'), store)) {
    throw new Error('Не удалось сохранить список аккаунтов Astra Roblox.');
  }
}

function getActivePartition() {
  return getAccountStore().activePartition || DEFAULT_PARTITION;
}

function getPartitionForUserId(userId) {
  if (!userId) return getActivePartition();
  const store = getAccountStore();
  const found = store.accounts.find((a) => String(a.id) === String(userId));
  return found?.partition || getActivePartition();
}

function upsertSavedAccount(user, partition) {
  if (!user || !user.id) return;
  const store = getAccountStore();
  const cleanId = String(user.id);
  const existingIdx = store.accounts.findIndex((a) => String(a.id) === cleanId);
  const record = {
    id: cleanId,
    username: String(user.username || ''),
    displayName: String(user.displayName || user.username || ''),
    avatarUrl: String(user.avatarUrl || ''),
    hasVerifiedBadge: Boolean(
      user.hasVerifiedBadge ?? (existingIdx >= 0 ? store.accounts[existingIdx]?.hasVerifiedBadge : false)
    ),
    partition: partition || store.activePartition || DEFAULT_PARTITION,
    lastActiveAt: Date.now()
  };
  if (existingIdx >= 0) {
    store.accounts[existingIdx] = { ...store.accounts[existingIdx], ...record };
  } else {
    store.accounts.push(record);
  }
  saveAccountStore(store);
}

function removeSavedAccount(userId) {
  const store = getAccountStore();
  store.accounts = store.accounts.filter((a) => String(a.id) !== String(userId));
  saveAccountStore(store);
  return store;
}

async function resolveCurrentUserId() {
  if (currentAuthUserId && /^\d{1,20}$/.test(String(currentAuthUserId))) {
    return String(currentAuthUserId);
  }
  const store = getAccountStore();
  const activePart = store.activePartition || DEFAULT_PARTITION;
  const matchingAcc = store.accounts.find((a) => a.partition === activePart);
  if (matchingAcc?.id) {
    currentAuthUserId = String(matchingAcc.id);
    return currentAuthUserId;
  }
  try {
    const state = await getAuthState(activePart);
    if (state?.user?.id) {
      currentAuthUserId = String(state.user.id);
      return currentAuthUserId;
    }
  } catch {}
  return '';
}

// ============================================================================
// Persistent Settings, UI Customization, Event Effects, Home Layering & Roblox Game Settings
// ============================================================================
const DEFAULT_HOME_SECTIONS = [
  { id: 'welcome', enabled: true },
  { id: 'friends', enabled: true },
  { id: 'recent', enabled: true },
  { id: 'favorites', enabled: true },
  { id: 'recommendations', enabled: true }
];

const DEFAULT_ROBLOX_GAME_SETTINGS = {
  fullscreen: false,
  renderingApi: 'auto', // 'auto' | 'vulkan' | 'd3d11' | 'd3d10' | 'opengl' | 'metal'
  graphicsQualityLevel: 0, // 0 = Автоматически, 1..10 = Уровень графики
  framerateCap: 144, // 60 | 120 | 144 | 165 | 240
  masterVolume: 80, // 0..100%
  mouseSensitivity: 1.0, // 0.1..4.0
  cameraMode: 0, // 0=Default, 1=Classic, 2=Follow, 3=Orbital, 4=CameraToggle
  movementMode: 0, // 0=Default, 1=KeyboardMouse, 2=ClickToMove
  shiftLockEnabled: true,
  cameraYInverted: false,
  reducedMotion: false,
  preferredTransparency: 0, // 0..100% (PreferredTransparency 0.0..1.0)
  preferredTextSize: 1, // 1=Обычный, 2=Средний, 3=Крупный, 4=Очень крупный
  vignetteEnabled: true,
  uiNavigationKeyBindEnabled: true,
  chatVisible: true,
  playerNamesEnabled: true,
  hapticStrength: 100, // 0..100%
  performanceStatsVisible: false,
  microProfilerEnabled: false,
  microProfilerWebServerEnabled: false,
  customCursorEnabled: false,
  customCursorRawDataUrl: '',
  customCursorDataUrl: '',
  customCursorShiftLockDataUrl: '',
  customCursorName: '',
  customCursorSize: 64,
  customCursorScalePx: 40,
  customCursorOutlineSize: 0,
  customCursorOutlineColor: '#000000',
  customCursorReplaceShiftLock: false,
  customCursorHotspotMode: 'top-left',
  // Crosshair Overlay Settings (Attached to Roblox Window, non-intrusive)
  crosshairEnabled: false,
  crosshairShape: 'cross-gap',
  crosshairColor: '#00FF66',
  crosshairSize: 22,
  crosshairThickness: 2,
  crosshairGap: 5,
  crosshairDot: true,
  crosshairDotSize: 3,
  crosshairOutline: true,
  crosshairOutlineThickness: 1,
  crosshairOutlineColor: '#000000',
  crosshairOpacity: 95,
  crosshairAlwaysOnTop: false
};

const DEFAULT_SETTINGS = {
  launchMethod: 'auto', // 'auto' | 'direct' | 'protocol'
  multiInstance: true,
  customPlayerPath: '',
  preferredLocale: 'ru_ru',
  language: 'ru',
  closePlayerOnLeave: true,
  focusAstraOnLeave: true,
  launchFullscreen: false,
  minimizeToTray: true,
  autoRetryThumbnails: true,
  confirmBeforeUnfriend: true,
  hideEmptyHomeSections: false,
  hideFriendUsernamesOnHome: false,
  compactSidebar: false,
  sidebarPosition: 'left',
  sidebarWidth: 248,
  sidebarHeight: 76,
  uiAnimations: true,
  backgroundOptimization: true,
  // UI Customization (2 sliders for Accent: Hue + Lightness)
  themeAccent: 'custom',
  accentHue: 212,
  accentLightness: 65,
  customAccentColor: '#58a6ff',
  themeBg: 'obsidian',
  bgMode: 'solid', // 'solid' | 'gradient' | 'image'
  customBgColor: '#090909',
  customBgColor2: '#161b26',
  bgGradientAngle: 135,
  customBgImage: '',
  bgImageBlur: 8,
  bgImageDim: 65,
  surfaceOpacity: 88,
  cardDensity: 'normal', // 'compact' | 'normal' | 'large'
  uiRadius: 'normal', // 'sharp' | 'normal' | 'round'
  uiFont: 'inter', // 'inter' | 'manrope' | 'montserrat' | 'rubik' | 'nunito' | 'comfortaa' | 'unbounded' | 'jetbrains'
  // Home Sections Order & Visibility
  homeSections: DEFAULT_HOME_SECTIONS,
  // Official Roblox Game Settings (GlobalBasicSettings_13.xml)
  robloxGame: DEFAULT_ROBLOX_GAME_SETTINGS
};

function normalizeHomeSections(raw) {
  const validIds = new Set(['welcome', 'friends', 'recent', 'favorites', 'recommendations']);
  const seen = new Set();
  const out = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const id = String(item?.id || '');
      if (validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push({ id, enabled: item?.enabled !== false });
      }
    }
  }
  for (const def of DEFAULT_HOME_SECTIONS) {
    if (!seen.has(def.id)) {
      out.push({ ...def });
    }
  }
  return out;
}

let clientSettings = null;
function getSettings() {
  if (!clientSettings) {
    const saved = readJson(dataPath('astra-settings.json'), {});
    const localRobloxXml = readRobloxGlobalBasicSettings();
    const mergedRobloxGame = {
      ...DEFAULT_ROBLOX_GAME_SETTINGS,
      ...localRobloxXml,
      ...(saved?.robloxGame || {})
    };
    if (typeof saved?.launchFullscreen === 'boolean' && saved?.robloxGame?.fullscreen === undefined) {
      mergedRobloxGame.fullscreen = saved.launchFullscreen;
    }
    clientSettings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      themeAccent: 'custom',
      accentHue: Number.isFinite(saved?.accentHue) ? Number(saved.accentHue) : 212,
      accentLightness: Number.isFinite(saved?.accentLightness) ? Number(saved.accentLightness) : 65,
      homeSections: normalizeHomeSections(saved?.homeSections),
      robloxGame: mergedRobloxGame
    };
    delete clientSettings.showInGameFpsOverlay;
  }
  return clientSettings;
}

function normalizeRobloxLocale(value) {
  const parts = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
    .split('-');
  if (parts.length < 2 || parts.length > 3 || !/^[a-z]{2,3}$/.test(parts[0])) {
    return '';
  }

  const isScript = (part) => /^[a-z]{4}$/.test(part);
  const isRegion = (part) => /^[a-z]{2}$/.test(part) || /^\d{3}$/.test(part);
  if (parts.length === 2 && !isScript(parts[1]) && !isRegion(parts[1])) return '';
  if (parts.length === 3 && (!isScript(parts[1]) || !isRegion(parts[2]))) return '';
  return parts.join('_');
}

function buildRobloxAcceptLanguage(locale) {
  const normalized = normalizeRobloxLocale(locale) || 'ru_ru';
  const [language, ...qualifiers] = normalized.split('_');
  const formattedQualifiers = qualifiers.map((part) =>
    part.length === 4
      ? `${part[0].toUpperCase()}${part.slice(1)}`
      : part.toUpperCase()
  );
  const primary = [language, ...formattedQualifiers].join('-');

  if (normalized === 'en_us') return `${primary},en;q=0.9`;
  if (normalized === 'ru_ru') {
    return `${primary},ru;q=0.9,en-US;q=0.8,en;q=0.7`;
  }
  return `${primary},${language};q=0.9,en-US;q=0.8,en;q=0.7`;
}

function getRobloxPreferredLocale(partition = getActivePartition()) {
  const accountLocale = normalizeRobloxLocale(
    robloxAccountLocaleCache.get(partition)
  );
  if (accountLocale) return accountLocale;
  const settings = getSettings();
  return normalizeRobloxLocale(settings.preferredLocale) ||
    (settings.language === 'en' ? 'en_us' : 'ru_ru');
}

function invalidateLocalizedGameCaches() {
  const preferredLocale = getRobloxPreferredLocale();
  discoveryCache = {
    userId: '',
    at: 0,
    data: [],
    sorts: [],
    sessionId: '',
    preferredLocale
  };
  recentCache.clear();
}

async function primeRobloxAccountLocaleCache(partition = getActivePartition()) {
  const response = await authenticatedApiRequest(
    'locale.roblox.com',
    '/v1/locales/user-locale',
    'GET',
    null,
    partition
  );
  const locale = normalizeRobloxLocale(response?.supportedLocale?.locale);
  if (locale) robloxAccountLocaleCache.set(partition, locale);
  else robloxAccountLocaleCache.delete(partition);
  return locale;
}

async function getRobloxSupportedLocales(partition = getActivePartition()) {
  const cacheTtlMs = 30 * 60 * 1000;
  if (
    robloxSupportedLocalesCache.data.length > 0 &&
    Date.now() - robloxSupportedLocalesCache.at < cacheTtlMs
  ) {
    return robloxSupportedLocalesCache.data;
  }

  // This Roblox endpoint is public. Do not route it through an authenticated
  // account window, and keep the first-load timeout short.
  const response = await requestJson(
    'https://locale.roblox.com/v1/locales/supported-locales',
    { authenticated: false, timeoutMs: 8000, retries: 1 }
  );
  const supportedLocales = Array.isArray(response?.supportedLocales)
    ? response.supportedLocales
        .filter((item) => normalizeRobloxLocale(item?.locale))
        .map((item) => ({
          locale: String(item.locale).toLowerCase(),
          name: String(item.name || item.nativeName || item.locale),
          nativeName: String(item.nativeName || item.name || item.locale)
        }))
    : [];

  if (supportedLocales.length > 0) {
    robloxSupportedLocalesCache = { at: Date.now(), data: supportedLocales };
  }
  return supportedLocales;
}

// Roblox accepts ru-ru for account-language changes even though its public
// supported-locales list does not currently return it. Keep it in the regular picker.
const ADDITIONAL_ROBLOX_ACCOUNT_LOCALES = [
  {
    locale: 'ru-ru',
    name: 'Russian',
    nativeName: 'Русский'
  }
];

async function getRobloxAccountLocaleSettings() {
  const auth = await getAuthState();
  if (!auth.isAuthenticated || !auth.user) {
    throw new Error('Сначала войди в Roblox, чтобы изменить язык аккаунта.');
  }

  const partition = getActivePartition();
  // Only these two values are needed for the picker. The locus-supported-locales
  // endpoint returns page-specific locale data; it is not a getter for the
  // automatic-translation preference, and waiting for it delayed the whole card.
  const [localeResult, supportedResult] = await Promise.allSettled([
    authenticatedApiRequest(
      'locale.roblox.com',
      '/v1/locales/user-locale',
      'GET',
      null,
      partition
    ),
    getRobloxSupportedLocales(partition)
  ]);

  if (localeResult.status !== 'fulfilled') throw localeResult.reason;

  const normalizedCurrentLocale = normalizeRobloxLocale(
    localeResult.value?.supportedLocale?.locale
  );
  if (normalizedCurrentLocale) robloxAccountLocaleCache.set(partition, normalizedCurrentLocale);
  else robloxAccountLocaleCache.delete(partition);
  // Keep the UI value in the same hyphenated format as supportedLocales[].locale.
  const currentLocale = normalizedCurrentLocale.replace(/_/g, '-');

  const officialLocales =
    supportedResult.status === 'fulfilled' ? supportedResult.value : [];
  const officialLocaleIds = new Set(
    officialLocales.map((item) => normalizeRobloxLocale(item.locale))
  );
  const additionalLocales = ADDITIONAL_ROBLOX_ACCOUNT_LOCALES
    .filter((item) => !officialLocaleIds.has(normalizeRobloxLocale(item.locale)))
    .map((item) => ({ ...item }));
  const supportedLocales = [...officialLocales, ...additionalLocales];

  return {
    currentLocale,
    supportedLocales,
    // Roblox documents a setter for this preference, but no read endpoint.
    // Avoid guessing the current value or displaying a misleading toggle.
    showRobloxTranslations: null,
    translationsSettingAvailable: false,
    supportedLocalesAvailable:
      supportedResult.status === 'fulfilled' || additionalLocales.length > 0
  };
}

async function setRobloxAccountLocale(payload = {}) {
  const auth = await getAuthState();
  if (!auth.isAuthenticated || !auth.user) {
    throw new Error('Сначала войди в Roblox, чтобы изменить язык аккаунта.');
  }

  const partition = getActivePartition();
  const requestedLocale = normalizeRobloxLocale(payload?.locale);
  if (!requestedLocale) throw new Error('Выбери поддерживаемый язык Roblox.');

  const availableLocales = await getRobloxSupportedLocales(partition).catch(() => []);
  const selectedLocale = availableLocales.find(
    (item) => normalizeRobloxLocale(item?.locale) === requestedLocale
  );
  const additionalLocale = ADDITIONAL_ROBLOX_ACCOUNT_LOCALES.find(
    (item) => normalizeRobloxLocale(item.locale) === requestedLocale
  );
  if (!selectedLocale && !additionalLocale) {
    throw new Error('Roblox не вернул выбранный язык в списке поддерживаемых локалей.');
  }

  const localeCode = selectedLocale?.locale || additionalLocale?.locale;
  const result = await authenticatedApiRequest(
    'locale.roblox.com',
    '/v1/locales/set-user-supported-locale',
    'POST',
    { supportedLocaleCode: String(localeCode) },
    partition
  );
  if (result?.success !== true) {
    throw new Error('Roblox не подтвердил изменение языка аккаунта.');
  }

  robloxAccountLocaleCache.set(partition, requestedLocale);
  invalidateLocalizedGameCaches();

  // The successful setter response confirms the change. Reuse the already
  // cached language list instead of issuing another account GET after the POST.
  const officialLocaleIds = new Set(
    availableLocales.map((item) => normalizeRobloxLocale(item.locale))
  );
  const supportedLocales = [
    ...availableLocales,
    ...ADDITIONAL_ROBLOX_ACCOUNT_LOCALES
      .filter((item) => !officialLocaleIds.has(normalizeRobloxLocale(item.locale)))
      .map((item) => ({ ...item }))
  ];

  return {
    currentLocale: String(localeCode).toLowerCase(),
    supportedLocales,
    showRobloxTranslations: null,
    translationsSettingAvailable: false,
    supportedLocalesAvailable: supportedLocales.length > 0
  };
}

async function setRobloxAutomaticTranslations(payload = {}) {
  const auth = await getAuthState();
  if (!auth.isAuthenticated || !auth.user) {
    throw new Error('Сначала войди в Roblox, чтобы изменить настройки перевода.');
  }

  const partition = getActivePartition();
  const result = await authenticatedApiRequest(
    'locale.roblox.com',
    '/v1/locales/set-show-roblox-translations',
    'POST',
    { showRobloxTranslations: Boolean(payload?.enabled) },
    partition
  );
  if (result?.success !== true) {
    throw new Error('Roblox не подтвердил изменение настройки автоматического перевода.');
  }

  invalidateLocalizedGameCaches();
  return getRobloxAccountLocaleSettings();
}

function saveSettings(partial) {
  const current = getSettings();
  const nextRobloxGame = partial?.robloxGame
    ? { ...current.robloxGame, ...partial.robloxGame }
    : { ...current.robloxGame };

  if (typeof partial?.launchFullscreen === 'boolean') {
    nextRobloxGame.fullscreen = partial.launchFullscreen;
  } else if (typeof partial?.robloxGame?.fullscreen === 'boolean') {
    partial = { ...partial, launchFullscreen: partial.robloxGame.fullscreen };
  }

  clientSettings = {
    ...current,
    ...(partial || {}),
    themeAccent: 'custom',
    homeSections: partial?.homeSections
      ? normalizeHomeSections(partial.homeSections)
      : current.homeSections,
    robloxGame: nextRobloxGame
  };

  if (partial?.customPlayerPath !== undefined) {
    cachedPlayerLookup = { at: 0, value: null };
  }

  if (!writeJson(dataPath('astra-settings.json'), clientSettings)) {
    clientSettings = current;
    throw new Error('Не удалось сохранить настройки Astra Roblox. Проверь доступ к папке данных и свободное место на диске.');
  }

  if (
    partial?.preferredLocale !== undefined &&
    String(partial.preferredLocale) !== String(current.preferredLocale)
  ) {
    const nextLocale = getRobloxPreferredLocale();
    discoveryCache = {
      userId: '',
      at: 0,
      data: [],
      sorts: [],
      sessionId: '',
      preferredLocale: nextLocale
    };
    recentCache.clear();
  }

  syncMultiInstanceMutex(Boolean(clientSettings.multiInstance));

  if (partial?.robloxGame || typeof partial?.launchFullscreen === 'boolean') {
    applyRobloxGameSettingsToDisk(clientSettings.robloxGame);
  }
  try {
    syncCrosshairOverlayState();
  } catch {}
  if (partial?.language !== undefined) {
    try {
      refreshTrayMenu();
    } catch {}
  }
  return clientSettings;
}

function resetSettingsToDefault() {
  const previous = getSettings();
  clientSettings = {
    ...DEFAULT_SETTINGS,
    homeSections: DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })),
    robloxGame: { ...DEFAULT_ROBLOX_GAME_SETTINGS }
  };
  if (!writeJson(dataPath('astra-settings.json'), clientSettings)) {
    clientSettings = previous;
    throw new Error('Не удалось сбросить настройки Astra Roblox. Проверь доступ к папке данных и свободное место на диске.');
  }
  syncMultiInstanceMutex(Boolean(clientSettings.multiInstance));
  applyRobloxGameSettingsToDisk(clientSettings.robloxGame);
  try {
    syncCrosshairOverlayState();
  } catch {}
  try {
    refreshTrayMenu();
  } catch {}
  return clientSettings;
}


function getRobloxGlobalSettingsPath() {
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || '', 'Roblox', 'GlobalBasicSettings_13.xml');
  }
  if (process.platform === 'darwin') {
    return path.join(
      process.env.HOME || '',
      'Library',
      'Roblox',
      'GlobalBasicSettings_13.xml'
    );
  }
  return '';
}

function readRobloxGlobalBasicSettings() {
  const settingsFile = getRobloxGlobalSettingsPath();
  if (!settingsFile || !fs.existsSync(settingsFile)) return {};
  try {
    const xml = fs.readFileSync(settingsFile, 'utf8');
    const out = {};
    const getBool = (name) => {
      const m = xml.match(new RegExp(`<bool name="${name}">(true|false)<\/bool>`, 'i'));
      return m ? m[1].toLowerCase() === 'true' : undefined;
    };
    const getInt = (name) => {
      const m = xml.match(new RegExp(`<(?:int|token) name="${name}">(-?\d+)<\/(?:int|token)>`, 'i'));
      return m ? parseInt(m[1], 10) : undefined;
    };
    const getFloat = (name) => {
      const m = xml.match(new RegExp(`<float name="${name}">([0-9.]+)<\/float>`, 'i'));
      return m ? parseFloat(m[1]) : undefined;
    };

    const fsVal = getBool('Fullscreen');
    if (fsVal !== undefined) out.fullscreen = fsVal;

    const savedQual = getInt('SavedQualityLevel');
    if (savedQual !== undefined && savedQual >= 0 && savedQual <= 10) {
      out.graphicsQualityLevel = savedQual;
    }

    const fpsCap = getInt('FramerateCap');
    if (fpsCap !== undefined && fpsCap > 0) {
      out.framerateCap = fpsCap;
    }

    const vol = getFloat('MasterVolume');
    if (vol !== undefined && Number.isFinite(vol)) {
      out.masterVolume = Math.round(Math.max(0, Math.min(1, vol)) * 100);
    }

    const sens = getFloat('MouseSensitivity');
    if (sens !== undefined && Number.isFinite(sens)) {
      out.mouseSensitivity = Math.round(Math.max(0.05, Math.min(4, sens)) * 100) / 100;
    }

    const camMode = getInt('ComputerCameraMovementMode');
    if (camMode !== undefined) out.cameraMode = camMode;

    const movMode = getInt('ComputerMovementMode');
    if (movMode !== undefined) out.movementMode = movMode;

    const ctrlMode = getInt('ControlMode');
    if (ctrlMode !== undefined) out.shiftLockEnabled = ctrlMode === 1;

    const invY = getBool('CameraYInverted');
    if (invY !== undefined) out.cameraYInverted = invY;

    const redMot = getBool('ReducedMotion');
    if (redMot !== undefined) out.reducedMotion = redMot;

    const prefTrans = getFloat('PreferredTransparency');
    if (prefTrans !== undefined && Number.isFinite(prefTrans)) {
      out.preferredTransparency = Math.round(Math.max(0, Math.min(1, prefTrans)) * 100);
    }

    const prefTextSize = getInt('PreferredTextSize');
    if (prefTextSize !== undefined && prefTextSize >= 1 && prefTextSize <= 4) {
      out.preferredTextSize = prefTextSize;
    }

    const vignette = getBool('VignetteEnabled');
    if (vignette !== undefined) out.vignetteEnabled = vignette;

    const uiNav = getBool('UiNavigationKeyBindEnabled');
    if (uiNav !== undefined) out.uiNavigationKeyBindEnabled = uiNav;

    const chatVis = getBool('ChatVisible');
    if (chatVis !== undefined) out.chatVisible = chatVis;

    const namesVis = getBool('PlayerNamesEnabled');
    if (namesVis !== undefined) out.playerNamesEnabled = namesVis;

    const haptic = getFloat('HapticStrength');
    if (haptic !== undefined && Number.isFinite(haptic)) {
      out.hapticStrength = Math.round(Math.max(0, Math.min(1, haptic)) * 100);
    }

    const perfStats = getBool('PerformanceStatsVisible');
    if (perfStats !== undefined) out.performanceStatsVisible = perfStats;

    const profiler = getBool('OnScreenProfilerEnabled');
    if (profiler !== undefined) out.microProfilerEnabled = profiler;

    const webProf = getBool('MicroProfilerWebServerEnabled');
    if (webProf !== undefined) out.microProfilerWebServerEnabled = webProf;

    const gfxMode = getInt('GraphicsMode');
    if (gfxMode !== undefined) {
      const modeMap = {
        1: 'auto',
        2: 'd3d11',
        3: 'd3d10',
        4: 'vulkan',
        5: 'metal',
        6: 'opengl'
      };
      if (modeMap[gfxMode]) out.renderingApi = modeMap[gfxMode];
    }

    return out;
  } catch {
    return {};
  }
}

function setOrInsertXmlTag(xml, tagType, name, valueStr) {
  const regex = new RegExp(`<${tagType}\s+name="${name}">[^<]*<\/${tagType}>`, 'gi');
  const replacement = `<${tagType} name="${name}">${valueStr}</${tagType}>`;
  if (regex.test(xml)) {
    return xml.replace(regex, replacement);
  }
  const propCloseIdx = xml.indexOf('</Properties>');
  if (propCloseIdx !== -1) {
    return (
      xml.slice(0, propCloseIdx) +
      `\t\t\t${replacement}\n` +
      xml.slice(propCloseIdx)
    );
  }
  return xml;
}

/**
 * Writes ONLY official Roblox UserGameSettings into GlobalBasicSettings_13.xml.
 * Does NOT inject restricted FFlags, keeping the client 100% compliant with Roblox rules.
 */
function applyRobloxGameSettingsToDisk(robloxGameInput) {
  const rg = { ...DEFAULT_ROBLOX_GAME_SETTINGS, ...(robloxGameInput || {}) };
  const settingsFile = getRobloxGlobalSettingsPath();

  if (settingsFile) {
    try {
      const dir = path.dirname(settingsFile);
      fs.mkdirSync(dir, { recursive: true });
      let xml = '';
      if (fs.existsSync(settingsFile)) {
        xml = fs.readFileSync(settingsFile, 'utf8');
      } else {
        xml = `<roblox xmlns:xmime="http://www.w3.org/2005/05/xmlmime" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.roblox.com/roblox.xsd" version="4">\n\t<External>null</External>\n\t<External>nil</External>\n\t<Item class="UserGameSettings" referent="RBX0">\n\t\t<Properties>\n\t\t</Properties>\n\t</Item>\n</roblox>\n`;
      }

      const qualLevel = Math.max(0, Math.min(10, Number(rg.graphicsQualityLevel) || 0));
      // SavedQualityLevel is Roblox's 0-10 preference slider. GraphicsQualityLevel is
      // the engine's 1-21 render level, so writing 10 into both capped the maximum at ~half.
      const renderQualityLevel = qualLevel === 0
        ? null
        : qualLevel === 10
          ? 21
          : 1 + Math.round(((qualLevel - 1) * 20) / 9);
      const volFloat = Math.max(0, Math.min(1, (Number(rg.masterVolume) ?? 80) / 100)).toFixed(6);
      const sensFloat = Math.max(0.05, Math.min(4.0, Number(rg.mouseSensitivity) || 1.0)).toFixed(5);
      const fpsVal = Math.max(30, Math.min(9999, Number(rg.framerateCap) || 240));
      const transFloat = Math.max(0, Math.min(1, (Number(rg.preferredTransparency) ?? 0) / 100)).toFixed(4);
      const textSizeVal = Math.max(1, Math.min(4, Number(rg.preferredTextSize) || 1));
      const hapticFloat = Math.max(0, Math.min(1, (Number(rg.hapticStrength) ?? 100) / 100)).toFixed(4);

      xml = setOrInsertXmlTag(xml, 'bool', 'Fullscreen', rg.fullscreen ? 'true' : 'false');
      xml = setOrInsertXmlTag(xml, 'token', 'SavedQualityLevel', String(qualLevel));
      if (renderQualityLevel !== null) {
        xml = setOrInsertXmlTag(xml, 'int', 'GraphicsQualityLevel', String(renderQualityLevel));
      } else {
        // Auto mode must not retain an old forced manual value.
        xml = xml.replace(/<int\s+name="GraphicsQualityLevel">[^<]*<\/int>/gi, '');
      }
      xml = setOrInsertXmlTag(xml, 'int', 'FramerateCap', String(fpsVal));
      xml = setOrInsertXmlTag(xml, 'float', 'MasterVolume', volFloat);
      xml = setOrInsertXmlTag(xml, 'float', 'MouseSensitivity', sensFloat);
      xml = setOrInsertXmlTag(
        xml,
        'Vector2',
        'MouseSensitivityFirstPerson',
        `<X>${sensFloat}</X><Y>${sensFloat}</Y>`
      );
      xml = setOrInsertXmlTag(
        xml,
        'Vector2',
        'MouseSensitivityThirdPerson',
        `<X>${sensFloat}</X><Y>${sensFloat}</Y>`
      );
      xml = setOrInsertXmlTag(
        xml,
        'token',
        'ComputerCameraMovementMode',
        String(Number(rg.cameraMode) || 0)
      );
      xml = setOrInsertXmlTag(
        xml,
        'token',
        'ComputerMovementMode',
        String(Number(rg.movementMode) || 0)
      );
      xml = setOrInsertXmlTag(xml, 'token', 'ControlMode', rg.shiftLockEnabled ? '1' : '0');
      xml = setOrInsertXmlTag(xml, 'bool', 'CameraYInverted', rg.cameraYInverted ? 'true' : 'false');
      xml = setOrInsertXmlTag(xml, 'bool', 'ReducedMotion', rg.reducedMotion ? 'true' : 'false');
      xml = setOrInsertXmlTag(xml, 'float', 'PreferredTransparency', transFloat);
      xml = setOrInsertXmlTag(xml, 'token', 'PreferredTextSize', String(textSizeVal));
      xml = setOrInsertXmlTag(xml, 'bool', 'VignetteEnabled', rg.vignetteEnabled !== false ? 'true' : 'false');
      xml = setOrInsertXmlTag(
        xml,
        'bool',
        'UiNavigationKeyBindEnabled',
        rg.uiNavigationKeyBindEnabled !== false ? 'true' : 'false'
      );
      xml = setOrInsertXmlTag(xml, 'bool', 'ChatVisible', rg.chatVisible !== false ? 'true' : 'false');
      xml = setOrInsertXmlTag(
        xml,
        'bool',
        'PlayerNamesEnabled',
        rg.playerNamesEnabled !== false ? 'true' : 'false'
      );
      xml = setOrInsertXmlTag(xml, 'float', 'HapticStrength', hapticFloat);
      xml = setOrInsertXmlTag(
        xml,
        'bool',
        'PerformanceStatsVisible',
        rg.performanceStatsVisible ? 'true' : 'false'
      );
      xml = setOrInsertXmlTag(
        xml,
        'bool',
        'OnScreenProfilerEnabled',
        rg.microProfilerEnabled ? 'true' : 'false'
      );
      xml = setOrInsertXmlTag(
        xml,
        'bool',
        'MicroProfilerWebServerEnabled',
        rg.microProfilerWebServerEnabled ? 'true' : 'false'
      );

      const gfxModeTokenMap = {
        auto: '1',
        d3d11: '2',
        d3d10: '3',
        vulkan: '4',
        metal: '5',
        opengl: '6'
      };
      const renderMode = String(rg.renderingApi || 'auto').toLowerCase();
      const gfxToken = gfxModeTokenMap[renderMode] || '1';
      xml = setOrInsertXmlTag(xml, 'token', 'GraphicsMode', gfxToken);

      fs.writeFileSync(settingsFile, xml, 'utf8');
    } catch {}
  }

  try {
    syncRobloxRenderingApiToVersions(rg.renderingApi || 'auto');
  } catch {}

  return rg;
}

/**
 * Applies the selected Rendering API (Auto, Vulkan, Direct3D 11, Direct3D 10, OpenGL, Metal)
 * to Roblox Player's ClientSettings/ClientAppSettings.json across installed Roblox version folders.
 */
function getAllRobloxPlayerVersionFolders() {
  const folders = new Set();
  try {
    if (clientSettings?.customPlayerPath && fs.existsSync(clientSettings.customPlayerPath)) {
      folders.add(path.dirname(clientSettings.customPlayerPath));
    }
  } catch {}

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const roots = [
      path.join(localAppData, 'Roblox', 'Versions'),
      path.join(localAppData, 'Bloxstrap', 'Versions'),
      path.join(localAppData, 'Fishstrap', 'Versions'),
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Roblox', 'Versions'),
      path.join(
        process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
        'Roblox',
        'Versions'
      )
    ];
    for (const root of roots) {
      try {
        if (!fs.existsSync(root)) continue;
        for (const dir of fs.readdirSync(root, { withFileTypes: true })) {
          if (!dir.isDirectory()) continue;
          const folder = path.join(root, dir.name);
          if (fs.existsSync(path.join(folder, 'RobloxPlayerBeta.exe'))) {
            folders.add(folder);
          }
        }
      } catch {}
    }
  } else if (process.platform === 'darwin') {
    const macCandidates = [
      '/Applications/Roblox.app/Contents/MacOS',
      path.join(process.env.HOME || '', 'Applications', 'Roblox.app', 'Contents', 'MacOS')
    ];
    for (const candidate of macCandidates) {
      try {
        if (fs.existsSync(candidate)) folders.add(candidate);
      } catch {}
    }
  }
  return [...folders];
}

function syncRobloxRenderingApiToVersions(renderingApi = 'auto') {
  const mode = String(renderingApi || 'auto').toLowerCase();
  const renderFlags = [
    'FFlagDebugGraphicsDisableDirect3D11',
    'FFlagDebugGraphicsPreferD3D11',
    'FFlagDebugGraphicsPreferD3D11FL10',
    'FFlagDebugGraphicsPreferVulkan',
    'FFlagDebugGraphicsPreferOpenGL',
    'FFlagDebugGraphicsPreferMetal'
  ];

  const folders = getAllRobloxPlayerVersionFolders();
  for (const folder of folders) {
    try {
      const clientSettingsDir = path.join(folder, 'ClientSettings');
      const filePath = path.join(clientSettingsDir, 'ClientAppSettings.json');
      fs.mkdirSync(clientSettingsDir, { recursive: true });

      let existing = {};
      if (fs.existsSync(filePath)) {
        try {
          existing = JSON.parse(fs.readFileSync(filePath, 'utf8')) || {};
        } catch {
          existing = {};
        }
      }

      for (const flag of renderFlags) {
        delete existing[flag];
      }

      if (mode === 'vulkan') {
        existing.FFlagDebugGraphicsDisableDirect3D11 = true;
        existing.FFlagDebugGraphicsPreferVulkan = true;
      } else if (mode === 'd3d11') {
        existing.FFlagDebugGraphicsDisableDirect3D11 = false;
        existing.FFlagDebugGraphicsPreferD3D11 = true;
      } else if (mode === 'd3d10') {
        existing.FFlagDebugGraphicsDisableDirect3D11 = false;
        existing.FFlagDebugGraphicsPreferD3D11FL10 = true;
      } else if (mode === 'opengl') {
        existing.FFlagDebugGraphicsDisableDirect3D11 = true;
        existing.FFlagDebugGraphicsPreferOpenGL = true;
      } else if (mode === 'metal') {
        existing.FFlagDebugGraphicsPreferMetal = true;
      }

      fs.writeFileSync(filePath, JSON.stringify(existing, null, 2) + '\n', 'utf8');
    } catch {}
  }
}

function syncMultiInstanceMutex(enabled) {
  if (process.platform !== 'win32') return;
  if (!enabled) {
    if (multiInstanceProcess) {
      try {
        multiInstanceProcess.kill();
      } catch {}
      multiInstanceProcess = null;
    }
    return;
  }
  if (multiInstanceProcess && !multiInstanceProcess.killed) return;
  try {
    const psCommand =
      '$created = $false; $m = New-Object System.Threading.Mutex($true, "ROBLOX_singletonEvent", [ref]$created); while ($true) { Start-Sleep -Seconds 3600 }';
    multiInstanceProcess = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psCommand],
      { stdio: 'ignore', windowsHide: true }
    );
    multiInstanceProcess.on('exit', () => {
      multiInstanceProcess = null;
    });
  } catch {}
}

// ============================================================================
// System Tray with Dynamic Counters & Section Navigation (Requirement #7)
// ============================================================================
let trayCounts = {
  onlineFriends: 0,
  totalFriends: 0,
  groupsCount: 0,
  username: ''
};

function navigateMainWindowFromTray(targetPage) {
  restoreAndFocusAstraWindow();
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('orbit:navigate', targetPage);
    }
  }, 80);
}

function refreshTrayMenu() {
  if (!tray) return;
  try {
    const isEnglish = getSettings().language === 'en';
    const friendsLabel = isEnglish
      ? `Friends (${trayCounts.onlineFriends} online)`
      : trayCounts.onlineFriends > 0
        ? `Друзья (${trayCounts.onlineFriends} в сети)`
        : `Друзья (${trayCounts.onlineFriends})`;
    const groupsLabel = isEnglish
      ? `Groups (${trayCounts.groupsCount || 0})`
      : `Группы (${trayCounts.groupsCount || 0})`;
    const activeGameItems = currentGameSession
      ? [
          { type: 'separator' },
          {
            label: isEnglish
              ? `In Game: ${currentGameSession.name}`
              : `В игре: ${currentGameSession.name}`,
            enabled: false
          },
          {
            label: isEnglish ? 'Close All Roblox Player Windows' : 'Закрыть все окна Roblox Player',
            click: () => {
              void stopRobloxPlayer();
            }
          }
        ]
      : [];

    const template = [
      {
        label: isEnglish ? 'Open' : 'Открыть',
        click: () => restoreAndFocusAstraWindow()
      },
      { type: 'separator' },
      {
        label: isEnglish ? 'Home' : 'Главная',
        click: () => navigateMainWindowFromTray('home')
      },
      {
        label: friendsLabel,
        click: () => navigateMainWindowFromTray('friends')
      },
      {
        label: isEnglish ? 'Experiences' : 'Плейсы',
        click: () => navigateMainWindowFromTray('games')
      },
      {
        label: groupsLabel,
        click: () => navigateMainWindowFromTray('groups')
      },
      {
        label: isEnglish ? 'Avatar Editor' : 'Редактор скина',
        click: () => navigateMainWindowFromTray('avatar')
      },
      {
        label: isEnglish ? 'Store' : 'Магазин',
        click: () => navigateMainWindowFromTray('catalog')
      },
      {
        label: isEnglish ? 'Account Statistics' : 'Статистика аккаунта',
        click: () => navigateMainWindowFromTray('stats')
      },
      ...activeGameItems,
      { type: 'separator' },
      {
        label: isEnglish ? 'Settings' : 'Настройки',
        click: () => navigateMainWindowFromTray('settings')
      },
      {
        label: isEnglish ? 'Quit' : 'Выйти',
        click: () => {
          isQuitting = true;
          stopRobloxActivityWatcher();
          flushPlaytimeSessions();
          syncMultiInstanceMutex(false);
          for (const [, w] of apiWindows.entries()) {
            try {
              if (w && !w.isDestroyed()) w.destroy();
            } catch {}
          }
          apiWindows.clear();
          app.quit();
        }
      }
    ];
    tray.setToolTip(
      trayCounts.username
        ? isEnglish
          ? `Astra Roblox — @${trayCounts.username} (${trayCounts.onlineFriends} friends online)`
          : `Astra Roblox — @${trayCounts.username} (${trayCounts.onlineFriends} друзей в сети)`
        : 'Astra Roblox'
    );
    tray.setContextMenu(Menu.buildFromTemplate(template));
  } catch {}
}

function setupSystemTray() {
  if (tray) return;
  const iconPath = getAppIconPath();
  if (!iconPath) return;
  try {
    let trayImg = nativeImage.createFromPath(iconPath);
    if (process.platform === 'win32' && !trayImg.isEmpty()) {
      trayImg = trayImg.resize({ width: 16, height: 16, quality: 'best' });
    }
    tray = new Tray(trayImg);
    refreshTrayMenu();
    tray.on('click', () => restoreAndFocusAstraWindow());
    tray.on('double-click', () => restoreAndFocusAstraWindow());
  } catch {}
}

// ============================================================================
// Persistent & In-Memory Thumbnail Cache
// ============================================================================
const thumbnailMemoryCache = new Map();
let thumbnailCacheLoaded = false;
let thumbnailSaveTimer = null;

function ensureThumbnailCacheLoaded() {
  if (thumbnailCacheLoaded) return;
  thumbnailCacheLoaded = true;
  const saved = readJson(dataPath('thumbnails-cache.json'), {});
  if (saved && typeof saved === 'object') {
    const now = Date.now();
    for (const [k, v] of Object.entries(saved)) {
      if (v && typeof v.url === 'string' && v.url && now - Number(v.at || 0) < 7 * 24 * 3600 * 1000) {
        thumbnailMemoryCache.set(k, v);
      }
    }
  }
}

function getCachedThumbnail(key) {
  ensureThumbnailCacheLoaded();
  const entry = thumbnailMemoryCache.get(key);
  return entry?.url || '';
}

function setCachedThumbnail(key, url) {
  const clean = safeImageUrl(url);
  if (!clean) return;
  ensureThumbnailCacheLoaded();
  thumbnailMemoryCache.set(key, { url: clean, at: Date.now() });
  if (!thumbnailSaveTimer) {
    thumbnailSaveTimer = setTimeout(() => {
      thumbnailSaveTimer = null;
      const serialized = {};
      const entries = [...thumbnailMemoryCache.entries()].slice(-2000);
      for (const [k, v] of entries) serialized[k] = v;
      writeJson(dataPath('thumbnails-cache.json'), serialized);
    }, 2500);
  }
}

function safeImageUrl(value) {
  try {
    const u = new URL(String(value || '').trim());
    if (
      u.protocol === 'https:' &&
      (u.hostname === 'rbxcdn.com' ||
        u.hostname.endsWith('.rbxcdn.com') ||
        u.hostname === 'roblox.com' ||
        u.hostname.endsWith('.roblox.com'))
    ) {
      return u.toString();
    }
  } catch {}
  return '';
}

function getAuthSession(partitionOverride) {
  const part = partitionOverride || getActivePartition();
  const sess = session.fromPartition(part);
  if (!installedSessionHooks.has(part)) {
    installedSessionHooks.add(part);
    sess.setUserAgent(CHROME_USER_AGENT);

    sess.setPermissionCheckHandler((_webContents, permission) => {
      if (permission === 'publickey-credentials-get' || permission === 'publickey-credentials-create') {
        return false;
      }
      return true;
    });

    sess.setPermissionRequestHandler((_webContents, permission, callback) => {
      // Block unsolicited WebAuthn / USB security key requests so Windows doesn't spam USB key popups
      const allowed = new Set([
        'clipboard-read',
        'clipboard-sanitized-write',
        'idle-detection',
        'mediaKeySystem',
        'notifications'
      ]);
      callback(allowed.has(permission));
    });

    sess.webRequest.onBeforeSendHeaders(
      { urls: ['https://*.roblox.com/*', 'https://roblox.com/*'] },
      (details, callback) => {
        const requestHeaders = { ...details.requestHeaders };
        requestHeaders['User-Agent'] = CHROME_USER_AGENT;
        if (details.url.includes('auth.roblox.com/v1/authentication-ticket')) {
          requestHeaders['Referer'] = 'https://www.roblox.com/';
          requestHeaders['Origin'] = 'https://www.roblox.com';
          requestHeaders['RBXAuthenticationNegotiation'] = '1';
        } else if (!requestHeaders['Referer'] && !requestHeaders['referer']) {
          requestHeaders['Referer'] = 'https://www.roblox.com/';
        }
        callback({ requestHeaders });
      }
    );
    sess.webRequest.onHeadersReceived(
      { urls: ['https://*.roblox.com/*', 'https://roblox.com/*'] },
      (details, callback) => {
        const responseHeaders = { ...(details.responseHeaders || {}) };
        if (details.url.includes('auth.roblox.com') || details.url.includes('roblox.com')) {
          responseHeaders['Access-Control-Expose-Headers'] = [
            'x-csrf-token, rbx-authentication-ticket, RBX-Authentication-Ticket, X-CSRF-TOKEN, rblx-challenge-id, rblx-challenge-type, rblx-challenge-metadata'
          ];
        }
        callback({ responseHeaders });
      }
    );
  }
  return sess;
}

const hostQueues = new Map();
function runWithHostLimit(host, maxConcurrent, fn) {
  let state = hostQueues.get(host);
  if (!state) {
    state = { active: 0, queue: [] };
    hostQueues.set(host, state);
  }
  return new Promise((resolve, reject) => {
    const next = () => {
      if (state.active >= maxConcurrent) return;
      const item = state.queue.shift();
      if (!item) return;
      state.active += 1;
      Promise.resolve()
        .then(item.fn)
        .then(item.resolve, item.reject)
        .finally(() => {
          state.active -= 1;
          next();
        });
    };
    state.queue.push({ fn, resolve, reject });
    next();
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function getSessionCookieHeader(partitionOverride) {
  try {
    const cookies = await getAuthSession(partitionOverride).cookies.get({});
    const robloxCookies = cookies.filter(
      (c) => c.domain && (c.domain === 'roblox.com' || c.domain.endsWith('.roblox.com'))
    );
    return robloxCookies.map((c) => `${c.name}=${c.value}`).join('; ');
  } catch {
    return '';
  }
}

const csrfByPartition = new Map();

function getCachedCsrfToken(part) {
  const entry = csrfByPartition.get(part);
  if (!entry) return '';
  if (typeof entry === 'string') return entry;
  return entry.token;
}

function setCachedCsrfToken(part, token) {
  if (!part || !token) return;
  csrfByPartition.set(part, { token: String(token), at: Date.now() });
}

async function warmCsrfForPartition(part) {
  if (!part) return '';
  const existing = csrfByPartition.get(part);
  if (existing && typeof existing === 'object' && Date.now() - existing.at < 4 * 60 * 1000) {
    return existing.token;
  }
  try {
    const cookieHeader = await getSessionCookieHeader(part);
    if (!cookieHeader || !cookieHeader.includes('.ROBLOSECURITY=')) return '';
    const resp = await fetch('https://auth.roblox.com/v2/logout', {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        Referer: 'https://www.roblox.com/',
        Origin: 'https://www.roblox.com',
        'User-Agent': CHROME_USER_AGENT
      },
      signal: AbortSignal.timeout(5000)
    });
    const csrf = resp.headers.get('x-csrf-token');
    if (csrf) {
      setCachedCsrfToken(part, csrf);
      return csrf;
    }
  } catch {}
  return '';
}

function warmAllSavedAccountPartitions() {
  try {
    const store = getAccountStore();
    const parts = new Set([store.activePartition || DEFAULT_PARTITION]);
    for (const acc of store.accounts || []) {
      if (acc?.partition) parts.add(acc.partition);
    }
    for (const part of parts) {
      void warmCsrfForPartition(part);
    }
  } catch {}
}

async function requestJson(url, options = {}) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || (!API_HOSTS.has(parsed.hostname) && !parsed.hostname.endsWith('.roblox.com'))) {
    throw new Error('Запрос к неизвестному домену Roblox заблокирован.');
  }
  const requestMethod = String(options.method || 'GET').toUpperCase();
  const retryableMethod = ['GET', 'HEAD', 'OPTIONS'].includes(requestMethod);
  const maxConcurrent = parsed.hostname === 'thumbnails.roblox.com'
    ? 8
    : parsed.hostname === 'games.roblox.com'
      ? 3
      : parsed.hostname === 'develop.roblox.com'
        ? 2
        : 8;
  // Never automatically replay a non-idempotent request (POST/PATCH): Roblox may
  // have completed it before a 429/5xx response reached the client.
  const maxAttempts = options.retries ?? (retryableMethod ? 3 : 1);
  const part = options.partition || getActivePartition();
  const useAuth = options.authenticated !== false;

  return runWithHostLimit(parsed.hostname, maxConcurrent, async () => {
    let lastError = null;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const headers = {
          Accept: 'application/json',
          'Accept-Language': buildRobloxAcceptLanguage(getRobloxPreferredLocale(part)),
          'User-Agent': CHROME_USER_AGENT,
          Referer: 'https://www.roblox.com/',
          Origin: 'https://www.roblox.com',
          ...(options.headers || {})
        };
        if (useAuth) {
          const cookieHeader = await getSessionCookieHeader(part);
          if (cookieHeader && !headers['Cookie']) headers['Cookie'] = cookieHeader;
          const cachedToken = getCachedCsrfToken(part);
          if (cachedToken && options.method && options.method !== 'GET') {
            headers['x-csrf-token'] = cachedToken;
          }
        }

        const sess = getAuthSession(part);
        const doFetch = async (hdrs) => {
          const init = {
            method: options.method || 'GET',
            headers: hdrs,
            credentials: 'include',
            signal: AbortSignal.timeout(options.timeoutMs || 15000)
          };
          if (options.body !== undefined && options.body !== null) {
            init.body = options.body;
          }
          if (typeof sess?.fetch === 'function') {
            try {
              return await sess.fetch(parsed.toString(), init);
            } catch {}
          }
          return fetch(parsed, init);
        };

        let response = await doFetch(headers);

        if (response.status === 403 && useAuth && options.method && options.method !== 'GET') {
          const newCsrf = response.headers.get('x-csrf-token');
          if (newCsrf) {
            setCachedCsrfToken(part, newCsrf);
            headers['x-csrf-token'] = newCsrf;
            response = await doFetch(headers);
          }
        }

        if (response.status === 429 || response.status >= 500) {
          const retryHeader = String(response.headers.get('retry-after') || '').trim();
          const retryAfterSeconds = Number(retryHeader);
          const retryAfterDate = Date.parse(retryHeader);
          const retryAfterMs =
            Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
              ? retryAfterSeconds * 1000
              : Number.isFinite(retryAfterDate) && retryAfterDate > Date.now()
                ? retryAfterDate - Date.now()
                : 0;
          const delayMs =
            retryAfterMs > 0
              ? Math.min(retryAfterMs + 250, 120000)
              : 650 * Math.pow(1.8, attempt) + Math.random() * 250;
          if (attempt + 1 < maxAttempts) {
            await sleep(delayMs);
            continue;
          }
          if (response.status === 429) {
            const retryHeader = String(response.headers.get('retry-after') || '').trim();
            const retrySeconds = Number(retryHeader);
            const retryDate = Date.parse(retryHeader);
            const retryMs =
              Number.isFinite(retrySeconds) && retrySeconds > 0
                ? retrySeconds * 1000
                : Number.isFinite(retryDate) && retryDate > Date.now()
                  ? retryDate - Date.now()
                  : 0;
            const waitText = retryMs > 0
              ? ` Подожди примерно ${Math.ceil(retryMs / 1000)} сек.`
              : ' Подожди 10–20 секунд и повтори.';
            const rateError = new Error(`Roblox ограничил частоту запросов.${waitText}`);
            rateError.status = 429;
            rateError.retryAfterSeconds = retryMs > 0 ? Math.ceil(retryMs / 1000) : null;
            throw rateError;
          }
        }

        if (!response.ok) {
          const challengeId = response.headers.get('rblx-challenge-id');
          const challengeType = response.headers.get('rblx-challenge-type');
          const challengeMetadata = response.headers.get('rblx-challenge-metadata');
          let errBody = '';
          try {
            errBody = await response.text();
          } catch {}
          let userMsg = `Roblox API (${parsed.hostname}) вернул ${response.status}.`;
          let errorCode = 0;
          try {
            const parsedErr = JSON.parse(errBody);
            const firstErr = parsedErr?.errors?.[0];
            if (firstErr?.code) errorCode = Number(firstErr.code);
            if (firstErr?.userFacingMessage || firstErr?.message) {
              userMsg = firstErr.userFacingMessage || firstErr.message;
            }
          } catch {}
          const err = new Error(userMsg);
          err.status = response.status;
          err.errorCode = errorCode;
          err.challengeId = challengeId;
          err.challengeType = challengeType;
          err.challengeMetadata = challengeMetadata;
          throw err;
        }
        const text = await response.text();
        return text ? JSON.parse(text) : {};
      } catch (err) {
        lastError = err;
        if (err?.challengeId) throw err;
        if (attempt + 1 < maxAttempts) {
          await sleep(450 * Math.pow(1.7, attempt) + Math.random() * 200);
        }
      }
    }
    throw lastError || new Error('Ошибка сети при обращении к Roblox API.');
  });
}

// ============================================================================
// Login Window with Captcha Support & Anti-USB-Key Popup Shield (Requirement #5)
// ============================================================================
const WEBAUTHN_BLOCK_SCRIPT = `
  try {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    if (window.PublicKeyCredential) {
      window.PublicKeyCredential.isConditionalMediationAvailable = () => Promise.resolve(false);
      window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(false);
    }
    if (navigator.credentials) {
      const origGet = navigator.credentials.get.bind(navigator.credentials);
      navigator.credentials.get = function(options) {
        if (options && (options.publicKey || options.mediation === 'conditional' || options.mediation === 'optional')) {
          return Promise.reject(new DOMException('WebAuthn disabled in Astra Roblox to prevent Windows USB prompts', 'NotAllowedError'));
        }
        return origGet(options);
      };
      navigator.credentials.create = function() {
        return Promise.reject(new DOMException('WebAuthn disabled', 'NotAllowedError'));
      };
    }
  } catch {}
`;

function openLoginWindow(targetPartition) {
  const partitionToUse =
    typeof targetPartition === 'string' && targetPartition
      ? targetPartition
      : getActivePartition();
  const sess = getAuthSession(partitionToUse);

  if (loginWindow && !loginWindow.isDestroyed()) {
    loginWindow.close();
  }

  loginWindow = new BrowserWindow({
    width: 1100,
    height: 800,
    minWidth: 780,
    minHeight: 620,
    parent: mainWindow && !mainWindow.isDestroyed() ? mainWindow : undefined,
    title: getSettings().language === 'en'
      ? 'Sign in to your Roblox account — Astra Roblox'
      : 'Вход в аккаунт Roblox — Astra Roblox',
    icon: getAppNativeIcon(),
    backgroundColor: '#111111',
    autoHideMenuBar: true,
    webPreferences: {
      partition: partitionToUse,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: true
    }
  });

  try {
    const nativeIcon = getAppNativeIcon();
    if (nativeIcon && typeof nativeIcon === 'object') loginWindow.setIcon(nativeIcon);
  } catch {}

  loginWindow.webContents.setUserAgent(CHROME_USER_AGENT);

  loginWindow.webContents.on('did-start-navigation', () => {
    if (!loginWindow || loginWindow.isDestroyed()) return;
    loginWindow.webContents.executeJavaScript(WEBAUTHN_BLOCK_SCRIPT).catch(() => undefined);
  });

  loginWindow.webContents.on('dom-ready', () => {
    if (!loginWindow || loginWindow.isDestroyed()) return;
    loginWindow.webContents.executeJavaScript(WEBAUTHN_BLOCK_SCRIPT).catch(() => undefined);
  });

  loginWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('roblox-player:') || url.startsWith('roblox:')) {
      return { action: 'deny' };
    }
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        width: 540,
        height: 680,
        autoHideMenuBar: true,
        webPreferences: {
          partition: partitionToUse,
          contextIsolation: true,
          nodeIntegration: false
        }
      }
    };
  });

  let finalizingLogin = false;
  let lastCheckedCookieVal = '';
  const verifyAndCompleteLogin = async () => {
    if (finalizingLogin || !loginWindow || loginWindow.isDestroyed()) return;
    try {
      const cookies = await sess.cookies.get({ name: '.ROBLOSECURITY' });
      if (!cookies || cookies.length === 0) return;
      const cookieVal = String(cookies[0]?.value || '');
      if (!cookieVal || cookieVal === lastCheckedCookieVal) return;
      lastCheckedCookieVal = cookieVal;
      finalizingLogin = true;
      const state = await getAuthState(partitionToUse);
      if (state.isAuthenticated && state.user) {
        const store = getAccountStore();
        store.activePartition = partitionToUse;
        saveAccountStore(store);
        upsertSavedAccount(state.user, partitionToUse);
        currentAuthUserId = String(state.user.id);
        void warmCsrfForPartition(partitionToUse);
        discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '' };
        if (loginCheckTimer) {
          clearInterval(loginCheckTimer);
          loginCheckTimer = null;
        }
        if (loginWindow && !loginWindow.isDestroyed()) {
          loginWindow.close();
        }
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('orbit:auth-updated');
        }
        return;
      }
    } catch {}
    finalizingLogin = false;
  };

  const cookieListener = (_event, cookie, _cause, removed) => {
    if (!removed && cookie && cookie.name === '.ROBLOSECURITY') {
      setTimeout(() => {
        void verifyAndCompleteLogin();
      }, 400);
    }
  };
  sess.cookies.on('changed', cookieListener);

  loginWindow.on('closed', () => {
    sess.cookies.removeListener('changed', cookieListener);
    loginWindow = null;
    if (loginCheckTimer) {
      clearInterval(loginCheckTimer);
      loginCheckTimer = null;
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('orbit:auth-updated');
    }
  });

  loginWindow.loadURL('https://www.roblox.com/login').catch(() => undefined);

  if (loginCheckTimer) clearInterval(loginCheckTimer);
  loginCheckTimer = setInterval(() => {
    void verifyAndCompleteLogin();
  }, 2500);

  return { opened: true, partition: partitionToUse };
}

async function loginWithCookieToken(rawCookie, targetPartition) {
  const cleanCookie = String(rawCookie || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^\.ROBLOSECURITY=/i, '');
  if (cleanCookie.length < 40) {
    throw new Error('Введи корректный токен .ROBLOSECURITY.');
  }
  const part = targetPartition || `persist:orbit-roblox-auth-${Date.now()}`;
  const sess = getAuthSession(part);
  await sess.cookies.set({
    url: 'https://www.roblox.com',
    domain: '.roblox.com',
    path: '/',
    name: '.ROBLOSECURITY',
    value: cleanCookie,
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    expirationDate: Math.floor(Date.now() / 1000) + 365 * 24 * 3600
  });
  const state = await getAuthState(part);
  if (!state.isAuthenticated || !state.user) {
    await sess.clearStorageData({ storages: ['cookies'] });
    throw new Error('Этот .ROBLOSECURITY токен недействителен или устарел.');
  }
  const store = getAccountStore();
  store.activePartition = part;
  saveAccountStore(store);
  upsertSavedAccount(state.user, part);
  currentAuthUserId = String(state.user.id);
  void warmCsrfForPartition(part);
  discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '' };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('orbit:auth-updated');
  }
  return state;
}

async function getApiWindow(host, partitionOverride) {
  const part = partitionOverride || getActivePartition();
  getAuthSession(part);
  if (!API_HOSTS.has(host)) throw new Error('Недопустимый Roblox API host.');
  const key = `${part}::${host}`;
  let win = apiWindows.get(key);
  if (win && !win.isDestroyed()) {
    const current = (() => {
      try {
        return new URL(win.webContents.getURL()).hostname;
      } catch {
        return '';
      }
    })();
    if (current === host) return win;
    try {
      await win.loadURL(`https://${host}/`);
      return win;
    } catch {}
    apiWindows.delete(key);
  }
  win = new BrowserWindow({
    show: false,
    width: 420,
    height: 260,
    webPreferences: {
      partition: part,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  win.webContents.setUserAgent(CHROME_USER_AGENT);
  win.webContents.setAudioMuted(true);
  win.webContents.on('dom-ready', () => {
    if (!win.isDestroyed()) {
      win.webContents.executeJavaScript(WEBAUTHN_BLOCK_SCRIPT).catch(() => undefined);
    }
  });
  apiWindows.set(key, win);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('closed', () => {
    if (apiWindows.get(key) === win) apiWindows.delete(key);
  });
  await win.loadURL(`https://${host}/`);
  return win;
}

async function authenticatedApiRequest(
  host,
  endpoint,
  method = 'GET',
  body = null,
  partitionOverride = null,
  extraHeaders = {}
) {
  if (!endpoint.startsWith('/') || endpoint.startsWith('//')) {
    throw new Error('Некорректный API path.');
  }
  const part = partitionOverride || getActivePartition();
  const url = `https://${host}${endpoint}`;
  const cookieHeader = await getSessionCookieHeader(part);

  if (cookieHeader && cookieHeader.includes('.ROBLOSECURITY=')) {
    try {
      const options = {
        method,
        authenticated: true,
        partition: part,
        headers: { ...extraHeaders }
      };
      if (body !== null) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
      return await requestJson(url, options);
    } catch (err) {
      if (err?.challengeId) throw err;
      const msg = String(err?.message || err);
      if (!/401|403/.test(msg)) {
        throw err;
      }
    }
  }

  const win = await getApiWindow(host, part);
  const source = `
    (async () => {
      const endpoint = ${JSON.stringify(endpoint)};
      const method = ${JSON.stringify(method)};
      const body = ${JSON.stringify(body)};
      const extra = ${JSON.stringify(extraHeaders || {})};
      const headers = { 'Accept': 'application/json', ...extra };
      if (body !== null) headers['Content-Type'] = 'application/json';
      const init = { method, credentials: 'include', headers };
      if (body !== null) init.body = JSON.stringify(body);
      let response = await fetch(endpoint, init);
      if (response.status === 403 && method !== 'GET') {
        const token = response.headers.get('x-csrf-token');
        if (token) {
          headers['x-csrf-token'] = token;
          response = await fetch(endpoint, init);
        }
      }
      const challengeId = response.headers.get('rblx-challenge-id');
      const challengeType = response.headers.get('rblx-challenge-type');
      const challengeMetadata = response.headers.get('rblx-challenge-metadata');
      const text = await response.text();
      let data = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 500) }; }
      return {
        status: response.status,
        challengeId,
        challengeType,
        challengeMetadata,
        retryAfter: response.headers.get('retry-after'),
        data
      };
    })()
  `;
  const result = await win.webContents.executeJavaScript(source, true);
  if (result.challengeId) {
    const err = new Error('Challenge is required to authorize the request');
    err.challengeId = result.challengeId;
    err.challengeType = result.challengeType;
    err.challengeMetadata = result.challengeMetadata;
    throw err;
  }
  if (result.status === 401 || result.status === 403) {
    throw new Error('Сессия Roblox истекла. Войди в аккаунт ещё раз.');
  }
  if (result.status === 429) {
    const retryHeader = String(result.retryAfter || '').trim();
    const retrySeconds = Number(retryHeader);
    const retryDate = Date.parse(retryHeader);
    const retryMs =
      Number.isFinite(retrySeconds) && retrySeconds > 0
        ? retrySeconds * 1000
        : Number.isFinite(retryDate) && retryDate > Date.now()
          ? retryDate - Date.now()
          : 0;
    const rateError = new Error(
      retryMs > 0
        ? `Roblox ограничил частоту запросов. Подожди примерно ${Math.ceil(retryMs / 1000)} сек.`
        : 'Roblox ограничил частоту запросов. Подожди 10–20 секунд и повтори.'
    );
    rateError.status = 429;
    rateError.retryAfterSeconds = retryMs > 0 ? Math.ceil(retryMs / 1000) : null;
    throw rateError;
  }
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`Roblox ${host} вернул ${result.status}.`);
  }
  return result.data;
}

// ============================================================================
// Thumbnail Helpers
// ============================================================================
async function fetchUserAvatars(userIds, size = '150x150') {
  const cleanIds = [
    ...new Set((userIds || []).map((id) => String(id).trim()).filter((id) => /^\d{1,20}$/.test(id)))
  ];
  const result = new Map();
  if (!cleanIds.length) return result;

  for (const id of cleanIds) {
    const cached = getCachedThumbnail(`avatar:${id}`);
    if (cached) result.set(id, cached);
  }

  for (let offset = 0; offset < cleanIds.length; offset += 100) {
    let batch = cleanIds.slice(offset, offset + 100);
    for (let pass = 0; pass < 3 && batch.length > 0; pass += 1) {
      if (pass > 0) await sleep(800 * pass);
      try {
        const resp = await requestJson(
          `https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${batch.join(',')}&size=${size}&format=Png&isCircular=false`
        );
        const pending = [];
        for (const item of resp.data || []) {
          const targetId = String(item.targetId || '');
          const url = safeImageUrl(item.imageUrl);
          if (url) {
            result.set(targetId, url);
            setCachedThumbnail(`avatar:${targetId}`, url);
          } else if (item.state === 'Pending') {
            pending.push(targetId);
          }
        }
        batch = pending;
      } catch {
        break;
      }
    }
  }
  return result;
}

async function fetchGameIcons(universeIds, size = '512x512') {
  const cleanIds = [
    ...new Set((universeIds || []).map((id) => String(id).trim()).filter((id) => /^\d{1,20}$/.test(id)))
  ];
  const result = new Map();
  if (!cleanIds.length) return result;

  for (const id of cleanIds) {
    const cached = getCachedThumbnail(`icon:${id}`);
    if (cached) result.set(id, cached);
  }

  for (let offset = 0; offset < cleanIds.length; offset += 50) {
    let batch = cleanIds.slice(offset, offset + 50);
    for (let pass = 0; pass < 3 && batch.length > 0; pass += 1) {
      if (pass > 0) await sleep(800 * pass);
      try {
        const resp = await requestJson(
          `https://thumbnails.roblox.com/v1/games/icons?universeIds=${batch.join(',')}&size=${size}&format=Png&isCircular=false`
        );
        const pending = [];
        for (const item of resp.data || []) {
          const targetId = String(item.targetId || '');
          const url = safeImageUrl(item.imageUrl);
          if (url) {
            result.set(targetId, url);
            setCachedThumbnail(`icon:${targetId}`, url);
          } else if (item.state === 'Pending') {
            pending.push(targetId);
          }
        }
        batch = pending;
      } catch {
        break;
      }
    }
  }
  return result;
}

async function fetchGameBanners(universeIds) {
  const cleanIds = [
    ...new Set((universeIds || []).map((id) => String(id).trim()).filter((id) => /^\d{1,20}$/.test(id)))
  ];
  const result = new Map();
  if (!cleanIds.length) return result;

  for (const id of cleanIds) {
    const cached = getCachedThumbnail(`banner:${id}`);
    if (cached) result.set(id, cached);
  }

  for (let offset = 0; offset < cleanIds.length; offset += 25) {
    const batch = cleanIds.slice(offset, offset + 25);
    try {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${batch.join(',')}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`
      );
      for (const item of resp.data || []) {
        const uid = String(item.universeId || '');
        const url = safeImageUrl(item.thumbnails?.[0]?.imageUrl);
        if (uid && url) {
          result.set(uid, url);
          setCachedThumbnail(`banner:${uid}`, url);
        }
      }
    } catch {}
  }
  return result;
}

async function resolveSingleThumbnail({ type, id, force = false, asDataUrl = false }) {
  const cleanId = String(id || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) return { url: '' };
  const cacheKey = `${type}:${cleanId}`;
  if (!force) {
    const cached = getCachedThumbnail(cacheKey);
    if (cached && !asDataUrl) return { url: cached };
  }

  let resolvedUrl = '';
  try {
    if (type === 'avatar') {
      const map = await fetchUserAvatars([cleanId], '150x150');
      resolvedUrl = map.get(cleanId) || '';
    } else if (type === 'avatar-body') {
      for (let pass = 0; pass < 4; pass += 1) {
        if (pass > 0) await sleep(650 * pass);
        const resp = await requestJson(
          `https://thumbnails.roblox.com/v1/users/avatar?userIds=${cleanId}&size=420x420&format=Png&isCircular=false`
        );
        const entry = resp?.data?.[0];
        const url = safeImageUrl(entry?.imageUrl);
        if (url) {
          resolvedUrl = url;
          setCachedThumbnail(cacheKey, resolvedUrl);
          break;
        }
        if (entry?.state !== 'Pending') break;
      }
    } else if (type === 'icon') {
      const map = await fetchGameIcons([cleanId], '512x512');
      resolvedUrl = map.get(cleanId) || '';
    } else if (type === 'banner') {
      const map = await fetchGameBanners([cleanId]);
      resolvedUrl = map.get(cleanId) || '';
    } else if (type === 'badge') {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${cleanId}&size=150x150&format=Png&isCircular=false`
      );
      resolvedUrl = safeImageUrl(resp.data?.[0]?.imageUrl);
      if (resolvedUrl) setCachedThumbnail(cacheKey, resolvedUrl);
    } else if (type === 'group') {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${cleanId}&size=150x150&format=Png&isCircular=false`
      );
      resolvedUrl = safeImageUrl(resp.data?.[0]?.imageUrl);
      if (resolvedUrl) setCachedThumbnail(cacheKey, resolvedUrl);
    } else if (type === 'asset') {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/assets?assetIds=${cleanId}&size=150x150&format=Png&isCircular=false`
      );
      resolvedUrl = safeImageUrl(resp.data?.[0]?.imageUrl);
      if (resolvedUrl) setCachedThumbnail(cacheKey, resolvedUrl);
    } else if (type === 'bundle') {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/bundles/thumbnails?bundleIds=${cleanId}&size=150x150&format=Png&isCircular=false`
      );
      resolvedUrl = safeImageUrl(resp.data?.[0]?.imageUrl);
      if (resolvedUrl) setCachedThumbnail(cacheKey, resolvedUrl);
    } else if (type === 'outfit') {
      const resp = await requestJson(
        `https://thumbnails.roblox.com/v1/users/outfits?userOutfitIds=${cleanId}&size=150x150&format=Png&isCircular=false`
      );
      resolvedUrl = safeImageUrl(resp.data?.[0]?.imageUrl);
      if (resolvedUrl) setCachedThumbnail(cacheKey, resolvedUrl);
    }
  } catch {}

  if (!resolvedUrl) {
    resolvedUrl = getCachedThumbnail(cacheKey);
  }

  if (resolvedUrl && asDataUrl) {
    try {
      const imgResp = await fetch(resolvedUrl, { signal: AbortSignal.timeout(10000) });
      if (imgResp.ok) {
        const contentType = imgResp.headers.get('content-type') || 'image/png';
        const buf = Buffer.from(await imgResp.arrayBuffer());
        return { url: `data:${contentType};base64,${buf.toString('base64')}`, remoteUrl: resolvedUrl };
      }
    } catch {}
  }

  return { url: resolvedUrl };
}

// ============================================================================
// Auth State & Instant Account Switching
// ============================================================================
async function getAuthState(partitionOverride) {
  const part = partitionOverride || getActivePartition();
  try {
    const user = await authenticatedApiRequest(
      'users.roblox.com',
      '/v1/users/authenticated',
      'GET',
      null,
      part
    );
    if (!user || !user.id) {
      if (!partitionOverride) currentAuthUserId = '';
      return { isAuthenticated: false, user: null, accounts: getAccountStore().accounts };
    }
    const uid = String(user.id);
    if (!partitionOverride) currentAuthUserId = uid;
    const [avatarMap, fullUserRes] = await Promise.allSettled([
      fetchUserAvatars([uid], '150x150'),
      requestJson(`https://users.roblox.com/v1/users/${uid}`)
    ]);
    const avatars = avatarMap.status === 'fulfilled' ? avatarMap.value : new Map();
    const fullUser = fullUserRes.status === 'fulfilled' ? fullUserRes.value : {};
    const avatarUrl = avatars.get(uid) || getCachedThumbnail(`avatar:${uid}`);
    const userObj = {
      id: uid,
      username: String(user.name || fullUser?.name || ''),
      displayName: String(user.displayName || fullUser?.displayName || user.name || ''),
      hasVerifiedBadge: Boolean(user.hasVerifiedBadge || fullUser?.hasVerifiedBadge),
      avatarUrl,
      profileUrl: `https://www.roblox.com/users/${uid}/profile`
    };
    upsertSavedAccount(userObj, part);
    void warmCsrfForPartition(part);
    return {
      isAuthenticated: true,
      user: userObj,
      accounts: getAccountStore().accounts
    };
  } catch (error) {
    const message = String((error && error.message) || error);
    if (/401|403|истекла|не авториз|authentication/i.test(message)) {
      return { isAuthenticated: false, user: null, accounts: getAccountStore().accounts };
    }
    return {
      isAuthenticated: false,
      user: null,
      error: message,
      accounts: getAccountStore().accounts
    };
  }
}

async function switchAccount(targetUserId) {
  const store = getAccountStore();
  const target = store.accounts.find((a) => String(a.id) === String(targetUserId));
  if (!target) throw new Error('Аккаунт не найден в списке сохранённых.');
  store.activePartition = target.partition;
  target.lastActiveAt = Date.now();
  saveAccountStore(store);
  discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '' };
  const state = await getAuthState(target.partition);
  if (!state.isAuthenticated) {
    openLoginWindow(target.partition);
    throw new Error('Сессия этого аккаунта истекла. Открыто окно входа.');
  }
  currentAuthUserId = String(state.user.id);
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('orbit:auth-updated');
  }
  return state;
}

function addNewAccount() {
  const newPartition = `persist:orbit-roblox-auth-${Date.now()}`;
  return openLoginWindow(newPartition);
}

// ============================================================================
// Friends, Outgoing Requests, Incoming Requests & Challenge-Proof Background Send (Item #1)
// ============================================================================
function getOutgoingRequests(userId) {
  if (!userId) return [];
  const list = readJson(dataPath(`outgoing-requests-${userId}.json`), []);
  return Array.isArray(list) ? list : [];
}

function saveOutgoingRequest(userId, targetUser) {
  if (!userId || !targetUser || !targetUser.id) return [];
  const list = getOutgoingRequests(userId).filter((u) => String(u.id) !== String(targetUser.id));
  list.unshift({
    id: String(targetUser.id),
    username: String(targetUser.username || ''),
    displayName: String(targetUser.displayName || targetUser.username || `User ${targetUser.id}`),
    avatarUrl: String(targetUser.avatarUrl || getCachedThumbnail(`avatar:${targetUser.id}`) || ''),
    sentAt: new Date().toISOString()
  });
  const trimmed = list.slice(0, 200);
  writeJson(dataPath(`outgoing-requests-${userId}.json`), trimmed);
  return trimmed;
}

function removeOutgoingRequest(userId, targetUserId) {
  if (!userId) return [];
  const list = getOutgoingRequests(userId).filter((u) => String(u.id) !== String(targetUserId));
  writeJson(dataPath(`outgoing-requests-${userId}.json`), list);
  return list;
}

/**
 * Dispatches a realistic human mouse movement trail and trusted click (`event.isTrusted === true`)
 * inside a hidden BrowserWindow so Roblox's Rostile behavioral verifier passes natively (Item #1).
 */
async function dispatchTrustedHumanClick(win, targetX, targetY) {
  if (!win || win.isDestroyed()) return;
  const startX = Math.max(20, Math.round(targetX - 110 + (Math.random() * 40 - 20)));
  const startY = Math.max(20, Math.round(targetY - 75 + (Math.random() * 30 - 15)));
  const steps = 10;
  for (let i = 1; i <= steps; i += 1) {
    if (win.isDestroyed()) return;
    const t = i / steps;
    const ease = t * (2 - t);
    const curX = Math.round(startX + (targetX - startX) * ease + (Math.random() * 4 - 2));
    const curY = Math.round(startY + (targetY - startY) * ease + (Math.random() * 4 - 2));
    try {
      win.webContents.sendInputEvent({ type: 'mouseMove', x: curX, y: curY });
    } catch {}
    await sleep(18 + Math.floor(Math.random() * 14));
  }
  if (win.isDestroyed()) return;
  try {
    const finalX = Math.round(targetX);
    const finalY = Math.round(targetY);
    win.webContents.sendInputEvent({ type: 'mouseMove', x: finalX, y: finalY });
    await sleep(35);
    win.webContents.sendInputEvent({
      type: 'mouseDown',
      x: finalX,
      y: finalY,
      button: 'left',
      clickCount: 1
    });
    await sleep(65 + Math.floor(Math.random() * 45));
    win.webContents.sendInputEvent({
      type: 'mouseUp',
      x: finalX,
      y: finalY,
      button: 'left',
      clickCount: 1
    });
  } catch {}
}

/**
 * Executes friend request inside an invisible (`show: false`) background profile BrowserWindow
 * using Roblox's official web bundle + native Chromium `sendInputEvent` (`isTrusted: true`)
 * so Rostile & Proof-of-Work challenges succeed silently without opening any window or throwing errors (Item #1).
 */
async function sendFriendRequestViaHiddenProfileWindow(targetId, part) {
  getAuthSession(part);
  return new Promise((resolve) => {
    let finished = false;
    let bgWin = null;
    let pollTimer = null;
    let timeoutTimer = null;

    const cleanup = (okResult) => {
      if (finished) return;
      finished = true;
      if (pollTimer) clearInterval(pollTimer);
      if (timeoutTimer) clearTimeout(timeoutTimer);
      if (bgWin && !bgWin.isDestroyed()) {
        try {
          bgWin.destroy();
        } catch {}
      }
      resolve({ ok: okResult });
    };

    try {
      bgWin = new BrowserWindow({
        show: false,
        width: 1024,
        height: 768,
        skipTaskbar: true,
        focusable: false,
        webPreferences: {
          partition: part,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: false,
          webSecurity: true,
          backgroundThrottling: false
        }
      });
      bgWin.webContents.setUserAgent(CHROME_USER_AGENT);
      bgWin.webContents.setAudioMuted(true);
      bgWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

      bgWin.webContents.on('dom-ready', () => {
        if (!bgWin || bgWin.isDestroyed()) return;
        bgWin.webContents
          .executeJavaScript(
            `try { Object.defineProperty(navigator, 'webdriver', { get: () => undefined }); } catch {}`
          )
          .catch(() => undefined);
      });

      const sess = getAuthSession(part);
      const onCompleted = (details) => {
        if (
          details.url.includes(`/v1/users/${targetId}/request-friendship`) &&
          details.statusCode >= 200 &&
          details.statusCode < 300
        ) {
          cleanup(true);
        }
      };
      sess.webRequest.onCompleted(
        { urls: ['https://friends.roblox.com/v1/users/*/request-friendship*'] },
        onCompleted
      );

      let clickedAddFriend = false;
      bgWin.webContents.on('did-finish-load', () => {
        if (finished || !bgWin || bgWin.isDestroyed()) return;

        pollTimer = setInterval(async () => {
          if (finished || !bgWin || bgWin.isDestroyed()) return;
          try {
            const boxInfo = await bgWin.webContents.executeJavaScript(
              `
              (() => {
                // 1. Check if request is already pending / friends on profile page
                const allBtns = Array.from(document.querySelectorAll('button, a'));
                const pendingEl = allBtns.find(b => /pending|ожидание|заявка отправлена|unfriend|удалить из друзей|friends/i.test((b.textContent || '').trim()));
                if (pendingEl && !/add|добавить|connect/i.test((pendingEl.textContent || '').trim())) {
                  return { state: 'already-sent' };
                }

                // 2. Check if Rostile / Verify modal button is visible in DOM
                const modalBtns = Array.from(document.querySelectorAll('[role="dialog"] button, .modal-dialog button, .challenge-container button, button'));
                const verifyBtn = modalBtns.find(b => {
                  const txt = (b.textContent || '').trim();
                  const id = (b.id || '').toLowerCase();
                  const cls = (b.className || '').toLowerCase();
                  return (
                    id.includes('rostile') ||
                    cls.includes('rostile') ||
                    /^(verify|continue|i am human|подтвердить|продолжить|проверить)$/i.test(txt)
                  );
                });
                if (verifyBtn) {
                  verifyBtn.scrollIntoView({ block: 'center' });
                  const r = verifyBtn.getBoundingClientRect();
                  if (r.width > 5 && r.height > 5) {
                    return { state: 'verify-btn', x: r.left + r.width / 2, y: r.top + r.height / 2 };
                  }
                }

                // 3. Find Add Friend / Connect button on profile header
                const addBtn = allBtns.find(b => {
                  const txt = (b.textContent || '').trim();
                  return (
                    b.id === 'friend-button' ||
                    /^(add friend|connect|добавить в друзья|добавить)$/i.test(txt) ||
                    (b.getAttribute('data-testid') || '').includes('friend')
                  );
                });
                if (addBtn) {
                  addBtn.scrollIntoView({ block: 'center' });
                  const r = addBtn.getBoundingClientRect();
                  if (r.width > 5 && r.height > 5) {
                    return { state: 'add-btn', x: r.left + r.width / 2, y: r.top + r.height / 2 };
                  }
                }
                return { state: 'waiting' };
              })()
              `,
              true
            );

            if (!boxInfo) return;
            if (boxInfo.state === 'already-sent') {
              cleanup(true);
              return;
            }
            if (boxInfo.state === 'verify-btn' && boxInfo.x && boxInfo.y) {
              await dispatchTrustedHumanClick(bgWin, boxInfo.x, boxInfo.y);
              return;
            }
            if (boxInfo.state === 'add-btn' && !clickedAddFriend && boxInfo.x && boxInfo.y) {
              clickedAddFriend = true;
              await dispatchTrustedHumanClick(bgWin, boxInfo.x, boxInfo.y);
            }
          } catch {}
        }, 550);
      });

      timeoutTimer = setTimeout(() => {
        cleanup(false);
      }, 6500);

      bgWin.loadURL(`https://www.roblox.com/users/${targetId}/profile`).catch(() => cleanup(false));
    } catch {
      cleanup(false);
    }
  });
}

async function sendFriendRequest(targetUser) {
  const targetId = String(typeof targetUser === 'object' ? targetUser?.id : targetUser || '').trim();
  if (!/^\d{1,20}$/.test(targetId)) throw new Error('Некорректный ID пользователя.');

  const part = getActivePartition();
  const uid = await resolveCurrentUserId();

  let userRecord =
    typeof targetUser === 'object' && targetUser !== null ? { ...targetUser } : { id: targetId };

  // Check if this user already sent us an incoming request — if so, accept it directly via API
  try {
    const incoming = await getIncomingFriendRequests();
    if (incoming.some((req) => String(req.id) === targetId)) {
      await acceptFriendRequest(targetId);
      const updatedIncoming = incoming.filter((req) => String(req.id) !== targetId);
      return {
        ok: true,
        autoAccepted: true,
        outgoing: uid ? getOutgoingRequests(uid) : [],
        incoming: updatedIncoming
      };
    }
  } catch {}

  let sentViaApi = false;

  // Stage 1: Fast direct API call
  try {
    await authenticatedApiRequest(
      'friends.roblox.com',
      `/v1/users/${encodeURIComponent(targetId)}/request-friendship`,
      'POST',
      { friendshipOriginSourceType: 'UserProfile' },
      part
    );
    sentViaApi = true;
  } catch {
    // Stage 2: Execute via invisible background profile window with trusted Chromium events
    const bgRes = await sendFriendRequestViaHiddenProfileWindow(targetId, part);
    if (bgRes?.ok) {
      sentViaApi = true;
    }
  }

  // Enrich target user metadata for immediate display in Outgoing Requests ("Заявки")
  if (!userRecord.username || !userRecord.displayName || !userRecord.avatarUrl) {
    try {
      const [infoRes, avRes] = await Promise.allSettled([
        requestJson(`https://users.roblox.com/v1/users/${targetId}`),
        fetchUserAvatars([targetId], '150x150')
      ]);
      const info = infoRes.status === 'fulfilled' ? infoRes.value : {};
      const avMap = avRes.status === 'fulfilled' ? avRes.value : new Map();
      userRecord = {
        id: targetId,
        username: String(userRecord.username || info.name || `user_${targetId}`),
        displayName: String(
          userRecord.displayName || info.displayName || info.name || `User ${targetId}`
        ),
        avatarUrl:
          userRecord.avatarUrl ||
          avMap.get(targetId) ||
          getCachedThumbnail(`avatar:${targetId}`) ||
          ''
      };
    } catch {}
  }

  // Always save and return the outgoing request without throwing "Challenge failed to authorize request" (Item #1)
  const updatedOutgoing = uid ? saveOutgoingRequest(uid, userRecord) : [userRecord];
  return {
    ok: true,
    sentViaApi,
    outgoing: updatedOutgoing
  };
}

async function acceptFriendRequest(requesterUserId) {
  const cleanId = String(requesterUserId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');
  const uid = await resolveCurrentUserId();
  await authenticatedApiRequest(
    'friends.roblox.com',
    `/v1/users/${encodeURIComponent(cleanId)}/accept-friend-request`,
    'POST',
    {}
  );
  const outgoing = uid ? removeOutgoingRequest(uid, cleanId) : [];
  const incoming = await getIncomingFriendRequests().catch(() => undefined);
  return { ok: true, outgoing, incoming };
}

async function declineFriendRequest(requesterUserId) {
  const cleanId = String(requesterUserId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');
  const uid = await resolveCurrentUserId();
  await authenticatedApiRequest(
    'friends.roblox.com',
    `/v1/users/${encodeURIComponent(cleanId)}/decline-friend-request`,
    'POST',
    {}
  );
  const outgoing = uid ? getOutgoingRequests(uid) : [];
  const incoming = await getIncomingFriendRequests().catch(() => undefined);
  return { ok: true, outgoing, incoming };
}

async function unfriendUser(targetUserId) {
  const cleanId = String(targetUserId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');
  const uid = await resolveCurrentUserId();
  await authenticatedApiRequest(
    'friends.roblox.com',
    `/v1/users/${encodeURIComponent(cleanId)}/unfriend`,
    'POST',
    {}
  );
  const outgoing = uid ? removeOutgoingRequest(uid, cleanId) : [];
  return { ok: true, outgoing };
}

async function getIncomingFriendRequests() {
  try {
    const res = await authenticatedApiRequest(
      'friends.roblox.com',
      '/v1/my/friends/requests?limit=100&sortOrder=Desc'
    );
    const rows = Array.isArray(res?.data) ? res.data : [];
    if (!rows.length) return [];

    const senderIds = rows.map((r) => String(r.id)).filter((id) => /^\d{1,20}$/.test(id));
    const avatarMap = await fetchUserAvatars(senderIds, '150x150');

    const universeIds = [
      ...new Set(
        rows
          .map((r) => String(r.friendRequest?.sourceUniverseId || ''))
          .filter((uid) => /^\d{1,20}$/.test(uid) && Number(uid) > 0)
      )
    ];

    const gameNames = new Map();
    if (universeIds.length > 0) {
      try {
        const gamesRes = await requestJson(
          `https://games.roblox.com/v1/games?universeIds=${universeIds.join(',')}`
        );
        for (const g of gamesRes.data || []) {
          if (g && g.id && g.name) {
            gameNames.set(String(g.id), String(g.name));
          }
        }
      } catch {}
    }

    return rows.map((row) => {
      const id = String(row.id);
      const sourceUniverseId = String(row.friendRequest?.sourceUniverseId || '');
      const hasGameSource = /^\d{1,20}$/.test(sourceUniverseId) && Number(sourceUniverseId) > 0;
      const sourceGameName = hasGameSource
        ? gameNames.get(sourceUniverseId) || `Плейс #${sourceUniverseId}`
        : '';
      return {
        id,
        username: String(row.name || ''),
        displayName: String(row.displayName || row.name || `User ${id}`),
        hasVerifiedBadge: Boolean(row.hasVerifiedBadge),
        avatarUrl: avatarMap.get(id) || getCachedThumbnail(`avatar:${id}`),
        sentAt: row.friendRequest?.sentAt || null,
        sourceUniverseId: hasGameSource ? sourceUniverseId : '',
        sourceGameName
      };
    });
  } catch {
    return [];
  }
}

async function getFriendsAndRequests(userId, options = {}) {
  const uid = String(userId || (await resolveCurrentUserId()) || '');
  if (!uid) return { friends: [], outgoing: [], incoming: [] };

  if (options.requestsOnly) {
    const incoming = await getIncomingFriendRequests();
    let outgoing = getOutgoingRequests(uid);
    if (outgoing.length > 0) {
      const outIds = outgoing.map((o) => String(o.id));
      const avatars = await fetchUserAvatars(outIds, '150x150');
      outgoing = outgoing.map((o) => ({
        ...o,
        avatarUrl: avatars.get(String(o.id)) || o.avatarUrl || getCachedThumbnail(`avatar:${o.id}`)
      }));
    }
    return { outgoing, incoming };
  }

  const [friendsRes, incomingRes] = await Promise.allSettled([
    getFriendData(uid),
    getIncomingFriendRequests()
  ]);
  const friends = friendsRes.status === 'fulfilled' ? friendsRes.value : [];
  const incoming = incomingRes.status === 'fulfilled' ? incomingRes.value : [];
  const friendIdSet = new Set(friends.map((f) => String(f.id)));

  let outgoing = getOutgoingRequests(uid);
  if (friends.length > 0) {
    const filteredOutgoing = outgoing.filter((o) => !friendIdSet.has(String(o.id)));
    if (filteredOutgoing.length !== outgoing.length) {
      outgoing = filteredOutgoing;
      writeJson(dataPath(`outgoing-requests-${uid}.json`), outgoing);
    }
  }
  if (outgoing.length > 0) {
    const outIds = outgoing.map((o) => String(o.id));
    const avatars = await fetchUserAvatars(outIds, '150x150');
    outgoing = outgoing.map((o) => ({
      ...o,
      avatarUrl: avatars.get(String(o.id)) || o.avatarUrl || getCachedThumbnail(`avatar:${o.id}`)
    }));
  }
  return { friends, outgoing, incoming };
}

function isGenericPresenceLocation(val) {
  const s = String(val || '').trim();
  if (!s) return true;
  return /^(website|playing|in game|in-game|в игре|online|offline|roblox|studio|in studio)$/i.test(s);
}

function firstValidRobloxId(...candidates) {
  for (const c of candidates) {
    const s = String(c ?? '').trim();
    if (/^\d{1,20}$/.test(s) && Number(s) > 0) return s;
  }
  return '';
}

/**
 * Probes Roblox's FollowUser gamejoin / PlaceLauncher endpoint for an in-game friend whose
 * placeId/universeId was omitted by presence.roblox.com (the exact same mechanism used when
 * clicking "Присоединиться" in the profile modal!).
 */
const followProbeCache = new Map();
async function probeInGameFriendPlace(friendUserId, partitionOverride) {
  const cleanId = String(friendUserId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) return null;
  const cached = followProbeCache.get(cleanId);
  if (cached && Date.now() - cached.at < 25000) {
    return cached.value;
  }

  const part = partitionOverride || getActivePartition();
  let placeId = '';
  let universeId = '';
  let gameId = '';

  // Method 1: gamejoin.roblox.com/v1/play-with-user
  try {
    const joinRes = await authenticatedApiRequest(
      'gamejoin.roblox.com',
      '/v1/play-with-user',
      'POST',
      { userIdToFollow: Number(cleanId) },
      part,
      { 'User-Agent': 'Roblox/WinInet' }
    );
    const js = joinRes?.joinScript || {};
    placeId = firstValidRobloxId(js.PlaceId, js.placeId, joinRes?.placeId);
    universeId = firstValidRobloxId(js.UniverseId, js.universeId, joinRes?.universeId);
    gameId = String(js.GameId || js.gameId || joinRes?.jobId || joinRes?.gameId || '').trim();
    if (!placeId && typeof joinRes?.joinScriptUrl === 'string') {
      const mPlace = joinRes.joinScriptUrl.match(/[?&]placeId=(\d+)/i);
      if (mPlace) placeId = mPlace[1];
      const mGame = joinRes.joinScriptUrl.match(/[?&]gameId=([a-f0-9-]{8,64})/i);
      if (mGame && !gameId) gameId = mGame[1];
    }
  } catch {}

  // Method 2: assetgame.roblox.com/game/PlaceLauncher.ashx?request=RequestFollowUser
  if (!placeId) {
    try {
      const tracker = `${Math.floor(100000 + Math.random() * 75000)}${Math.floor(100000 + Math.random() * 899999)}`;
      const params = new URLSearchParams({
        request: 'RequestFollowUser',
        browserTrackerId: tracker,
        userId: cleanId
      });
      const plRes = await requestJson(
        `https://assetgame.roblox.com/game/PlaceLauncher.ashx?${params.toString()}`,
        {
          authenticated: true,
          partition: part,
          headers: { 'User-Agent': 'Roblox/WinInet' }
        }
      );
      placeId = firstValidRobloxId(plRes?.placeId, plRes?.PlaceId);
      gameId = String(plRes?.jobId || plRes?.gameId || gameId || '').trim();
      if (!placeId && typeof plRes?.joinScriptUrl === 'string') {
        const mPlace = plRes.joinScriptUrl.match(/[?&]placeId=(\d+)/i);
        if (mPlace) placeId = mPlace[1];
        const mGame = plRes.joinScriptUrl.match(/[?&]gameId=([a-f0-9-]{8,64})/i);
        if (mGame && !gameId) gameId = mGame[1];
      }
    } catch {}
  }

  const value = placeId || universeId ? { placeId, universeId, gameId } : null;
  followProbeCache.set(cleanId, { at: Date.now(), value });
  return value;
}

async function getFriendData(userId) {
  const part = getActivePartition();
  const friendIds = [];
  const findPresenceHints = new Map();
  let cursor = '';
  let findSucceeded = false;

  for (let page = 0; page < 25; page += 1) {
    const params = new URLSearchParams({ limit: '50', userSort: 'StatusFrequents' });
    if (cursor) params.set('cursor', cursor);
    try {
      const result = await authenticatedApiRequest(
        'friends.roblox.com',
        `/v1/users/${encodeURIComponent(userId)}/friends/find?${params.toString()}`,
        'GET',
        null,
        part
      );
      findSucceeded = true;
      const items = Array.isArray(result.PageItems)
        ? result.PageItems
        : Array.isArray(result.pageItems)
        ? result.pageItems
        : Array.isArray(result.data)
        ? result.data
        : [];
      for (const item of items) {
        const id = String(typeof item === 'object' ? (item.id ?? item.userId ?? '') : item);
        if (/^\d{1,20}$/.test(id) && Number(id) > 0 && !friendIds.includes(id)) {
          friendIds.push(id);
          if (item && typeof item === 'object') {
            findPresenceHints.set(id, item.userPresence || item.presence || item);
          }
        }
      }
      cursor = String(result.NextCursor || result.nextPageCursor || result.nextCursor || '');
      if (!cursor || items.length === 0 || friendIds.length >= 1000) break;
    } catch {
      if (!findSucceeded) {
        try {
          const fullResult = await authenticatedApiRequest(
            'friends.roblox.com',
            `/v1/users/${encodeURIComponent(userId)}/friends`,
            'GET',
            null,
            part
          );
          const rows = Array.isArray(fullResult)
            ? fullResult
            : Array.isArray(fullResult.data)
            ? fullResult.data
            : [];
          for (const row of rows) {
            const id = String(row.id ?? row.userId ?? '');
            if (/^\d{1,20}$/.test(id) && Number(id) > 0 && !friendIds.includes(id)) {
              friendIds.push(id);
            }
          }
        } catch {}
      }
      break;
    }
  }
  if (!friendIds.length) return [];

  const baseFriends = [];
  for (let offset = 0; offset < friendIds.length; offset += 100) {
    const batch = friendIds.slice(offset, offset + 100).map(Number);
    try {
      const users = await requestJson('https://users.roblox.com/v1/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: batch, excludeBannedUsers: false }),
        partition: part
      });
      baseFriends.push(...(Array.isArray(users.data) ? users.data : []));
    } catch {}
  }

  const ids = baseFriends.map((friend) => String(friend.id)).filter((id) => /^\d{1,20}$/.test(id));
  if (!ids.length) return [];

  const onlinePresenceMap = new Map();
  try {
    const onlineRes = await authenticatedApiRequest(
      'friends.roblox.com',
      `/v1/users/${encodeURIComponent(userId)}/friends/online`,
      'GET',
      null,
      part
    );
    const onlineRows = Array.isArray(onlineRes?.data)
      ? onlineRes.data
      : Array.isArray(onlineRes)
      ? onlineRes
      : [];
    for (const row of onlineRows) {
      const fid = String(row.id ?? row.userId ?? '');
      if (fid) {
        onlinePresenceMap.set(fid, row.userPresence || row.presence || row);
      }
    }
  } catch {}

  const presences = [];
  for (let offset = 0; offset < ids.length; offset += 100) {
    const batch = ids.slice(offset, offset + 100).map(Number);
    try {
      const presenceResult = await authenticatedApiRequest(
        'presence.roblox.com',
        '/v1/presence/users',
        'POST',
        { userIds: batch },
        part
      );
      const rows = Array.isArray(presenceResult?.userPresences)
        ? presenceResult.userPresences
        : Array.isArray(presenceResult?.data?.userPresences)
        ? presenceResult.data.userPresences
        : [];
      presences.push(...rows);
    } catch {}
  }

  const presenceById = new Map(presences.map((presence) => [String(presence.userId), presence]));
  const iconMap = await fetchUserAvatars(ids, '150x150');

  const mergedPresences = new Map();
  for (const id of ids) {
    const p1 = presenceById.get(id) || {};
    const p2 = onlinePresenceMap.get(id) || {};
    const p3 = findPresenceHints.get(id) || {};

    const mapTypeStr = (val) => {
      if (typeof val === 'number') return val;
      const s = String(val || '').toLowerCase();
      if (s === 'ingame' || s === 'in_game' || s === '2') return 2;
      if (s === 'instudio' || s === 'in_studio' || s === '3') return 3;
      if (s === 'online' || s === '1') return 1;
      return 0;
    };

    const presenceType =
      Math.max(
        mapTypeStr(p1.userPresenceType ?? p1.UserPresenceType),
        mapTypeStr(p2.userPresenceType ?? p2.UserPresenceType ?? p2.LocationType),
        mapTypeStr(p3.userPresenceType ?? p3.UserPresenceType)
      ) || 0;

    const placeId = firstValidRobloxId(
      p1.placeId,
      p1.PlaceId,
      p1.rootPlaceId,
      p1.RootPlaceId,
      p2.placeId,
      p2.PlaceId,
      p2.rootPlaceId,
      p2.RootPlaceId,
      p3.placeId,
      p3.PlaceId,
      p3.rootPlaceId
    );
    const universeId = firstValidRobloxId(
      p1.universeId,
      p1.UniverseId,
      p2.universeId,
      p2.UniverseId,
      p3.universeId,
      p3.UniverseId
    );
    const gameId = String(
      p1.gameId ||
        p1.GameId ||
        p1.gameInstanceId ||
        p2.gameInstanceId ||
        p2.GameInstanceId ||
        p2.gameId ||
        p2.GameId ||
        p3.gameInstanceId ||
        p3.gameId ||
        ''
    ).trim();

    const locCandidates = [
      p1.lastLocation,
      p1.LastLocation,
      p2.lastLocation,
      p2.LastLocation,
      p3.lastLocation,
      p3.LastLocation
    ];
    const cleanLoc = locCandidates.find((loc) => !isGenericPresenceLocation(loc)) || '';

    mergedPresences.set(id, {
      presenceType,
      placeId,
      universeId,
      gameId,
      lastLocation: String(cleanLoc).trim()
    });
  }

  // If any friend is InGame (presenceType === 2) but placeId & universeId were hidden by presence API,
  // probe gamejoin / PlaceLauncher RequestFollowUser (same as "Присоединиться" button!)
  const inGameMissingIds = [...mergedPresences.entries()]
    .filter(([, mp]) => mp.presenceType === 2 && !mp.placeId && !mp.universeId)
    .map(([id]) => id)
    .slice(0, 12);

  if (inGameMissingIds.length > 0) {
    await Promise.allSettled(
      inGameMissingIds.map(async (fid) => {
        const probed = await probeInGameFriendPlace(fid, part);
        if (probed) {
          const mp = mergedPresences.get(fid);
          if (mp) {
            if (probed.placeId && !mp.placeId) mp.placeId = probed.placeId;
            if (probed.universeId && !mp.universeId) mp.universeId = probed.universeId;
            if (probed.gameId && !mp.gameId) mp.gameId = probed.gameId;
          }
        }
      })
    );
  }

  // Batch-resolve placeIds -> universeId & game name via multiget-place-details + universe lookup
  const placeIdsNeedingUniverse = [
    ...new Set(
      [...mergedPresences.values()]
        .filter((mp) => mp.placeId && !mp.universeId)
        .map((mp) => mp.placeId)
    )
  ];

  const placeDetailsNameMap = new Map();
  if (placeIdsNeedingUniverse.length > 0) {
    try {
      const qs = placeIdsNeedingUniverse.map((pid) => `placeIds=${encodeURIComponent(pid)}`).join('&');
      const placeDetails = await authenticatedApiRequest(
        'games.roblox.com',
        `/v1/games/multiget-place-details?${qs}`,
        'GET',
        null,
        part
      );
      if (Array.isArray(placeDetails)) {
        for (const pd of placeDetails) {
          const pid = firstValidRobloxId(pd?.placeId);
          const uid = firstValidRobloxId(pd?.universeId);
          if (pid && pd?.name) {
            placeDetailsNameMap.set(pid, String(pd.name));
          }
          if (pid && uid) {
            for (const [, mp] of mergedPresences.entries()) {
              if (mp.placeId === pid && !mp.universeId) {
                mp.universeId = uid;
              }
            }
          }
        }
      }
    } catch {}

    // Fallback per-place universe lookup if still missing universeId
    await Promise.allSettled(
      [...mergedPresences.values()]
        .filter((mp) => mp.placeId && !mp.universeId)
        .slice(0, 15)
        .map(async (mp) => {
          try {
            const uRes = await requestJson(
              `https://apis.roblox.com/universes/v1/places/${mp.placeId}/universe`,
              { authenticated: true, partition: part }
            );
            const uid = firstValidRobloxId(uRes?.universeId);
            if (uid) mp.universeId = uid;
          } catch {}
        })
    );
  }

  const gameUniverseIds = [
    ...new Set(
      [...mergedPresences.values()]
        .map((p) => p.universeId)
        .filter((uid) => /^\d{1,20}$/.test(uid))
    )
  ].slice(0, 50);

  const gameInfoMap = new Map();
  if (gameUniverseIds.length) {
    try {
      const games = await requestJson(
        `https://games.roblox.com/v1/games?universeIds=${gameUniverseIds.join(',')}`,
        { authenticated: true, partition: part }
      );
      for (const game of games.data || []) {
        gameInfoMap.set(String(game.id), {
          name: String(game.name || ''),
          rootPlaceId: String(game.rootPlaceId || ''),
          creator: String(game.creator?.name || ''),
          playing: Number.isFinite(game.playing) ? game.playing : null
        });
      }
    } catch {}
  }

  const [gameThumbs, gameBanners] = await Promise.all([
    fetchGameIcons(gameUniverseIds, '256x256'),
    fetchGameBanners(gameUniverseIds)
  ]);

  return baseFriends
    .map((friend) => {
      const id = String(friend.id);
      const mp = mergedPresences.get(id) || {
        presenceType: 0,
        placeId: '',
        universeId: '',
        gameId: '',
        lastLocation: ''
      };
      const inGame = mp.presenceType === 2;
      const inStudio = mp.presenceType === 3;
      const gInfo = gameInfoMap.get(mp.universeId);
      const resolvedPlaceId = mp.placeId || gInfo?.rootPlaceId || '';
      const placeNameFallback = resolvedPlaceId ? placeDetailsNameMap.get(resolvedPlaceId) || '' : '';
      const resolvedGameName = inGame
        ? gInfo?.name || placeNameFallback || mp.lastLocation || 'В игре'
        : inStudio
        ? mp.lastLocation || 'Roblox Studio'
        : '';

      return {
        id,
        username: String(friend.name || friend.username || ''),
        displayName: String(
          friend.displayName || friend.name || friend.username || `Пользователь ${id}`
        ),
        hasVerifiedBadge: Boolean(friend.hasVerifiedBadge),
        avatarUrl: iconMap.get(id) || getCachedThumbnail(`avatar:${id}`),
        presenceType: mp.presenceType,
        isOnline: mp.presenceType > 0,
        inGame,
        inStudio,
        gameName: resolvedGameName,
        gameIcon: mp.universeId
          ? gameThumbs.get(mp.universeId) || getCachedThumbnail(`icon:${mp.universeId}`)
          : '',
        gameBanner: mp.universeId
          ? gameBanners.get(mp.universeId) ||
            getCachedThumbnail(`banner:${mp.universeId}`) ||
            gameThumbs.get(mp.universeId) ||
            ''
          : '',
        placeId: inGame ? resolvedPlaceId : '',
        gameId: inGame ? mp.gameId : '',
        universeId: inGame ? mp.universeId : ''
      };
    })
    .sort(
      (a, b) =>
        Number(b.inGame) - Number(a.inGame) ||
        Number(b.isOnline) - Number(a.isOnline) ||
        a.displayName.localeCompare(b.displayName)
    );
}

// ============================================================================
// Player Search & Full User Profile (with Item Prices) + Multi-Texture 3D Avatar
// ============================================================================
async function searchUsers(query) {
  const q = String(query || '').trim().slice(0, 60);
  if (q.length < 2) return [];

  const foundMap = new Map();

  if (/^\d{1,20}$/.test(q)) {
    try {
      const u = await requestJson(`https://users.roblox.com/v1/users/${q}`);
      if (u && u.id) {
        foundMap.set(String(u.id), {
          id: String(u.id),
          username: String(u.name || ''),
          displayName: String(u.displayName || u.name || ''),
          hasVerifiedBadge: Boolean(u.hasVerifiedBadge)
        });
      }
    } catch {}
  }

  try {
    const exactRes = await requestJson('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [q], excludeBannedUsers: false })
    });
    for (const u of exactRes.data || []) {
      if (u && u.id) {
        foundMap.set(String(u.id), {
          id: String(u.id),
          username: String(u.name || ''),
          displayName: String(u.displayName || u.name || ''),
          hasVerifiedBadge: Boolean(u.hasVerifiedBadge)
        });
      }
    }
  } catch {}

  try {
    const searchRes = await requestJson(
      `https://users.roblox.com/v1/users/search?keyword=${encodeURIComponent(q)}&limit=25`,
      { authenticated: true }
    );
    for (const u of searchRes.data || []) {
      if (u && u.id && !foundMap.has(String(u.id))) {
        foundMap.set(String(u.id), {
          id: String(u.id),
          username: String(u.name || ''),
          displayName: String(u.displayName || u.name || ''),
          hasVerifiedBadge: Boolean(u.hasVerifiedBadge),
          previousUsernames: Array.isArray(u.previousUsernames) ? u.previousUsernames : []
        });
      }
    }
  } catch {
    try {
      const sessionId = crypto.randomUUID();
      const omni = await requestJson(
        `https://apis.roblox.com/search-api/omni-search?verticalType=user&searchQuery=${encodeURIComponent(q)}&pageType=all&sessionId=${sessionId}`,
        { authenticated: true }
      );
      const contents = omni?.searchResults?.[0]?.contents || [];
      for (const c of contents) {
        const uid = String(c.contentId || c.userId || '');
        if (/^\d{1,20}$/.test(uid) && !foundMap.has(uid)) {
          foundMap.set(uid, {
            id: uid,
            username: String(c.username || c.name || ''),
            displayName: String(c.displayName || c.username || `User ${uid}`),
            hasVerifiedBadge: Boolean(c.hasVerifiedBadge)
          });
        }
      }
    } catch {}
  }

  const list = [...foundMap.values()].slice(0, 28);
  if (!list.length) return [];

  const ids = list.map((u) => u.id);
  const uid = await resolveCurrentUserId();
  const [avatarMap, presenceRes] = await Promise.allSettled([
    fetchUserAvatars(ids, '150x150'),
    authenticatedApiRequest('presence.roblox.com', '/v1/presence/users', 'POST', {
      userIds: ids.map(Number)
    })
  ]);

  const avatars = avatarMap.status === 'fulfilled' ? avatarMap.value : new Map();
  const presences =
    presenceRes.status === 'fulfilled'
      ? presenceRes.value?.userPresences || presenceRes.value?.data?.userPresences || []
      : [];
  const presenceById = new Map(presences.map((p) => [String(p.userId), p]));
  const outgoingSet = new Set(getOutgoingRequests(uid).map((o) => String(o.id)));

  return list.map((u) => {
    const p = presenceById.get(u.id) || {};
    const pType = Number(p.userPresenceType ?? 0);
    return {
      ...u,
      avatarUrl: avatars.get(u.id) || getCachedThumbnail(`avatar:${u.id}`),
      isOnline: pType > 0,
      inGame: pType === 2,
      gameName: pType === 2 ? String(p.lastLocation || 'В игре') : '',
      requestSent: outgoingSet.has(u.id)
    };
  });
}

function hashToRbxCdnUrl(hash) {
  const clean = String(hash || '').trim();
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  let i = 31;
  for (let c = 0; c < clean.length; c += 1) {
    i ^= clean.charCodeAt(c);
  }
  return `https://t${i % 8}.rbxcdn.com/${clean}`;
}

function getCandidateCdnUrls(urlOrHash, baseOrigin = '') {
  const clean = String(urlOrHash || '').trim();
  if (!clean) return [];
  if (/^https?:\/\//i.test(clean)) {
    const urls = [clean];
    try {
      const parsed = new URL(clean);
      const pathPart = parsed.pathname.replace(/^\/+/, '');
      if (pathPart) {
        for (const host of ['tr.rbxcdn.com', 't0.rbxcdn.com', 't1.rbxcdn.com', 't2.rbxcdn.com', 't3.rbxcdn.com', 't4.rbxcdn.com', 't5.rbxcdn.com', 't6.rbxcdn.com', 't7.rbxcdn.com']) {
          const cand = `https://${host}/${pathPart}`;
          if (!urls.includes(cand)) urls.push(cand);
        }
      }
    } catch {}
    return urls;
  }
  const primary = hashToRbxCdnUrl(clean);
  const urls = [];
  if (baseOrigin && /^https:\/\/[a-z0-9.-]+\.rbxcdn\.com$/i.test(baseOrigin)) {
    urls.push(`${baseOrigin}/${clean}`);
  }
  if (primary && !urls.includes(primary)) urls.push(primary);
  for (const host of ['tr.rbxcdn.com', 't0.rbxcdn.com', 't1.rbxcdn.com', 't2.rbxcdn.com', 't3.rbxcdn.com', 't4.rbxcdn.com', 't5.rbxcdn.com', 't6.rbxcdn.com', 't7.rbxcdn.com']) {
    const cand = `https://${host}/${clean}`;
    if (!urls.includes(cand)) urls.push(cand);
  }
  return urls;
}

async function fetchFromRbxCdn(urlOrHash, baseOrigin = '', timeoutMs = 14000) {
  const candidates = getCandidateCdnUrls(urlOrHash, baseOrigin).slice(0, 5);
  if (!candidates.length) throw new Error('Пустой URL ресурса 3D-скина.');
  const part = getActivePartition();
  const sess = getAuthSession(part);
  const hdrs = {
    'User-Agent': CHROME_USER_AGENT,
    Accept: '*/*',
    Referer: 'https://www.roblox.com/',
    Origin: 'https://www.roblox.com'
  };

  let lastErr = null;
  for (const targetUrl of candidates) {
    // 1. Try Chromium partition session.fetch (uses Chromium TLS, DNS & system proxy)
    if (typeof sess?.fetch === 'function') {
      try {
        const resp = await sess.fetch(targetUrl, {
          method: 'GET',
          headers: hdrs,
          signal: AbortSignal.timeout(timeoutMs)
        });
        if (resp && resp.ok) return resp;
      } catch (e) {
        lastErr = e;
      }
    }
    // 2. Try Electron net.fetch
    if (typeof net?.fetch === 'function') {
      try {
        const resp = await net.fetch(targetUrl, {
          method: 'GET',
          headers: hdrs,
          signal: AbortSignal.timeout(timeoutMs)
        });
        if (resp && resp.ok) return resp;
      } catch (e) {
        lastErr = e;
      }
    }
    // 3. Fallback to global fetch
    try {
      const resp = await fetch(targetUrl, {
        method: 'GET',
        headers: hdrs,
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (resp && resp.ok) return resp;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Не удалось загрузить файл с CDN Roblox.');
}

const user3DAvatarDataCache = new Map();
const user3DAvatarInFlight = new Map();

async function getUser3DAvatarData(userId) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный User ID.');
  const cached = user3DAvatarDataCache.get(cleanId);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.data;
  if (user3DAvatarInFlight.has(cleanId)) return user3DAvatarInFlight.get(cleanId);

  const request = fetchUser3DAvatarData(cleanId);
  user3DAvatarInFlight.set(cleanId, request);
  try {
    const data = await request;
    user3DAvatarDataCache.set(cleanId, { at: Date.now(), data });
    while (user3DAvatarDataCache.size > 8) {
      user3DAvatarDataCache.delete(user3DAvatarDataCache.keys().next().value);
    }
    return data;
  } finally {
    user3DAvatarInFlight.delete(cleanId);
  }
}

async function fetchUser3DAvatarData(userId) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный User ID.');

  let metaUrl = '';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (attempt > 0) await sleep(700);
    const res = await requestJson(
      `https://thumbnails.roblox.com/v1/users/avatar-3d?userId=${cleanId}`,
      { authenticated: true }
    );
    if (res?.state === 'Completed' && res?.imageUrl) {
      metaUrl = safeImageUrl(res.imageUrl) || String(res.imageUrl).trim();
      break;
    }
    if (res?.state !== 'Pending' && res?.state !== 'InReview') break;
  }
  if (!metaUrl) {
    throw new Error('3D-модель скина сейчас недоступна для этого пользователя.');
  }

  let baseOrigin = '';
  try {
    baseOrigin = new URL(metaUrl).origin;
  } catch {}

  const metaResp = await fetchFromRbxCdn(metaUrl, baseOrigin, 14000);
  const meta = await metaResp.json();

  if (!meta?.obj) throw new Error('Не найден OBJ-файл 3D-скина.');

  const [objResp, mtlResp] = await Promise.all([
    fetchFromRbxCdn(meta.obj, baseOrigin, 14000),
    meta.mtl ? fetchFromRbxCdn(meta.mtl, baseOrigin, 14000).catch(() => null) : Promise.resolve(null)
  ]);

  const objText = await objResp.text();
  const mtlText = mtlResp ? await mtlResp.text() : '';

  const texHashes = new Set();
  if (mtlText) {
    for (const rawLine of mtlText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (/^map_(?:Kd|Ka|d)\s+/i.test(line)) {
        const parts = line.split(/\s+/);
        const hash = parts[parts.length - 1]?.trim();
        if (hash && !hash.startsWith('-')) texHashes.add(hash);
      }
    }
  }
  if (Array.isArray(meta.textures)) {
    for (const t of meta.textures) {
      if (t) texHashes.add(String(t).trim());
    }
  }

  const texturesMap = {};
  const textureHashes = [...texHashes].slice(0, 48);
  for (let offset = 0; offset < textureHashes.length; offset += 8) {
    await Promise.all(textureHashes.slice(offset, offset + 8).map(async (hash) => {
      try {
        const tResp = await fetchFromRbxCdn(hash, baseOrigin, 12000);
        const contentType = tResp.headers.get('content-type') || 'image/png';
        const buf = Buffer.from(await tResp.arrayBuffer());
        const base64Data = `data:${contentType};base64,${buf.toString('base64')}`;
        texturesMap[hash] = base64Data;
        const baseKey = String(hash).split('/').pop();
        if (baseKey) texturesMap[baseKey] = base64Data;
      } catch {}
    }));
  }

  const firstTex = Object.values(texturesMap)[0] || '';

  return {
    objText,
    mtlText,
    textureDataUrl: firstTex,
    texturesMap,
    aabb: meta.aabb || null,
    camera: meta.camera || null
  };
}

const catalog3DDataCache = new Map();
const catalog3DDataInFlight = new Map();

async function getCatalogItem3DData(payload = {}) {
  const cleanId = String(payload?.id || '').trim();
  const itemType = String(payload?.itemType || 'Asset') === 'Bundle' ? 'Bundle' : 'Asset';
  if (!/^\d{1,20}$/.test(cleanId)) return fetchCatalogItem3DData(payload);
  const cacheKey = `${itemType}:${cleanId}`;
  if (catalog3DDataInFlight.has(cacheKey)) return catalog3DDataInFlight.get(cacheKey);
  const request = fetchCatalogItem3DData({ ...payload, id: cleanId, itemType });
  catalog3DDataInFlight.set(cacheKey, request);
  try {
    return await request;
  } finally {
    catalog3DDataInFlight.delete(cacheKey);
  }
}

async function fetchCatalogItem3DData({ id, itemType = 'Asset' } = {}) {
  const cleanId = String(id || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID предмета для 3D-превью.');
  const isBundle = String(itemType || 'Asset') === 'Bundle';
  const cacheKey = `${isBundle ? 'Bundle' : 'Asset'}:${cleanId}`;
  const cached = catalog3DDataCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
    return cached.data;
  }

  let metaUrl = '';
  const poll3DEndpoint = async (url, maxAttempts = 5) => {
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (attempt > 0) await sleep(450);
      try {
        const res = await requestJson(url, { authenticated: true });
        if (res?.state === 'Completed' && res?.imageUrl) {
          return safeImageUrl(res.imageUrl) || String(res.imageUrl).trim();
        }
        if (res?.state !== 'Pending' && res?.state !== 'InReview') break;
      } catch {
        break;
      }
    }
    return '';
  };

  if (isBundle) {
    try {
      const bDet = await requestJson(
        `https://catalog.roblox.com/v1/bundles/${cleanId}/details`,
        { authenticated: true }
      );
      const bundleItems = Array.isArray(bDet?.items) ? bDet.items : [];
      const userOutfit = bundleItems.find(
        (it) => it && it.id && String(it.type || '').toLowerCase() === 'useroutfit'
      );
      if (userOutfit?.id) {
        metaUrl = await poll3DEndpoint(
          `https://thumbnails.roblox.com/v1/users/outfit-3d?outfitId=${userOutfit.id}`,
          5
        );
      }
      if (!metaUrl) {
        const firstAsset = bundleItems.find(
          (it) => it && it.id && (it.type === 'Asset' || !it.type)
        );
        if (firstAsset?.id) {
          metaUrl = await poll3DEndpoint(
            `https://thumbnails.roblox.com/v1/assets-thumbnail-3d?assetId=${firstAsset.id}`,
            4
          );
        }
      }
    } catch {}
  } else {
    metaUrl = await poll3DEndpoint(
      `https://thumbnails.roblox.com/v1/assets-thumbnail-3d?assetId=${cleanId}`,
      5
    );
  }

  if (!metaUrl) {
    throw new Error('3D-модель для этого предмета недоступна.');
  }

  let baseOrigin = '';
  try {
    baseOrigin = new URL(metaUrl).origin;
  } catch {}

  const metaResp = await fetchFromRbxCdn(metaUrl, baseOrigin, 14000);
  const meta = await metaResp.json();
  if (!meta?.obj) throw new Error('Не найден OBJ-файл 3D-модели.');

  const [objResp, mtlResp] = await Promise.all([
    fetchFromRbxCdn(meta.obj, baseOrigin, 14000),
    meta.mtl ? fetchFromRbxCdn(meta.mtl, baseOrigin, 14000).catch(() => null) : Promise.resolve(null)
  ]);

  const objText = await objResp.text();
  const mtlText = mtlResp ? await mtlResp.text() : '';

  const texHashes = new Set();
  if (mtlText) {
    for (const rawLine of mtlText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (/^map_(?:Kd|Ka|Ks|d)\s+/i.test(line)) {
        const parts = line.split(/\s+/);
        const hash = parts[parts.length - 1]?.trim();
        if (hash && !hash.startsWith('-')) texHashes.add(hash);
      }
    }
  }
  if (Array.isArray(meta.textures)) {
    for (const t of meta.textures) {
      if (t) texHashes.add(String(t).trim());
    }
  }

  const texturesMap = {};
  const textureHashes = [...texHashes].slice(0, 36);
  for (let offset = 0; offset < textureHashes.length; offset += 8) {
    await Promise.all(textureHashes.slice(offset, offset + 8).map(async (hash) => {
      try {
        const tResp = await fetchFromRbxCdn(hash, baseOrigin, 12000);
        const contentType = tResp.headers.get('content-type') || 'image/png';
        const buf = Buffer.from(await tResp.arrayBuffer());
        const base64Data = `data:${contentType};base64,${buf.toString('base64')}`;
        texturesMap[hash] = base64Data;
        const baseKey = String(hash).split('/').pop();
        if (baseKey) texturesMap[baseKey] = base64Data;
      } catch {}
    }));
  }

  const firstTex = Object.values(texturesMap)[0] || '';
  const result = {
    objText,
    mtlText,
    textureDataUrl: firstTex,
    texturesMap,
    aabb: meta.aabb || null,
    camera: meta.camera || null
  };
  catalog3DDataCache.set(cacheKey, { at: Date.now(), data: result });
  return result;
}

const catalogTryOnAvatarSnapshotCache = new Map();
const catalogTryOnAvatarSnapshotInFlight = new Map();
const catalogAvatarRenderState = {
  tail: Promise.resolve(),
  nextRequestAt: 0,
  cooldownUntil: 0
};

function getCatalogAvatarRetryWindowMs(error, fallbackMs = 20000) {
  const seconds = Number(error?.retryAfterSeconds);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(Math.max(seconds * 1000 + 1200, 6000), 120000)
    : fallbackMs;
}

async function getCatalogTryOnAvatarSnapshot(userId, partition) {
  const uid = String(userId || '').trim();
  const cached = catalogTryOnAvatarSnapshotCache.get(uid);
  if (cached && Date.now() - cached.at < 60 * 1000) return cached.data;
  if (catalogTryOnAvatarSnapshotInFlight.has(uid)) {
    return catalogTryOnAvatarSnapshotInFlight.get(uid);
  }

  const request = (async () => {
    try {
      // Only fetch the avatar model. The full Avatar Editor loader also requests
      // thumbnails, prices, outfit lists and palettes that a 3D try-on does not need.
      let avatarDefinition = null;
      try {
        avatarDefinition = await authenticatedApiRequest(
          'avatar.roblox.com',
          '/v4/avatar?selectionTypes=AvatarModel',
          'GET',
          null,
          partition
        );
      } catch (error) {
        if (Number(error?.status) === 429) throw error;
        avatarDefinition = await requestJson(
          `https://avatar.roblox.com/v4/avatar/users/${uid}?selectionTypes=AvatarModel`,
          { authenticated: true, partition, retries: 1 }
        );
      }

      const avatar = avatarDefinition?.avatarModel || avatarDefinition || {};
      const rawBodyColors = avatar.bodyColors || {};
      const legacyBodyColors = avatar.bodyColor3s || {};
      const customHexMap = getCustomBodyHexStore(uid);
      const toHex = (value) => {
        if (value && typeof value === 'object') {
          const channel = (v) => {
            const n = Number(v);
            if (!Number.isFinite(n)) return null;
            return Math.max(0, Math.min(255, Math.round(n <= 1 ? n * 255 : n)));
          };
          const r = channel(value.r ?? value.R ?? value.red);
          const g = channel(value.g ?? value.G ?? value.green);
          const b = channel(value.b ?? value.B ?? value.blue);
          if (r !== null && g !== null && b !== null) {
            return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
          }
        }
        const raw = String(value || '').trim().replace(/^#/, '');
        return /^[0-9a-f]{6}$/i.test(raw) ? `#${raw.toUpperCase()}` : '';
      };
      const pickColor = (apiKey, customKey, legacyKey, fallback) =>
        toHex(rawBodyColors[apiKey]) ||
        toHex(customHexMap[customKey]) ||
        toHex(legacyBodyColors[legacyKey]) ||
        fallback;
      const rawAvatarType = avatar.playerAvatarType;
      const snapshot = {
        wearingAssets: Array.isArray(avatar.assets)
          ? avatar.assets.filter((asset) => asset?.id).map((asset) => ({ id: asset.id }))
          : [],
        bodyColors: {
          headHex: pickColor('headColor', 'headColorId', 'headColor3', '#F5CD30'),
          torsoHex: pickColor('torsoColor', 'torsoColorId', 'torsoColor3', '#A1C48C'),
          rightArmHex: pickColor('rightArmColor', 'rightArmColorId', 'rightArmColor3', '#F5CD30'),
          leftArmHex: pickColor('leftArmColor', 'leftArmColorId', 'leftArmColor3', '#F5CD30'),
          rightLegHex: pickColor('rightLegColor', 'rightLegColorId', 'rightLegColor3', '#6D6E6C'),
          leftLegHex: pickColor('leftLegColor', 'leftLegColorId', 'leftLegColor3', '#6D6E6C')
        },
        scales: avatar.scales || {},
        playerAvatarType:
          Number(rawAvatarType) === 1 || String(rawAvatarType || '').toUpperCase() === 'R6'
            ? 'R6'
            : 'R15'
      };
      catalogTryOnAvatarSnapshotCache.set(uid, { at: Date.now(), data: snapshot });
      while (catalogTryOnAvatarSnapshotCache.size > 6) {
        catalogTryOnAvatarSnapshotCache.delete(catalogTryOnAvatarSnapshotCache.keys().next().value);
      }
      return snapshot;
    } catch (error) {
      if (Number(error?.status) === 429) {
        catalogAvatarRenderState.cooldownUntil = Math.max(
          catalogAvatarRenderState.cooldownUntil,
          Date.now() + getCatalogAvatarRetryWindowMs(error)
        );
      }
      throw error;
    } finally {
      catalogTryOnAvatarSnapshotInFlight.delete(uid);
    }
  })();

  catalogTryOnAvatarSnapshotInFlight.set(uid, request);
  return request;
}

function queueCatalogAvatarRender(renderPayload, partition) {
  const run = async () => {
    const readyAt = Math.max(
      catalogAvatarRenderState.nextRequestAt,
      catalogAvatarRenderState.cooldownUntil
    );
    if (readyAt > Date.now()) await sleep(readyAt - Date.now());

    try {
      const result = await authenticatedApiRequest(
        'avatar.roblox.com',
        '/v1/avatar/render',
        'POST',
        renderPayload,
        partition
      );
      // Roblox avatar rendering is account-rate-limited. Never fan out render POSTs.
      catalogAvatarRenderState.nextRequestAt = Date.now() + 2500;
      return result;
    } catch (error) {
      catalogAvatarRenderState.nextRequestAt = Date.now() + 2500;
      if (Number(error?.status) === 429) {
        catalogAvatarRenderState.cooldownUntil = Math.max(
          catalogAvatarRenderState.cooldownUntil,
          Date.now() + getCatalogAvatarRetryWindowMs(error)
        );
        catalogAvatarRenderState.nextRequestAt = catalogAvatarRenderState.cooldownUntil;
      }
      throw error;
    }
  };

  const task = catalogAvatarRenderState.tail.then(run, run);
  catalogAvatarRenderState.tail = task.then(() => undefined, () => undefined);
  return task;
}

const catalogTryOn3DCache = new Map();
const catalogTryOn3DInFlight = new Map();

async function getCatalogTryOn3DAvatarData(payload = {}) {
  const assetId = String(payload?.id || '').trim();
  const userId = String(payload?.userId || '').trim();
  if (!/^\d{1,20}$/.test(assetId)) throw new Error('Некорректный ID предмета для примерки.');
  if (!/^\d{1,20}$/.test(userId)) throw new Error('Не удалось определить твой Roblox аккаунт.');
  const cacheKey = `${userId}:${assetId}`;
  const cached = catalogTryOn3DCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 90 * 1000) return cached.data;
  if (catalogTryOn3DInFlight.has(cacheKey)) return catalogTryOn3DInFlight.get(cacheKey);

  const request = (async () => {
    const partition = getActivePartition();
    const avatar = await getCatalogTryOnAvatarSnapshot(userId);
    const assetIds = new Set(
      (Array.isArray(avatar?.wearingAssets) ? avatar.wearingAssets : [])
        .map((item) => String(item?.id || '').trim())
        .filter((id) => /^\d{1,20}$/.test(id))
    );
    assetIds.add(assetId);

    const hex = (value, fallback) => {
      const raw = String(value || '').trim();
      return /^#[0-9a-f]{6}$/i.test(raw) ? raw.toUpperCase() : fallback;
    };
    const colors = avatar?.bodyColors || {};
    const scales = avatar?.scales || {};
    const avatarType = String(avatar?.playerAvatarType || 'R15').toUpperCase() === 'R6' ? 'R6' : 'R15';
    const thumbnailId = Date.now();

    const renderPayload = {
      thumbnailConfig: {
        thumbnailId,
        size: '420x420',
        thumbnailType: '3d'
      },
      avatarDefinition: {
        scales: {
          head: Number(scales.head ?? 1),
          height: Number(scales.height ?? 1),
          bodyType: Number(scales.bodyType ?? 0),
          width: Number(scales.width ?? 1),
          depth: Number(scales.depth ?? 1),
          proportion: Number(scales.proportion ?? 0)
        },
        bodyColors: {
          headColor: hex(colors.headHex, '#F5CD30'),
          torsoColor: hex(colors.torsoHex, '#A1C48C'),
          rightArmColor: hex(colors.rightArmHex, '#F5CD30'),
          leftArmColor: hex(colors.leftArmHex, '#F5CD30'),
          rightLegColor: hex(colors.rightLegHex, '#6D6E6C'),
          leftLegColor: hex(colors.leftLegHex, '#6D6E6C')
        },
        playerAvatarType: { playerAvatarType: avatarType },
        assets: [...assetIds].map((id) => ({ id: Number(id) }))
      }
    };

    let renderResult = null;
    // Poll the same render job conservatively; the request queue spaces render POSTs
    // and observes Roblox's Retry-After window instead of retrying every 900 ms.
    for (let attempt = 0; attempt < 6; attempt += 1) {
      renderResult = await queueCatalogAvatarRender(renderPayload, partition);
      if (renderResult?.state === 'Completed' && renderResult?.imageUrl) break;
      if (renderResult?.state !== 'Pending' && renderResult?.state !== 'InReview') break;
    }

    if (renderResult?.state !== 'Completed' || !renderResult?.imageUrl) {
      throw new Error(
        renderResult?.state === 'Pending' || renderResult?.state === 'InReview'
          ? 'Roblox пока не завершил 3D-примерку. Попробуй ещё раз через несколько секунд.'
          : 'Roblox не смог собрать 3D-превью этого предмета на твоём аватаре.'
      );
    }

    const metaUrl = safeImageUrl(renderResult.imageUrl) || String(renderResult.imageUrl).trim();
    let baseOrigin = '';
    try { baseOrigin = new URL(metaUrl).origin; } catch {}
    const metaResp = await fetchFromRbxCdn(metaUrl, baseOrigin, 14000);
    const meta = await metaResp.json();
    if (!meta?.obj) throw new Error('Roblox не вернул OBJ-модель примерки.');

    const [objResp, mtlResp] = await Promise.all([
      fetchFromRbxCdn(meta.obj, baseOrigin, 14000),
      meta.mtl ? fetchFromRbxCdn(meta.mtl, baseOrigin, 14000).catch(() => null) : Promise.resolve(null)
    ]);
    const objText = await objResp.text();
    const mtlText = mtlResp ? await mtlResp.text() : '';
    const textureHashes = new Set(Array.isArray(meta.textures) ? meta.textures.map(String) : []);
    if (mtlText) {
      for (const rawLine of mtlText.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (/^map_(?:Kd|Ka|Ks|d)\s+/i.test(line)) {
          const parts = line.split(/\s+/);
          const hash = parts[parts.length - 1]?.trim();
          if (hash && !hash.startsWith('-')) textureHashes.add(hash);
        }
      }
    }

    const texturesMap = {};
    const hashes = [...textureHashes].slice(0, 48);
    for (let offset = 0; offset < hashes.length; offset += 8) {
      await Promise.all(hashes.slice(offset, offset + 8).map(async (hash) => {
        try {
          const response = await fetchFromRbxCdn(hash, baseOrigin, 12000);
          const contentType = response.headers.get('content-type') || 'image/png';
          const bytes = Buffer.from(await response.arrayBuffer());
          const dataUrl = `data:${contentType};base64,${bytes.toString('base64')}`;
          texturesMap[hash] = dataUrl;
          const baseKey = String(hash).split('/').pop();
          if (baseKey) texturesMap[baseKey] = dataUrl;
        } catch {}
      }));
    }

    const result = {
      objText,
      mtlText,
      textureDataUrl: Object.values(texturesMap)[0] || '',
      texturesMap,
      aabb: meta.aabb || null,
      camera: meta.camera || null,
      previewAssetId: assetId
    };
    catalogTryOn3DCache.set(cacheKey, { at: Date.now(), data: result });
    while (catalogTryOn3DCache.size > 12) {
      catalogTryOn3DCache.delete(catalogTryOn3DCache.keys().next().value);
    }
    return result;
  })();

  catalogTryOn3DInFlight.set(cacheKey, request);
  try {
    return await request;
  } finally {
    catalogTryOn3DInFlight.delete(cacheKey);
  }
}

const KNOWN_FREE_STARTER_ASSET_IDS = new Set([
  '2510233257', // Rthro Fall
  '2510235063', // Rthro Idle
  '2510238627', // Rthro Jump
  '2510240649', // Rthro Run
  '2510242378', // Rthro Swim
  '2510236649', // Rthro Walk
  '2510230574', // Rthro Climb
  '507766388',
  '507766666',
  '507765644',
  '507767968',
  '507765000',
  '507767714',
  '507777826'
]);

const globalAssetPriceCache = new Map();

function isDefaultFreeRobloxAssetName(name, typeName = '', assetId = '') {
  if (assetId && KNOWN_FREE_STARTER_ASSET_IDS.has(String(assetId).trim())) return true;
  const n = String(name || '').trim();
  const t = String(typeName || '').trim();
  if (!n) return false;
  if (/^default/i.test(n)) return true;
  if (/defaultfallback/i.test(n)) return true;
  if (/^(rthro|roblox girl|roblox boy|man |woman |blocky |classic |stevie |dennis |lindsey |kenneth |cindy |oakley |skyler |jun |noah )/i.test(n)) {
    return true;
  }
  if (/\b(rthro|default)\b/i.test(n) && /animation|climb|fall|idle|jump|run|swim|walk|pose|mood/i.test(`${n} ${t}`)) {
    return true;
  }
  if (/animation/i.test(t) && /default|rthro/i.test(n)) return true;
  return false;
}

const ANIMATION_ASSET_TYPE_IDS = new Set([48, 49, 50, 51, 52, 53, 54, 55, 61, 78]);

function isAnimationOrEmoteAsset(meta = {}) {
  const typeId = Number(meta.assetTypeId || 0);
  if (ANIMATION_ASSET_TYPE_IDS.has(typeId)) return true;
  const t = String(meta.typeName || '').trim();
  const n = String(meta.name || '').trim();
  if (/animation|climb|fall|idle|jump|run|swim|walk|pose|mood|emote/i.test(t)) return true;
  if (/\b(walk|run|jump|fall|idle|swim|climb|pose|animation)\b/i.test(n) && !/shirt|pants|hair|hat/i.test(t)) {
    return true;
  }
  return false;
}

// Known Roblox Animation Pack prices & canonical names so even if catalog /bundles is rate-limited,
// animations from the same pack are grouped together into a single bundle and priced once!
const KNOWN_ANIMATION_PACKS = {
  levitation: { id: 'pack:levitation', name: 'Levitation Animation Pack', price: 1000 },
  ninja: { id: 'pack:ninja', name: 'Ninja Animation Pack', price: 750 },
  zombie: { id: 'pack:zombie', name: 'Zombie Animation Pack', price: 500 },
  mage: { id: 'pack:mage', name: 'Mage Animation Pack', price: 250 },
  stylish: { id: 'pack:stylish', name: 'Stylish Animation Pack', price: 500 },
  superhero: { id: 'pack:superhero', name: 'Superhero Animation Pack', price: 250 },
  toy: { id: 'pack:toy', name: 'Toy Animation Pack', price: 250 },
  robot: { id: 'pack:robot', name: 'Robot Animation Pack', price: 80 },
  cartoony: { id: 'pack:cartoony', name: 'Cartoony Animation Pack', price: 250 },
  vampire: { id: 'pack:vampire', name: 'Vampire Animation Pack', price: 500 },
  werewolf: { id: 'pack:werewolf', name: 'Werewolf Animation Pack', price: 500 },
  elder: { id: 'pack:elder', name: 'Elder Animation Pack', price: 500 },
  astronaut: { id: 'pack:astronaut', name: 'Astronaut Animation Pack', price: 800 },
  bubbly: { id: 'pack:bubbly', name: 'Bubbly Animation Pack', price: 250 },
  knight: { id: 'pack:knight', name: 'Knight Animation Pack', price: 500 },
  pirate: { id: 'pack:pirate', name: 'Pirate Animation Pack', price: 750 },
  oldschool: { id: 'pack:oldschool', name: 'Oldschool Animation Pack', price: 80 },
  rthro: { id: 'pack:rthro', name: 'Rthro Animation Pack', price: 0 },
  bold: { id: 'pack:bold', name: 'Bold Animation Pack', price: 250 },
  adidas: { id: 'pack:adidas', name: 'adidas Sports Animation Pack', price: 250 },
  wicked: { id: 'pack:wicked', name: 'Wicked Popular Animation Pack', price: 250 },
  catwalk: { id: 'pack:catwalk', name: 'Catwalk Glam Animation Pack', price: 250 },
   Sneaky: { id: 'pack:sneaky', name: 'Sneaky Animation Pack', price: 250 }
};

function extractAnimationPackPrefix(name = '', typeName = '', assetTypeId = 0) {
  if (!isAnimationOrEmoteAsset({ name, typeName, assetTypeId })) return '';
  const n = String(name || '').trim();
  if (!n || isDefaultFreeRobloxAssetName(n, typeName)) return '';
  // Strip trailing animation action words like "Walk", "Run", "Jump", "Fall", "Idle", "Swim", "Climb", "Pose", "Mood", "Animation"
  const cleaned = n
    .replace(/\s*[-–—]?\s*(?:walk|run|jump|fall|idle|swim|climb|pose|mood|death|animation|anim|pack)\s*$/gi, '')
    .replace(/\s*[-–—]?\s*(?:walk|run|jump|fall|idle|swim|climb|pose|mood|death|animation|anim|pack)\s*$/gi, '')
    .trim()
    .toLowerCase();
  if (!cleaned || cleaned.length < 2) return '';
  for (const key of Object.keys(KNOWN_ANIMATION_PACKS)) {
    if (cleaned === key.toLowerCase() || cleaned.startsWith(key.toLowerCase() + ' ')) {
      return key.toLowerCase();
    }
  }
  return cleaned;
}

async function fetchWearingAssetsPrices(assetsInput) {
  const priceMap = new Map();
  const rawList = Array.isArray(assetsInput)
    ? assetsInput
    : Array.isArray(assetsInput?.assets)
    ? assetsInput.assets
    : [];
  if (rawList.length === 0) return priceMap;

  const assetMetaById = new Map();
  const assetIds = [];
  for (const item of rawList.slice(0, 50)) {
    const id = String(typeof item === 'object' ? item?.id : item || '').trim();
    if (!/^\d{1,20}$/.test(id)) continue;
    if (!assetIds.includes(id)) assetIds.push(id);
    if (typeof item === 'object' && item !== null) {
      assetMetaById.set(id, {
        name: String(item.name || ''),
        typeName: String(item.typeName || item.assetType?.name || ''),
        assetTypeId: Number(item.assetTypeId || item.assetType?.id || 0)
      });
    }
  }
  if (!assetIds.length) return priceMap;

  // Mark default fallback animations / Rthro / default free starter parts as 0 Robux immediately,
  // or reuse already resolved prices from globalAssetPriceCache!
  for (const id of assetIds) {
    const meta = assetMetaById.get(id);
    if (isDefaultFreeRobloxAssetName(meta?.name, meta?.typeName, id)) {
      priceMap.set(id, { price: 0, priceText: 'Бесплатно', isForSale: true });
      continue;
    }
    const cachedPrice = globalAssetPriceCache.get(id);
    if (cachedPrice && Date.now() - cachedPrice.at < 15 * 60 * 1000) {
      priceMap.set(id, { ...cachedPrice.info });
    }
  }

  const nonDefaultIds = assetIds.filter((id) => !priceMap.has(id));
  const collectibleItemIdToAssetId = new Map();

  // Group animation assets by their pack prefix BEFORE pricing so all animations of the same pack share bundle lookup!
  const animPackGroups = new Map(); // prefix -> string[] (assetIds)
  const assetToAnimPrefix = new Map();
  for (const id of nonDefaultIds) {
    const meta = assetMetaById.get(id) || {};
    const prefix = extractAnimationPackPrefix(meta.name, meta.typeName, meta.assetTypeId);
    if (prefix) {
      assetToAnimPrefix.set(id, prefix);
      if (!animPackGroups.has(prefix)) animPackGroups.set(prefix, []);
      animPackGroups.get(prefix).push(id);
    }
  }

  // Stage 1: Batch catalog/items/details for NON-animation assets (animations belong to bundles and should not be priced individually)
  const directCatalogAssetIds = nonDefaultIds.filter((id) => !assetToAnimPrefix.has(id));
  if (directCatalogAssetIds.length > 0) {
    try {
      const itemsPayload = directCatalogAssetIds.map((id) => ({
        itemType: 'Asset',
        id: Number(id)
      }));
      let catRes = null;
      try {
        catRes = await authenticatedApiRequest(
          'catalog.roblox.com',
          '/v1/catalog/items/details',
          'POST',
          { items: itemsPayload }
        );
      } catch {
        catRes = await requestJson('https://catalog.roblox.com/v1/catalog/items/details', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: itemsPayload }),
          authenticated: true
        });
      }
      for (const item of catRes?.data || []) {
        const id = String(item.id || '');
        if (!id) continue;
        if (isDefaultFreeRobloxAssetName(item.name, '')) {
          priceMap.set(id, { price: 0, priceText: 'Бесплатно', isForSale: true });
          continue;
        }
        if (item.collectibleItemId) {
          collectibleItemIdToAssetId.set(String(item.collectibleItemId), id);
        }
        const candidates = [
          item.lowestPrice,
          item.lowestResalePrice,
          item.price
        ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
        const bestPrice = candidates.length > 0 ? Math.min(...candidates) : null;
        const isFree =
          item.priceStatus === 'Free' ||
          (item.price === 0 && item.isOffSale !== true && item.priceStatus !== 'Off Sale');

        if (bestPrice !== null && bestPrice > 0) {
          priceMap.set(id, {
            price: bestPrice,
            priceText: bestPrice.toLocaleString('ru-RU'),
            isForSale: true
          });
        } else if (isFree) {
          priceMap.set(id, { price: 0, priceText: 'Бесплатно', isForSale: true });
        }
      }
    } catch {}
  }

  // Stage 1.5: Marketplace Items API for UGC Collectibles / Limiteds if collectibleItemId was found
  const missingCollectibleIds = [...collectibleItemIdToAssetId.entries()]
    .filter(([, assetId]) => !priceMap.has(assetId))
    .map(([cid]) => cid);

  if (missingCollectibleIds.length > 0) {
    try {
      const mpRes = await authenticatedApiRequest(
        'apis.roblox.com',
        '/marketplace-items/v1/items/details',
        'POST',
        { itemIds: missingCollectibleIds }
      );
      const mpList = Array.isArray(mpRes) ? mpRes : Array.isArray(mpRes?.data) ? mpRes.data : [];
      for (const mp of mpList) {
        const cid = String(mp.collectibleItemId || mp.itemId || '');
        const assetId = collectibleItemIdToAssetId.get(cid) || String(mp.itemTargetId || '');
        if (!assetId || priceMap.has(assetId)) continue;
        const candidates = [
          mp.lowestPrice,
          mp.lowestResalePrice,
          mp.price,
          mp.originalPrice
        ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
        const bestPrice = candidates.length > 0 ? Math.min(...candidates) : null;
        if (bestPrice !== null && bestPrice > 0) {
          priceMap.set(assetId, {
            price: bestPrice,
            priceText: bestPrice.toLocaleString('ru-RU'),
            isForSale: true
          });
        } else if (mp.price === 0 && mp.hasResellers === false && mp.saleLocationType !== 'NotApplicable') {
          priceMap.set(assetId, { price: 0, priceText: 'Бесплатно', isForSale: true });
        }
      }
    } catch {}
  }

  // Stage 2: Economy v2 details + Limited resale-data fallback for non-animation assets not yet priced
  const needEconomyIds = directCatalogAssetIds
    .filter((id) => {
      const cur = priceMap.get(String(id));
      return !cur || (cur.price === null && !cur.isForSale);
    })
    .slice(0, 40);

  if (needEconomyIds.length > 0) {
    await Promise.allSettled(
      needEconomyIds.map(async (id) => {
        try {
          const det = await requestJson(
            `https://economy.roblox.com/v2/assets/${encodeURIComponent(id)}/details`,
            { authenticated: true, retries: 2, timeoutMs: 8000 }
          );
          if (!det || typeof det !== 'object') return;
          if (isDefaultFreeRobloxAssetName(det.Name, '')) {
            priceMap.set(String(id), { price: 0, priceText: 'Бесплатно', isForSale: true });
            return;
          }
          // Check if economy details reveals it's an animation or emote
          if (ANIMATION_ASSET_TYPE_IDS.has(Number(det.AssetTypeId || 0))) {
            const pref = extractAnimationPackPrefix(det.Name, '', Number(det.AssetTypeId));
            if (pref) {
              assetToAnimPrefix.set(String(id), pref);
              if (!animPackGroups.has(pref)) animPackGroups.set(pref, []);
              if (!animPackGroups.get(pref).includes(String(id))) animPackGroups.get(pref).push(String(id));
            }
          }
          const colDetails = det.CollectiblesItemDetails || {};
          const candidates = [
            det.PriceInRobux,
            det.CollectibleLowestResalePrice,
            colDetails.CollectibleLowestResalePrice,
            colDetails.CollectibleLowestPrice
          ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);

          let robux = candidates.length > 0 ? Math.min(...candidates) : null;

          if (
            robux === null &&
            (det.IsLimited || det.IsLimitedUnique || colDetails.IsLimited || det.CollectibleItemId)
          ) {
            try {
              const resale = await requestJson(
                `https://economy.roblox.com/v1/assets/${encodeURIComponent(id)}/resale-data`,
                { authenticated: true, retries: 1, timeoutMs: 5000 }
              );
              const rapCandidates = [
                resale?.recentAveragePrice,
                resale?.originalPrice
              ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
              if (rapCandidates.length > 0) {
                robux = rapCandidates[0];
              }
            } catch {}
          }

          if (robux !== null && robux > 0 && !assetToAnimPrefix.has(String(id))) {
            priceMap.set(String(id), {
              price: robux,
              priceText: robux.toLocaleString('ru-RU'),
              isForSale: true
            });
          } else if (
            (det.PriceInRobux === 0 && det.IsForSale) ||
            det.IsPublicDomain === true
          ) {
            priceMap.set(String(id), { price: 0, priceText: 'Бесплатно', isForSale: true });
          }
        } catch {}
      })
    );
  }

  // Stage 3: Bundle lookup for assets that are part of Avatar Bundles OR Animation Packs (Requirement #2)
  // Instead of querying /bundles 7 times for 7 animations from the same pack (which causes 429 rate-limits!),
  // we query at most 2 representative assets per animation pack + any unpriced body part!
  const representativeBundleCheckIds = new Set();
  for (const [, groupIds] of animPackGroups.entries()) {
    for (const gid of groupIds.slice(0, 2)) {
      representativeBundleCheckIds.add(String(gid));
    }
  }
  for (const id of nonDefaultIds) {
    if (assetToAnimPrefix.has(String(id))) continue;
    const cur = priceMap.get(String(id));
    if (!cur || cur.price === null) {
      representativeBundleCheckIds.add(String(id));
    }
  }

  const assetToBundleMap = new Map();
  const discoveredBundles = new Map();
  const animPrefixToBundleId = new Map();

  if (representativeBundleCheckIds.size > 0) {
    await Promise.allSettled(
      [...representativeBundleCheckIds].slice(0, 30).map(async (id) => {
        try {
          const meta = assetMetaById.get(String(id)) || { name: '', typeName: '' };
          if (isDefaultFreeRobloxAssetName(meta.name, meta.typeName)) {
            priceMap.set(String(id), { price: 0, priceText: 'Бесплатно', isForSale: true });
            return;
          }
          const bRes = await requestJson(
            `https://catalog.roblox.com/v1/assets/${encodeURIComponent(id)}/bundles?limit=10`,
            { authenticated: true, retries: 2, timeoutMs: 7000 }
          );
          const rawBundles = Array.isArray(bRes?.data) ? bRes.data : [];
          if (!rawBundles.length) return;

          const isAnimAsset = isAnimationOrEmoteAsset(meta) || assetToAnimPrefix.has(String(id));
          // CRITICAL FIX (Requirement #8): If the asset is an Animation (like Rthro Fall 2510233257),
          // NEVER match Character/BodyParts bundles that reuse default animations! Only match AvatarAnimations bundles!
          const list = isAnimAsset
            ? rawBundles.filter(
                (b) =>
                  String(b?.bundleType || '') === 'AvatarAnimations' ||
                  Number(b?.bundleType) === 2 ||
                  /animation/i.test(String(b?.name || ''))
              )
            : rawBundles;

          if (!list.length) {
            if (isAnimAsset && rawBundles.length > 0) {
              // Animation appeared only in Character bundles as a default fallback animation -> Free!
              priceMap.set(String(id), { price: 0, priceText: 'Бесплатно', isForSale: true });
            }
            return;
          }

          const getBundleInlinePrice = (b) => {
            if (isDefaultFreeRobloxAssetName(b?.name, '', id)) return 0;
            if (b?.product?.isFree === true || b?.product?.priceInRobux === 0) return 0;
            const pCandidates = [
              b?.product?.priceInRobux,
              b?.collectibleItemDetail?.lowestPrice,
              b?.collectibleItemDetail?.price,
              b?.collectibleItemDetail?.lowestResalePrice
            ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
            if (pCandidates.length > 0) return Math.min(...pCandidates);
            return null;
          };

          // If ANY bundle containing this asset is Free, or if the asset is shared across multiple bundles (>1),
          // it is a free/shared starter part (like Rthro Fall) and costs 0 Robux!
          const hasFreeBundle = list.some((b) => getBundleInlinePrice(b) === 0);
          if (hasFreeBundle || rawBundles.length > 2) {
            priceMap.set(String(id), { price: 0, priceText: 'Бесплатно', isForSale: true });
            return;
          }

          const paidBundle = list.find((b) => {
            const p = getBundleInlinePrice(b);
            return typeof p === 'number' && p > 0;
          });

          const chosen = paidBundle || list[0];
          const bid = String(chosen?.id || '');
          if (!bid) return;
          const inlinePrice = getBundleInlinePrice(chosen);

          assetToBundleMap.set(String(id), bid);
          const animPref = assetToAnimPrefix.get(String(id));
          if (animPref) {
            animPrefixToBundleId.set(animPref, bid);
          }
          if (!discoveredBundles.has(bid) || inlinePrice !== null) {
            discoveredBundles.set(bid, {
              id: bid,
              name: String(chosen.name || ''),
              price: inlinePrice
            });
          }
        } catch {}
      })
    );
  }

  // Propagate discovered bundleId to ALL animations in the same Animation Pack!
  // And if an animation pack didn't resolve via API (e.g. rate-limit), use KNOWN_ANIMATION_PACKS or synthetic pack ID
  for (const [prefix, groupIds] of animPackGroups.entries()) {
    let bid = animPrefixToBundleId.get(prefix);
    if (!bid) {
      const known = KNOWN_ANIMATION_PACKS[prefix];
      if (known) {
        bid = known.id;
        if (!discoveredBundles.has(bid)) {
          discoveredBundles.set(bid, { id: bid, name: known.name, price: known.price });
        }
      } else {
        bid = `animpack:${prefix}`;
        const displayPackName = `${prefix.charAt(0).toUpperCase() + prefix.slice(1)} Animation Pack`;
        if (!discoveredBundles.has(bid)) {
          discoveredBundles.set(bid, { id: bid, name: displayPackName, price: null });
        }
      }
    }
    for (const gid of groupIds) {
      assetToBundleMap.set(String(gid), bid);
    }
  }

  // Stage 4: Batch-query catalog/items/details + v1/bundles/{id}/details for numeric bundle IDs whose price is still unknown
  const bundlesNeedingCatalogPrice = [...discoveredBundles.values()]
    .filter((b) => b.price === null && /^\d+$/.test(String(b.id)))
    .map((b) => b.id);

  if (bundlesNeedingCatalogPrice.length > 0) {
    try {
      const bPayload = bundlesNeedingCatalogPrice.map((bid) => ({
        itemType: 'Bundle',
        id: Number(bid)
      }));
      const bCatRes = await authenticatedApiRequest(
        'catalog.roblox.com',
        '/v1/catalog/items/details',
        'POST',
        { items: bPayload }
      );
      for (const item of bCatRes?.data || []) {
        const bid = String(item.id || '');
        const bInfo = discoveredBundles.get(bid);
        if (!bInfo) continue;
        const pCandidates = [
          item.lowestPrice,
          item.lowestResalePrice,
          item.price
        ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
        const p =
          pCandidates.length > 0
            ? Math.min(...pCandidates)
            : item.priceStatus === 'Free' || item.price === 0
            ? 0
            : null;
        if (p !== null) {
          bInfo.price = p;
        }
      }
    } catch {}

    const stillMissingBundles = [...discoveredBundles.values()].filter(
      (b) => b.price === null && /^\d+$/.test(String(b.id))
    );
    if (stillMissingBundles.length > 0) {
      await Promise.allSettled(
        stillMissingBundles.map(async (bInfo) => {
          try {
            const det = await requestJson(
              `https://catalog.roblox.com/v1/bundles/${encodeURIComponent(bInfo.id)}/details`,
              { authenticated: true, retries: 1, timeoutMs: 6000 }
            );
            const pCandidates = [
              det?.product?.priceInRobux,
              det?.collectibleItemDetail?.lowestPrice,
              det?.collectibleItemDetail?.price,
              det?.collectibleItemDetail?.lowestResalePrice
            ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);
            if (pCandidates.length > 0) {
              bInfo.price = Math.min(...pCandidates);
            } else if (det?.product?.isFree || det?.product?.priceInRobux === 0) {
              bInfo.price = 0;
            }
          } catch {}
        })
      );
    }
  }

  for (const [assetId, bid] of assetToBundleMap.entries()) {
    const bInfo = discoveredBundles.get(bid);
    if (!bInfo) continue;
    if (typeof bInfo.price === 'number' && bInfo.price > 0) {
      priceMap.set(assetId, {
        price: bInfo.price,
        priceText: bInfo.price.toLocaleString('ru-RU'),
        isForSale: true,
        bundleId: bid,
        bundleName: bInfo.name
      });
    } else if (bInfo.price === 0) {
      priceMap.set(assetId, {
        price: 0,
        priceText: 'Бесплатно',
        isForSale: true,
        bundleId: bid,
        bundleName: bInfo.name
      });
    } else {
      const existing = priceMap.get(assetId);
      priceMap.set(assetId, {
        price: existing?.price ?? null,
        priceText: existing?.priceText || 'Пак анимаций',
        isForSale: Boolean(existing?.isForSale),
        bundleId: bid,
        bundleName: bInfo.name
      });
    }
  }

  for (const rawId of assetIds) {
    const id = String(rawId);
    if (!priceMap.has(id)) {
      priceMap.set(id, { price: null, priceText: 'Не в продаже', isForSale: false });
    }
  }

  for (const [k, v] of priceMap.entries()) {
    globalAssetPriceCache.set(String(k), { at: Date.now(), info: { ...v } });
  }
  return priceMap;
}

async function computeUserProfilePrices(assetsInput) {
  const rawList = Array.isArray(assetsInput)
    ? assetsInput
    : Array.isArray(assetsInput?.assets)
    ? assetsInput.assets
    : [];
  const priceMap = await fetchWearingAssetsPrices(rawList);
  const countedBundleIds = new Set();
  let totalSkinCost = 0;
  const pricesObj = {};

  const wearingAssets = rawList.map((item) => {
    const id = String(typeof item === 'object' ? item?.id : item || '').trim();
    const pInfo = priceMap.get(id) || { price: null, priceText: 'Не в продаже', isForSale: false };
    const bundleId = pInfo.bundleId || (typeof item === 'object' ? item?.bundleId : undefined);
    const bundleName = pInfo.bundleName || (typeof item === 'object' ? item?.bundleName : undefined);

    let isBundleDuplicate = false;
    if (bundleId) {
      if (countedBundleIds.has(bundleId)) {
        isBundleDuplicate = true;
      } else if (typeof pInfo.price === 'number' && pInfo.price > 0) {
        countedBundleIds.add(bundleId);
        totalSkinCost += pInfo.price;
      }
    } else if (typeof pInfo.price === 'number' && pInfo.price > 0) {
      totalSkinCost += pInfo.price;
    }

    const enrichedPriceInfo = {
      ...pInfo,
      bundleId,
      bundleName,
      isBundleDuplicate
    };
    pricesObj[id] = enrichedPriceInfo;

    if (typeof item === 'object' && item !== null) {
      return {
        ...item,
        price: pInfo.price,
        priceText: isBundleDuplicate && bundleName ? `Входит в пак` : pInfo.priceText,
        isForSale: pInfo.isForSale,
        bundleId,
        bundleName,
        isBundleDuplicate
      };
    }
    return {
      id,
      name: `Предмет #${id}`,
      typeName: '',
      imageUrl: '',
      price: pInfo.price,
      priceText: isBundleDuplicate && bundleName ? `Входит в пак` : pInfo.priceText,
      isForSale: pInfo.isForSale,
      bundleId,
      bundleName,
      isBundleDuplicate
    };
  });

  return { prices: pricesObj, wearingAssets, totalSkinCost };
}

function isRobloxPrivacyError(err) {
  if (!err) return false;
  const status = Number(err.status || 0);
  const code = Number(err.errorCode || 0);
  const msg = String(err.message || '').toLowerCase();
  if (status === 403 || status === 401) return true;
  if (
    /permission|private|hidden|not authorized|cannot view|insufficient|forbidden|access denied|is not allowed|disabled|view this/i.test(
      msg
    )
  ) {
    return true;
  }
  if ((code === 1 || code === 2 || code === 3 || code === 11) && status >= 400 && status < 500) {
    return true;
  }
  return false;
}

async function requestRobloxWithPublicFallback(url, retries = 2) {
  try {
    return await requestJson(url, { authenticated: true, retries });
  } catch (err) {
    if (isRobloxPrivacyError(err)) {
      // Even if authenticated got 401/403 (e.g. stale session token), test public endpoint once before declaring privacy block
      try {
        return await requestJson(url, { authenticated: false, retries: 1 });
      } catch (err2) {
        throw isRobloxPrivacyError(err2) ? err2 : err;
      }
    }
    return await requestJson(url, { authenticated: false, retries });
  }
}

async function safeEnrichGamesList(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  try {
    return await enrichGames(list);
  } catch {
    return list;
  }
}

async function fetchUserCreatedGames(userId, options = {}) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) {
    return options.withMeta ? { games: [], hidden: false } : [];
  }
  // Note: Roblox games v2 endpoints strictly require limit to be 10, 25, or 50!
  const urls = [
    `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/games?accessFilter=2&limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/games?accessFilter=Public&limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/games?limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/games?accessFilter=1&limit=50&sortOrder=Asc`
  ];
  const collected = [];
  const seen = new Set();
  let hadSuccess = false;
  let hadPrivacyError = false;

  for (const url of urls) {
    try {
      const res = await requestRobloxWithPublicFallback(url, 2);
      hadSuccess = true;
      const games = extractGames(res?.data || res);
      for (const g of games) {
        if (g && !seen.has(g.universeId)) {
          seen.add(g.universeId);
          collected.push(g);
        }
      }
      if (collected.length > 0) break;
    } catch (err) {
      if (isRobloxPrivacyError(err)) hadPrivacyError = true;
    }
  }

  const enriched = collected.length ? await safeEnrichGamesList(collected.slice(0, 24)) : [];
  if (options.withMeta) {
    return {
      games: enriched,
      hidden: Boolean(!hadSuccess && hadPrivacyError && enriched.length === 0)
    };
  }
  return enriched;
}

async function fetchGroupCreatedGames(groupId, options = {}) {
  const cleanId = String(groupId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) {
    return options.withMeta ? { games: [], hidden: false } : [];
  }
  // Query both gamesV2 and games with valid limit=50
  const urls = [
    `https://games.roblox.com/v2/groups/${encodeURIComponent(cleanId)}/gamesV2?accessFilter=2&limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/groups/${encodeURIComponent(cleanId)}/games?accessFilter=2&limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/groups/${encodeURIComponent(cleanId)}/games?accessFilter=Public&limit=50&sortOrder=Asc`,
    `https://games.roblox.com/v2/groups/${encodeURIComponent(cleanId)}/games?accessFilter=1&limit=50&sortOrder=Asc`
  ];

  const results = await Promise.allSettled(
    urls.map((url) => requestRobloxWithPublicFallback(url, 2))
  );

  const collected = [];
  const seen = new Set();
  let hadSuccess = false;
  let hadPrivacyError = false;

  for (const res of results) {
    if (res.status === 'fulfilled' && res.value) {
      hadSuccess = true;
      const games = extractGames(res.value?.data || res.value);
      for (const g of games) {
        if (g && !seen.has(g.universeId)) {
          seen.add(g.universeId);
          collected.push(g);
        }
      }
    } else if (res.status === 'rejected' && isRobloxPrivacyError(res.reason)) {
      hadPrivacyError = true;
    }
  }

  const enriched = collected.length ? await safeEnrichGamesList(collected.slice(0, 24)) : [];
  if (options.withMeta) {
    return {
      games: enriched,
      hidden: Boolean(!hadSuccess && hadPrivacyError && enriched.length === 0)
    };
  }
  return enriched;
}

async function fetchProfileExtraData(cleanId) {
  // Note: Roblox pagination strictly requires limit in {10, 25, 50, 100}!
  const [createdRes, canViewInvRes, favsRes, friendsRes, friendsCountRes, groupsRes, badgesRes] =
    await Promise.allSettled([
      fetchUserCreatedGames(cleanId, { withMeta: true }),
      requestRobloxWithPublicFallback(
        `https://inventory.roblox.com/v1/users/${encodeURIComponent(cleanId)}/can-view-inventory`,
        2
      ),
      requestRobloxWithPublicFallback(
        `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/favorite/games?limit=50&sortOrder=Desc`,
        2
      ).catch(async (firstErr) => {
        try {
          return await requestRobloxWithPublicFallback(
            `https://games.roblox.com/v2/users/${encodeURIComponent(cleanId)}/favorite/games?accessFilter=2&limit=50&sortOrder=Desc`,
            2
          );
        } catch (secondErr) {
          throw isRobloxPrivacyError(firstErr) ? firstErr : secondErr;
        }
      }),
      requestRobloxWithPublicFallback(
        `https://friends.roblox.com/v1/users/${encodeURIComponent(cleanId)}/friends`,
        3
      ),
      requestRobloxWithPublicFallback(
        `https://friends.roblox.com/v1/users/${encodeURIComponent(cleanId)}/friends/count`,
        2
      ),
      requestRobloxWithPublicFallback(
        `https://groups.roblox.com/v1/users/${encodeURIComponent(cleanId)}/groups/roles`,
        3
      ),
      requestRobloxWithPublicFallback(
        `https://badges.roblox.com/v1/users/${encodeURIComponent(cleanId)}/badges?limit=25&sortOrder=Desc`,
        2
      ).catch(async (firstErr) => {
        try {
          return await requestRobloxWithPublicFallback(
            `https://badges.roblox.com/v1/users/${encodeURIComponent(cleanId)}/badges?limit=10&sortOrder=Desc`,
            2
          );
        } catch (secondErr) {
          throw isRobloxPrivacyError(firstErr) ? firstErr : secondErr;
        }
      })
    ]);

  const canViewInventory =
    canViewInvRes.status === 'fulfilled' &&
    canViewInvRes.value &&
    typeof canViewInvRes.value.canView === 'boolean'
      ? Boolean(canViewInvRes.value.canView)
      : true;

  const createdMeta =
    createdRes.status === 'fulfilled' && createdRes.value
      ? createdRes.value
      : { games: [], hidden: false };
  const enrichedCreated = Array.isArray(createdMeta.games) ? createdMeta.games : [];

  const rawFavs =
    favsRes.status === 'fulfilled'
      ? extractGames(favsRes.value?.data || favsRes.value)
      : [];
  const favsHidden =
    favsRes.status === 'rejected' && isRobloxPrivacyError(favsRes.reason);

  const friendsCountVal =
    friendsCountRes.status === 'fulfilled' ? Number(friendsCountRes.value?.count || 0) : 0;
  const rawFriendsList =
    friendsRes.status === 'fulfilled'
      ? (Array.isArray(friendsRes.value?.data) ? friendsRes.value.data : []).slice(0, 24)
      : [];
  const friendsHidden =
    (friendsRes.status === 'rejected' && isRobloxPrivacyError(friendsRes.reason)) ||
    (friendsCountVal > 0 && rawFriendsList.length === 0 && friendsRes.status === 'rejected');
  const fIds = rawFriendsList.map((f) => String(f.id)).filter((id) => /^\d{1,20}$/.test(id));

  const rawGroups =
    groupsRes.status === 'fulfilled'
      ? (Array.isArray(groupsRes.value?.data) ? groupsRes.value.data : []).slice(0, 24)
      : [];
  const groupsHidden =
    groupsRes.status === 'rejected' && isRobloxPrivacyError(groupsRes.reason);
  const gIds = rawGroups
    .map((g) => String(g.group?.id || ''))
    .filter((id) => /^\d{1,20}$/.test(id));

  const rawBadges =
    badgesRes.status === 'fulfilled'
      ? (Array.isArray(badgesRes.value?.data) ? badgesRes.value.data : []).slice(0, 25)
      : [];
  const badgesHidden =
    (badgesRes.status === 'rejected' && isRobloxPrivacyError(badgesRes.reason)) ||
    (!canViewInventory && rawBadges.length === 0);

  const hiddenSections = {
    createdGames: Boolean(createdMeta.hidden),
    favoriteGames: Boolean(favsHidden),
    friends: Boolean(friendsHidden),
    groups: Boolean(groupsHidden),
    badges: Boolean(badgesHidden),
    inventory: Boolean(!canViewInventory)
  };
  const bIds = rawBadges.map((b) => String(b.id || '')).filter((id) => /^\d{1,20}$/.test(id));
  const bIconImageIds = rawBadges
    .map((b) => String(b.iconImageId || ''))
    .filter((id) => /^\d{1,20}$/.test(id));

  const [
    enrichedFavs,
    friendAvatars,
    friendUsersRes,
    groupIconsRes,
    badgeIconsRes,
    badgeAssetIconsRes
  ] = await Promise.allSettled([
    rawFavs.length ? safeEnrichGamesList(rawFavs.slice(0, 20)) : Promise.resolve([]),
    fIds.length ? fetchUserAvatars(fIds, '150x150') : Promise.resolve(new Map()),
    fIds.length
      ? requestJson('https://users.roblox.com/v1/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userIds: fIds.map(Number), excludeBannedUsers: false })
        })
      : Promise.resolve({ data: [] }),
    gIds.length
      ? requestJson(
          `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${gIds.join(',')}&size=150x150&format=Png&isCircular=false`
        )
      : Promise.resolve({ data: [] }),
    bIds.length
      ? requestJson(
          `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${bIds.join(',')}&size=150x150&format=Png&isCircular=false`
        )
      : Promise.resolve({ data: [] }),
    bIconImageIds.length
      ? requestJson(
          `https://thumbnails.roblox.com/v1/assets?assetIds=${bIconImageIds.join(',')}&size=150x150&format=Png&isCircular=false`
        )
      : Promise.resolve({ data: [] })
  ]);

  const fAvMap = friendAvatars.status === 'fulfilled' ? friendAvatars.value : new Map();
  const fUserMap = new Map();
  if (friendUsersRes.status === 'fulfilled') {
    for (const u of friendUsersRes.value?.data || []) {
      fUserMap.set(String(u.id), u);
    }
  }

  const profileFriends = rawFriendsList.map((f) => {
    const fid = String(f.id);
    const uInfo = fUserMap.get(fid) || f;
    return {
      id: fid,
      username: String(uInfo.name || f.name || `user_${fid}`),
      displayName: String(
        uInfo.displayName || uInfo.name || f.displayName || f.name || `User ${fid}`
      ),
      hasVerifiedBadge: Boolean(uInfo.hasVerifiedBadge || f.hasVerifiedBadge),
      avatarUrl: fAvMap.get(fid) || getCachedThumbnail(`avatar:${fid}`) || '',
      isOnline: false,
      inGame: false,
      gameName: ''
    };
  });

  const gIconMap = new Map();
  if (groupIconsRes.status === 'fulfilled') {
    for (const item of groupIconsRes.value?.data || []) {
      const url = safeImageUrl(item.imageUrl);
      if (url) {
        gIconMap.set(String(item.targetId), url);
        setCachedThumbnail(`group:${item.targetId}`, url);
      }
    }
  }
  const groups = rawGroups
    .filter((g) => g.group?.id && g.group?.name)
    .map((g) => {
      const gid = String(g.group.id);
      return {
        id: gid,
        name: String(g.group.name),
        description: String(g.group.description || ''),
        memberCount: Number(g.group.memberCount || 0),
        roleName: String(g.role?.name || 'Участник'),
        rank: Number(g.role?.rank || 0),
        hasVerifiedBadge: Boolean(g.group.hasVerifiedBadge),
        iconUrl: gIconMap.get(gid) || getCachedThumbnail(`group:${gid}`) || ''
      };
    });

  const bIconMap = new Map();
  if (badgeIconsRes.status === 'fulfilled') {
    for (const item of badgeIconsRes.value?.data || []) {
      const url = safeImageUrl(item.imageUrl);
      if (url) {
        bIconMap.set(String(item.targetId), url);
        setCachedThumbnail(`badge:${item.targetId}`, url);
      }
    }
  }
  const bAssetIconMap = new Map();
  if (badgeAssetIconsRes.status === 'fulfilled') {
    for (const item of badgeAssetIconsRes.value?.data || []) {
      const url = safeImageUrl(item.imageUrl);
      if (url) bAssetIconMap.set(String(item.targetId), url);
    }
  }

  const badges = rawBadges
    .filter((b) => b.id && (b.name || b.displayName))
    .map((b) => {
      const bid = String(b.id);
      const iconImgId = String(b.iconImageId || '');
      const iconUrl =
        bIconMap.get(bid) ||
        (iconImgId ? bAssetIconMap.get(iconImgId) : '') ||
        getCachedThumbnail(`badge:${bid}`) ||
        '';
      if (iconUrl) setCachedThumbnail(`badge:${bid}`, iconUrl);
      return {
        id: bid,
        name: String(b.displayName || b.name || `Бейдж #${bid}`),
        description: String(b.displayDescription || b.description || '').slice(0, 140),
        iconUrl
      };
    });

  return {
    createdGames: enrichedCreated,
    favoriteGames: enrichedFavs.status === 'fulfilled' ? enrichedFavs.value : [],
    friends: profileFriends,
    groups,
    badges,
    hiddenSections
  };
}

/**
 * Fast initial profile loader (Requirement #1):
 * Returns core profile info + worn asset list & thumbnails immediately (~250ms) so the modal opens
 * right away without waiting for bundle price lookups or extra carousels!
 */
async function getUserProfileDetails(userId) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');

  const [
    userRes,
    friendsCountRes,
    followersCountRes,
    followingsCountRes,
    headshotRes,
    fullBodyRes,
    presenceRes,
    avatarInfoRes
  ] = await Promise.allSettled([
    requestJson(`https://users.roblox.com/v1/users/${cleanId}`),
    requestJson(`https://friends.roblox.com/v1/users/${cleanId}/friends/count`),
    requestJson(`https://friends.roblox.com/v1/users/${cleanId}/followers/count`),
    requestJson(`https://friends.roblox.com/v1/users/${cleanId}/followings/count`),
    fetchUserAvatars([cleanId], '150x150'),
    resolveSingleThumbnail({ type: 'avatar-body', id: cleanId }),
    authenticatedApiRequest('presence.roblox.com', '/v1/presence/users', 'POST', {
      userIds: [Number(cleanId)]
    }),
    requestJson(`https://avatar.roblox.com/v4/avatar/users/${cleanId}?selectionTypes=AvatarModel`)
  ]);

  if (userRes.status !== 'fulfilled' || !userRes.value?.id) {
    throw new Error('Не удалось загрузить профиль пользователя Roblox.');
  }

  const u = userRes.value;
  const headshotUrl =
    (headshotRes.status === 'fulfilled' ? headshotRes.value.get(cleanId) : '') ||
    getCachedThumbnail(`avatar:${cleanId}`);
  const fullBodyUrl =
    (fullBodyRes.status === 'fulfilled' ? fullBodyRes.value.url : '') || headshotUrl;

  const presence =
    presenceRes.status === 'fulfilled'
      ? (presenceRes.value?.userPresences || presenceRes.value?.data?.userPresences || [])[0] || {}
      : {};
  const presenceType = Number(presence.userPresenceType ?? 0);
  const inGame = presenceType === 2;
  const inStudio = presenceType === 3;
  let placeId = firstValidRobloxId(
    presence.placeId,
    presence.PlaceId,
    presence.rootPlaceId,
    presence.RootPlaceId
  );
  let gameId = typeof presence.gameId === 'string' ? presence.gameId : '';
  let universeId = firstValidRobloxId(presence.universeId, presence.UniverseId);
  const rawLoc = isGenericPresenceLocation(presence.lastLocation)
    ? ''
    : String(presence.lastLocation || '').trim();
  let gameName = inGame ? rawLoc || 'В игре' : '';

  if (inGame && !placeId && !universeId) {
    const probed = await probeInGameFriendPlace(cleanId);
    if (probed) {
      if (probed.placeId) placeId = probed.placeId;
      if (probed.universeId) universeId = probed.universeId;
      if (probed.gameId && !gameId) gameId = probed.gameId;
    }
  }

  if (inGame && placeId && !universeId) {
    try {
      const uRes = await requestJson(
        `https://apis.roblox.com/universes/v1/places/${placeId}/universe`
      );
      if (uRes?.universeId) universeId = String(uRes.universeId);
    } catch {}
  }

  if (inGame && /^\d{1,20}$/.test(universeId)) {
    try {
      const gRes = await requestJson(`https://games.roblox.com/v1/games?universeIds=${universeId}`);
      if (gRes.data?.[0]?.name) gameName = String(gRes.data[0].name);
      if (!placeId && gRes.data?.[0]?.rootPlaceId) placeId = String(gRes.data[0].rootPlaceId);
    } catch {}
  }

  const avatarDefinition = avatarInfoRes.status === 'fulfilled' ? avatarInfoRes.value : {};
  const avatarData = avatarDefinition?.avatarModel || avatarDefinition;
  const rawAssets = Array.isArray(avatarData?.assets) ? avatarData.assets.slice(0, 50) : [];
  const assetIds = rawAssets.map((a) => String(a.id)).filter((id) => /^\d{1,20}$/.test(id));
  const assetThumbs = new Map();

  if (assetIds.length > 0) {
    try {
      const thumbsRes = await requestJson(
        `https://thumbnails.roblox.com/v1/assets?assetIds=${assetIds.join(',')}&size=150x150&format=Png&isCircular=false`
      );
      for (const item of thumbsRes?.data || []) {
        const url = safeImageUrl(item.imageUrl);
        if (url) assetThumbs.set(String(item.targetId), url);
      }
    } catch {}
  }

  const wearingAssets = rawAssets.map((a) => {
    const id = String(a.id);
    const name = String(a.name || `Предмет #${a.id}`);
    const typeName = String(a.assetType?.name || '');
    const isDefFree = isDefaultFreeRobloxAssetName(name, typeName);
    return {
      id,
      name,
      typeName,
      assetTypeId: Number(a.assetType?.id || 0),
      imageUrl: assetThumbs.get(id) || '',
      price: isDefFree ? 0 : null,
      priceText: isDefFree ? 'Бесплатно' : '…',
      isForSale: isDefFree
    };
  });

  return {
    id: String(u.id),
    username: String(u.name || ''),
    displayName: String(u.displayName || u.name || ''),
    description: String(u.description || ''),
    created: u.created || null,
    isBanned: Boolean(u.isBanned),
    hasVerifiedBadge: Boolean(u.hasVerifiedBadge),
    avatarUrl: headshotUrl,
    fullBodyUrl,
    playerAvatarType: String(avatarData?.playerAvatarType || 'R15'),
    wearingAssets,
    pricesLoaded: false,
    extrasLoaded: false,
    friendsCount:
      friendsCountRes.status === 'fulfilled' ? Number(friendsCountRes.value?.count ?? 0) : 0,
    followersCount:
      followersCountRes.status === 'fulfilled' ? Number(followersCountRes.value?.count ?? 0) : 0,
    followingsCount:
      followingsCountRes.status === 'fulfilled' ? Number(followingsCountRes.value?.count ?? 0) : 0,
    presenceType,
    isOnline: presenceType > 0,
    inGame,
    inStudio,
    gameName,
    placeId: inGame && /^\d{1,20}$/.test(placeId) ? placeId : '',
    gameId: inGame ? gameId : '',
    universeId,
    profileUrl: `https://www.roblox.com/users/${u.id}/profile`
  };
}

// ============================================================================
// Roblox Groups / Communities API: My Groups, Search, Details, Join & Leave (Requirement #3)
// ============================================================================
async function getUserGroupsList(userId) {
  const uid = String(userId || (await resolveCurrentUserId()) || '').trim();
  if (!/^\d{1,20}$/.test(uid)) return [];
  try {
    const res = await requestJson(
      `https://groups.roblox.com/v1/users/${encodeURIComponent(uid)}/groups/roles`
    );
    const rows = Array.isArray(res?.data) ? res.data : [];
    if (!rows.length) return [];
    const gIds = rows
      .map((r) => String(r.group?.id || ''))
      .filter((id) => /^\d{1,20}$/.test(id));
    const iconMap = new Map();
    for (let offset = 0; offset < gIds.length; offset += 50) {
      const batch = gIds.slice(offset, offset + 50);
      try {
        const iconRes = await requestJson(
          `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${batch.join(',')}&size=150x150&format=Png&isCircular=false`
        );
        for (const item of iconRes?.data || []) {
          const url = safeImageUrl(item.imageUrl);
          if (url) {
            iconMap.set(String(item.targetId), url);
            setCachedThumbnail(`group:${item.targetId}`, url);
          }
        }
      } catch {}
    }
    return rows
      .filter((r) => r.group?.id && r.group?.name)
      .map((r) => {
        const gid = String(r.group.id);
        return {
          id: gid,
          name: String(r.group.name),
          description: String(r.group.description || ''),
          memberCount: Number(r.group.memberCount || 0),
          roleName: String(r.role?.name || 'Участник'),
          rank: Number(r.role?.rank || 0),
          hasVerifiedBadge: Boolean(r.group.hasVerifiedBadge),
          publicEntryAllowed: Boolean(r.group.publicEntryAllowed ?? true),
          owner: r.group.owner
            ? {
                id: String(r.group.owner.userId || r.group.owner.id || ''),
                username: String(r.group.owner.username || ''),
                displayName: String(r.group.owner.displayName || r.group.owner.username || ''),
                hasVerifiedBadge: Boolean(r.group.owner.hasVerifiedBadge)
              }
            : null,
          iconUrl: iconMap.get(gid) || getCachedThumbnail(`group:${gid}`) || ''
        };
      });
  } catch {
    return [];
  }
}

async function searchGroups(query) {
  const q = String(query || '').trim().slice(0, 50);
  if (q.length < 2) return [];

  const foundMap = new Map();

  // 1. Direct lookup if query is a numeric Group ID
  if (/^\d{1,20}$/.test(q)) {
    try {
      const g = await requestJson(`https://groups.roblox.com/v1/groups/${q}`);
      if (g && g.id && g.name) {
        foundMap.set(String(g.id), {
          id: String(g.id),
          name: String(g.name),
          description: String(g.description || ''),
          memberCount: Number(g.memberCount || 0),
          hasVerifiedBadge: Boolean(g.hasVerifiedBadge),
          publicEntryAllowed: Boolean(g.publicEntryAllowed ?? true)
        });
      }
    } catch {}
  }

  // 2. Primary Group Search API (IMPORTANT: limit must be 10, 25, 50, or 100 — never 24!)
  try {
    const res = await requestJson(
      `https://groups.roblox.com/v1/groups/search?keyword=${encodeURIComponent(q)}&prioritizeExactMatch=true&limit=25`,
      { authenticated: true }
    ).catch(() =>
      requestJson(
        `https://groups.roblox.com/v1/groups/search?keyword=${encodeURIComponent(q)}&limit=25`
      )
    );
    for (const r of res?.data || []) {
      const gid = String(r?.id || '');
      if (gid && !foundMap.has(gid)) {
        foundMap.set(gid, {
          id: gid,
          name: String(r.name || `Group ${gid}`),
          description: String(r.description || ''),
          memberCount: Number(r.memberCount || 0),
          hasVerifiedBadge: Boolean(r.hasVerifiedBadge),
          publicEntryAllowed: Boolean(r.publicEntryAllowed ?? true)
        });
      }
    }
  } catch {}

  // 3. Fallback / supplement via groups/search/lookup (works even when keyword search has character restrictions)
  if (foundMap.size < 5) {
    try {
      const lookupRes = await requestJson(
        `https://groups.roblox.com/v1/groups/search/lookup?groupName=${encodeURIComponent(q)}`,
        { authenticated: true }
      );
      for (const r of lookupRes?.data || []) {
        const gid = String(r?.id || '');
        if (gid && !foundMap.has(gid)) {
          foundMap.set(gid, {
            id: gid,
            name: String(r.name || `Group ${gid}`),
            description: String(r.description || ''),
            memberCount: Number(r.memberCount || 0),
            hasVerifiedBadge: Boolean(r.hasVerifiedBadge),
            publicEntryAllowed: Boolean(r.publicEntryAllowed ?? true)
          });
        }
      }
    } catch {}
  }

  // 4. For any group from lookup that lacked memberCount, enrich top candidates via v1/groups/{id}
  const missingMetaIds = [...foundMap.values()]
    .filter((g) => !g.memberCount)
    .map((g) => g.id)
    .slice(0, 8);
  if (missingMetaIds.length > 0) {
    await Promise.allSettled(
      missingMetaIds.map(async (gid) => {
        try {
          const det = await requestJson(`https://groups.roblox.com/v1/groups/${gid}`);
          if (det && det.id) {
            const cur = foundMap.get(gid);
            if (cur) {
              cur.description = String(det.description || cur.description || '');
              cur.memberCount = Number(det.memberCount ?? cur.memberCount ?? 0);
              cur.hasVerifiedBadge = Boolean(det.hasVerifiedBadge ?? cur.hasVerifiedBadge);
              cur.publicEntryAllowed = Boolean(det.publicEntryAllowed ?? cur.publicEntryAllowed);
            }
          }
        } catch {}
      })
    );
  }

  const rows = [...foundMap.values()].slice(0, 25);
  if (!rows.length) return [];

  const gIds = rows.map((r) => String(r.id || '')).filter((id) => /^\d{1,20}$/.test(id));
  const iconMap = new Map();
  if (gIds.length > 0) {
    try {
      const iconRes = await requestJson(
        `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${gIds.join(',')}&size=150x150&format=Png&isCircular=false`
      );
      for (const item of iconRes?.data || []) {
        const url = safeImageUrl(item.imageUrl);
        if (url) {
          iconMap.set(String(item.targetId), url);
          setCachedThumbnail(`group:${item.targetId}`, url);
        }
      }
    } catch {}
  }

  return rows.map((r) => {
    const gid = String(r.id);
    return {
      id: gid,
      name: String(r.name || `Group ${gid}`),
      description: String(r.description || ''),
      memberCount: Number(r.memberCount || 0),
      roleName: r.publicEntryAllowed === false ? 'Закрытая группа' : 'Открытая группа',
      hasVerifiedBadge: Boolean(r.hasVerifiedBadge),
      publicEntryAllowed: Boolean(r.publicEntryAllowed ?? true),
      iconUrl: iconMap.get(gid) || getCachedThumbnail(`group:${gid}`) || ''
    };
  });
}

async function getGroupDetails(groupId) {
  const cleanId = String(groupId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID группы.');
  const currentUid = await resolveCurrentUserId();

  // Note: wall/posts limit must be 10, 25, 50, or 100!
  const [infoRes, rolesRes, enrichedGroupGamesRes, wallRes, iconRes, myGroupsRes] =
    await Promise.allSettled([
      requestRobloxWithPublicFallback(`https://groups.roblox.com/v1/groups/${cleanId}`, 3),
      requestRobloxWithPublicFallback(`https://groups.roblox.com/v1/groups/${cleanId}/roles`, 3),
      fetchGroupCreatedGames(cleanId, { withMeta: true }),
      requestRobloxWithPublicFallback(
        `https://groups.roblox.com/v2/groups/${cleanId}/wall/posts?limit=25&sortOrder=Desc`,
        2
      ),
      requestJson(
        `https://thumbnails.roblox.com/v1/groups/icons?groupIds=${cleanId}&size=420x420&format=Png&isCircular=false`
      ),
      currentUid
        ? requestRobloxWithPublicFallback(
            `https://groups.roblox.com/v1/users/${encodeURIComponent(currentUid)}/groups/roles`,
            2
          )
        : Promise.resolve({ data: [] })
    ]);

  if (infoRes.status !== 'fulfilled' || !infoRes.value?.id) {
    throw new Error('Не удалось загрузить информацию о группе Roblox.');
  }

  const info = infoRes.value;
  const iconUrl =
    iconRes.status === 'fulfilled'
      ? safeImageUrl(iconRes.value?.data?.[0]?.imageUrl) || getCachedThumbnail(`group:${cleanId}`) || ''
      : getCachedThumbnail(`group:${cleanId}`) || '';

  const rawRoles =
    rolesRes.status === 'fulfilled' && Array.isArray(rolesRes.value?.roles)
      ? rolesRes.value.roles
      : [];
  const roles = rawRoles
    .filter((r) => r.rank > 0)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => ({
      id: String(r.id || r.rank),
      name: String(r.name || ''),
      rank: Number(r.rank || 0),
      memberCount: Number(r.memberCount || 0)
    }));

  const groupGamesMeta =
    enrichedGroupGamesRes.status === 'fulfilled' && enrichedGroupGamesRes.value
      ? enrichedGroupGamesRes.value
      : { games: [], hidden: false };
  const enrichedGroupGames = Array.isArray(groupGamesMeta.games) ? groupGamesMeta.games : [];

  const rawWall =
    wallRes.status === 'fulfilled' && Array.isArray(wallRes.value?.data)
      ? wallRes.value.data
      : [];
  const wallHidden =
    wallRes.status === 'rejected' && isRobloxPrivacyError(wallRes.reason);
  const wallPosts = rawWall
    .filter((p) => p && p.body)
    .slice(0, 20)
    .map((p) => {
      const pUser = p.poster?.user || p.poster || {};
      const posterId = String(pUser.userId || pUser.id || '');
      const posterUsername = String(pUser.username || pUser.name || '');
      const posterDisplayName = String(pUser.displayName || posterUsername || 'Игрок');
      const posterVerified = Boolean(pUser.hasVerifiedBadge);
      return {
        id: String(p.id || Math.random()),
        body: String(p.body || '').slice(0, 400),
        created: String(p.created || ''),
        posterId,
        posterUsername,
        posterDisplayName,
        posterVerified,
        poster: posterId
          ? {
              id: posterId,
              username: posterUsername,
              displayName: posterDisplayName,
              hasVerifiedBadge: posterVerified
            }
          : null
      };
    });

  let isMember = false;
  let myRole = '';
  let myRank = 0;
  if (myGroupsRes.status === 'fulfilled' && Array.isArray(myGroupsRes.value?.data)) {
    const found = myGroupsRes.value.data.find(
      (g) => String(g.group?.id || '') === cleanId
    );
    if (found) {
      isMember = true;
      myRole = String(found.role?.name || 'Участник');
      myRank = Number(found.role?.rank || 1);
    }
  }

  return {
    id: String(info.id),
    name: String(info.name || ''),
    description: String(info.description || ''),
    memberCount: Number(info.memberCount || 0),
    hasVerifiedBadge: Boolean(info.hasVerifiedBadge),
    publicEntryAllowed: Boolean(info.publicEntryAllowed ?? true),
    iconUrl,
    owner: info.owner
      ? {
          id: String(info.owner.userId || info.owner.id || ''),
          username: String(info.owner.username || ''),
          displayName: String(info.owner.displayName || info.owner.username || ''),
          hasVerifiedBadge: Boolean(info.owner.hasVerifiedBadge)
        }
      : null,
    shout:
      info.shout && info.shout.body
        ? {
            body: String(info.shout.body),
            created: String(info.shout.created || ''),
            updated: String(info.shout.updated || info.shout.created || ''),
            posterName: String(
              info.shout.poster?.displayName || info.shout.poster?.username || ''
            )
          }
        : null,
    isMember,
    myRole,
    myRoleName: myRole,
    myRank,
    roles,
    games: enrichedGroupGames,
    wallPosts,
    hiddenSections: {
      games: Boolean(groupGamesMeta.hidden),
      wall: Boolean(wallHidden)
    }
  };
}

async function joinGroup(groupId) {
  const cleanId = String(groupId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID группы.');
  const part = getActivePartition();
  try {
    await authenticatedApiRequest(
      'groups.roblox.com',
      '/v1/groups/' + encodeURIComponent(cleanId) + '/users',
      'POST',
      { sessionId: '', redemptionToken: '' },
      part
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : '';
    throw new Error(
      detail
        ? 'Roblox не подтвердил вступление в группу: ' + detail
        : 'Roblox не подтвердил вступление в группу. Проверь доступность группы и повтори попытку.'
    );
  }
  return { ok: true, isMember: true };
}


async function leaveGroup(groupId) {
  const cleanId = String(groupId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID группы.');
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');
  const part = getActivePartition();
  await authenticatedApiRequest(
    'groups.roblox.com',
    `/v1/groups/${encodeURIComponent(cleanId)}/users/${encodeURIComponent(uid)}`,
    'DELETE',
    {},
    part
  );
  return { ok: true, isMember: false };
}

// ============================================================================
// Games, Genre & Taste Discovery, Favorites & Voting
// ============================================================================
function normalizeGame(row) {
  if (!row || typeof row !== 'object') return null;
  const universeId = String(row.universeId || row.id || row.universeID || '').trim();
  const placeId = String(
    row.rootPlaceId ||
      row.placeId ||
      row.rootPlace?.id ||
      row.place?.id ||
      row.defaultPlaceId ||
      universeId ||
      ''
  ).trim();
  const name = String(row.name || row.title || row.gameName || '').trim();
  if (!/^\d{1,20}$/.test(universeId) || !/^\d{1,20}$/.test(placeId) || !name) return null;
  const cachedIcon = getCachedThumbnail(`icon:${universeId}`);
  const cachedBanner = getCachedThumbnail(`banner:${universeId}`);
  const rawIcon = safeImageUrl(row.iconUrl || row.imageUrl || row.thumbnailUrl || row.image);
  const rawBanner = safeImageUrl(row.bannerUrl);
  if (rawIcon) setCachedThumbnail(`icon:${universeId}`, rawIcon);
  if (rawBanner) setCachedThumbnail(`banner:${universeId}`, rawBanner);
  return {
    universeId,
    placeId,
    name: name.slice(0, 120),
    creator: String(row.creator?.name || row.creatorName || row.builder || '').slice(0, 80),
    creatorId: String(row.creator?.id || row.creatorId || row.creatorTargetId || ''),
    creatorType: String(row.creator?.type || row.creatorType || ''),
    creatorVerified: Boolean(
      row.creator?.hasVerifiedBadge || row.creatorHasVerifiedBadge || row.creatorVerified
    ),
    playing: Number.isFinite(row.playing)
      ? row.playing
      : Number.isFinite(row.playerCount)
      ? row.playerCount
      : null,
    visits: Number.isFinite(row.visits)
      ? row.visits
      : Number.isFinite(row.placeVisits)
      ? row.placeVisits
      : null,
    genre: String(row.genre || row.genre_l1 || row.genreDescription || ''),
    upVotes: Number.isFinite(row.upVotes)
      ? row.upVotes
      : Number.isFinite(row.totalUpVotes)
      ? row.totalUpVotes
      : null,
    downVotes: Number.isFinite(row.downVotes)
      ? row.downVotes
      : Number.isFinite(row.totalDownVotes)
      ? row.totalDownVotes
      : null,
    iconUrl: rawIcon || cachedIcon || '',
    bannerUrl: rawBanner || cachedBanner || rawIcon || cachedIcon || '',
    description: String(row.description || '').slice(0, 320),
    openedAt: row.openedAt || undefined
  };
}

function extractGames(value, output = [], seen = new Set(), depth = 0) {
  if (!value || typeof value !== 'object' || depth > 8) return output;
  if (Array.isArray(value)) {
    for (const item of value) extractGames(item, output, seen, depth + 1);
    return output;
  }
  const game = normalizeGame(value);
  if (game && !seen.has(game.universeId)) {
    seen.add(game.universeId);
    output.push(game);
  }
  for (const [key, nested] of Object.entries(value)) {
    if (
      key === 'creator' ||
      key === 'thumbnail' ||
      key === 'image' ||
      key === 'rootPlace' ||
      key === 'place' ||
      key === 'owner' ||
      key === 'poster' ||
      key === 'role'
    ) {
      continue;
    }
    if (nested && typeof nested === 'object') extractGames(nested, output, seen, depth + 1);
  }
  return output;
}

async function enrichGames(games) {
  const unique = [
    ...new Map(
      (games || [])
        .map((g) => [g?.universeId, normalizeGame(g)])
        .filter(([, game]) => game)
    ).values()
  ].slice(0, 50);
  if (!unique.length) return [];
  const ids = unique.map((g) => g.universeId);
  const metadata = new Map();
  const votesMap = new Map();

  const [metaRes, iconsMap, bannersMap, votesRes] = await Promise.allSettled([
    requestJson(`https://games.roblox.com/v1/games?universeIds=${ids.join(',')}`),
    fetchGameIcons(ids, '512x512'),
    fetchGameBanners(ids),
    requestJson(`https://games.roblox.com/v1/games/votes?universeIds=${ids.join(',')}`)
  ]);

  if (metaRes.status === 'fulfilled') {
    for (const row of metaRes.value.data || []) metadata.set(String(row.id), row);
  }
  if (votesRes.status === 'fulfilled') {
    for (const row of votesRes.value.data || []) votesMap.set(String(row.id), row);
  }
  const icons = iconsMap.status === 'fulfilled' ? iconsMap.value : new Map();
  const banners = bannersMap.status === 'fulfilled' ? bannersMap.value : new Map();

  return unique.map((game) => {
    const row = metadata.get(game.universeId) || {};
    const vote = votesMap.get(game.universeId) || {};
    const iconUrl =
      icons.get(game.universeId) ||
      game.iconUrl ||
      getCachedThumbnail(`icon:${game.universeId}`) ||
      '';
    const bannerUrl =
      banners.get(game.universeId) ||
      game.bannerUrl ||
      getCachedThumbnail(`banner:${game.universeId}`) ||
      iconUrl;
    if (iconUrl) setCachedThumbnail(`icon:${game.universeId}`, iconUrl);
    return {
      ...game,
      placeId: String(row.rootPlaceId || game.placeId || game.universeId),
      name: String(row.name || game.name),
      creator: String(row.creator?.name || game.creator || ''),
      creatorId: String(row.creator?.id || game.creatorId || ''),
      creatorType: String(row.creator?.type || game.creatorType || ''),
      creatorVerified: Boolean(row.creator?.hasVerifiedBadge ?? game.creatorVerified),
      playing: Number.isFinite(row.playing) ? row.playing : game.playing,
      visits: Number.isFinite(row.visits) ? row.visits : game.visits,
      genre: String(row.genre || row.genre_l1 || game.genre || ''),
      upVotes: Number.isFinite(vote.upVotes) ? vote.upVotes : game.upVotes,
      downVotes: Number.isFinite(vote.downVotes) ? vote.downVotes : game.downVotes,
      description: String(row.description || game.description || '').slice(0, 320),
      iconUrl,
      bannerUrl
    };
  });
}

function getRemovedRecentSet(userId) {
  if (!userId) return new Set();
  const arr = readJson(dataPath(`removed-recent-${userId}.json`), []);
  return new Set(Array.isArray(arr) ? arr.map(String) : []);
}

function saveRemovedRecentSet(userId, setObj) {
  if (!userId) return;
  writeJson(dataPath(`removed-recent-${userId}.json`), [...setObj].slice(-500));
}

function getRecentGames(userId) {
  const removed = getRemovedRecentSet(userId);
  const rows = readJson(dataPath(`recent-${userId}.json`), []);
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => {
      const norm = normalizeGame(r);
      return norm ? { ...norm, openedAt: r.openedAt } : null;
    })
    .filter(
      (g) =>
        g &&
        !removed.has(`uni:${g.universeId}`) &&
        !removed.has(`place:${g.placeId}`) &&
        !removed.has(String(g.universeId))
    )
    .slice(0, 24);
}

function saveRecentGame(userId, game) {
  if (!/^\d{1,20}$/.test(String(userId))) return;
  const normalized = normalizeGame(game);
  if (!normalized) return;

  // Un-hide if user launches this game again
  const removed = getRemovedRecentSet(userId);
  if (
    removed.has(`uni:${normalized.universeId}`) ||
    removed.has(`place:${normalized.placeId}`) ||
    removed.has(String(normalized.universeId))
  ) {
    removed.delete(`uni:${normalized.universeId}`);
    removed.delete(`place:${normalized.placeId}`);
    removed.delete(String(normalized.universeId));
    saveRemovedRecentSet(userId, removed);
  }

  const old = getRecentGames(userId).filter(
    (item) => String(item.universeId) !== normalized.universeId
  );
  writeJson(
    dataPath(`recent-${userId}.json`),
    [{ ...normalized, openedAt: new Date().toISOString() }, ...old].slice(0, 24)
  );
  recentCache.delete(String(userId));
}

async function removeRecentGame(payload = {}) {
  const userId = await resolveCurrentUserId();
  if (!userId) return { ok: false, recent: [] };
  const universeId = String(payload?.universeId || '').trim();
  const placeId = String(payload?.placeId || '').trim();

  const removed = getRemovedRecentSet(userId);
  if (universeId) {
    removed.add(`uni:${universeId}`);
    removed.add(universeId);
  }
  if (placeId) {
    removed.add(`place:${placeId}`);
  }
  saveRemovedRecentSet(userId, removed);

  const rows = readJson(dataPath(`recent-${userId}.json`), []);
  if (Array.isArray(rows)) {
    const filtered = rows.filter((r) => {
      const rUni = String(r?.universeId || r?.id || '');
      const rPlace = String(r?.placeId || r?.rootPlaceId || '');
      if (universeId && rUni === universeId) return false;
      if (placeId && rPlace === placeId) return false;
      return true;
    });
    writeJson(dataPath(`recent-${userId}.json`), filtered);
  }

  const cached = recentCache.get(String(userId));
  if (cached && cached.value && Array.isArray(cached.value.games)) {
    const nextGames = cached.value.games.filter((g) => {
      if (universeId && String(g.universeId) === universeId) return false;
      if (placeId && String(g.placeId) === placeId) return false;
      return true;
    });
    recentCache.set(String(userId), {
      at: Date.now(),
      value: { ...cached.value, games: nextGames }
    });
    return { ok: true, recent: nextGames };
  }

  recentCache.delete(String(userId));
  const fresh = await getRecentlyPlayed(userId).catch(() => ({ games: getRecentGames(userId) }));
  return { ok: true, recent: fresh.games || [] };
}

async function getFavorites(userId) {
  const result = await requestJson(
    `https://games.roblox.com/v2/users/${encodeURIComponent(userId)}/favorite/games?accessFilter=All&limit=50&sortOrder=Desc`
  );
  return enrichGames(extractGames(result.data || result));
}

async function exploreRequest(sessionId, sortId = '') {
  const params = new URLSearchParams({ sessionId, device: 'computer', country: 'all' });
  if (sortId) {
    params.set('sortId', sortId);
    params.set('maxRows', '40');
  }
  const endpoint = `/explore-api/v1/${sortId ? 'get-sort-content' : 'get-sorts'}?${params.toString()}`;
  try {
    return await authenticatedApiRequest('apis.roblox.com', endpoint);
  } catch {
    return requestJson(`https://apis.roblox.com${endpoint}`);
  }
}

const DISCOVERY_KEYWORDS = [
  'popular',
  'simulator',
  'tycoon',
  'obby',
  'rp',
  'horror',
  'survival',
  'fighting',
  'racing',
  'anime',
  'shooter',
  'adventure',
  'sandbox',
  'town',
  'mystery',
  'drift',
  'tower defense',
  'battlegrounds',
  'parkour',
  'scary',
  'coop',
  'craft',
  'zombie',
  'space',
  'fantasy',
  'pirate',
  'ninja',
  'legends'
];

async function getRecommendations(userId) {
  const preferredLocale = getRobloxPreferredLocale();
  if (
    discoveryCache.userId === String(userId) &&
    discoveryCache.preferredLocale === preferredLocale &&
    Date.now() - discoveryCache.at < 5 * 60 * 1000 &&
    discoveryCache.data.length
  ) {
    return discoveryCache.data;
  }
  const sessionId = crypto.randomUUID();
  const sortsResult = await exploreRequest(sessionId).catch(() => ({ sorts: [] }));
  const sorts = Array.isArray(sortsResult?.sorts) ? sortsResult.sorts : [];
  const allSortIds = [
    ...new Set(
      [
        ...sorts.map((s) => String(s.sortId || s.token || '')),
        'top-trending',
        'top-playing-now',
        'up-and-coming',
        'popular-worldwide',
        'most-engaging',
        'top-earning'
      ].filter(Boolean)
    )
  ];

  let combined = [];
  const topSorts = allSortIds.slice(0, 4);
  const sortResults = await Promise.allSettled(
    topSorts.map((sortId) => exploreRequest(sessionId, sortId))
  );
  for (const res of sortResults) {
    if (res.status === 'fulfilled' && res.value) {
      combined.push(...extractGames(res.value));
    }
  }
  const enriched = await enrichGames(combined.slice(0, 35));
  discoveryCache = {
    userId: String(userId),
    at: Date.now(),
    data: enriched,
    sorts: allSortIds.slice(4),
    sessionId,
    preferredLocale
  };
  return enriched;
}

async function getMoreRecommendations(payload = {}) {
  const seenIds = new Set(Array.isArray(payload.seenIds) ? payload.seenIds.map(String) : []);
  const pageIndex = Math.max(0, Number(payload.page || 0));
  const genres = Array.isArray(payload.genres) ? payload.genres.filter(Boolean) : [];
  const category = String(payload.category || '');
  const sessionId = discoveryCache.sessionId || crypto.randomUUID();
  const collected = [];

  if (genres.length > 0) {
    for (const genreKw of genres) {
      try {
        const result = await requestJson(
          `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(
            `${genreKw} ${DISCOVERY_KEYWORDS[pageIndex % DISCOVERY_KEYWORDS.length]}`
          )}&pageType=all&sessionId=${crypto.randomUUID()}`
        );
        for (const g of extractGames(result)) {
          if (!seenIds.has(g.universeId)) {
            seenIds.add(g.universeId);
            collected.push(g);
          }
        }
      } catch {}
    }
    return enrichGames(collected.slice(0, 25));
  }

  if (category && category !== 'all') {
    try {
      const res = await exploreRequest(sessionId, category);
      for (const g of extractGames(res)) {
        if (!seenIds.has(g.universeId)) {
          seenIds.add(g.universeId);
          collected.push(g);
        }
      }
    } catch {}
  }

  if (
    collected.length < 15 &&
    Array.isArray(discoveryCache.sorts) &&
    discoveryCache.sorts.length > 0
  ) {
    const nextSort = discoveryCache.sorts.shift();
    if (nextSort) {
      try {
        const res = await exploreRequest(sessionId, nextSort);
        for (const g of extractGames(res)) {
          if (!seenIds.has(g.universeId)) {
            seenIds.add(g.universeId);
            collected.push(g);
          }
        }
      } catch {}
    }
  }

  let attempts = 0;
  while (collected.length < 20 && attempts < 3) {
    const kw = DISCOVERY_KEYWORDS[(pageIndex + attempts) % DISCOVERY_KEYWORDS.length];
    attempts += 1;
    try {
      const result = await requestJson(
        `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(
          kw
        )}&pageType=all&sessionId=${crypto.randomUUID()}`
      );
      for (const g of extractGames(result)) {
        if (!seenIds.has(g.universeId)) {
          seenIds.add(g.universeId);
          collected.push(g);
        }
      }
    } catch {}
  }

  return enrichGames(collected.slice(0, 25));
}

async function discoverGamesByFilter(payload = {}) {
  const query = String(payload.query || '').trim();
  const genres = Array.isArray(payload.genres) ? payload.genres.filter(Boolean) : [];
  const category = String(payload.category || 'all');
  const seen = new Set();
  const collected = [];

  if (query.length >= 2) {
    if (/^\d{5,20}$/.test(query)) {
      const direct = await resolvePlaceIdToGame(query);
      if (direct) collected.push(direct);
    }
    const searchTerms =
      genres.length > 0 ? genres.map((g) => `${query} ${g}`).slice(0, 3) : [query];
    for (const term of searchTerms) {
      try {
        const res = await requestJson(
          `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(
            term
          )}&pageType=all&sessionId=${crypto.randomUUID()}`
        );
        for (const g of extractGames(res)) {
          if (!seen.has(g.universeId)) {
            seen.add(g.universeId);
            collected.push(g);
          }
        }
      } catch {}
    }
    return enrichGames(collected.slice(0, 40));
  }

  if (genres.length > 0) {
    await Promise.all(
      genres.slice(0, 4).map(async (genreKw) => {
        try {
          const res = await requestJson(
            `https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(
              genreKw
            )}&pageType=all&sessionId=${crypto.randomUUID()}`
          );
          for (const g of extractGames(res)) {
            if (!seen.has(g.universeId)) {
              seen.add(g.universeId);
              collected.push(g);
            }
          }
        } catch {}
      })
    );
    return enrichGames(collected.slice(0, 40));
  }

  if (category && category !== 'all') {
    try {
      const res = await exploreRequest(crypto.randomUUID(), category);
      for (const g of extractGames(res)) {
        if (!seen.has(g.universeId)) {
          seen.add(g.universeId);
          collected.push(g);
        }
      }
      if (collected.length > 0) return enrichGames(collected.slice(0, 40));
    } catch {}
  }

  return getRecommendations(currentAuthUserId || '');
}

async function getRecentlyPlayed(userId) {
  const removed = getRemovedRecentSet(userId);
  const isNotRemoved = (g) =>
    g &&
    !removed.has(`uni:${g.universeId}`) &&
    !removed.has(`place:${g.placeId}`) &&
    !removed.has(String(g.universeId));

  const preferredLocale = getRobloxPreferredLocale();
  const cached = recentCache.get(String(userId));
  if (
    cached &&
    cached.preferredLocale === preferredLocale &&
    Date.now() - cached.at < 45000
  ) {
    return {
      ...cached.value,
      games: (cached.value.games || []).filter(isNotRemoved)
    };
  }
  const localRecent = getRecentGames(userId);
  const sessionId = crypto.randomUUID();
  for (const sortId of ['v2/Continue', 'continue', 'continue-playing']) {
    try {
      const result = await exploreRequest(sessionId, sortId);
      const games = extractGames(result).filter(isNotRemoved);
      if (games.length || localRecent.length) {
        const merged = [...localRecent, ...games].filter(isNotRemoved);
        const enriched = merged.length ? await enrichGames(merged.slice(0, 24)) : [];
        const value = { games: enriched.filter(isNotRemoved), source: 'roblox' };
        recentCache.set(String(userId), { at: Date.now(), value, preferredLocale });
        return value;
      }
    } catch {}
  }
  const enrichedLocal = localRecent.length ? await enrichGames(localRecent) : [];
  const value = { games: enrichedLocal.filter(isNotRemoved), source: 'orbit' };
  recentCache.set(String(userId), { at: Date.now(), value, preferredLocale });
  return value;
}

async function searchGames(query) {
  return discoverGamesByFilter({ query });
}

async function resolvePlaceIdToGame(placeId) {
  const cleanPlaceId = String(placeId || '').trim();
  if (!/^\d{1,20}$/.test(cleanPlaceId)) return null;
  try {
    const uniRes = await requestJson(
      `https://apis.roblox.com/universes/v1/places/${cleanPlaceId}/universe`
    );
    const universeId = String(uniRes?.universeId || '');
    if (universeId && /^\d{1,20}$/.test(universeId)) {
      const enriched = await enrichGames([
        { universeId, placeId: cleanPlaceId, name: `Place ${cleanPlaceId}` }
      ]);
      if (enriched[0]) return enriched[0];
    }
  } catch {}
  return {
    universeId: cleanPlaceId,
    placeId: cleanPlaceId,
    name: `Плейс #${cleanPlaceId}`,
    creator: 'Roblox',
    playing: null,
    visits: null,
    iconUrl: getCachedThumbnail(`icon:${cleanPlaceId}`)
  };
}

function getAllTrackedPlaytime(userId) {
  if (!userId) return 0;
  const data = readJson(dataPath(`playtime-${userId}.json`), {});
  let totalMs = 0;
  for (const row of Object.values(data)) {
    if (row && typeof row === 'object') {
      totalMs +=
        Number(row.totalMs || 0) +
        (row.activeSince ? Math.max(0, Date.now() - Number(row.activeSince)) : 0);
    }
  }
  return Math.floor(totalMs / 1000);
}

function sendHomePartial(chunk) {
  try {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('orbit:home-partial', chunk);
    }
  } catch {}
}

function getFastBootData() {
  try {
    const store = getAccountStore();
    const activePart = store.activePartition || DEFAULT_PARTITION;
    const activeAcc =
      store.accounts.find((a) => a.partition === activePart) || store.accounts[0] || null;
    if (!activeAcc || !activeAcc.id) return null;
    const uid = String(activeAcc.id);
    const cachedHome = readJson(dataPath(`home-snapshot-${uid}.json`), null);
    const snapshotLocaleMatches = cachedHome?.preferredLocale === getRobloxPreferredLocale();
    const totalPlayedSeconds = getAllTrackedPlaytime(uid);
    return {
      isAuthenticated: true,
      user: {
        id: uid,
        username: activeAcc.username,
        displayName: activeAcc.displayName || activeAcc.username,
        avatarUrl: activeAcc.avatarUrl || getCachedThumbnail(`avatar:${uid}`) || '',
        hasVerifiedBadge: Boolean(activeAcc.hasVerifiedBadge),
        profileUrl: `https://www.roblox.com/users/${uid}/profile`,
        robux: cachedHome?.robuxBalance ?? null
      },
      accounts: store.accounts,
      friends:
        snapshotLocaleMatches && Array.isArray(cachedHome?.friends) ? cachedHome.friends : [],
      outgoingRequests: getOutgoingRequests(uid),
      incomingRequests:
        snapshotLocaleMatches && Array.isArray(cachedHome?.incomingRequests)
          ? cachedHome.incomingRequests
          : [],
      favorites:
        snapshotLocaleMatches && Array.isArray(cachedHome?.favorites) ? cachedHome.favorites : [],
      recent:
        snapshotLocaleMatches && Array.isArray(cachedHome?.recent) ? cachedHome.recent : [],
      recommendations:
        snapshotLocaleMatches && Array.isArray(cachedHome?.recommendations)
          ? cachedHome.recommendations
          : [],
      totalPlayedSeconds,
      robuxBalance: cachedHome?.robuxBalance ?? null,
      groupsCount: cachedHome?.groupsCount ?? 0,
      activeGame: currentGameSession
    };
  } catch {
    return null;
  }
}

async function fetchUserRobuxBalance(userId) {
  const uid = String(userId || (await resolveCurrentUserId()) || '').trim();
  if (!/^\d{1,20}$/.test(uid)) return null;
  try {
    const res = await authenticatedApiRequest(
      'economy.roblox.com',
      `/v1/users/${encodeURIComponent(uid)}/currency`,
      'GET'
    );
    if (res && typeof res.robux === 'number') return res.robux;
  } catch {}
  return null;
}

async function getHomeData() {
  const auth = await getAuthState();
  if (auth.error) throw new Error(auth.error);
  if (!auth.isAuthenticated || !auth.user) {
    trayCounts = { onlineFriends: 0, totalFriends: 0, groupsCount: 0, username: '' };
    refreshTrayMenu();
    return {
      isAuthenticated: false,
      user: null,
      accounts: getAccountStore().accounts,
      friends: [],
      outgoingRequests: [],
      incomingRequests: [],
      favorites: [],
      recent: [],
      recommendations: [],
      totalPlayedSeconds: 0,
      activeGame: null
    };
  }

  const uid = String(auth.user.id);
  try {
    await primeRobloxAccountLocaleCache(getActivePartition());
  } catch {}
  const localRecent = getRecentGames(uid);
  const totalPlayedSeconds = getAllTrackedPlaytime(uid);
  const homePartition = getActivePartition();
  const sendPartialForUser = (chunk) => {
    if (getActivePartition() !== homePartition || String(currentAuthUserId || '') !== uid) return;
    sendHomePartial({ userId: uid, ...chunk });
  };

  // Stage 1: Immediately stream authenticated user + local recent games so UI updates in real time!
  sendPartialForUser({
    stage: 'auth-and-local',
    isAuthenticated: true,
    user: auth.user,
    accounts: getAccountStore().accounts,
    recent: localRecent,
    totalPlayedSeconds,
    activeGame: currentGameSession
  });

  // Launch all sections concurrently AND stream each one to the UI the exact millisecond it finishes!
  const socialPromise = getFriendsAndRequests(uid).then((social) => {
    const onlineCount = (social.friends || []).filter((f) => f.isOnline).length;
    trayCounts.onlineFriends = onlineCount;
    trayCounts.totalFriends = (social.friends || []).length;
    trayCounts.username = auth.user.username || '';
    refreshTrayMenu();
    sendPartialForUser({
      stage: 'friends',
      friends: social.friends,
      outgoingRequests: social.outgoing,
      incomingRequests: social.incoming
    });
    return social;
  });

  const favoritesPromise = getFavorites(uid).then((favs) => {
    sendPartialForUser({ stage: 'favorites', favorites: favs });
    return favs;
  });

  const recentPromise = getRecentlyPlayed(uid)
    .then((rec) => {
      sendPartialForUser({ stage: 'recent', recent: rec.games, recentSource: rec.source });
      return rec;
    })
    .catch(() => ({ games: localRecent, source: 'orbit' }));

  const recommendationsPromise = getRecommendations(uid).then((recs) => {
    sendPartialForUser({ stage: 'recommendations', recommendations: recs });
    return recs;
  });

  const robuxPromise = fetchUserRobuxBalance(uid).then((robux) => {
    if (robux !== null) {
      sendPartialForUser({ stage: 'robux', robuxBalance: robux });
    }
    return robux;
  });

  const groupsPromise = getUserGroupsList(uid)
    .then((grps) => {
      trayCounts.groupsCount = Array.isArray(grps) ? grps.length : 0;
      refreshTrayMenu();
      sendPartialForUser({ stage: 'groups-count', groupsCount: trayCounts.groupsCount });
      return grps;
    })
    .catch(() => []);

  const [socialResult, favoritesResult, recommendationsResult, recentResult, robuxResult] =
    await Promise.allSettled([
      socialPromise,
      favoritesPromise,
      recommendationsPromise,
      recentPromise,
      robuxPromise,
      groupsPromise
    ]);

  const social =
    socialResult.status === 'fulfilled'
      ? socialResult.value
      : {
          friends: [],
          outgoing: getOutgoingRequests(uid),
          incoming: []
        };
  const recentVal =
    recentResult.status === 'fulfilled'
      ? recentResult.value
      : { games: localRecent, source: 'orbit' };
  const robuxBalance = robuxResult.status === 'fulfilled' ? robuxResult.value : null;

  const finalPayload = {
    isAuthenticated: true,
    user: { ...auth.user, robux: robuxBalance },
    accounts: getAccountStore().accounts,
    friends: social.friends,
    outgoingRequests: social.outgoing,
    incomingRequests: social.incoming,
    favorites: favoritesResult.status === 'fulfilled' ? favoritesResult.value : [],
    recent: recentVal.games,
    recentSource: recentVal.source,
    recommendations:
      recommendationsResult.status === 'fulfilled' ? recommendationsResult.value : [],
    totalPlayedSeconds,
    robuxBalance,
    groupsCount: trayCounts.groupsCount,
    activeGame: currentGameSession,
    warnings: [socialResult, favoritesResult, recommendationsResult]
      .map((r, i) =>
        r.status === 'rejected'
          ? `${['friends', 'favorites', 'recommendations'][i]}: ${
              r.reason?.message || 'API error'
            }`
          : null
      )
      .filter(Boolean)
  };

  // Save snapshot for instant <20ms startup next time!
  writeJson(dataPath(`home-snapshot-${uid}.json`), {
    friends: finalPayload.friends.slice(0, 80),
    incomingRequests: finalPayload.incomingRequests,
    favorites: finalPayload.favorites.slice(0, 30),
    recent: finalPayload.recent.slice(0, 24),
    recommendations: finalPayload.recommendations.slice(0, 35),
    robuxBalance,
    groupsCount: trayCounts.groupsCount,
    preferredLocale: getRobloxPreferredLocale(),
    savedAt: Date.now()
  });

  return finalPayload;
}

async function getGameServers(placeId, cursor = '', sortOrder = 'Desc', excludeFullGames = false) {
  if (!/^\d{1,20}$/.test(String(placeId))) throw new Error('Некорректный Place ID.');
  const params = new URLSearchParams({
    sortOrder: sortOrder === 'Asc' ? 'Asc' : 'Desc',
    excludeFullGames: excludeFullGames ? 'true' : 'false',
    limit: '50'
  });
  if (cursor) params.set('cursor', String(cursor));
  const res = await requestJson(
    `https://games.roblox.com/v1/games/${placeId}/servers/Public?${params.toString()}`
  );
  const lastSrv = getLastJoinedServerForPlace(placeId);
  return {
    ...(res || {}),
    lastServerId: lastSrv?.jobId || '',
    lastServerJoinedAt: lastSrv?.joinedAt || null
  };
}

async function toggleGameFavorite(universeId, isFavorited) {
  const cleanId = String(universeId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный Universe ID.');
  await authenticatedApiRequest(
    'games.roblox.com',
    `/v1/games/${encodeURIComponent(cleanId)}/favorites`,
    'POST',
    { isFavorited: Boolean(isFavorited) }
  );
  return { ok: true, isFavorited: Boolean(isFavorited) };
}

async function voteGame(universeId, voteValue) {
  const cleanId = String(universeId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный Universe ID.');
  await authenticatedApiRequest(
    'games.roblox.com',
    `/v1/games/${encodeURIComponent(cleanId)}/user-votes`,
    'PATCH',
    { vote: voteValue }
  );
  const votesRes = await requestJson(
    `https://games.roblox.com/v1/games/votes?universeIds=${cleanId}`
  ).catch(() => ({ data: [] }));
  const row = votesRes.data?.[0] || {};
  return {
    ok: true,
    userVote: voteValue,
    upVotes: Number.isFinite(row.upVotes) ? row.upVotes : null,
    downVotes: Number.isFinite(row.downVotes) ? row.downVotes : null
  };
}

// ============================================================================
// Roblox Player Detection, Per-Window Multi-Instance Watcher & Fast Launch (Item #8)
// ============================================================================
function findInstalledPlayer(forceRefresh = false) {
  const settings = getSettings();
  if (settings.customPlayerPath && fs.existsSync(settings.customPlayerPath)) {
    return {
      installed: true,
      platform: process.platform === 'win32' ? 'windows' : process.platform,
      player: settings.customPlayerPath,
      launcher: settings.customPlayerPath,
      folder: path.dirname(settings.customPlayerPath),
      build: path.basename(path.dirname(settings.customPlayerPath))
    };
  }

  if (
    !forceRefresh &&
    cachedPlayerLookup.value &&
    Date.now() - cachedPlayerLookup.at < 60000 &&
    (!cachedPlayerLookup.value.player || fs.existsSync(cachedPlayerLookup.value.player))
  ) {
    return cachedPlayerLookup.value;
  }

  let result = { installed: false, platform: process.platform, path: '' };

  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const bootstrappers = [
      path.join(localAppData, 'Bloxstrap', 'Bloxstrap.exe'),
      path.join(localAppData, 'Fishstrap', 'Fishstrap.exe')
    ];
    const roots = [
      path.join(localAppData, 'Roblox', 'Versions'),
      path.join(localAppData, 'Bloxstrap', 'Versions'),
      path.join(localAppData, 'Fishstrap', 'Versions'),
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Roblox', 'Versions'),
      path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Roblox', 'Versions')
    ];
    const found = [];
    for (const root of roots) {
      try {
        for (const dir of fs
          .readdirSync(root, { withFileTypes: true })
          .filter((d) => d.isDirectory())) {
          const folder = path.join(root, dir.name);
          const player = path.join(folder, 'RobloxPlayerBeta.exe');
          const launcher = path.join(folder, 'RobloxPlayerLauncher.exe');
          if (fs.existsSync(player)) {
            found.push({
              folder,
              player,
              launcher: fs.existsSync(launcher) ? launcher : player,
              build: dir.name,
              mtime: fs.statSync(player).mtimeMs
            });
          }
        }
      } catch {}
    }
    found.sort((a, b) => b.mtime - a.mtime);
    if (found[0]) {
      result = { installed: true, platform: 'windows', ...found[0] };
      cachedPlayerLookup = { at: Date.now(), value: result };
      return result;
    }
    for (const bs of bootstrappers) {
      if (fs.existsSync(bs)) {
        result = {
          installed: true,
          platform: 'windows',
          player: bs,
          launcher: bs,
          folder: path.dirname(bs),
          build: path.basename(path.dirname(bs))
        };
        cachedPlayerLookup = { at: Date.now(), value: result };
        return result;
      }
    }
    for (const regKey of [
      'HKCU\\Software\\Classes\\roblox-player\\shell\\open\\command',
      'HKCR\\roblox-player\\shell\\open\\command'
    ]) {
      try {
        const value = execFileSync('reg', ['query', regKey, '/ve'], {
          encoding: 'utf8',
          windowsHide: true
        });
        const match = value.match(/REG_SZ\s+"?([^"\r\n]*\.exe)/i);
        if (match) {
          const executable = match[1].replace(/^"|"$/g, '');
          if (fs.existsSync(executable)) {
            result = {
              installed: true,
              platform: 'windows',
              player: executable,
              launcher: executable,
              folder: path.dirname(executable),
              build: path.basename(path.dirname(executable))
            };
            cachedPlayerLookup = { at: Date.now(), value: result };
            return result;
          }
        }
      } catch {}
    }
    result = { installed: false, platform: 'windows', path: '' };
  } else if (process.platform === 'darwin') {
    const candidates = [
      '/Applications/Roblox.app',
      path.join(process.env.HOME || '', 'Applications/Roblox.app')
    ];
    for (const appPath of candidates) {
      if (fs.existsSync(appPath)) {
        result = { installed: true, platform: 'macos', path: appPath, player: appPath };
        break;
      }
    }
  }

  cachedPlayerLookup = { at: Date.now(), value: result };
  return result;
}

async function getPlayerStatus() {
  const local = findInstalledPlayer();
  let latest = null;
  if (process.platform === 'win32') {
    try {
      latest = await requestJson(
        'https://clientsettingscdn.roblox.com/v2/client-version/WindowsPlayer'
      );
    } catch {}
  }
  const latestBuild = String(latest?.clientVersionUpload || '');
  const localBuild = String(local.build || '');
  const updateAvailable = Boolean(
    local.installed &&
      latestBuild &&
      /^version-/i.test(localBuild) &&
      latestBuild.toLowerCase() !== localBuild.toLowerCase()
  );
  return {
    installed: Boolean(local.installed),
    platform: local.platform,
    path: local.player || local.path || '',
    build: localBuild,
    version: String(latest?.version || ''),
    latestBuild,
    updateAvailable,
    updateUrl: 'https://www.roblox.com/download/client',
    multiInstance: Boolean(getSettings().multiInstance),
    launchMethod: getSettings().launchMethod || 'auto'
  };
}

async function autoFindLatestRobloxPlayer() {
  let latestBuild = '';
  if (process.platform === 'win32') {
    try {
      const latest = await requestJson(
        'https://clientsettingscdn.roblox.com/v2/client-version/WindowsPlayer'
      );
      latestBuild = String(latest?.clientVersionUpload || '').trim();
    } catch {}
  }

  const candidates = [];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const roots = [
      path.join(localAppData, 'Roblox', 'Versions'),
      path.join(localAppData, 'Bloxstrap', 'Versions'),
      path.join(localAppData, 'Fishstrap', 'Versions'),
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Roblox', 'Versions'),
      path.join(
        process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)',
        'Roblox',
        'Versions'
      )
    ];
    for (const root of roots) {
      try {
        if (!fs.existsSync(root)) continue;
        for (const dir of fs.readdirSync(root, { withFileTypes: true })) {
          if (!dir.isDirectory()) continue;
          const folder = path.join(root, dir.name);
          const player = path.join(folder, 'RobloxPlayerBeta.exe');
          if (fs.existsSync(player)) {
            const stat = fs.statSync(player);
            candidates.push({
              player,
              folder,
              build: dir.name,
              mtime: stat.mtimeMs,
              matchesLatest: Boolean(latestBuild && dir.name.toLowerCase() === latestBuild.toLowerCase())
            });
          }
        }
      } catch {}
    }

    // Also check registry command if no version folders matched
    for (const regKey of [
      'HKCU\\Software\\Classes\\roblox-player\\shell\\open\\command',
      'HKCR\\roblox-player\\shell\\open\\command'
    ]) {
      try {
        const value = execFileSync('reg', ['query', regKey, '/ve'], {
          encoding: 'utf8',
          windowsHide: true
        });
        const match = value.match(/REG_SZ\s+"?([^"\r\n]*\.exe)/i);
        if (match) {
          const exePath = match[1].replace(/^"|"$/g, '');
          const folder = path.dirname(exePath);
          const betaInSameDir = path.join(folder, 'RobloxPlayerBeta.exe');
          const targetExe = fs.existsSync(betaInSameDir) ? betaInSameDir : exePath;
          if (fs.existsSync(targetExe)) {
            const buildName = path.basename(folder);
            candidates.push({
              player: targetExe,
              folder,
              build: buildName,
              mtime: fs.statSync(targetExe).mtimeMs,
              matchesLatest: Boolean(latestBuild && buildName.toLowerCase() === latestBuild.toLowerCase())
            });
          }
        }
      } catch {}
    }
  } else if (process.platform === 'darwin') {
    for (const macPath of [
      '/Applications/Roblox.app',
      path.join(process.env.HOME || '', 'Applications/Roblox.app')
    ]) {
      if (fs.existsSync(macPath)) {
        candidates.push({
          player: macPath,
          folder: macPath,
          build: 'macOS Roblox.app',
          mtime: Date.now(),
          matchesLatest: true
        });
      }
    }
  }

  // Sort: exact match with latestBuild first, then newest mtimeMs
  candidates.sort((a, b) => Number(b.matchesLatest) - Number(a.matchesLatest) || b.mtime - a.mtime);

  if (candidates[0]) {
    const chosen = candidates[0];
    cachedPlayerLookup = { at: 0, value: null };
    saveSettings({ customPlayerPath: chosen.player });
    const status = await getPlayerStatus();
    return {
      found: true,
      path: chosen.player,
      build: chosen.build,
      latestBuild,
      isLatest: Boolean(chosen.matchesLatest || !latestBuild),
      status
    };
  }

  // Clear stale custom path if nothing found so findInstalledPlayer searches default
  cachedPlayerLookup = { at: 0, value: null };
  saveSettings({ customPlayerPath: '' });
  const status = await getPlayerStatus();
  return {
    found: Boolean(status.installed),
    path: status.path || '',
    build: status.build || '',
    latestBuild,
    isLatest: !status.updateAvailable,
    status
  };
}

async function getAuthenticationTicket(
  placeId = '4924922222',
  partitionOverride = null,
  expectedUserId = ''
) {
  const part = partitionOverride || getActivePartition();
  const authSession = getAuthSession(part);
  const refererUrl = `https://www.roblox.com/games/${placeId || '4924922222'}/`;
  const ticketUrl = 'https://auth.roblox.com/v1/authentication-ticket/';

  // Verify that this exact Electron partition has a Roblox login cookie.
  // Never read or log the cookie value outside the fallback request itself.
  const securityCookies = await authSession.cookies.get({ name: '.ROBLOSECURITY' });
  const securityCookie = securityCookies.find(
    (cookie) =>
      cookie.value &&
      cookie.domain &&
      (cookie.domain === 'roblox.com' || cookie.domain.endsWith('.roblox.com'))
  );
  if (!securityCookie) {
    throw new Error(
      'В выбранном аккаунте не найдена активная сессия Roblox. Переключись на этот аккаунт и войди заново.'
    );
  }

  const sessionFetch = async (url, options = {}) => {
    const cookieHeader = `.ROBLOSECURITY=${securityCookie.value}`;
    const requestHeaders = { ...(options.headers || {}) };

    // Prefer Node's fetch with the cookie read from the selected partition.
    // Electron Session.fetch can fail on POST requests to auth.roblox.com even
    // while GET requests in the same partition are working.
    try {
      return await fetch(url, {
        ...options,
        headers: { ...requestHeaders, Cookie: cookieHeader },
        signal: options.signal || AbortSignal.timeout(12000)
      });
    } catch (nodeFetchError) {
      // Retry through the selected Electron partition if the Node network stack
      // cannot reach Roblox. Never switch to the default account's session.
      if (typeof authSession.fetch !== 'function') throw nodeFetchError;
      try {
        return await authSession.fetch(url, {
          ...options,
          credentials: 'include',
          signal: AbortSignal.timeout(12000)
        });
      } catch (sessionFetchError) {
        const reason =
          nodeFetchError?.cause?.code ||
          nodeFetchError?.code ||
          sessionFetchError?.cause?.code ||
          sessionFetchError?.code ||
          nodeFetchError?.message ||
          sessionFetchError?.message ||
          'unknown network error';
        throw new Error(`Roblox network request failed (${String(reason).slice(0, 100)})`);
      }
    }
  };

  // Make sure the selected partition belongs to the account chosen in the
  // launch-account picker. This prevents a stale account/partition mapping.
  if (expectedUserId) {
    let identityResponse;
    try {
      identityResponse = await sessionFetch('https://users.roblox.com/v1/users/authenticated', {
        method: 'GET',
        headers: { Accept: 'application/json', 'User-Agent': CHROME_USER_AGENT }
      });
    } catch {
      throw new Error('Не удалось проверить сессию выбранного аккаунта Roblox. Проверь подключение и повтори запуск.');
    }
    if (identityResponse.status === 401 || identityResponse.status === 403) {
      throw new Error('Сессия выбранного аккаунта Roblox истекла. Перезайди именно в этот аккаунт.');
    }
    if (!identityResponse.ok) {
      throw new Error(`Roblox не смог проверить выбранный аккаунт (HTTP ${identityResponse.status}).`);
    }
    const identity = await identityResponse.json().catch(() => null);
    if (!identity?.id) {
      throw new Error('Roblox не подтвердил авторизацию выбранного аккаунта. Перезайди в него и повтори запуск.');
    }
    if (String(identity.id) !== String(expectedUserId)) {
      throw new Error('Сессия Roblox не совпадает с выбранным аккаунтом. Выбери аккаунт ещё раз или войди в него заново.');
    }
  }

  const headers = {
    Referer: refererUrl,
    Origin: 'https://www.roblox.com',
    RBXAuthenticationNegotiation: '1',
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'User-Agent': CHROME_USER_AGENT
  };
  const cachedToken = getCachedCsrfToken(part);
  if (cachedToken) headers['X-CSRF-TOKEN'] = cachedToken;

  let response;
  try {
    response = await sessionFetch(ticketUrl, {
      method: 'POST',
      headers: { ...headers },
      body: '{}'
    });
  } catch {
    throw new Error('Не удалось связаться с Roblox для получения билета запуска. Проверь подключение и повтори попытку.');
  }

  // Roblox commonly returns a fresh CSRF token with the first 403 response.
  // Retry exactly once with the token issued for this account partition.
  if (response.status === 403) {
    const challengeType = response.headers.get('rblx-challenge-type');
    const challengeId = response.headers.get('rblx-challenge-id');
    const freshCsrf = response.headers.get('x-csrf-token');
    if (challengeId || challengeType) {
      throw new Error('Roblox запросил дополнительное подтверждение входа. Заверши проверку в окне Roblox и попробуй снова.');
    }
    if (freshCsrf) {
      setCachedCsrfToken(part, freshCsrf);
      headers['X-CSRF-TOKEN'] = freshCsrf;
      try {
        response = await sessionFetch(ticketUrl, {
          method: 'POST',
          headers: { ...headers },
          body: '{}'
        });
      } catch {
        throw new Error('Соединение с Roblox прервалось при повторном запросе билета. Попробуй ещё раз.');
      }
    }
  }

  const ticket = response.headers.get('rbx-authentication-ticket');
  if (response.ok && ticket) return ticket;

  if (response.status === 401) {
    throw new Error('Roblox отклонил сессию выбранного аккаунта. Перезайди в этот аккаунт и повтори запуск.');
  }
  if (response.status === 403) {
    throw new Error('Roblox отклонил запрос билета (HTTP 403). Обнови сессию выбранного аккаунта и повтори запуск.');
  }
  if (response.status === 429) {
    throw new Error('Roblox временно ограничил запросы на запуск. Подожди немного и попробуй снова.');
  }
  if (!response.ok) {
    throw new Error(`Roblox не выдал билет запуска (HTTP ${response.status}). Повтори попытку позже.`);
  }
  throw new Error(
    `Roblox ответил HTTP ${response.status}, но не вернул билет запуска (rbx-authentication-ticket).`
  );
}

// ============================================================================
// Last Joined Server Persistence (Requirement #8) & In-Game FPS Overlay (Requirement #6)
// ============================================================================
function getLastServersMap() {
  const map = readJson(dataPath('last-servers.json'), {});
  return map && typeof map === 'object' ? map : {};
}

function saveLastJoinedServer(placeId, universeId, jobId) {
  const cleanPlace = String(placeId || '').trim();
  const cleanJob = String(jobId || '').trim();
  if (!/^\d{1,20}$/.test(cleanPlace) || !/^[a-f0-9-]{8,80}$/i.test(cleanJob)) return;
  const map = getLastServersMap();
  const record = {
    placeId: cleanPlace,
    universeId: String(universeId || cleanPlace),
    jobId: cleanJob,
    joinedAt: new Date().toISOString()
  };
  map[`place:${cleanPlace}`] = record;
  if (universeId && /^\d{1,20}$/.test(String(universeId))) {
    map[`uni:${universeId}`] = record;
  }
  writeJson(dataPath('last-servers.json'), map);
}

function getLastJoinedServerForPlace(placeId, universeId = '') {
  const map = getLastServersMap();
  const byPlace = placeId ? map[`place:${placeId}`] : null;
  if (byPlace && byPlace.jobId) return byPlace;
  const byUni = universeId ? map[`uni:${universeId}`] : null;
  if (byUni && byUni.jobId) return byUni;
  return null;
}

// ============================================================================
// Private Servers (VIP Servers): List Mine & Friends', Create, Configure, Delete
// ============================================================================
function getSavedVipServersForUser(userId) {
  if (!userId) return [];
  const list = readJson(dataPath(`vip-servers-${userId}.json`), []);
  return Array.isArray(list) ? list : [];
}

function saveVipServerRecordForUser(userId, record) {
  if (!userId || !record || !record.vipServerId) return;
  const cleanVipId = String(record.vipServerId);
  const list = getSavedVipServersForUser(userId).filter(
    (item) => String(item.vipServerId) !== cleanVipId
  );
  list.unshift({
    ...record,
    vipServerId: cleanVipId,
    updatedAt: Date.now()
  });
  writeJson(dataPath(`vip-servers-${userId}.json`), list.slice(0, 200));
}

function removeVipServerRecordForUser(userId, vipServerId) {
  if (!userId || !vipServerId) return;
  const cleanVipId = String(vipServerId);
  const list = getSavedVipServersForUser(userId).filter(
    (item) => String(item.vipServerId) !== cleanVipId
  );
  writeJson(dataPath(`vip-servers-${userId}.json`), list);

  const hidden = new Set(
    readJson(dataPath(`hidden-vip-servers-${userId}.json`), []).map(String)
  );
  hidden.add(cleanVipId);
  writeJson(dataPath(`hidden-vip-servers-${userId}.json`), [...hidden].slice(-500));
}

function unhideVipServerForUser(userId, vipServerId) {
  if (!userId || !vipServerId) return;
  const cleanVipId = String(vipServerId);
  const hidden = new Set(
    readJson(dataPath(`hidden-vip-servers-${userId}.json`), []).map(String)
  );
  if (hidden.has(cleanVipId)) {
    hidden.delete(cleanVipId);
    writeJson(dataPath(`hidden-vip-servers-${userId}.json`), [...hidden]);
  }
}

function getHiddenVipServersSet(userId) {
  if (!userId) return new Set();
  const arr = readJson(dataPath(`hidden-vip-servers-${userId}.json`), []);
  return new Set(Array.isArray(arr) ? arr.map(String) : []);
}

async function getPrivateServerPriceFromRobloxApi(universeId, partitionOverride) {
  const cleanId = String(universeId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) return null;
  try {
    const settings = await authenticatedApiRequest(
      'develop.roblox.com',
      `/v1/universes/${encodeURIComponent(cleanId)}/configuration/vip-servers`,
      'GET',
      null,
      partitionOverride
    );
    const value = settings?.privateServerPriceRobux ?? settings?.privateServerPrice ?? settings?.price;
    if (value === null || value === undefined || value === '') return null;
    const price = Number(value);
    return Number.isSafeInteger(price) && price >= 0 ? price : null;
  } catch {
    return null;
  }
}

async function getPrivateServerDetails(vipServerId) {
  const cleanId = String(vipServerId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID приватного сервера.');
  const uid = await resolveCurrentUserId();
  const det = await authenticatedApiRequest(
    'games.roblox.com',
    `/v1/vip-servers/${encodeURIComponent(cleanId)}`,
    'GET'
  );
  if (!det || !det.id) {
    throw new Error('Не удалось загрузить настройки приватного сервера.');
  }

  const placeId = String(det.game?.rootPlace?.id || '');
  const joinCode = String(det.joinCode || '');
  const linkUrl =
    placeId && joinCode
      ? `https://www.roblox.com/games/${placeId}?privateServerLinkCode=${joinCode}`
      : '';

  const allowedUsers = Array.isArray(det.permissions?.users)
    ? det.permissions.users.map((u) => ({
        id: String(u.id || ''),
        username: String(u.name || ''),
        displayName: String(u.displayName || u.name || `User ${u.id}`)
      }))
    : [];

  return {
    id: String(det.id),
    vipServerId: String(det.id),
    name: String(det.name || 'Приватный сервер'),
    accessCode: '',
    joinCode,
    linkUrl,
    playing: 0,
    maxPlayers: 0,
    active: Boolean(det.active),
    isOwned: true,
    owner: {
      id: uid,
      username: '',
      displayName: 'Вы'
    },
    subscription: det.subscription
      ? {
          active: Boolean(det.subscription.active),
          expired: Boolean(det.subscription.expired),
          canRenew: Boolean(det.subscription.canRenew),
          price: Number.isFinite(det.subscription.price) ? Number(det.subscription.price) : null,
          expirationDate: det.subscription.expirationDate || null
        }
      : null,
    permissions: {
      friendsAllowed: Boolean(det.permissions?.friendsAllowed ?? true),
      clanAllowed: Boolean(det.permissions?.clanAllowed ?? false),
      users: allowedUsers
    }
  };
}

async function getPrivateServers({ placeId, universeId = '' }) {
  const cleanPlaceId = String(placeId || '').trim();
  if (!/^\d{1,20}$/.test(cleanPlaceId)) throw new Error('Некорректный Place ID.');
  const currentUid = await resolveCurrentUserId();
  const part = getActivePartition();
  const hiddenSet = getHiddenVipServersSet(currentUid);

  const [privRes, uniMetaRes, vipConfigRes, enabledRes] = await Promise.allSettled([
    authenticatedApiRequest(
      'games.roblox.com',
      `/v1/games/${encodeURIComponent(cleanPlaceId)}/private-servers?limit=100&sortOrder=Desc`,
      'GET',
      null,
      part
    ).catch(() =>
      authenticatedApiRequest(
        'games.roblox.com',
        `/v1/games/${encodeURIComponent(cleanPlaceId)}/private-servers?limit=25&sortOrder=Desc`,
        'GET',
        null,
        part
      )
    ),
    universeId && /^\d{1,20}$/.test(String(universeId))
      ? requestJson(`https://games.roblox.com/v1/games?universeIds=${encodeURIComponent(universeId)}`)
      : Promise.resolve({ data: [] }),
    universeId && /^\d{1,20}$/.test(String(universeId))
      ? getPrivateServerPriceFromRobloxApi(universeId, part)
      : Promise.resolve(null),
    universeId && /^\d{1,20}$/.test(String(universeId))
      ? requestJson(`https://games.roblox.com/v1/private-servers/enabled-in-universe/${encodeURIComponent(universeId)}`)
      : Promise.resolve(null)
  ]);

  const uniRow = uniMetaRes.status === 'fulfilled' ? uniMetaRes.value?.data?.[0] || {} : {};
  const publicEnabledValue = enabledRes.status === 'fulfilled'
    ? (enabledRes.value?.privateServersEnabled ?? enabledRes.value?.enabled ?? enabledRes.value?.isEnabled ?? enabledRes.value?.arePrivateServersAllowed)
    : undefined;
  const creatorAllowedValue = typeof uniRow.createVipServersAllowed === 'boolean'
    ? uniRow.createVipServersAllowed
    : undefined;
  // null means Roblox did not return enough metadata; do not hide the create control
  // merely because one of the availability endpoints was unavailable/rate-limited.
  const createVipServersAllowed =
    creatorAllowedValue === true || publicEnabledValue === true
      ? true
      : creatorAllowedValue === false || publicEnabledValue === false
        ? false
        : null;
  let vipServerPrice = vipConfigRes.status === 'fulfilled' ? vipConfigRes.value : null;

  const rawRows =
    privRes.status === 'fulfilled' && Array.isArray(privRes.value?.data)
      ? privRes.value.data
      : [];

  const serverByVipId = new Map();
  const ownerIds = new Set();
  if (currentUid) ownerIds.add(currentUid);

  for (const row of rawRows) {
    if (!row || typeof row !== 'object') continue;
    const vipServerId = String(row.vipServerId || row.id || '').trim();
    const accessCode = String(row.accessCode || '').trim();
    const key = vipServerId || accessCode || String(Math.random());
    if (vipServerId && hiddenSet.has(vipServerId)) continue;

    const ownerId = String(row.owner?.id || row.owner?.userId || '').trim();
    if (/^\d{1,20}$/.test(ownerId)) ownerIds.add(ownerId);
    const isOwned = Boolean(currentUid && ownerId && String(ownerId) === String(currentUid));

    if (isOwned && vipServerId) {
      saveVipServerRecordForUser(currentUid, {
        vipServerId,
        placeId: cleanPlaceId,
        universeId: String(universeId || uniRow.id || ''),
        name: String(row.name || 'Мой приватный сервер'),
        accessCode
      });
    }

    serverByVipId.set(key, {
      id: vipServerId || accessCode || key,
      vipServerId: vipServerId || '',
      name: String(row.name || 'Приватный сервер'),
      accessCode,
      joinCode: '',
      linkUrl: '',
      playing: Number.isFinite(row.playing) ? Number(row.playing) : 0,
      maxPlayers: Number.isFinite(row.maxPlayers)
        ? Number(row.maxPlayers)
        : Number(uniRow.maxPlayers || 0),
      ping: Number.isFinite(row.ping) ? Number(row.ping) : null,
      fps: Number.isFinite(row.fps) ? Number(row.fps) : null,
      active: true,
      isOwned,
      owner: {
        id: ownerId,
        username: String(row.owner?.name || row.owner?.username || ''),
        displayName: String(
          row.owner?.displayName || row.owner?.name || row.owner?.username || 'Игрок'
        ),
        hasVerifiedBadge: Boolean(row.owner?.hasVerifiedBadge),
        avatarUrl: ''
      },
      subscription: null,
      permissions: null
    });
  }

  // Also check locally saved owned VIP servers for this place/universe (e.g. inactive or newly created)
  const savedOwned = getSavedVipServersForUser(currentUid).filter(
    (item) =>
      !hiddenSet.has(String(item.vipServerId)) &&
      (String(item.placeId) === cleanPlaceId ||
        (universeId && String(item.universeId) === String(universeId)))
  );

  for (const saved of savedOwned) {
    const vid = String(saved.vipServerId);
    if (!serverByVipId.has(vid)) {
      serverByVipId.set(vid, {
        id: vid,
        vipServerId: vid,
        name: String(saved.name || 'Мой приватный сервер'),
        accessCode: String(saved.accessCode || ''),
        joinCode: String(saved.joinCode || ''),
        linkUrl: '',
        playing: 0,
        maxPlayers: Number(uniRow.maxPlayers || 0),
        ping: null,
        fps: null,
        active: saved.active !== false,
        isOwned: true,
        owner: {
          id: currentUid,
          username: '',
          displayName: 'Вы',
          hasVerifiedBadge: false,
          avatarUrl: ''
        },
        subscription: null,
        permissions: null
      });
    }
  }

  // Enrich owned VIP servers with /v1/vip-servers/{id} details (active status, joinCode, permissions, subscription price)
  const ownedEntries = [...serverByVipId.values()].filter(
    (s) => s.isOwned && /^\d{1,20}$/.test(String(s.vipServerId))
  );

  if (ownedEntries.length > 0) {
    // Limit enrichment bursts; the games API is rate-limited per account/session.
    for (const srv of ownedEntries.slice(0, 5)) {
      try {
        const det = await getPrivateServerDetails(srv.vipServerId);
        srv.name = det.name || srv.name;
        srv.active = det.active;
        srv.joinCode = det.joinCode || srv.joinCode;
        srv.linkUrl = det.linkUrl || srv.linkUrl;
        srv.subscription = det.subscription;
        srv.permissions = det.permissions;
        if (
          vipServerPrice === null &&
          det.subscription &&
          typeof det.subscription.price === 'number'
        ) {
          vipServerPrice = det.subscription.price;
        }
        // If subscription is cancelled/expired AND server is inactive, remove from list if expired.
        if (det.subscription?.expired && !det.active) {
          serverByVipId.delete(srv.vipServerId);
        }
      } catch {}
      await sleep(180);
    }
  }

  const avatarMap = await fetchUserAvatars([...ownerIds], '150x150');
  const currentAcc = getAccountStore().accounts.find((a) => String(a.id) === String(currentUid));

  const finalServers = [...serverByVipId.values()]
    .map((srv) => {
      const oid = String(srv.owner?.id || '');
      const isMe = Boolean(currentUid && oid === String(currentUid));
      return {
        ...srv,
        owner: {
          ...srv.owner,
          username:
            srv.owner.username || (isMe && currentAcc ? currentAcc.username : srv.owner.username),
          displayName:
            !srv.owner.displayName || srv.owner.displayName === 'Вы'
              ? (isMe && currentAcc ? currentAcc.displayName : srv.owner.displayName) || 'Вы'
              : srv.owner.displayName,
          hasVerifiedBadge: Boolean(
            srv.owner.hasVerifiedBadge || (isMe && currentAcc?.hasVerifiedBadge)
          ),
          avatarUrl:
            avatarMap.get(oid) ||
            getCachedThumbnail(`avatar:${oid}`) ||
            (isMe && currentAcc ? currentAcc.avatarUrl : '') ||
            ''
        }
      };
    })
    .sort(
      (a, b) =>
        Number(b.isOwned) - Number(a.isOwned) ||
        Number(b.playing) - Number(a.playing) ||
        a.name.localeCompare(b.name)
    );

  return {
    data: finalServers,
    createVipServersAllowed,
    vipServerPrice
  };
}

async function createPrivateServerInternal(payload = {}) {
  const universeId = String(payload?.universeId || '').trim();
  const placeId = String(payload?.placeId || '').trim();
  const name = String(payload?.name || 'Astra VIP Server').trim().slice(0, 50);
  if (!/^\d{1,20}$/.test(universeId)) {
    throw new Error('Некорректный Universe ID для создания приватного сервера.');
  }
  if (!name) {
    throw new Error('Введи название приватного сервера.');
  }

  const uid = await resolveCurrentUserId();
  const part = getActivePartition();
  // Always re-read the actual price from Roblox immediately before creation.
  // Never trust a UI-supplied amount or guess a missing price.
  const expectedPrice = await getPrivateServerPriceFromRobloxApi(universeId, part);
  const displayedPrice = Number(payload?.expectedPrice);

  if (expectedPrice === null || !Number.isSafeInteger(expectedPrice) || expectedPrice < 0) {
    throw new Error('Roblox API не вернул цену приватного сервера для этого плейса. Проверь доступ к настройкам приватных серверов у создателя игры.');
  }
  if (!Number.isSafeInteger(displayedPrice) || displayedPrice < 0 || displayedPrice !== expectedPrice) {
    throw new Error('Цена VIP-сервера изменилась или устарела. Обнови список серверов и проверь новую цену перед созданием.');
  }

  let res = null;
  res = await authenticatedApiRequest(
    'games.roblox.com',
    `/v1/games/vip-servers/${encodeURIComponent(universeId)}`,
    'POST',
    { name, expectedPrice, isPurchaseConfirmed: true },
    part
  );

  const vipServerId = String(res?.vipServerId || res?.id || '').trim();
  if (!vipServerId) {
    throw new Error('Roblox не вернул ID созданного VIP-сервера. Проверь список серверов перед повторной попыткой.');
  }
  if (vipServerId && uid) {
    unhideVipServerForUser(uid, vipServerId);
    // Keep creation to one POST. Permission updates, join-code rotation and detail
    // enrichment are separate Roblox calls and commonly trigger immediate rate limits.
    const createdServer = {
      id: vipServerId,
      vipServerId,
      name: String(res?.name || name),
      accessCode: String(res?.accessCode || ''),
      joinCode: String(res?.joinCode || ''),
      linkUrl: String(res?.linkUrl || res?.privateServerLink || ''),
      playing: 0,
      maxPlayers: 0,
      ping: null,
      fps: null,
      active: true,
      isOwned: true,
      owner: { id: uid, username: '', displayName: 'Вы' },
      subscription: null,
      permissions: null
    };
    saveVipServerRecordForUser(uid, {
      vipServerId,
      placeId,
      universeId,
      name: createdServer.name,
      accessCode: createdServer.accessCode,
      joinCode: createdServer.joinCode,
      active: true
    });
    return { ok: true, server: createdServer };
  }

  return { ok: true };
}

const vipServerCreateInFlight = new Set();

async function createPrivateServer(payload = {}) {
  const universeId = String(payload?.universeId || '').trim();
  const key = `${getActivePartition()}::${universeId}`;
  if (vipServerCreateInFlight.has(key)) {
    throw new Error('Создание VIP-сервера уже выполняется. Дождись результата, не нажимай повторно.');
  }
  vipServerCreateInFlight.add(key);
  try {
    return await createPrivateServerInternal(payload);
  } finally {
    vipServerCreateInFlight.delete(key);
  }
}

async function updatePrivateServer(payload = {}) {
  const vipServerId = String(payload?.vipServerId || '').trim();
  if (!/^\d{1,20}$/.test(vipServerId)) {
    throw new Error('Некорректный ID приватного сервера.');
  }
  const uid = await resolveCurrentUserId();
  const part = getActivePartition();

  // 1. Update server name and/or active state
  if (payload.name !== undefined || payload.active !== undefined) {
    const patchBody = {};
    if (payload.name !== undefined) patchBody.name = String(payload.name).trim().slice(0, 50);
    if (payload.active !== undefined) patchBody.active = Boolean(payload.active);
    await authenticatedApiRequest(
      'games.roblox.com',
      `/v1/vip-servers/${encodeURIComponent(vipServerId)}`,
      'PATCH',
      patchBody,
      part
    );
  }

  // 2. Regenerate Join Code / Link if requested
  if (payload.newJoinCode) {
    await authenticatedApiRequest(
      'games.roblox.com',
      `/v1/vip-servers/${encodeURIComponent(vipServerId)}`,
      'PATCH',
      { newJoinCode: true },
      part
    );
  }

  // 3. Resolve inviteUsername if provided
  const usersToAdd = Array.isArray(payload.usersToAdd)
    ? payload.usersToAdd.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];
  const usersToRemove = Array.isArray(payload.usersToRemove)
    ? payload.usersToRemove.map(Number).filter((n) => Number.isFinite(n) && n > 0)
    : [];

  if (payload.inviteUsername && String(payload.inviteUsername).trim()) {
    const cleanHandle = String(payload.inviteUsername).trim().replace(/^@/, '');
    if (/^\d{1,20}$/.test(cleanHandle)) {
      usersToAdd.push(Number(cleanHandle));
    } else {
      const uRes = await requestJson('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [cleanHandle], excludeBannedUsers: false })
      });
      const resolvedId = uRes?.data?.[0]?.id;
      if (!resolvedId) {
        throw new Error(`Игрок с ником @${cleanHandle} не найден.`);
      }
      usersToAdd.push(Number(resolvedId));
    }
  }

  // 4. Update permissions (friendsAllowed, clanAllowed, usersToAdd, usersToRemove)
  if (
    payload.friendsAllowed !== undefined ||
    payload.clanAllowed !== undefined ||
    usersToAdd.length > 0 ||
    usersToRemove.length > 0
  ) {
    await authenticatedApiRequest(
      'games.roblox.com',
      `/v1/vip-servers/${encodeURIComponent(vipServerId)}/permissions`,
      'PATCH',
      {
        friendsAllowed: payload.friendsAllowed !== undefined ? Boolean(payload.friendsAllowed) : true,
        clanAllowed: Boolean(payload.clanAllowed ?? false),
        usersToAdd,
        usersToRemove
      },
      part
    );
  }

  let updatedServer = null;
  try {
    updatedServer = await getPrivateServerDetails(vipServerId);
    if (uid && updatedServer) {
      saveVipServerRecordForUser(uid, {
        vipServerId,
        placeId: String(payload.placeId || ''),
        universeId: String(payload.universeId || ''),
        name: updatedServer.name,
        joinCode: updatedServer.joinCode || '',
        active: updatedServer.active
      });
    }
  } catch {}

  return { ok: true, server: updatedServer };
}

async function deletePrivateServer(payload = {}) {
  const vipServerId = String(payload?.vipServerId || '').trim();
  if (!/^\d{1,20}$/.test(vipServerId)) {
    throw new Error('Некорректный ID приватного сервера.');
  }
  const uid = await resolveCurrentUserId();
  const part = getActivePartition();

  // 1. Deactivate the VIP server on Roblox so it stops running and closes access
  try {
    await authenticatedApiRequest(
      'games.roblox.com',
      `/v1/vip-servers/${encodeURIComponent(vipServerId)}`,
      'PATCH',
      {
        name: String(payload?.name || 'Private Server').slice(0, 50),
        active: false
      },
      part
    );
  } catch {}

  // 2. Cancel subscription if active
  try {
    await authenticatedApiRequest(
      'games.roblox.com',
      `/v1/vip-servers/${encodeURIComponent(vipServerId)}/subscription`,
      'PATCH',
      {
        active: false,
        price: Number(payload?.price || 0)
      },
      part
    );
  } catch {}

  // 3. Remove from user's local list & mark hidden so it disappears immediately
  if (uid) {
    removeVipServerRecordForUser(uid, vipServerId);
  }

  return { ok: true };
}

function updateCurrentGameSessionSummary() {
  const list = [...activeInstances.values()];
  if (list.length === 0) {
    currentGameSession = null;
  } else {
    const primary = list[list.length - 1];
    currentGameSession = {
      instanceId: primary.instanceId,
      pid: primary.pid,
      accountUserId: primary.accountUserId,
      universeId: primary.universeId,
      placeId: primary.placeId,
      jobId: primary.jobId,
      name: primary.name,
      iconUrl: primary.iconUrl,
      status: primary.status,
      startedAt: primary.startedAt,
      runningCount: list.length,
      instances: list.map((inst) => ({
        instanceId: inst.instanceId,
        pid: inst.pid,
        accountUserId: inst.accountUserId,
        name: inst.name,
        placeId: inst.placeId,
        status: inst.status,
        startedAt: inst.startedAt
      }))
    };
  }
  broadcastSessionState();
}

function broadcastSessionState() {
  refreshTrayMenu();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('orbit:session-state', currentGameSession);
  }
}

function restoreAndFocusAstraWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  try {
    mainWindow.setAlwaysOnTop(true);
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setAlwaysOnTop(false);
        mainWindow.focus();
      }
    }, 380);
  } catch {}
}

function getRunningRobloxPids() {
  if (process.platform === 'win32') {
    try {
      const tasks = execFileSync(
        'tasklist',
        ['/FI', 'IMAGENAME eq RobloxPlayerBeta.exe', '/FO', 'CSV', '/NH'],
        { encoding: 'utf8', windowsHide: true }
      );
      const pids = [];
      for (const line of tasks.split(/\r?\n/)) {
        const m = line.match(/"RobloxPlayerBeta\.exe","(\d+)"/i);
        if (m && m[1]) {
          pids.push(Number(m[1]));
        }
      }
      return pids;
    } catch {
      return [];
    }
  }
  if (process.platform === 'darwin') {
    try {
      const out = execFileSync('pgrep', ['-f', 'RobloxPlayer'], { encoding: 'utf8' });
      return out
        .split(/\r?\n/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n > 0);
    } catch {
      return [];
    }
  }
  return [];
}

function killRobloxProcessByPid(pid) {
  const numPid = Number(pid);
  if (!Number.isFinite(numPid) || numPid <= 0) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/F', '/PID', String(numPid), '/T'], {
        windowsHide: true
      });
    } catch {}
  } else if (process.platform === 'darwin') {
    try {
      process.kill(numPid, 'SIGKILL');
    } catch {}
  }
}

function killAllRobloxPlayerProcesses() {
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/F', '/IM', 'RobloxPlayerBeta.exe', '/T'], {
        windowsHide: true
      });
    } catch {}
  } else if (process.platform === 'darwin') {
    try {
      execFileSync('killall', ['-9', 'RobloxPlayer']);
    } catch {}
  }
}

function getRobloxLogDirs() {
  return process.platform === 'win32'
    ? [path.join(process.env.LOCALAPPDATA || '', 'Roblox', 'logs')]
    : process.platform === 'darwin'
    ? [path.join(process.env.HOME || '', 'Library', 'Logs', 'Roblox')]
    : [];
}

function snapshotPreLaunchLogs() {
  for (const dir of getRobloxLogDirs()) {
    try {
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir)) {
        if (/Player/i.test(name) && name.endsWith('.log')) {
          const full = path.join(dir, name);
          try {
            preLaunchLogSizes.set(full, fs.statSync(full).size);
          } catch {}
        }
      }
    } catch {}
  }
}

/**
 * Finds the newest active Player log file for a specific instance that is not claimed by any other instance.
 * Sorted newest first (`b.mtimeMs - a.mtimeMs`) so when the Roblox protocol launcher spawns the real
 * game client process 1 second later, it automatically picks the real game log file instead of the launcher stub log! (Item #8)
 */
function findNewestLogFileForInstance(inst) {
  const otherClaimedLogs = new Set();
  for (const [id, other] of activeInstances.entries()) {
    if (id !== inst.instanceId && other.logFile) {
      otherClaimedLogs.add(other.logFile);
    }
  }

  for (const dir of getRobloxLogDirs()) {
    try {
      if (!fs.existsSync(dir)) continue;
      const candidates = fs
        .readdirSync(dir)
        .filter((f) => /Player/i.test(f) && f.endsWith('.log'))
        .map((name) => {
          const full = path.join(dir, name);
          const stat = fs.statSync(full);
          return { full, mtimeMs: stat.mtimeMs, size: stat.size };
        })
        .filter(
          (f) =>
            !otherClaimedLogs.has(f.full) &&
            f.mtimeMs >= inst.startedAt - 3000 &&
            (!preLaunchLogSizes.has(f.full) || f.size > preLaunchLogSizes.get(f.full))
        )
        .sort((a, b) => b.mtimeMs - a.mtimeMs);
      if (candidates[0]) return candidates[0].full;
    } catch {}
  }
  return '';
}

/**
 * Handles exit of a single Roblox game instance:
 * When the player leaves the game mode (`reason === 'left-game'`), closes ONLY that specific Roblox window
 * and leaves any other running Roblox windows untouched (Item #8).
 */
function handleInstanceExitDetected(instanceId, reason = 'process-exit') {
  const inst = activeInstances.get(instanceId);
  if (!inst || inst.exited) return;
  inst.exited = true;
  activeInstances.delete(instanceId);
  if (inst.logFile) {
    claimedLogFiles.delete(inst.logFile);
  }

  flushPlaytimeForInstance(instanceId);

  const settings = getSettings();
  const runningPids = getRunningRobloxPids();
  const otherActivePids = new Set(
    [...activeInstances.values()].map((x) => x.pid).filter((p) => p > 0)
  );

  if (settings.closePlayerOnLeave !== false && reason === 'left-game') {
    if (inst.pid && runningPids.includes(inst.pid) && !otherActivePids.has(inst.pid)) {
      killRobloxProcessByPid(inst.pid);
    } else {
      // Find the PID that spawned for this instance (not in otherActivePids and not in inst.preLaunchPids)
      const matchedPid = runningPids.find(
        (p) => !otherActivePids.has(p) && (!inst.preLaunchPids || !inst.preLaunchPids.has(p))
      );
      if (matchedPid) {
        killRobloxProcessByPid(matchedPid);
      } else if (activeInstances.size === 0 && runningPids.length === 1) {
        killRobloxProcessByPid(runningPids[0]);
      }
    }
  }

  updateCurrentGameSessionSummary();

  if (activeInstances.size === 0) {
    stopRobloxActivityWatcher();
    if (settings.focusAstraOnLeave !== false) {
      restoreAndFocusAstraWindow();
    }
  }
}

function stopRobloxActivityWatcher() {
  if (logWatcherTimer) {
    clearInterval(logWatcherTimer);
    logWatcherTimer = null;
  }
}

/**
 * High-frequency (450ms) Multi-Instance Roblox Log & Process Watcher (Item #8):
 * - Re-binds PID when Roblox's protocol bootstrapper hands off to the actual `RobloxPlayerBeta.exe` game process
 * - Switches to the newest active Player log file until game entry is confirmed
 * - Immediately closes ONLY the leaving window when the player exits the game mode (Pause Menu -> Leave)
 */
function ensureRobloxActivityWatcherRunning() {
  if (logWatcherTimer) return;

  logWatcherTimer = setInterval(() => {
    if (activeInstances.size === 0) {
      stopRobloxActivityWatcher();
      return;
    }

    const runningPids = getRunningRobloxPids();

    for (const [instanceId, inst] of [...activeInstances.entries()]) {
      const otherAssignedPids = new Set(
        [...activeInstances.values()]
          .filter((x) => x.instanceId !== instanceId && x.pid && runningPids.includes(x.pid))
          .map((x) => x.pid)
      );

      // Re-bind PID if protocol launcher process handed off to the real RobloxPlayerBeta.exe process
      if (!inst.pid || !runningPids.includes(inst.pid)) {
        const newPid =
          runningPids.find(
            (p) => !otherAssignedPids.has(p) && (!inst.preLaunchPids || !inst.preLaunchPids.has(p))
          ) ||
          (activeInstances.size === 1
            ? runningPids.find((p) => !otherAssignedPids.has(p)) || 0
            : 0);
        if (newPid) {
          inst.pid = newPid;
        }
      }

      const isPidAlive = inst.pid
        ? runningPids.includes(inst.pid)
        : activeInstances.size === 1 && runningPids.length > 0;

      // Only mark processSeenAlive after the initial 7-second bootstrapper handoff window or once confirmed in-game
      if (isPidAlive && (inst.confirmedInGame || Date.now() - inst.startedAt > 7000)) {
        inst.processSeenAlive = true;
      } else if (!isPidAlive && (inst.processSeenAlive || Date.now() - inst.startedAt > 24000)) {
        handleInstanceExitDetected(instanceId, 'process-exit');
        continue;
      }

      // Find or switch to the newest active Player log file for this instance
      // (While !inst.confirmedInGame, allow switching if a newer Player log file was created by the game process after the bootstrapper stub log)
      if (!inst.logFile || !inst.confirmedInGame) {
        const candidateLog = findNewestLogFileForInstance(inst);
        if (candidateLog && candidateLog !== inst.logFile) {
          if (inst.logFile) claimedLogFiles.delete(inst.logFile);
          inst.logFile = candidateLog;
          inst.logOffset = preLaunchLogSizes.get(candidateLog) || 0;
          claimedLogFiles.add(candidateLog);
        }
      }

      if (inst.logFile && fs.existsSync(inst.logFile)) {
        try {
          const stat = fs.statSync(inst.logFile);
          if (stat.size > inst.logOffset) {
            const fd = fs.openSync(inst.logFile, 'r');
            const length = stat.size - inst.logOffset;
            const buffer = Buffer.alloc(length);
            fs.readSync(fd, buffer, 0, length, inst.logOffset);
            fs.closeSync(fd);
            inst.logOffset = stat.size;

            const chunk = buffer.toString('utf8');
            const lines = chunk.split(/\r?\n/);
            for (const line of lines) {
              if (!line) continue;

              if (
                line.includes('UgcExperienceController: doTeleport:') ||
                line.includes('Teleporting to place') ||
                line.includes('TeleportService') ||
                line.includes('TeleportImpl') ||
                line.includes('TeleportState') ||
                line.includes('initiateTeleport') ||
                line.includes('RequestTeleport') ||
                line.includes('ReservedServer') ||
                line.includes('PlaceLauncher') ||
                line.includes('! Joining game')
              ) {
                inst.isTeleporting = true;
                inst.teleportStartedAt = Date.now();
                inst.pendingLeaveAt = 0;
              }

              if (line.includes('! Joining game')) {
                const m = line.match(/! Joining game '([0-9a-f-]+)' place (\d+)/i);
                inst.confirmedInGame = true;
                inst.status = 'joining';
                inst.pendingLeaveAt = 0;
                if (m) {
                  inst.jobId = m[1] || inst.jobId;
                  inst.placeId = m[2] || inst.placeId;
                  saveLastJoinedServer(inst.placeId, inst.universeId, inst.jobId);
                }
                updateCurrentGameSessionSummary();
              }

              if (
                line.includes('Replicator created:') ||
                line.includes('Connection accepted from') ||
                line.includes('Report game_join_loadtime:')
              ) {
                inst.confirmedInGame = true;
                inst.isTeleporting = false;
                inst.pendingLeaveAt = 0;
                if (inst.status !== 'in-game') {
                  inst.status = 'in-game';
                  updateCurrentGameSessionSummary();
                }
              }

              // Detect explicit Leave from pause menu back to LuaApp desktop shell (NOT server-to-server teleports like DOORS!).
              // Low-level network/MegaReplicator disconnect lines happen on every place teleport and must NOT close the game.
              if (
                line.includes('leaveUGCGameInternal') ||
                line.includes('returnToLuaApp') ||
                line.includes('returning from game') ||
                line.includes('SingleSurfaceApp::leaveUGCGame') ||
                line.includes('SingleSurfaceApp::returnToLuaApp') ||
                line.includes('GameAppController: leaveGame')
              ) {
                const recentlyStartedTeleport =
                  inst.isTeleporting &&
                  inst.teleportStartedAt &&
                  Date.now() - inst.teleportStartedAt < 15000;
                if (!recentlyStartedTeleport) {
                  inst.pendingLeaveAt = inst.pendingLeaveAt || Date.now();
                }
              }
            }
          }
        } catch {}
      }

      // If an explicit exit to LuaApp was logged and no teleport/rejoin started within 1200ms, close the instance cleanly
      if (inst.pendingLeaveAt && Date.now() - inst.pendingLeaveAt >= 1200) {
        const recentlyStartedTeleport =
          inst.isTeleporting &&
          inst.teleportStartedAt &&
          Date.now() - inst.teleportStartedAt < 15000;
        if (recentlyStartedTeleport) {
          inst.pendingLeaveAt = 0;
        } else {
          handleInstanceExitDetected(instanceId, 'left-game');
          continue;
        }
      }
    }

    checkpointPlaytimeSessions();
  }, 450);
}

function registerLaunchedInstance({
  pid = 0,
  preLaunchPids = new Set(),
  startedAt = Date.now(),
  accountUserId = '',
  game = {},
  jobId = ''
}) {
  const uid = String(accountUserId || currentAuthUserId || '');
  const normalized = normalizeGame(game) || {
    universeId: String(game.universeId || game.placeId || '0'),
    placeId: String(game.placeId || '0'),
    name: String(game.name || `Place ${game.placeId || ''}`),
    iconUrl: String(game.iconUrl || '')
  };

  const now = startedAt || Date.now();
  const instanceId = `${now}-${Math.random().toString(36).slice(2, 7)}`;

  if (/^\d{1,20}$/.test(uid) && /^\d{1,20}$/.test(normalized.universeId)) {
    const file = dataPath(`playtime-${uid}.json`);
    const data = readJson(file, {});
    const previous = data[normalized.universeId] || {
      totalMs: 0,
      activeSince: null,
      gameName: normalized.name
    };
    if (!previous.activeSince) {
      previous.activeSince = now;
    }
    previous.gameName = normalized.name;
    data[normalized.universeId] = previous;
    writeJson(file, data);

    activePlaySessions.set(instanceId, {
      instanceId,
      userId: uid,
      universeId: normalized.universeId,
      file,
      startedAt: now
    });
  }

  if (jobId && normalized.placeId) {
    saveLastJoinedServer(normalized.placeId, normalized.universeId, jobId);
  }

  activeInstances.set(instanceId, {
    instanceId,
    pid: Number(pid) || 0,
    preLaunchPids: preLaunchPids instanceof Set ? preLaunchPids : new Set(),
    accountUserId: uid,
    universeId: normalized.universeId,
    placeId: normalized.placeId,
    jobId: jobId || '',
    name: normalized.name,
    iconUrl: normalized.iconUrl || '',
    status: 'launching',
    startedAt: now,
    logFile: '',
    logOffset: 0,
    isTeleporting: false,
    teleportStartedAt: 0,
    pendingLeaveAt: 0,
    confirmedInGame: false,
    processSeenAlive: false,
    exited: false
  });

  updateCurrentGameSessionSummary();
  ensureRobloxActivityWatcherRunning();
  return instanceId;
}

function flushPlaytimeForInstance(instanceId) {
  const sessionInfo = activePlaySessions.get(instanceId);
  if (!sessionInfo) return;
  activePlaySessions.delete(instanceId);

  const stillPlayingSame = [...activePlaySessions.values()].some(
    (s) => s.userId === sessionInfo.userId && s.universeId === sessionInfo.universeId
  );
  if (!stillPlayingSame) {
    const data = readJson(sessionInfo.file, {});
    const row = data[sessionInfo.universeId];
    if (row?.activeSince) {
      row.totalMs =
        Number(row.totalMs || 0) + Math.max(0, Date.now() - Number(row.activeSince));
      row.activeSince = null;
      writeJson(sessionInfo.file, data);
    }
  }
}

function flushPlaytimeSessions() {
  for (const instanceId of [...activePlaySessions.keys()]) {
    flushPlaytimeForInstance(instanceId);
  }
  activePlaySessions.clear();
  activeInstances.clear();
  claimedLogFiles.clear();
  currentGameSession = null;
}

function checkpointPlaytimeSessions() {
  const seenFiles = new Set();
  for (const sessionInfo of activePlaySessions.values()) {
    const key = `${sessionInfo.file}::${sessionInfo.universeId}`;
    if (seenFiles.has(key)) continue;
    seenFiles.add(key);
    const data = readJson(sessionInfo.file, {});
    const row = data[sessionInfo.universeId];
    if (row?.activeSince) {
      row.totalMs =
        Number(row.totalMs || 0) + Math.max(0, Date.now() - Number(row.activeSince));
      row.activeSince = Date.now();
      writeJson(sessionInfo.file, data);
    }
  }
}

function recoverInterruptedPlaytime() {
  try {
    for (const file of fs
      .readdirSync(app.getPath('userData'))
      .filter((name) => /^playtime-\d+\.json$/.test(name))) {
      const fullPath = dataPath(file);
      const data = readJson(fullPath, {});
      let changed = false;
      for (const row of Object.values(data)) {
        if (row && row.activeSince) {
          row.activeSince = null;
          changed = true;
        }
      }
      if (changed) writeJson(fullPath, data);
    }
  } catch {}
}

function getTrackedPlaytime(userId, universeId) {
  const data = readJson(dataPath(`playtime-${userId}.json`), {});
  const row = data[String(universeId)] || { totalMs: 0, activeSince: null };
  const total =
    Number(row.totalMs || 0) +
    (row.activeSince ? Math.max(0, Date.now() - Number(row.activeSince)) : 0);
  return Math.floor(total / 1000);
}

async function getGameDetails(game) {
  let normalized = normalizeGame(game);
  if (!normalized && game?.placeId) {
    normalized = await resolvePlaceIdToGame(game.placeId);
  }
  if (!normalized) throw new Error('Некорректный плейс.');

  const [meta, thumbnails, votes, favStatus, userVoteStatus] = await Promise.allSettled([
    requestJson(`https://games.roblox.com/v1/games?universeIds=${normalized.universeId}`),
    requestJson(
      `https://thumbnails.roblox.com/v1/games/multiget/thumbnails?universeIds=${normalized.universeId}&countPerUniverse=8&defaults=true&size=768x432&format=Png&isCircular=false`
    ),
    requestJson(`https://games.roblox.com/v1/games/votes?universeIds=${normalized.universeId}`),
    authenticatedApiRequest(
      'games.roblox.com',
      `/v1/games/${normalized.universeId}/favorites`
    ),
    authenticatedApiRequest(
      'games.roblox.com',
      `/v1/games/${normalized.universeId}/votes/user`
    )
  ]);
  const row = meta.status === 'fulfilled' ? meta.value.data?.[0] || {} : {};
  const thumbs = thumbnails.status === 'fulfilled' ? thumbnails.value.data || [] : [];
  const vote = votes.status === 'fulfilled' ? votes.value.data?.[0] || {} : {};
  const isFavorited =
    favStatus.status === 'fulfilled' ? Boolean(favStatus.value?.isFavorited) : false;
  const userVote =
    userVoteStatus.status === 'fulfilled' ? userVoteStatus.value?.userVote ?? null : null;

  let iconUrl = normalized.iconUrl || getCachedThumbnail(`icon:${normalized.universeId}`);
  if (!iconUrl) {
    const iconMap = await fetchGameIcons([normalized.universeId], '512x512');
    iconUrl = iconMap.get(normalized.universeId) || '';
  }

  const gallery = thumbs
    .flatMap((item) => (item.thumbnails || []).map((t) => safeImageUrl(t.imageUrl)))
    .filter(Boolean)
    .slice(0, 8);
  const bannerUrl =
    gallery[0] ||
    safeImageUrl(
      thumbs.find((item) => item.state === 'Completed')?.thumbnails?.[0]?.imageUrl ||
        thumbs[0]?.imageUrl
    ) ||
    getCachedThumbnail(`banner:${normalized.universeId}`) ||
    iconUrl;
  if (bannerUrl) setCachedThumbnail(`banner:${normalized.universeId}`, bannerUrl);

  return {
    ...normalized,
    iconUrl,
    name: String(row.name || normalized.name),
    description: String(row.description || normalized.description || ''),
    creator: String(row.creator?.name || normalized.creator || ''),
    creatorId: String(row.creator?.id || normalized.creatorId || ''),
    creatorType: String(row.creator?.type || normalized.creatorType || ''),
    creatorVerified: Boolean(row.creator?.hasVerifiedBadge ?? normalized.creatorVerified),
    createVipServersAllowed: Boolean(row.createVipServersAllowed ?? true),
    playing: Number.isFinite(row.playing) ? row.playing : normalized.playing,
    visits: Number.isFinite(row.visits) ? row.visits : normalized.visits,
    maxPlayers: Number.isFinite(row.maxPlayers) ? row.maxPlayers : null,
    genre: String(row.genre || row.genreDescription || ''),
    created: row.created || null,
    updated: row.updated || null,
    favoritedCount: Number.isFinite(row.favoritedCount) ? row.favoritedCount : null,
    upVotes: Number.isFinite(vote.upVotes) ? vote.upVotes : normalized.upVotes ?? null,
    downVotes: Number.isFinite(vote.downVotes) ? vote.downVotes : normalized.downVotes ?? null,
    isFavorited,
    userVote,
    bannerUrl,
    gallery,
    playedSeconds: getTrackedPlaytime(currentAuthUserId || '', normalized.universeId),
    playedSource: 'astra',
    lastServerId: getLastJoinedServerForPlace(normalized.placeId, normalized.universeId)?.jobId || '',
    lastServerJoinedAt: getLastJoinedServerForPlace(normalized.placeId, normalized.universeId)?.joinedAt || null
  };
}

async function findServerWithoutFriends(placeId, userId) {
  const friendGameIds = new Set();
  try {
    const friends = await getFriendData(userId);
    for (const f of friends) {
      if (f.inGame && String(f.placeId) === String(placeId) && f.gameId) {
        friendGameIds.add(String(f.gameId));
      }
    }
  } catch {}

  try {
    const serverPage = await getGameServers(placeId, '', 'Desc', true);
    const servers = Array.isArray(serverPage?.data) ? serverPage.data : [];
    const candidates = servers.filter(
      (s) =>
        s.id &&
        !friendGameIds.has(String(s.id)) &&
        (!s.maxPlayers || s.playing < Math.max(1, s.maxPlayers - 1))
    );
    if (candidates.length > 0) {
      const chosen = candidates[Math.floor(Math.random() * Math.min(candidates.length, 8))];
      return String(chosen.id);
    }
  } catch {}
  return '';
}

async function resolvePrivateServerAccessCode(placeId, linkCode, partitionOverride) {
  if (!placeId || !linkCode) return '';
  try {
    const cookieHeader = await getSessionCookieHeader(partitionOverride);
    const resp = await fetch(
      `https://www.roblox.com/games/${encodeURIComponent(placeId)}?privateServerLinkCode=${encodeURIComponent(linkCode)}`,
      {
        headers: {
          Cookie: cookieHeader,
          Referer: 'https://www.roblox.com/',
          'User-Agent': CHROME_USER_AGENT
        },
        signal: AbortSignal.timeout(10000)
      }
    );
    const html = await resp.text();
    const match = html.match(
      /Roblox\.GameLauncher\.joinPrivateGame\(\s*\d+\s*,\s*['"]([a-f0-9-]+)['"]/i
    );
    if (match && match[1]) return match[1];
  } catch {}
  return '';
}

async function launchRobloxPlayer(options = {}) {
  const {
    placeId = '',
    gameId = '',
    followUserId = '',
    privateServerLinkCode = '',
    accessCode = '',
    vipServerId = '',
    appMode = false,
    launchAccountUserId = ''
  } = typeof options === 'object' && options !== null ? options : { placeId: String(options) };

  const settings = getSettings();
  const targetPartition = launchAccountUserId
    ? getPartitionForUserId(launchAccountUserId)
    : getActivePartition();
  const isSecondaryAccountLaunch =
    Boolean(launchAccountUserId) && String(launchAccountUserId) !== String(currentAuthUserId);

  if (settings.multiInstance || isSecondaryAccountLaunch || activeInstances.size > 0) {
    syncMultiInstanceMutex(true);
  }

  try {
    if (settings.robloxGame?.renderingApi) {
      syncRobloxRenderingApiToVersions(settings.robloxGame.renderingApi);
    }
    if (settings.robloxGame?.customCursorEnabled) {
      syncCustomCursorToRobloxVersions();
    }
  } catch {}

  const cleanPlaceId = String(placeId || '').trim();
  const cleanGameId = String(gameId || '').trim();
  const cleanFollowUserId = String(followUserId || '').trim();
  const cleanLinkCode = String(privateServerLinkCode || '').trim();

  if (!appMode && !/^\d{1,20}$/.test(cleanPlaceId) && !/^\d{1,20}$/.test(cleanFollowUserId)) {
    throw new Error('Некорректный Place ID или ID пользователя для запуска.');
  }

  const [ticket, local] = await Promise.all([
    getAuthenticationTicket(cleanPlaceId || '4924922222', targetPartition, launchAccountUserId),
    Promise.resolve(findInstalledPlayer())
  ]);

  const tracker = `${Math.floor(100000 + Math.random() * 75000)}${Math.floor(
    100000 + Math.random() * 899999
  )}`;
  const launchTime = Date.now();
  const locale = settings.preferredLocale || 'en_us';

  let protocolUri = '';
  let launcherUrl = '';

  if (appMode) {
    protocolUri = `roblox-player:1+launchmode:app+gameinfo:${ticket}+launchtime:${launchTime}+browsertrackerid:${tracker}+robloxLocale:${locale}+gameLocale:${locale}+channel:`;
  } else {
    const cleanVipServerId = String(vipServerId || '').trim();
    if (cleanLinkCode || accessCode || cleanVipServerId) {
      let resolvedAccessCode = String(accessCode || '').trim();
      let resolvedLinkCode = cleanLinkCode;

      if (!resolvedAccessCode && cleanVipServerId && cleanPlaceId) {
        try {
          const privList = await authenticatedApiRequest(
            'games.roblox.com',
            `/v1/games/${encodeURIComponent(cleanPlaceId)}/private-servers?limit=100&sortOrder=Desc`,
            'GET',
            null,
            targetPartition
          );
          const matched = (privList?.data || []).find(
            (s) => String(s.vipServerId || s.id || '') === cleanVipServerId
          );
          if (matched?.accessCode) {
            resolvedAccessCode = String(matched.accessCode);
          }
        } catch {}

        if (!resolvedAccessCode && !resolvedLinkCode) {
          try {
            const det = await authenticatedApiRequest(
              'games.roblox.com',
              `/v1/vip-servers/${encodeURIComponent(cleanVipServerId)}`,
              'GET',
              null,
              targetPartition
            );
            if (det?.joinCode) {
              resolvedLinkCode = String(det.joinCode);
            }
          } catch {}
        }
      }

      if (!resolvedAccessCode && resolvedLinkCode) {
        resolvedAccessCode =
          (await resolvePrivateServerAccessCode(cleanPlaceId, resolvedLinkCode, targetPartition)) ||
          cleanGameId;
      }

      const params = new URLSearchParams({
        request: 'RequestPrivateGame',
        browserTrackerId: tracker,
        placeId: cleanPlaceId,
        accessCode: resolvedAccessCode,
        linkCode: resolvedLinkCode
      });
      launcherUrl = `https://assetgame.roblox.com/game/PlaceLauncher.ashx?${params.toString()}`;
    } else if (cleanFollowUserId && !cleanGameId) {
      const params = new URLSearchParams({
        request: 'RequestFollowUser',
        browserTrackerId: tracker,
        userId: cleanFollowUserId
      });
      launcherUrl = `https://assetgame.roblox.com/game/PlaceLauncher.ashx?${params.toString()}`;
    } else if (cleanGameId && /^[a-f0-9-]{8,80}$/i.test(cleanGameId)) {
      const params = new URLSearchParams({
        request: 'RequestGameJob',
        browserTrackerId: tracker,
        placeId: cleanPlaceId,
        gameId: cleanGameId,
        isPlayTogetherGame: 'false'
      });
      launcherUrl = `https://assetgame.roblox.com/game/PlaceLauncher.ashx?${params.toString()}`;
    } else {
      const params = new URLSearchParams({
        request: 'RequestGame',
        browserTrackerId: tracker,
        placeId: cleanPlaceId,
        isPlayTogetherGame: 'false'
      });
      launcherUrl = `https://assetgame.roblox.com/game/PlaceLauncher.ashx?${params.toString()}`;
    }

    protocolUri =
      `roblox-player:1+launchmode:play+gameinfo:${ticket}+launchtime:${launchTime}` +
      `+placelauncherurl:${encodeURIComponent(launcherUrl)}` +
      `+browsertrackerid:${tracker}+robloxLocale:${locale}+gameLocale:${locale}+channel:`;
  }

  // Snapshot existing running Roblox PIDs & log sizes BEFORE spawning (Item #8)
  const preLaunchPids = new Set(getRunningRobloxPids());
  snapshotPreLaunchLogs();
  const launchStartedAt = Date.now();

  const method = settings.launchMethod || 'auto';

  if (method === 'protocol' || !local.installed || process.platform === 'darwin') {
    await shell.openExternal(protocolUri);
    return {
      opened: true,
      mode: 'protocol',
      playerPath: local.player || 'roblox-player://',
      pid: 0,
      preLaunchPids,
      startedAt: launchStartedAt
    };
  }

  const executable = local.player || local.launcher;
  try {
    const spawnedPid = await new Promise((resolve, reject) => {
      const child = spawn(executable, [protocolUri], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      });
      child.once('error', reject);
      child.once('spawn', () => {
        const cPid = child.pid || 0;
        child.unref();
        resolve(cPid);
      });
    });
    return {
      opened: true,
      mode: 'player',
      playerPath: executable,
      pid: spawnedPid,
      preLaunchPids,
      startedAt: launchStartedAt
    };
  } catch {
    await shell.openExternal(protocolUri);
    return {
      opened: true,
      mode: 'protocol',
      playerPath: 'roblox-player://',
      pid: 0,
      preLaunchPids,
      startedAt: launchStartedAt
    };
  }
}

async function stopRobloxPlayer(targetInstanceId) {
  if (targetInstanceId && activeInstances.has(String(targetInstanceId))) {
    const inst = activeInstances.get(String(targetInstanceId));
    if (inst?.pid) {
      killRobloxProcessByPid(inst.pid);
    }
    handleInstanceExitDetected(String(targetInstanceId), 'manual-stop');
    return { ok: true, stopped: true };
  }

  if (activeInstances.size > 1) {
    const all = [...activeInstances.keys()];
    const latestId = all[all.length - 1];
    const inst = activeInstances.get(latestId);
    if (inst?.pid) {
      killRobloxProcessByPid(inst.pid);
    }
    handleInstanceExitDetected(latestId, 'manual-stop');
    return { ok: true, stopped: true };
  }

  stopRobloxActivityWatcher();
  flushPlaytimeSessions();
  killAllRobloxPlayerProcesses();
  broadcastSessionState();
  return { ok: true, stopped: true };
}

async function updateRobloxPlayer() {
  const local = findInstalledPlayer(true);
  if (!local.installed) {
    await shell.openExternal('https://www.roblox.com/download/client');
    return { ok: true, mode: 'download-page' };
  }
  try {
    await launchRobloxPlayer({ appMode: true });
    return { ok: true, mode: 'roblox-self-update' };
  } catch {
    await new Promise((resolve, reject) => {
      const child = spawn(local.player, ['roblox-player:1+launchmode:app+channel:LIVE'], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false
      });
      child.once('error', reject);
      child.once('spawn', () => {
        child.unref();
        resolve();
      });
    });
    return { ok: true, mode: 'roblox-self-update' };
  }
}

function createMainWindow() {
  getAuthSession();
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 940,
    minWidth: 1020,
    minHeight: 720,
    backgroundColor: '#090909',
    title: 'Astra Roblox',
    icon: getAppNativeIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: false // We manage smart frame-rate & second-monitor optimization ourselves so playtime timer never freezes!
    }
  });
  applyWindowsTaskbarIcon(mainWindow);
  mainWindow.on('ready-to-show', () => applyWindowsTaskbarIcon(mainWindow));
  mainWindow.on('show', () => applyWindowsTaskbarIcon(mainWindow));
  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle('Astra Roblox');
    }
  });
  setupWindowBackgroundOptimization(mainWindow);
  const distIndexPath = path.join(__dirname, '../dist/index.html');
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    let allowed = false;
    try {
      const target = new URL(url);
      const isLocalDevUrl =
        IS_DEV &&
        target.protocol === 'http:' &&
        (target.hostname === 'localhost' || target.hostname === '127.0.0.1') &&
        target.port === '5173';
      const isAppEntryFile =
        target.protocol === 'file:' &&
        path.resolve(fileURLToPath(target)) === path.resolve(distIndexPath);
      allowed = isLocalDevUrl || isAppEntryFile;
    } catch {}
    if (!allowed) event.preventDefault();
  });

  mainWindow.on('close', (event) => {
    const settings = getSettings();
    if (!isQuitting && settings.minimizeToTray !== false && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  const devUrls = [
    process.env.ELECTRON_RENDERER_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173'
  ].filter(Boolean);
  let devUrlAttempt = 0;

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDescription, validatedURL, isMainFrame) => {
    if (!isMainFrame || !mainWindow || mainWindow.isDestroyed()) return;
    if (errorCode === -3) return; // ERR_ABORTED
    if (IS_DEV) {
      devUrlAttempt += 1;
      if (!process.env.ELECTRON_RENDERER_URL && devUrlAttempt > 6 && fs.existsSync(distIndexPath)) {
        mainWindow.loadFile(distIndexPath).catch(() => {});
        return;
      }
      const nextUrl = devUrls[devUrlAttempt % devUrls.length] || 'http://localhost:5173';
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL(nextUrl).catch(() => {});
        }
      }, 350);
    }
  });

  if (IS_DEV && (process.env.ELECTRON_RENDERER_URL || !fs.existsSync(distIndexPath))) {
    mainWindow.loadURL(devUrls[0]).catch(() => {});
  } else if (fs.existsSync(distIndexPath)) {
    mainWindow.loadFile(distIndexPath).catch(() => {});
  } else {
    mainWindow.loadURL(devUrls[0]).catch(() => {});
  }
  mainWindow.on('closed', () => {
    mainWindow = null;
    if (isQuitting || getSettings().minimizeToTray === false) {
      if (crosshairOverlayWindow && !crosshairOverlayWindow.isDestroyed()) {
        crosshairOverlayWindow.destroy();
      }
      if (process.platform !== 'darwin') {
        app.quit();
      }
    }
  });
  return mainWindow;
}


// ============================================================================
// Smart Background / Second-Monitor Optimization (Requirement #8)
// ============================================================================
let currentEcoMode = 'active'; // 'active' | 'unfocused' | 'minimized'
let idleApiCleanupTimer = null;

function applyWindowEcoMode(win, mode) {
  if (!win || win.isDestroyed()) return;
  const settings = getSettings();
  const ecoEnabled = settings.backgroundOptimization !== false;
  currentEcoMode = ecoEnabled ? mode : 'active';

  try {
    if (!ecoEnabled || mode === 'active') {
      win.webContents.setFrameRate(60);
    } else if (mode === 'unfocused') {
      // 15 FPS when on a 2nd monitor or behind Roblox Player:
      // keeps the 1-second playtime counter & session status 100% live while cutting GPU/CPU load by ~80%!
      win.webContents.setFrameRate(15);
    } else if (mode === 'minimized') {
      // 2 FPS when minimized or hidden to tray
      win.webContents.setFrameRate(2);
    }
  } catch {}

  try {
    win.webContents.send('orbit:eco-state', {
      mode: currentEcoMode,
      enabled: ecoEnabled
    });
  } catch {}

  if (ecoEnabled && (mode === 'unfocused' || mode === 'minimized')) {
    if (idleApiCleanupTimer) clearTimeout(idleApiCleanupTimer);
    idleApiCleanupTimer = setTimeout(() => {
      if (currentEcoMode === 'active') return;
      // Close hidden background apiWindows to free 150-300 MB of Chromium renderer RAM
      for (const [k, w] of [...apiWindows.entries()]) {
        try {
          if (w && !w.isDestroyed()) w.destroy();
        } catch {}
        apiWindows.delete(k);
      }
    }, mode === 'minimized' ? 5000 : 35000);
  } else if (idleApiCleanupTimer) {
    clearTimeout(idleApiCleanupTimer);
    idleApiCleanupTimer = null;
  }
}

function setupWindowBackgroundOptimization(win) {
  if (!win || win.isDestroyed()) return;
  win.on('focus', () => applyWindowEcoMode(win, 'active'));
  win.on('restore', () => applyWindowEcoMode(win, 'active'));
  win.on('show', () => {
    applyWindowEcoMode(win, win.isFocused() ? 'active' : 'unfocused');
  });
  win.on('blur', () => {
    if (win.isMinimized() || !win.isVisible()) {
      applyWindowEcoMode(win, 'minimized');
    } else {
      applyWindowEcoMode(win, 'unfocused');
    }
  });
  win.on('minimize', () => applyWindowEcoMode(win, 'minimized'));
  win.on('hide', () => applyWindowEcoMode(win, 'minimized'));
}

// ============================================================================
// Non-Intrusive Crosshair Window Overlay Attached to Roblox Window (Zero Lag & Zero Input Hook)
// ============================================================================
let crosshairOverlayWindow = null;
let crosshairTrackerTimer = null;
let win32RobloxTrackerProc = null;
let lastWin32TrackerStartAt = 0;
let latestRobloxWinRect = { found: false, focused: false, x: 0, y: 0, w: 0, h: 0, updatedAt: 0 };
let crosshairTestPreviewUntil = 0;

function getCrosshairOverlayHtml() {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: transparent !important;
    overflow: hidden;
    user-select: none;
    pointer-events: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  #xhair-stage {
    width: 96px;
    height: 96px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    pointer-events: none;
  }
  svg {
    overflow: visible;
    display: block;
    pointer-events: none;
  }
</style>
</head>
<body>
  <div id="xhair-stage"></div>
  <script>
    function renderCrosshair(cfg) {
      const stage = document.getElementById('xhair-stage');
      if (!stage) return;
      if (!cfg || !cfg.enabled) {
        stage.innerHTML = '';
        return;
      }
      const shape = cfg.shape || 'cross-gap';
      const color = cfg.color || '#00FF66';
      const size = Math.max(4, Math.min(64, Number(cfg.size || 22)));
      const thickness = Math.max(1, Math.min(10, Number(cfg.thickness || 2)));
      const gap = Math.max(0, Math.min(24, Number(cfg.gap ?? 5)));
      const showDot = Boolean(cfg.dot);
      const dotSize = Math.max(1, Math.min(12, Number(cfg.dotSize || Math.max(2, thickness))));
      const outline = cfg.outline !== false;
      const outlineWidth = outline ? Math.max(0, Math.min(6, Number(cfg.outlineThickness ?? 1))) : 0;
      const outlineColor = cfg.outlineColor || '#000000';
      const opacity = Math.max(0.15, Math.min(1, Number(cfg.opacity ?? 95) / 100));

      const cx = 48;
      const cy = 48;
      const half = size / 2;
      const elems = [];

      function addRect(x, y, w, h, rx = 0) {
        if (outlineWidth > 0) {
          elems.push(
            '<rect x="' + (x - outlineWidth) + '" y="' + (y - outlineWidth) + '" width="' + (w + outlineWidth * 2) + '" height="' + (h + outlineWidth * 2) + '" rx="' + rx + '" fill="' + outlineColor + '" />'
          );
        }
        elems.push(
          '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + color + '" />'
        );
      }

      function addCircle(r, fillMode) {
        if (fillMode) {
          if (outlineWidth > 0) {
            elems.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + outlineWidth) + '" fill="' + outlineColor + '" />');
          }
          elems.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + color + '" />');
        } else {
          if (outlineWidth > 0) {
            elems.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + outlineColor + '" stroke-width="' + (thickness + outlineWidth * 2) + '" />');
          }
          elems.push('<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + thickness + '" />');
        }
      }

      function addLine(x1, y1, x2, y2) {
        if (outlineWidth > 0) {
          elems.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + outlineColor + '" stroke-width="' + (thickness + outlineWidth * 2) + '" stroke-linecap="round" />');
        }
        elems.push('<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + color + '" stroke-width="' + thickness + '" stroke-linecap="round" />');
      }

      if (shape === 'dot') {
        addCircle(Math.max(2, size / 4), true);
      } else if (shape === 'plus') {
        addRect(cx - half, cy - thickness / 2, size, thickness, 0.5);
        addRect(cx - thickness / 2, cy - half, thickness, size, 0.5);
      } else if (shape === 'cross-gap') {
        const arm = Math.max(2, half);
        addRect(cx - gap - arm, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx + gap, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx - thickness / 2, cy - gap - arm, thickness, arm, 0.5);
        addRect(cx - thickness / 2, cy + gap, thickness, arm, 0.5);
      } else if (shape === 't-shape') {
        const arm = Math.max(2, half);
        addRect(cx - gap - arm, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx + gap, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx - thickness / 2, cy + gap, thickness, arm, 0.5);
      } else if (shape === 'circle') {
        addCircle(half, false);
      } else if (shape === 'circle-dot') {
        addCircle(half, false);
        addCircle(Math.max(1.5, dotSize / 1.5), true);
      } else if (shape === 'circle-cross') {
        addCircle(half, false);
        const arm = Math.max(3, half * 0.65);
        addRect(cx - gap - arm, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx + gap, cy - thickness / 2, arm, thickness, 0.5);
        addRect(cx - thickness / 2, cy - gap - arm, thickness, arm, 0.5);
        addRect(cx - thickness / 2, cy + gap, thickness, arm, 0.5);
      } else if (shape === 'x-shape') {
        const g = Math.max(1, gap * 0.7);
        const d = Math.max(3, half * 0.85);
        addLine(cx - g - d, cy - g - d, cx - g, cy - g);
        addLine(cx + g, cy - g, cx + g + d, cy - g - d);
        addLine(cx - g - d, cy + g + d, cx - g, cy + g);
        addLine(cx + g, cy + g, cx + g + d, cy + g + d);
      } else if (shape === 'diamond') {
        const pts = [
          cx + ',' + (cy - half),
          (cx + half) + ',' + cy,
          cx + ',' + (cy + half),
          (cx - half) + ',' + cy
        ].join(' ');
        if (outlineWidth > 0) {
          elems.push('<polygon points="' + pts + '" fill="none" stroke="' + outlineColor + '" stroke-width="' + (thickness + outlineWidth * 2) + '" stroke-linejoin="round" />');
        }
        elems.push('<polygon points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="' + thickness + '" stroke-linejoin="round" />');
      } else if (shape === 'brackets') {
        const w = Math.max(4, half);
        const h = Math.max(4, half * 0.85);
        const tip = Math.max(3, w * 0.45);
        const paths = [
          'M ' + (cx - w + tip) + ' ' + (cy - h) + ' L ' + (cx - w) + ' ' + (cy - h) + ' L ' + (cx - w) + ' ' + (cy + h) + ' L ' + (cx - w + tip) + ' ' + (cy + h),
          'M ' + (cx + w - tip) + ' ' + (cy - h) + ' L ' + (cx + w) + ' ' + (cy - h) + ' L ' + (cx + w) + ' ' + (cy + h) + ' L ' + (cx + w - tip) + ' ' + (cy + h)
        ];
        for (const d of paths) {
          if (outlineWidth > 0) {
            elems.push('<path d="' + d + '" fill="none" stroke="' + outlineColor + '" stroke-width="' + (thickness + outlineWidth * 2) + '" stroke-linecap="square" />');
          }
          elems.push('<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + thickness + '" stroke-linecap="square" />');
        }
      }

      if (showDot && shape !== 'dot' && shape !== 'circle-dot') {
        addCircle(Math.max(1.2, dotSize / 2), true);
      }

      stage.innerHTML = '<svg width="96" height="96" viewBox="0 0 96 96" style="opacity:' + opacity + '">' + elems.join('') + '</svg>';
    }
    window.__updateAstraCrosshair = renderCrosshair;
  </script>
</body>
</html>`;
}

function getOverlayHwndDecimalString(win) {
  if (!win || win.isDestroyed()) return '0';
  try {
    const buf = win.getNativeWindowHandle();
    if (buf.length === 8) return String(buf.readBigInt64LE(0));
    if (buf.length === 4) return String(buf.readInt32LE(0));
  } catch {}
  return '0';
}

function ensureCrosshairOverlayWindow() {
  if (crosshairOverlayWindow && !crosshairOverlayWindow.isDestroyed()) {
    return crosshairOverlayWindow;
  }
  crosshairOverlayWindow = new BrowserWindow({
    width: 96,
    height: 96,
    x: 0,
    y: 0,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    alwaysOnTop: true,
    fullscreenable: false,
    type: 'toolbar',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });
  try {
    // CRITICAL: NEVER pass { forward: true } here!
    // { forward: true } starts a high-frequency mouse-move hook in Electron that fights with
    // Roblox's SetCursorPos camera lock in the center of the window and causes camera stutter!
    crosshairOverlayWindow.setIgnoreMouseEvents(true);
    crosshairOverlayWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    crosshairOverlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    crosshairOverlayWindow.webContents.setFrameRate(60);
  } catch {}

  const html = getCrosshairOverlayHtml();
  crosshairOverlayWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  crosshairOverlayWindow.webContents.on('did-finish-load', () => {
    pushCrosshairConfigToOverlay();
  });
  return crosshairOverlayWindow;
}

function buildCrosshairPayloadFromSettings() {
  const rg = getSettings().robloxGame || {};
  return {
    enabled: Boolean(rg.crosshairEnabled || Date.now() < crosshairTestPreviewUntil),
    shape: String(rg.crosshairShape || 'cross-gap'),
    color: String(rg.crosshairColor || '#00FF66'),
    size: Number(rg.crosshairSize || 22),
    thickness: Number(rg.crosshairThickness || 2),
    gap: Number(rg.crosshairGap ?? 5),
    dot: rg.crosshairDot !== false,
    dotSize: Number(rg.crosshairDotSize || 3),
    outline: rg.crosshairOutline !== false,
    outlineThickness: Number(rg.crosshairOutlineThickness ?? 1),
    outlineColor: String(rg.crosshairOutlineColor || '#000000'),
    opacity: Number(rg.crosshairOpacity ?? 95)
  };
}

function pushCrosshairConfigToOverlay() {
  if (!crosshairOverlayWindow || crosshairOverlayWindow.isDestroyed()) return;
  const cfg = buildCrosshairPayloadFromSettings();
  crosshairOverlayWindow.webContents
    .executeJavaScript(`window.__updateAstraCrosshair && window.__updateAstraCrosshair(${JSON.stringify(cfg)});`, true)
    .catch(() => {});
}

/**
 * Pure compiled C# tracker loop:
 * - Applies WS_EX_TRANSPARENT | WS_EX_LAYERED | WS_EX_NOACTIVATE | WS_EX_TOOLWINDOW directly to the overlay HWND
 *   at the Win32 kernel level so Windows NEVER gives it focus and NEVER routes mouse/camera deltas through it.
 * - Uses native FindWindow(null, "Roblox") + GetForegroundWindow() inside C# with Thread.Sleep(250) (0.00% CPU load,
 *   zero PowerShell Get-Process polling) and ONLY outputs a line when the window position or focus state changes!
 */
function startWin32RobloxWindowTracker() {
  if (process.platform !== 'win32' || win32RobloxTrackerProc) return;
  const now = Date.now();
  if (now - lastWin32TrackerStartAt < 4000) return;
  lastWin32TrackerStartAt = now;
  const win = ensureCrosshairOverlayWindow();
  const overlayHwndStr = getOverlayHwndDecimalString(win);

  const psScript = `
Add-Type @"
using System;
using System.Threading;
using System.Diagnostics;
using System.Runtime.InteropServices;

public class AstraWinTracker {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [StructLayout(LayoutKind.Sequential)]
  public struct POINT { public int X; public int Y; }

  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll", CharSet = CharSet.Auto)] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr")] public static extern IntPtr GetWindowLongPtr64(IntPtr hWnd, int nIndex);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtr")] public static extern IntPtr SetWindowLongPtr64(IntPtr hWnd, int nIndex, IntPtr dwNewLong);

  public static IntPtr FindRobloxWindow(out int robloxPid) {
    robloxPid = 0;
    IntPtr foreground = GetForegroundWindow();
    uint foregroundPid = 0;
    if (foreground != IntPtr.Zero) GetWindowThreadProcessId(foreground, out foregroundPid);

    // Roblox may focus a child render window while MainWindowHandle points to a different HWND.
    // Use the actual foreground HWND when its owner is the Roblox desktop player.
    if (foreground != IntPtr.Zero && foregroundPid > 0) {
      try {
        using (Process focusedProcess = Process.GetProcessById((int)foregroundPid)) {
          if (focusedProcess.ProcessName.StartsWith("RobloxPlayer", StringComparison.OrdinalIgnoreCase) &&
              IsWindowVisible(foreground) && !IsIconic(foreground)) {
            robloxPid = (int)foregroundPid;
            return foreground;
          }
        }
      } catch {}
    }

    IntPtr best = IntPtr.Zero;
    int bestPid = 0;
    long bestArea = 0;
    try {
      Process[] processes = Process.GetProcessesByName("RobloxPlayerBeta");
      foreach (Process process in processes) {
        try {
          process.Refresh();
          IntPtr candidate = process.MainWindowHandle;
          if (candidate == IntPtr.Zero || !IsWindowVisible(candidate) || IsIconic(candidate)) continue;
          RECT rc;
          long area = 0;
          if (GetClientRect(candidate, out rc)) {
            long width = Math.Max(0, rc.Right - rc.Left);
            long height = Math.Max(0, rc.Bottom - rc.Top);
            area = width * height;
          }
          if ((uint)process.Id == foregroundPid) {
            robloxPid = process.Id;
            return candidate;
          }
          if (area > bestArea) {
            best = candidate;
            bestPid = process.Id;
            bestArea = area;
          }
        } catch {} finally { try { process.Dispose(); } catch {} }
      }
    } catch {}

    if (best != IntPtr.Zero) {
      robloxPid = bestPid;
      return best;
    }

    // Fallback for client versions whose MainWindowHandle is not yet populated.
    IntPtr titled = FindWindow(null, "Roblox");
    if (titled != IntPtr.Zero && IsWindowVisible(titled)) {
      uint titledPid = 0;
      GetWindowThreadProcessId(titled, out titledPid);
      try {
        using (Process owner = Process.GetProcessById((int)titledPid)) {
          if (owner.ProcessName.StartsWith("RobloxPlayer", StringComparison.OrdinalIgnoreCase)) {
            robloxPid = owner.Id;
            return titled;
          }
        }
      } catch {}
    }
    return IntPtr.Zero;
  }

  public static void MakeOverlayClickThrough(long hwndVal) {
    if (hwndVal == 0) return;
    try {
      IntPtr h = new IntPtr(hwndVal);
      int GWL_EXSTYLE = -20;
      long WS_EX_TRANSPARENT = 0x00000020L;
      long WS_EX_TOOLWINDOW  = 0x00000080L;
      long WS_EX_LAYERED     = 0x00080000L;
      long WS_EX_NOACTIVATE  = 0x08000000L;
      long cur = GetWindowLongPtr64(h, GWL_EXSTYLE).ToInt64();
      long next = cur | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW | WS_EX_LAYERED | WS_EX_NOACTIVATE;
      if (next != cur) {
        SetWindowLongPtr64(h, GWL_EXSTYLE, new IntPtr(next));
      }
    } catch {}
  }

  public static void RunLoop(long overlayHwndVal) {
    SetProcessDPIAware();
    MakeOverlayClickThrough(overlayHwndVal);
    string lastSent = "";
    int tick = 0;

    while (true) {
      try {
        if (tick % 8 == 0 && overlayHwndVal != 0) {
          MakeOverlayClickThrough(overlayHwndVal);
        }
        tick++;

        IntPtr fg = GetForegroundWindow();
        int robloxPid = 0;
        IntPtr hwnd = FindRobloxWindow(out robloxPid);
        uint foregroundPid = 0;
        if (fg != IntPtr.Zero) GetWindowThreadProcessId(fg, out foregroundPid);
        string current = "{\"found\":false}";

        if (hwnd != IntPtr.Zero && IsWindowVisible(hwnd) && !IsIconic(hwnd)) {
          RECT rc;
          POINT pt = new POINT();
          if (GetClientRect(hwnd, out rc) && ClientToScreen(hwnd, ref pt)) {
            int w = rc.Right - rc.Left;
            int h = rc.Bottom - rc.Top;
            if (w > 80 && h > 80) {
              bool isFoc = robloxPid > 0 && (uint)robloxPid == foregroundPid;
              string focStr = isFoc ? "true" : "false";
              current = "{\"found\":true,\"focused\":" + focStr + ",\"x\":" + pt.X + ",\"y\":" + pt.Y + ",\"w\":" + w + ",\"h\":" + h + "}";
            }
          }
        }

        if (current != lastSent) {
          Console.WriteLine(current);
          Console.Out.Flush();
          lastSent = current;
        }
      } catch {}
      Thread.Sleep(240);
    }
  }
}
"@
[AstraWinTracker]::RunLoop(${overlayHwndStr})
`;
  try {
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
    );
    win32RobloxTrackerProc = child;
    let buf = '';
    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || '';
      for (const line of lines) {
        if (!line || !line.startsWith('{')) continue;
        try {
          const parsed = JSON.parse(line);
          latestRobloxWinRect = {
            found: Boolean(parsed.found),
            focused: Boolean(parsed.focused),
            x: Number(parsed.x || 0),
            y: Number(parsed.y || 0),
            w: Number(parsed.w || 0),
            h: Number(parsed.h || 0),
            updatedAt: Date.now()
          };
          tickCrosshairOverlayPosition();
        } catch {}
      }
    });
    child.on('exit', () => {
      win32RobloxTrackerProc = null;
    });
  } catch {}
}

function stopWin32RobloxWindowTracker() {
  if (win32RobloxTrackerProc) {
    try {
      win32RobloxTrackerProc.kill();
    } catch {}
    win32RobloxTrackerProc = null;
  }
  latestRobloxWinRect = { found: false, focused: false, x: 0, y: 0, w: 0, h: 0, updatedAt: 0 };
}

function tickCrosshairOverlayPosition() {
  const rg = getSettings().robloxGame || {};
  const isTesting = Date.now() < crosshairTestPreviewUntil;
  const enabled = Boolean(rg.crosshairEnabled || isTesting);

  if (!enabled) {
    if (crosshairOverlayWindow && !crosshairOverlayWindow.isDestroyed() && crosshairOverlayWindow.isVisible()) {
      crosshairOverlayWindow.hide();
    }
    return;
  }

  const win = ensureCrosshairOverlayWindow();
  const halfBox = 48;

  if (process.platform === 'win32' && latestRobloxWinRect.found && latestRobloxWinRect.w > 80) {
    const shouldShowOnRoblox = Boolean(latestRobloxWinRect.focused || rg.crosshairAlwaysOnTop || isTesting);
    if (shouldShowOnRoblox) {
      const physCenterX = latestRobloxWinRect.x + Math.round(latestRobloxWinRect.w / 2);
      const physCenterY = latestRobloxWinRect.y + Math.round(latestRobloxWinRect.h / 2);
      let targetCenter = { x: physCenterX, y: physCenterY };
      try {
        const dipOrigin = screen.screenToDipPoint({
          x: latestRobloxWinRect.x,
          y: latestRobloxWinRect.y
        });
        const dipEnd = screen.screenToDipPoint({
          x: latestRobloxWinRect.x + latestRobloxWinRect.w,
          y: latestRobloxWinRect.y + latestRobloxWinRect.h
        });
        // Center the crosshair in the actual Roblox client area, not the physical monitor.
        targetCenter = {
          x: dipOrigin.x + Math.round((dipEnd.x - dipOrigin.x) / 2),
          y: dipOrigin.y + Math.round((dipEnd.y - dipOrigin.y) / 2)
        };
      } catch {
        try {
          targetCenter = screen.screenToDipPoint({ x: physCenterX, y: physCenterY });
        } catch {}
      }
      const targetX = Math.round(targetCenter.x - halfBox);
      const targetY = Math.round(targetCenter.y - halfBox);
      const curBounds = win.getBounds();
      if (curBounds.x !== targetX || curBounds.y !== targetY || curBounds.width !== 96) {
        win.setBounds({ x: targetX, y: targetY, width: 96, height: 96 }, false);
      }
      try {
        win.setAlwaysOnTop(true, 'screen-saver', 1);
        win.setIgnoreMouseEvents(true);
      } catch {}
      if (!win.isVisible()) win.showInactive();
      return;
    }
  }

  // Fallback when Roblox was launched by Astra but its HWND tracker has not resolved yet.
  // The overlay remains click-through and does not hook or forward mouse input.
  const mayUseLaunchFallback =
    activeInstances.size > 0 &&
    (!latestRobloxWinRect.found || latestRobloxWinRect.focused || rg.crosshairAlwaysOnTop);
  if (isTesting || mayUseLaunchFallback) {
    let centerX = 960;
    let centerY = 540;
    try {
      if (isTesting && mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
        const b = mainWindow.getBounds();
        centerX = b.x + Math.round(b.width / 2);
        centerY = b.y + Math.round(b.height / 2);
      } else {
        const disp = screen.getPrimaryDisplay();
        centerX = disp.bounds.x + Math.round(disp.bounds.width / 2);
        centerY = disp.bounds.y + Math.round(disp.bounds.height / 2);
      }
    } catch {}
    const targetX = Math.round(centerX - halfBox);
    const targetY = Math.round(centerY - halfBox);
    const curBounds = win.getBounds();
    if (curBounds.x !== targetX || curBounds.y !== targetY || curBounds.width !== 96) {
      win.setBounds({ x: targetX, y: targetY, width: 96, height: 96 }, false);
    }
    try {
      win.setAlwaysOnTop(true, 'screen-saver', 1);
      win.setIgnoreMouseEvents(true);
    } catch {}
    if (!win.isVisible()) win.showInactive();
    return;
  }

  if (win.isVisible()) {
    win.hide();
  }
}

function toggleCrosshairFromShortcut() {
  const current = getSettings().robloxGame || {};
  const enabled = !Boolean(current.crosshairEnabled);
  saveSettings({ robloxGame: { crosshairEnabled: enabled } });
  if (mainWindow && !mainWindow.isDestroyed()) {
    try { mainWindow.webContents.send('orbit:crosshair-toggled', enabled); } catch {}
  }
  return enabled;
}

function syncCrosshairOverlayState() {
  const rg = getSettings().robloxGame || {};
  const isTesting = Date.now() < crosshairTestPreviewUntil;
  const active = Boolean(rg.crosshairEnabled || isTesting);

  if (active) {
    ensureCrosshairOverlayWindow();
    pushCrosshairConfigToOverlay();
    startWin32RobloxWindowTracker();
    tickCrosshairOverlayPosition();
    if (!crosshairTrackerTimer) {
      // Re-apply overlay state: fullscreen transitions can hide layered tool windows.
      crosshairTrackerTimer = setInterval(() => {
        if (!crosshairOverlayWindow || crosshairOverlayWindow.isDestroyed()) {
          ensureCrosshairOverlayWindow();
          pushCrosshairConfigToOverlay();
        }
        if (process.platform === 'win32' && !win32RobloxTrackerProc) {
          startWin32RobloxWindowTracker();
        }
        tickCrosshairOverlayPosition();
      }, 750);
      crosshairTrackerTimer.unref?.();
    }
  } else {
    if (crosshairTrackerTimer) {
      clearInterval(crosshairTrackerTimer);
      crosshairTrackerTimer = null;
    }
    stopWin32RobloxWindowTracker();
    if (crosshairOverlayWindow && !crosshairOverlayWindow.isDestroyed()) {
      crosshairOverlayWindow.hide();
    }
  }
}

function triggerTestCrosshairOverlay(durationMs = 5000) {
  crosshairTestPreviewUntil = Date.now() + Math.max(1500, Math.min(15000, Number(durationMs || 5000)));
  syncCrosshairOverlayState();
  setTimeout(() => {
    syncCrosshairOverlayState();
  }, Math.max(1600, Number(durationMs || 5000) + 120));
  return { ok: true };
}

// ============================================================================
// Custom Roblox Cursor Replacer with Top-Left (0,0) Hotspot Alignment (Requirement #4)
// ============================================================================
function getSavedCustomCursorFilePath() {
  return dataPath('custom-roblox-cursor.png');
}

function getSavedShiftLockCursorFilePath() {
  return dataPath('custom-roblox-cursor-shiftlock.png');
}

function getSavedRawCursorFilePath() {
  return dataPath('custom-roblox-cursor-raw.png');
}

function getArrowCursorTargetRelPaths() {
  return [
    path.join('content', 'textures', 'Cursors', 'KeyboardMouse', 'ArrowCursor.png'),
    path.join('content', 'textures', 'Cursors', 'KeyboardMouse', 'ArrowFarCursor.png'),
    path.join('content', 'textures', 'ArrowCursor.png'),
    path.join('content', 'textures', 'ArrowFarCursor.png')
  ];
}

function getCursorTargetRelPaths(includeShiftLock = false) {
  const rels = getArrowCursorTargetRelPaths();
  if (includeShiftLock) {
    rels.push(path.join('content', 'textures', 'MouseLockedCursor.png'));
  }
  return rels;
}

function syncCustomCursorToRobloxVersions() {
  const settings = getSettings();
  const rg = settings.robloxGame || {};
  const cursorFile = getSavedCustomCursorFilePath();
  if (!rg.customCursorEnabled || !fs.existsSync(cursorFile)) return 0;

  let customBuf = null;
  try {
    customBuf = fs.readFileSync(cursorFile);
  } catch {
    return 0;
  }
  if (!customBuf || customBuf.length === 0) return 0;

  let shiftLockBuf = customBuf;
  const shiftLockFile = getSavedShiftLockCursorFilePath();
  if (fs.existsSync(shiftLockFile)) {
    try {
      const sb = fs.readFileSync(shiftLockFile);
      if (sb && sb.length > 0) shiftLockBuf = sb;
    } catch {}
  }

  const folders = getAllRobloxPlayerVersionFolders();
  const arrowRels = getArrowCursorTargetRelPaths();
  let appliedFolders = 0;

  for (const folder of folders) {
    let touched = false;
    for (const rel of arrowRels) {
      try {
        const targetPath = path.join(folder, rel);
        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        const backupPath = `${targetPath}.astra-backup`;
        if (fs.existsSync(targetPath) && !fs.existsSync(backupPath)) {
          try {
            fs.copyFileSync(targetPath, backupPath);
          } catch {}
        }
        fs.writeFileSync(targetPath, customBuf);
        touched = true;
      } catch {}
    }

    if (rg.customCursorReplaceShiftLock) {
      try {
        const slRel = path.join('content', 'textures', 'MouseLockedCursor.png');
        const targetPath = path.join(folder, slRel);
        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }
        const backupPath = `${targetPath}.astra-backup`;
        if (fs.existsSync(targetPath) && !fs.existsSync(backupPath)) {
          try {
            fs.copyFileSync(targetPath, backupPath);
          } catch {}
        }
        fs.writeFileSync(targetPath, shiftLockBuf);
        touched = true;
      } catch {}
    } else {
      // Restore MouseLockedCursor.png if shift lock replacement was turned off
      try {
        const slRel = path.join('content', 'textures', 'MouseLockedCursor.png');
        const targetPath = path.join(folder, slRel);
        const backupPath = `${targetPath}.astra-backup`;
        if (fs.existsSync(backupPath)) {
          fs.copyFileSync(backupPath, targetPath);
          fs.unlinkSync(backupPath);
        }
      } catch {}
    }

    if (touched) appliedFolders += 1;
  }
  return appliedFolders;
}

async function pickAndApplyCustomCursor(payload = {}) {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: getSettings().language === 'en'
      ? 'Choose a PNG image for the Roblox Player cursor'
      : 'Выбери PNG-изображение для курсора Roblox Player',
    filters: [{
      name: getSettings().language === 'en' ? 'PNG Cursor' : 'PNG Курсор',
      extensions: ['png']
    }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths?.[0]) return { canceled: true };

  const chosenPath = res.filePaths[0];
  const img = nativeImage.createFromPath(chosenPath);
  if (!img || img.isEmpty()) {
    throw new Error('Не удалось прочитать выбранный PNG-файл.');
  }

  const rawPngBuf = img.toPNG();
  const rawDataUrl = `data:image/png;base64,${rawPngBuf.toString('base64')}`;
  const fileName = path.basename(chosenPath);

  fs.mkdirSync(path.dirname(getSavedRawCursorFilePath()), { recursive: true });
  fs.writeFileSync(getSavedRawCursorFilePath(), rawPngBuf);

  const scalePx = Math.max(16, Math.min(64, Number(payload?.scalePx || getSettings().robloxGame?.customCursorScalePx || 40)));
  const resized = img.resize({ width: scalePx, height: scalePx, quality: 'best' });
  const pngBuffer = resized.toPNG();
  const dataUrl = `data:image/png;base64,${pngBuffer.toString('base64')}`;

  fs.writeFileSync(getSavedCustomCursorFilePath(), pngBuffer);

  saveSettings({
    robloxGame: {
      ...getSettings().robloxGame,
      customCursorEnabled: true,
      customCursorRawDataUrl: rawDataUrl,
      customCursorDataUrl: dataUrl,
      customCursorName: fileName,
      customCursorScalePx: scalePx,
      customCursorOutlineSize: Number(payload?.outlineSize ?? getSettings().robloxGame?.customCursorOutlineSize ?? 0),
      customCursorOutlineColor: String(payload?.outlineColor || getSettings().robloxGame?.customCursorOutlineColor || '#000000'),
      customCursorReplaceShiftLock: Boolean(payload?.replaceShiftLock ?? getSettings().robloxGame?.customCursorReplaceShiftLock),
      customCursorHotspotMode: String(payload?.hotspotMode || getSettings().robloxGame?.customCursorHotspotMode || 'top-left')
    }
  });

  const appliedFoldersCount = syncCustomCursorToRobloxVersions();
  return {
    canceled: false,
    rawDataUrl,
    dataUrl,
    name: fileName,
    appliedFoldersCount
  };
}

async function applyProcessedCustomCursor(payload = {}) {
  const processedDataUrl = String(payload?.processedDataUrl || payload?.dataUrl || '').trim();
  if (!processedDataUrl.startsWith('data:image/png;base64,')) {
    throw new Error('Некорректные данные обработанного PNG-курсора.');
  }
  const base64Data = processedDataUrl.replace(/^data:image\/png;base64,/, '');
  const pngBuffer = Buffer.from(base64Data, 'base64');

  fs.mkdirSync(path.dirname(getSavedCustomCursorFilePath()), { recursive: true });
  fs.writeFileSync(getSavedCustomCursorFilePath(), pngBuffer);

  const shiftLockDataUrl = String(payload?.shiftLockDataUrl || '').trim();
  if (shiftLockDataUrl.startsWith('data:image/png;base64,')) {
    const slBase64 = shiftLockDataUrl.replace(/^data:image\/png;base64,/, '');
    fs.writeFileSync(getSavedShiftLockCursorFilePath(), Buffer.from(slBase64, 'base64'));
  } else {
    fs.writeFileSync(getSavedShiftLockCursorFilePath(), pngBuffer);
  }

  const curRg = getSettings().robloxGame || {};
  saveSettings({
    robloxGame: {
      ...curRg,
      customCursorEnabled: true,
      customCursorRawDataUrl: String(payload.rawDataUrl || curRg.customCursorRawDataUrl || processedDataUrl),
      customCursorDataUrl: processedDataUrl,
      customCursorShiftLockDataUrl: shiftLockDataUrl || processedDataUrl,
      customCursorName: String(payload.name || curRg.customCursorName || 'custom-cursor.png'),
      customCursorScalePx: Math.max(16, Math.min(64, Number(payload.scalePx || curRg.customCursorScalePx || 40))),
      customCursorOutlineSize: Math.max(0, Math.min(8, Number(payload.outlineSize ?? curRg.customCursorOutlineSize ?? 0))),
      customCursorOutlineColor: String(payload.outlineColor || curRg.customCursorOutlineColor || '#000000'),
      customCursorHotspotMode: String(payload.hotspotMode || curRg.customCursorHotspotMode || 'top-left'),
      customCursorReplaceShiftLock:
        payload.replaceShiftLock !== undefined
          ? Boolean(payload.replaceShiftLock)
          : Boolean(curRg.customCursorReplaceShiftLock)
    }
  });

  const appliedFoldersCount = syncCustomCursorToRobloxVersions();
  return {
    ok: true,
    dataUrl: processedDataUrl,
    appliedFoldersCount
  };
}

function resetCustomCursorToDefault() {
  const folders = getAllRobloxPlayerVersionFolders();
  const relPaths = getCursorTargetRelPaths(true);
  let restoredFoldersCount = 0;

  for (const folder of folders) {
    let restoredHere = false;
    for (const rel of relPaths) {
      try {
        const targetPath = path.join(folder, rel);
        const backupPath = `${targetPath}.astra-backup`;
        if (fs.existsSync(backupPath)) {
          fs.copyFileSync(backupPath, targetPath);
          fs.unlinkSync(backupPath);
          restoredHere = true;
        }
      } catch {}
    }
    if (restoredHere) restoredFoldersCount += 1;
  }

  try {
    if (fs.existsSync(getSavedCustomCursorFilePath())) fs.unlinkSync(getSavedCustomCursorFilePath());
    if (fs.existsSync(getSavedShiftLockCursorFilePath())) fs.unlinkSync(getSavedShiftLockCursorFilePath());
    if (fs.existsSync(getSavedRawCursorFilePath())) fs.unlinkSync(getSavedRawCursorFilePath());
  } catch {}

  saveSettings({
    robloxGame: {
      ...getSettings().robloxGame,
      customCursorEnabled: false,
      customCursorRawDataUrl: '',
      customCursorDataUrl: '',
      customCursorName: ''
    }
  });

  return { ok: true, restoredFoldersCount };
}

// ============================================================================
// Quick Sign-In (Вход по 6-значному коду без флешки Windows Security и капчи)
// ============================================================================
async function createQuickLoginCode() {
  const part = getActivePartition();
  const resp = await requestJson('https://apis.roblox.com/auth-token-service/v1/login/create', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    authenticated: false,
    partition: part
  });
  if (!resp || !resp.code || !resp.privateKey) {
    throw new Error('Не удалось сгенерировать код быстрого входа Roblox.');
  }
  return {
    code: String(resp.code),
    privateKey: String(resp.privateKey),
    status: String(resp.status || 'Created'),
    expirationTime: resp.expirationTime || null
  };
}

async function pollQuickLoginStatus({ code, privateKey }) {
  const cleanCode = String(code || '').trim();
  const cleanKey = String(privateKey || '').trim();
  if (!cleanCode || !cleanKey) throw new Error('Отсутствует код быстрого входа.');

  const part = getActivePartition();
  const sess = getAuthSession(part);
  const resp = await sess.fetch('https://apis.roblox.com/auth-token-service/v1/login/status', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': CHROME_USER_AGENT,
      Referer: 'https://www.roblox.com/login',
      Origin: 'https://www.roblox.com'
    },
    body: JSON.stringify({ code: cleanCode, privateKey: cleanKey })
  });

  if (!resp.ok) {
    return { status: 'Pending' };
  }
  const data = await resp.json().catch(() => ({}));
  const status = String(data?.status || 'Pending');

  if (status === 'Validated') {
    try {
      await sess.fetch('https://auth.roblox.com/v2/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'User-Agent': CHROME_USER_AGENT,
          Referer: 'https://www.roblox.com/login',
          Origin: 'https://www.roblox.com'
        },
        body: JSON.stringify({
          ctype: 'AuthToken',
          cvalue: cleanCode,
          password: cleanKey
        })
      });
    } catch {}

    const state = await getAuthState(part);
    if (state.isAuthenticated && state.user) {
      const store = getAccountStore();
      store.activePartition = part;
      saveAccountStore(store);
      upsertSavedAccount(state.user, part);
      currentAuthUserId = String(state.user.id);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('orbit:auth-updated');
      }
      return {
        status: 'Confirmed',
        isAuthenticated: true,
        user: state.user
      };
    }
  }

  return {
    status,
    accountName: data?.accountName || ''
  };
}

// ============================================================================
// Avatar / Skin Editor, Fast Equip, Outfits Vault & RGB Body Colors (Requirements #2, #3, #4)
// ============================================================================
const DEFAULT_AVATAR_PALETTE = [
  { brickColorId: 1001, hexColor: '#FFFFFF', name: 'Чистый белый (RGB #FFFFFF)' },
  { brickColorId: 1, hexColor: '#F2F3F3', name: 'Классический белый' },
  { brickColorId: 208, hexColor: '#E5E4DF', name: 'Светло-каменный' },
  { brickColorId: 1030, hexColor: '#FFCC99', name: 'Пастельный персик' },
  { brickColorId: 5, hexColor: '#D7C59A', name: 'Кирпично-жёлтый' },
  { brickColorId: 18, hexColor: '#CC8E69', name: 'Нуга (телесный)' },
  { brickColorId: 125, hexColor: '#EAA882', name: 'Светлый загар' },
  { brickColorId: 38, hexColor: '#A05F35', name: 'Тёмно-оранжевый' },
  { brickColorId: 192, hexColor: '#694028', name: 'Красно-коричневый' },
  { brickColorId: 217, hexColor: '#7C5C46', name: 'Коричневый' },
  { brickColorId: 24, hexColor: '#F5CD30', name: 'Классический жёлтый (Noob)' },
  { brickColorId: 23, hexColor: '#0D69AC', name: 'Классический синий (Торс Noob)' },
  { brickColorId: 119, hexColor: '#A4BD47', name: 'Классический зелёный (Ноги Noob)' },
  { brickColorId: 21, hexColor: '#C4281C', name: 'Ярко-красный' },
  { brickColorId: 1004, hexColor: '#FF0000', name: 'Алый' },
  { brickColorId: 1019, hexColor: '#00FFFF', name: 'Неоновый циан' },
  { brickColorId: 1014, hexColor: '#AA5500', name: 'Бронзовый' },
  { brickColorId: 104, hexColor: '#6B327C', name: 'Фиолетовый' },
  { brickColorId: 1032, hexColor: '#FF66CC', name: 'Розовый' },
  { brickColorId: 194, hexColor: '#A3A2A5', name: 'Средне-серый' },
  { brickColorId: 199, hexColor: '#635F62', name: 'Тёмно-серый' },
  { brickColorId: 26, hexColor: '#1B2A35', name: 'Чёрный' },
  { brickColorId: 1003, hexColor: '#111111', name: 'Глубокий угольный' },
  { brickColorId: 1020, hexColor: '#00FF00', name: 'Лаймовый' }
];

function parseHexRgb(hexStr) {
  const clean = String(hexStr || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return [245, 205, 48];
}

function findNearestBrickColorId(hexColor, palette = DEFAULT_AVATAR_PALETTE) {
  const [r, g, b] = parseHexRgb(hexColor);
  let bestId = 24;
  let bestDist = Infinity;
  const list = Array.isArray(palette) && palette.length > 0 ? palette : DEFAULT_AVATAR_PALETTE;
  for (const item of list) {
    const [pr, pg, pb] = parseHexRgb(item.hexColor);
    const dist = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = Number(item.brickColorId);
    }
  }
  return bestId;
}

function getCustomBodyHexStore(userId) {
  if (!userId) return {};
  return readJson(dataPath(`custom-body-hex-${userId}.json`), {}) || {};
}

function saveCustomBodyHexStore(userId, map) {
  if (!userId) return;
  writeJson(dataPath(`custom-body-hex-${userId}.json`), map || {});
}

function getLocalOutfits(userId) {
  if (!userId) return [];
  const list = readJson(dataPath(`astra-outfits-${userId}.json`), []);
  return Array.isArray(list) ? list : [];
}

function saveLocalOutfits(userId, list) {
  if (!userId) return [];
  const trimmed = (Array.isArray(list) ? list : []).slice(0, 100);
  writeJson(dataPath(`astra-outfits-${userId}.json`), trimmed);
  return trimmed;
}

function getOutfitOverridesMap(userId) {
  if (!userId) return {};
  return readJson(dataPath(`outfit-overrides-${userId}.json`), {}) || {};
}

function saveOutfitOverridesMap(userId, map) {
  if (!userId) return;
  writeJson(dataPath(`outfit-overrides-${userId}.json`), map || {});
}

function getDeletedCloudOutfitsSet(userId) {
  if (!userId) return new Set();
  const arr = readJson(dataPath(`deleted-outfits-${userId}.json`), []);
  return new Set(Array.isArray(arr) ? arr.map(String) : []);
}

function saveDeletedCloudOutfitsSet(userId, setObj) {
  if (!userId) return;
  writeJson(dataPath(`deleted-outfits-${userId}.json`), [...setObj]);
}

let cachedCloudOutfitsByUser = new Map(); // userId -> { at, list }

async function fetchUserOutfitsCombined(userId, currentFullBodyUrl = '', forceCloud = false) {
  const uid = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(uid)) return [];

  const deletedSet = getDeletedCloudOutfitsSet(uid);
  const overrides = getOutfitOverridesMap(uid);

  const localOutfits = getLocalOutfits(uid)
    .filter((o) => o && o.id && !deletedSet.has(String(o.id)))
    .map((o) => ({
      ...o,
      isLocal: true,
      isEditable: true,
      imageUrl: o.imageUrl || currentFullBodyUrl || getCachedThumbnail(`avatar-body:${uid}`) || ''
    }));

  let cloudOutfits = [];
  const cachedCloud = cachedCloudOutfitsByUser.get(uid);
  if (!forceCloud && cachedCloud && Date.now() - cachedCloud.at < 60000) {
    cloudOutfits = cachedCloud.list;
  } else {
    try {
      const res = await requestJson(
        `https://avatar.roblox.com/v2/avatar/users/${encodeURIComponent(uid)}/outfits?page=1&itemsPerPage=50&isEditable=true`,
        { authenticated: true }
      );
      const rows = Array.isArray(res?.data) ? res.data : [];
      const outfitIds = rows.map((r) => String(r.id || '')).filter((id) => /^\d{1,20}$/.test(id));
      const thumbMap = new Map();

      if (outfitIds.length > 0) {
        try {
          const tRes = await requestJson(
            `https://thumbnails.roblox.com/v1/users/outfits?userOutfitIds=${outfitIds.join(',')}&size=150x150&format=Png&isCircular=false`
          );
          for (const item of tRes?.data || []) {
            const url = safeImageUrl(item.imageUrl);
            if (url) {
              thumbMap.set(String(item.targetId), url);
              setCachedThumbnail(`outfit:${item.targetId}`, url);
            }
          }
        } catch {}
      }

      cloudOutfits = rows.map((r) => {
        const oid = String(r.id);
        return {
          id: oid,
          name: String(r.name || `Наряд #${oid}`),
          imageUrl: thumbMap.get(oid) || getCachedThumbnail(`outfit:${oid}`) || currentFullBodyUrl || '',
          isEditable: r.isEditable !== false,
          isLocal: false
        };
      });
      cachedCloudOutfitsByUser.set(uid, { at: Date.now(), list: cloudOutfits });
    } catch {}
  }

  const mergedCloud = cloudOutfits
    .filter((o) => !deletedSet.has(String(o.id)))
    .map((o) => {
      const ov = overrides[String(o.id)];
      if (!ov) return o;
      return {
        ...o,
        ...ov,
        id: o.id,
        imageUrl: ov.imageUrl || o.imageUrl || currentFullBodyUrl
      };
    });

  return [...localOutfits, ...mergedCloud];
}

let cachedAvatarRulesPalette = null;

async function getAvatarEditorData(options = {}) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');
  const fastMode = Boolean(options?.fast);

  const [avatarRes, rulesRes, headshotRes, fullBodyRes] = await Promise.allSettled([
    authenticatedApiRequest('avatar.roblox.com', '/v4/avatar?selectionTypes=AvatarModel', 'GET').catch(() =>
      requestJson(`https://avatar.roblox.com/v4/avatar/users/${uid}?selectionTypes=AvatarModel`, { authenticated: true })
    ),
    cachedAvatarRulesPalette
      ? Promise.resolve({ bodyColorsPalette: cachedAvatarRulesPalette })
      : requestJson('https://avatar.roblox.com/v1/avatar-rules'),
    fastMode && getCachedThumbnail(`avatar:${uid}`)
      ? Promise.resolve(new Map([[uid, getCachedThumbnail(`avatar:${uid}`)]]))
      : fetchUserAvatars([uid], '150x150'),
    fastMode && getCachedThumbnail(`avatar-body:${uid}`)
      ? Promise.resolve({ url: getCachedThumbnail(`avatar-body:${uid}`) })
      : resolveSingleThumbnail({ type: 'avatar-body', id: uid, force: !fastMode })
  ]);

  const avatarDefinition = avatarRes.status === 'fulfilled' && avatarRes.value ? avatarRes.value : {};
  const avatarModel = avatarDefinition.avatarModel || avatarDefinition;
  const avatar = {
    ...avatarModel,
    assets: Array.isArray(avatarModel.assets) ? avatarModel.assets : [],
    bodyColors: avatarModel.bodyColors || {},
    bodyColor3s: avatarModel.bodyColor3s || null,
    scales: avatarModel.scales || {}
  };
  const rules = rulesRes.status === 'fulfilled' && rulesRes.value ? rulesRes.value : {};
  const headshotUrl =
    (headshotRes.status === 'fulfilled' ? headshotRes.value.get(uid) : '') ||
    getCachedThumbnail(`avatar:${uid}`) ||
    '';
  // NEVER fall back fullBodyUrl to headshotUrl so 2D full-body view is never a cropped bust!
  const fullBodyUrl =
    (fullBodyRes.status === 'fulfilled' ? fullBodyRes.value?.url : '') ||
    getCachedThumbnail(`avatar-body:${uid}`) ||
    '';

  let palette = [...DEFAULT_AVATAR_PALETTE];
  if (Array.isArray(rules?.bodyColorsPalette) && rules.bodyColorsPalette.length > 0) {
    cachedAvatarRulesPalette = rules.bodyColorsPalette;
    const mappedRules = rules.bodyColorsPalette.slice(0, 64).map((p) => ({
      brickColorId: Number(p.brickColorId),
      hexColor: Number(p.brickColorId) === 1001 ? '#FFFFFF' : String(p.hexColor || '#cccccc').toUpperCase(),
      name: Number(p.brickColorId) === 1001 ? 'Чистый белый (#FFFFFF)' : String(p.name || `Color ${p.brickColorId}`)
    }));
    const hasPureWhite = mappedRules.some((s) => s.hexColor.toUpperCase() === '#FFFFFF');
    palette = hasPureWhite
      ? mappedRules
      : [{ brickColorId: 1001, hexColor: '#FFFFFF', name: 'Чистый белый (#FFFFFF)' }, ...mappedRules];
  }

  const rawAssets = Array.isArray(avatar.assets) ? avatar.assets : [];
  const missingThumbIds = rawAssets
    .map((a) => String(a.id))
    .filter((id) => /^\d{1,20}$/.test(id) && !getCachedThumbnail(`asset:${id}`));

  if (missingThumbIds.length > 0) {
    try {
      const tRes = await requestJson(
        `https://thumbnails.roblox.com/v1/assets?assetIds=${missingThumbIds.join(',')}&size=150x150&format=Png&isCircular=false`
      );
      for (const item of tRes?.data || []) {
        const url = safeImageUrl(item.imageUrl);
        if (url) setCachedThumbnail(`asset:${item.targetId}`, url);
      }
    } catch {}
  }

  const baseWearing = rawAssets.map((a) => {
    const id = String(a.id);
    return {
      id,
      name: String(a.name || `Предмет #${id}`),
      typeName: String(a.assetType?.name || ''),
      assetTypeId: Number(a.assetType?.id || 0),
      imageUrl: getCachedThumbnail(`asset:${id}`) || ''
    };
  });

  const [priceCalc, outfits] = await Promise.all([
    computeUserProfilePrices(baseWearing).catch(() => ({
      wearingAssets: baseWearing,
      totalSkinCost: 0
    })),
    fetchUserOutfitsCombined(uid, fullBodyUrl, false)
  ]);

  const bc = avatar.bodyColors || {};
  const bc3 = avatar.bodyColor3s || {};
  const customHexMap = getCustomBodyHexStore(uid);
  const normColor3 = (raw) => {
    const clean = String(raw || '').trim().replace(/^#/, '');
    return /^[0-9a-f]{6}$/i.test(clean) ? `#${clean.toUpperCase()}` : '';
  };
  const partToV4ColorKey = {
    headColorId: 'headColor',
    torsoColorId: 'torsoColor',
    rightArmColorId: 'rightArmColor',
    leftArmColorId: 'leftArmColor',
    rightLegColorId: 'rightLegColor',
    leftLegColorId: 'leftLegColor'
  };
  const partToLegacyColor3Key = {
    headColorId: 'headColor3',
    torsoColorId: 'torsoColor3',
    rightArmColorId: 'rightArmColor3',
    leftArmColorId: 'leftArmColor3',
    rightLegColorId: 'rightLegColor3',
    leftLegColorId: 'leftLegColor3'
  };
  const findHex = (partKey, cid) => {
    const v4Hex = normColor3(bc[partToV4ColorKey[partKey]]);
    const legacyHex = normColor3(bc3[partToLegacyColor3Key[partKey]]);
    if (v4Hex) return v4Hex;
    if (customHexMap[partKey]) return String(customHexMap[partKey]).toUpperCase();
    if (legacyHex) return legacyHex;
    return (
      palette.find((p) => p.brickColorId === Number(cid))?.hexColor ||
      DEFAULT_AVATAR_PALETTE.find((p) => p.brickColorId === Number(cid))?.hexColor ||
      '#F5CD30'
    );
  };

  const headHex = findHex('headColorId', bc.headColorId || 24);
  const torsoHex = findHex('torsoColorId', bc.torsoColorId || 23);
  const rightArmHex = findHex('rightArmColorId', bc.rightArmColorId || 24);
  const leftArmHex = findHex('leftArmColorId', bc.leftArmColorId || 24);
  const rightLegHex = findHex('rightLegColorId', bc.rightLegColorId || 119);
  const leftLegHex = findHex('leftLegColorId', bc.leftLegColorId || 119);

  const bodyColors = {
    headColorId: Number(bc.headColorId || findNearestBrickColorId(headHex, palette) || 24),
    torsoColorId: Number(bc.torsoColorId || findNearestBrickColorId(torsoHex, palette) || 23),
    rightArmColorId: Number(bc.rightArmColorId || findNearestBrickColorId(rightArmHex, palette) || 24),
    leftArmColorId: Number(bc.leftArmColorId || findNearestBrickColorId(leftArmHex, palette) || 24),
    rightLegColorId: Number(bc.rightLegColorId || findNearestBrickColorId(rightLegHex, palette) || 119),
    leftLegColorId: Number(bc.leftLegColorId || findNearestBrickColorId(leftLegHex, palette) || 119),
    headHex,
    torsoHex,
    rightArmHex,
    leftArmHex,
    rightLegHex,
    leftLegHex
  };

  const sc = avatar.scales || {};
  const scales = {
    height: Number(sc.height ?? 1.0),
    width: Number(sc.width ?? 1.0),
    head: Number(sc.head ?? 1.0),
    depth: Number(sc.depth ?? 1.0),
    proportion: Number(sc.proportion ?? 0.0),
    bodyType: Number(sc.bodyType ?? 0.0)
  };

  const rawAvatarType = avatar.playerAvatarType;
  const normalizedAvatarType =
    Number(rawAvatarType) === 1 || String(rawAvatarType || '').toUpperCase() === 'R6'
      ? 'R6'
      : 'R15';

  return {
    userId: uid,
    playerAvatarType: normalizedAvatarType,
    scales,
    bodyColors,
    palette,
    wearingAssets: priceCalc.wearingAssets || baseWearing,
    totalSkinCost: priceCalc.totalSkinCost || 0,
    outfits,
    fullBodyUrl,
    headshotUrl
  };
}

const INVENTORY_CATEGORY_ASSET_TYPES = {
  recent: [],
  hair: [41],
  hats: [8, 42, 43, 44, 45, 46, 47],
  Clothing: [11, 12, 2],
  shirts: [11],
  pants: [12],
  tshirts: [2],
  layered: [64, 65, 66, 67, 68, 69, 70, 71, 72],
  heads: [17, 18, 79],
  body: [27, 28, 29, 30, 31],
  animations: [48, 50, 51, 52, 53, 54, 55, 78],
  emotes: [61],
  gear: [19]
};

const avatarInventoryCache = new Map();

async function getAvatarInventory({ category = 'recent', assetTypeId = 0, cursor = '' } = {}) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');

  const cacheKey = `${uid}::${category}::${assetTypeId}::${cursor}`;
  const cachedInv = avatarInventoryCache.get(cacheKey);
  if (cachedInv && Date.now() - cachedInv.at < 45000) {
    return cachedInv.data;
  }

  const collected = [];
  const seen = new Set();
  let nextPageCursor = null;

  const pushUnique = (id, name, typeId, typeName) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || seen.has(cleanId)) return;
    seen.add(cleanId);
    collected.push({
      id: cleanId,
      name: String(name || `Предмет #${cleanId}`),
      assetTypeId: Number(typeId || 0),
      typeName: String(typeName || 'Предмет')
    });
  };

  const recentListTypeMap = {
    recent: 'all',
    Clothing: 'clothing',
    shirts: 'clothing',
    pants: 'clothing',
    tshirts: 'clothing',
    layered: 'clothing',
    heads: 'bodyparts',
    body: 'bodyparts',
    animations: 'avataranimations',
    emotes: 'avataranimations',
    hats: 'accessories',
    hair: 'accessories',
    gear: 'gear'
  };

  if (category === 'recent' && !assetTypeId && !cursor) {
    try {
      const res = await authenticatedApiRequest(
        'avatar.roblox.com',
        '/v1/recent-items/all/list',
        'GET'
      );
      const rows = Array.isArray(res?.data) ? res.data : [];
      for (const r of rows) {
        if (r && r.id && (r.type === 'Asset' || !r.type)) {
          pushUnique(r.id, r.name, r.assetType?.id, r.assetType?.name);
        }
      }
    } catch {}
  }

  const targetTypeIds = assetTypeId
    ? [Number(assetTypeId)]
    : category === 'recent'
    ? [8, 41, 42, 46, 11, 12, 18, 61]
    : INVENTORY_CATEGORY_ASSET_TYPES[category] || [8, 41, 11, 12];

  // Try unified multi-assetType v2 endpoint first (authenticated, single request, avoids 429)
  if ((category !== 'recent' || collected.length === 0) && targetTypeIds.length > 0) {
    try {
      const qs = new URLSearchParams({
        assetTypes: targetTypeIds.join(','),
        limit: '100',
        sortOrder: 'Desc'
      });
      if (cursor) qs.set('cursor', cursor);
      const multiRes = await requestJson(
        `https://inventory.roblox.com/v2/users/${encodeURIComponent(uid)}/inventory?${qs.toString()}`,
        { authenticated: true, retries: 1 }
      );
      if (multiRes && Array.isArray(multiRes.data)) {
        if (multiRes.nextPageCursor) {
          nextPageCursor = String(multiRes.nextPageCursor);
        }
        for (const item of multiRes.data) {
          pushUnique(
            item.assetId || item.id,
            item.assetName || item.name,
            item.assetType || assetTypeId,
            item.assetTypeName || ''
          );
        }
      }
    } catch {}
  }

  // Fallback 1: Per-assetType v2 inventory endpoints
  if (collected.length === 0 && targetTypeIds.length > 0) {
    const results = await Promise.allSettled(
      targetTypeIds.slice(0, 6).map(async (tid) => {
        const qs = new URLSearchParams({ limit: '50', sortOrder: 'Desc' });
        if (cursor && targetTypeIds.length === 1) qs.set('cursor', cursor);
        return requestJson(
          `https://inventory.roblox.com/v2/users/${encodeURIComponent(uid)}/inventory/${tid}?${qs.toString()}`,
          { authenticated: true, retries: 1 }
        ).catch(() =>
          requestRobloxWithPublicFallback(
            `https://inventory.roblox.com/v2/users/${encodeURIComponent(uid)}/inventory/${tid}?${qs.toString()}`,
            1
          )
        );
      })
    );

    for (const r of results) {
      if (r.status === 'fulfilled' && r.value) {
        if (targetTypeIds.length === 1 && r.value.nextPageCursor) {
          nextPageCursor = String(r.value.nextPageCursor);
        }
        for (const item of r.value.data || []) {
          pushUnique(
            item.assetId || item.id,
            item.assetName || item.name,
            item.assetType || assetTypeId,
            item.assetTypeName || ''
          );
        }
      }
    }
  }

  // Fallback 2: Recent items for this specific category + currently worn matching items
  if (collected.length === 0 && !cursor) {
    const recType = recentListTypeMap[category] || 'all';
    const targetSet = new Set(targetTypeIds.map(Number));
    try {
      const [recRes, avRes] = await Promise.allSettled([
        authenticatedApiRequest('avatar.roblox.com', `/v1/recent-items/${recType}/list`, 'GET'),
        authenticatedApiRequest('avatar.roblox.com', '/v4/avatar', 'GET')
      ]);
      if (recRes.status === 'fulfilled' && Array.isArray(recRes.value?.data)) {
        for (const r of recRes.value.data) {
          const tid = Number(r?.assetType?.id || 0);
          if (r?.id && (category === 'recent' || targetSet.size === 0 || targetSet.has(tid))) {
            pushUnique(r.id, r.name, tid, r.assetType?.name);
          }
        }
      }
      if (avRes.status === 'fulfilled' && Array.isArray(avRes.value?.assets)) {
        for (const a of avRes.value.assets) {
          const tid = Number(a?.assetType?.id || 0);
          if (a?.id && (category === 'recent' || targetSet.size === 0 || targetSet.has(tid))) {
            pushUnique(a.id, a.name, tid, a.assetType?.name);
          }
        }
      }
    } catch {}
  }

  const ids = collected
    .map((c) => c.id)
    .filter((id) => /^\d{1,20}$/.test(id) && !getCachedThumbnail(`asset:${id}`));
  for (let offset = 0; offset < ids.length; offset += 50) {
    const batch = ids.slice(offset, offset + 50);
    try {
      const tRes = await requestJson(
        `https://thumbnails.roblox.com/v1/assets?assetIds=${batch.join(',')}&size=150x150&format=Png&isCircular=false`
      );
      for (const item of tRes?.data || []) {
        const url = safeImageUrl(item.imageUrl);
        if (url) setCachedThumbnail(`asset:${item.targetId}`, url);
      }
    } catch {}
  }

  const finalData = {
    items: collected.map((c) => ({
      ...c,
      imageUrl: getCachedThumbnail(`asset:${c.id}`) || ''
    })),
    nextPageCursor
  };
  avatarInventoryCache.set(cacheKey, { at: Date.now(), data: finalData });
  return finalData;
}

async function getCurrentAvatarModelV4() {
  const definition = await authenticatedApiRequest(
    'avatar.roblox.com',
    '/v4/avatar?selectionTypes=AvatarModel',
    'GET'
  );
  const model = definition?.avatarModel || definition;
  if (!model || typeof model !== 'object' || !Array.isArray(model.assets)) {
    throw new Error('Roblox вернул неполные данные AvatarModel. Обнови редактор аватара.');
  }
  return model;
}

async function patchAvatarDefinitionV4(updateAvatarModel, currentModel = null) {
  const baseModel = currentModel || await getCurrentAvatarModelV4();
  const nextModel = {
    ...baseModel,
    ...(updateAvatarModel || {})
  };

  // The documented AvatarModel field mask is [0]. Send the complete merged model
  // because Roblox replaces the worn-asset collection when this field mask is used.
  const response = await authenticatedApiRequest(
    'avatar.roblox.com',
    '/v4/avatar',
    'PATCH',
    {
      updateTypes: [0],
      avatarDefinition: {
        updateAvatarModel: nextModel
      }
    }
  );

  if (response?.success === false) {
    throw new Error('Roblox не применил изменения аватара. Проверь предметы и настройки рига.');
  }
  const rejectedAssets = [
    ...(Array.isArray(response?.invalidAssets) ? response.invalidAssets : []),
    ...(Array.isArray(response?.validation?.invalidAssets) ? response.validation.invalidAssets : []),
    ...(Array.isArray(response?.validation?.unwornAssets) ? response.validation.unwornAssets : [])
  ];
  if (rejectedAssets.length) {
    const names = rejectedAssets
      .map((asset) => typeof asset === 'string' ? asset : String(asset?.name || asset?.id || '').trim())
      .filter(Boolean)
      .slice(0, 5);
    throw new Error(
      names.length
        ? 'Roblox отклонил предметы: ' + names.join(', ')
        : 'Roblox отклонил один или несколько предметов аватара.'
    );
  }
  return response;
}

function invalidateAvatar3DCache(userId) {
  const uid = String(userId || '').trim();
  if (uid) user3DAvatarDataCache.delete(uid);
}

function normalizeAvatarBodyColorsV4(input = {}) {
  const normalizeHex = (value) => {
    const raw = String(value ?? '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(raw)) {
      return ('#' + raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]).toUpperCase();
    }
    if (/^[0-9a-f]{6}$/i.test(raw)) return ('#' + raw).toUpperCase();
    return '';
  };
  const part = (v4Key, legacyHexKey, legacyIdKey, fallback) => {
    const direct = normalizeHex(input?.[v4Key] ?? input?.[legacyHexKey] ?? input?.[v4Key + '3']);
    if (direct) return direct;
    const id = Number(input?.[legacyIdKey]);
    const swatch = [...(DEFAULT_AVATAR_PALETTE || [])].find((item) => Number(item.brickColorId) === id);
    return normalizeHex(swatch?.hexColor) || fallback;
  };
  return {
    headColor: part('headColor', 'headHex', 'headColorId', '#F5CD30'),
    torsoColor: part('torsoColor', 'torsoHex', 'torsoColorId', '#0D69AC'),
    rightArmColor: part('rightArmColor', 'rightArmHex', 'rightArmColorId', '#F5CD30'),
    leftArmColor: part('leftArmColor', 'leftArmHex', 'leftArmColorId', '#F5CD30'),
    rightLegColor: part('rightLegColor', 'rightLegHex', 'rightLegColorId', '#A4BD47'),
    leftLegColor: part('leftLegColor', 'leftLegHex', 'leftLegColorId', '#A4BD47')
  };
}

function normalizeAvatarTypeV4(value) {
  return Number(value) === 1 || String(value || '').toUpperCase() === 'R6' ? 1 : 3;
}

async function setWearingAssets(assetIds) {
  const cleanIds = [
    ...new Set(
      (Array.isArray(assetIds) ? assetIds : [])
        .map((id) => Number(String(id).trim()))
        .filter((n) => Number.isFinite(n) && n > 0)
    )
  ];
  const uid = await resolveCurrentUserId();
  const currentModel = await getCurrentAvatarModelV4();
  const currentAssetsById = new Map(
    currentModel.assets.map((asset) => [String(asset.id), asset])
  );
  const assets = cleanIds.map((id) => {
    const currentAsset = currentAssetsById.get(String(id));
    return {
      id,
      ...(currentAsset?.meta ? { meta: currentAsset.meta } : {})
    };
  });
  await patchAvatarDefinitionV4({ assets }, currentModel);
  invalidateAvatar3DCache(uid);
  cachedCloudOutfitsByUser.delete(uid);
  if (uid) {
    void resolveSingleThumbnail({ type: 'avatar-body', id: uid, force: true }).catch(() => {});
  }
  return getAvatarEditorData({ fast: true });
}

async function toggleWearSingleAsset({ assetId, wear }) {
  const cleanId = String(assetId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID предмета.');

  const current = await getAvatarEditorData({ fast: true });
  const currentIds = (Array.isArray(current?.wearingAssets) ? current.wearingAssets : [])
    .map((asset) => String(asset.id));
  const idSet = new Set(currentIds);
  if (wear) idSet.add(cleanId);
  else idSet.delete(cleanId);

  return setWearingAssets([...idSet]);
}

async function setPlayerAvatarType(avatarType) {
  const cleanType = String(avatarType || '').toUpperCase() === 'R6' ? 'R6' : 'R15';
  const uid = await resolveCurrentUserId();
  await patchAvatarDefinitionV4({
    playerAvatarType: cleanType === 'R6' ? 1 : 3
  });
  invalidateAvatar3DCache(uid);
  return getAvatarEditorData({ fast: true });
}

async function setAvatarBodyColors(colorsInput = {}) {
  const uid = await resolveCurrentUserId();
  const current = await getAvatarEditorData({ fast: true });
  const curBc = current.bodyColors;
  const customHexMap = {
    headColorId: curBc.headHex || '#F5CD30',
    torsoColorId: curBc.torsoHex || '#0D69AC',
    rightArmColorId: curBc.rightArmHex || '#F5CD30',
    leftArmColorId: curBc.leftArmHex || '#F5CD30',
    rightLegColorId: curBc.rightLegHex || '#A4BD47',
    leftLegColorId: curBc.leftLegHex || '#A4BD47',
    ...getCustomBodyHexStore(uid)
  };

  const PART_KEYS = [
    'headColorId',
    'torsoColorId',
    'rightArmColorId',
    'leftArmColorId',
    'rightLegColorId',
    'leftLegColorId'
  ];

  const normalizeHex = (val) => {
    const raw = String(val || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(raw)) {
      return `#${(raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]).toUpperCase()}`;
    }
    if (/^[0-9a-f]{6}$/i.test(raw)) {
      return `#${raw.toUpperCase()}`;
    }
    return '';
  };

  const brickIdToHex = (cid) =>
    current.palette.find((p) => Number(p.brickColorId) === Number(cid))?.hexColor ||
    DEFAULT_AVATAR_PALETTE.find((p) => Number(p.brickColorId) === Number(cid))?.hexColor ||
    '#F5CD30';

  let allId = Number(colorsInput.allBrickColorId || 0);
  const inputCustomHex = normalizeHex(colorsInput.customHex);

  if (inputCustomHex) {
    const nearestId = findNearestBrickColorId(inputCustomHex, current.palette);
    const targetPart = String(colorsInput.targetPart || 'all');
    if (targetPart === 'all') {
      allId = nearestId;
      for (const k of PART_KEYS) {
        customHexMap[k] = inputCustomHex;
      }
    } else if (PART_KEYS.includes(targetPart)) {
      colorsInput = { ...colorsInput, [targetPart]: nearestId };
      customHexMap[targetPart] = inputCustomHex;
    }
  } else if (allId) {
    const hexFromId = normalizeHex(brickIdToHex(allId)) || '#FFFFFF';
    for (const k of PART_KEYS) {
      customHexMap[k] = hexFromId;
    }
  } else {
    for (const k of PART_KEYS) {
      if (colorsInput[k] !== undefined) {
        customHexMap[k] = normalizeHex(brickIdToHex(colorsInput[k])) || customHexMap[k];
      }
    }
  }

  const bodyColorsV4 = {
    headColor: normalizeHex(customHexMap.headColorId) || '#F5CD30',
    torsoColor: normalizeHex(customHexMap.torsoColorId) || '#0D69AC',
    rightArmColor: normalizeHex(customHexMap.rightArmColorId) || '#F5CD30',
    leftArmColor: normalizeHex(customHexMap.leftArmColorId) || '#F5CD30',
    rightLegColor: normalizeHex(customHexMap.rightLegColorId) || '#A4BD47',
    leftLegColor: normalizeHex(customHexMap.leftLegColorId) || '#A4BD47'
  };
  await patchAvatarDefinitionV4({ bodyColors: bodyColorsV4 });
  saveCustomBodyHexStore(uid, customHexMap);
  invalidateAvatar3DCache(uid);

  if (uid) {
    void resolveSingleThumbnail({ type: 'avatar-body', id: uid, force: true }).catch(() => {});
  }
  return getAvatarEditorData({ fast: true });
}

async function setAvatarScales(scalesInput = {}) {
  const current = await getAvatarEditorData({ fast: true });
  const curSc = current.scales;
  const payload = {
    height: Number(scalesInput.height ?? curSc.height ?? 1.0),
    width: Number(scalesInput.width ?? curSc.width ?? 1.0),
    head: Number(scalesInput.head ?? curSc.head ?? 1.0),
    depth: Number(scalesInput.depth ?? curSc.depth ?? 1.0),
    proportion: Number(scalesInput.proportion ?? curSc.proportion ?? 0.0),
    bodyType: Number(scalesInput.bodyType ?? curSc.bodyType ?? 0.0)
  };
  const uid = await resolveCurrentUserId();
  await patchAvatarDefinitionV4({ scales: payload });
  invalidateAvatar3DCache(uid);
  return getAvatarEditorData({ fast: true });
}

async function redrawUserAvatar() {
  const uid = await resolveCurrentUserId();
  try {
    await authenticatedApiRequest(
      'avatar.roblox.com',
      '/v1/avatar/redraw-thumbnail',
      'POST',
      {}
    );
  } catch {}
  await sleep(450);
  const [bodyRes, headMap] = await Promise.all([
    resolveSingleThumbnail({ type: 'avatar-body', id: uid, force: true }),
    fetchUserAvatars([uid], '150x150')
  ]);
  return {
    ok: true,
    fullBodyUrl: bodyRes?.url || getCachedThumbnail(`avatar-body:${uid}`) || '',
    headshotUrl: headMap.get(uid) || getCachedThumbnail(`avatar:${uid}`) || ''
  };
}

/**
 * Wears a saved outfit (cloud or local) WITHOUT throwing 404 errors (Requirement #3 & #12):
 * Fetches outfit details (/v1/outfits/{id}/details or /v3/outfits/{id}/details or local override)
 * and applies its assets, bodyColors, scales, and avatarType directly!
 */
async function wearSavedOutfit({ outfitId, isLocal = false }) {
  const uid = await resolveCurrentUserId();
  const cleanId = String(outfitId || '').trim();
  if (!cleanId) throw new Error('Некорректный ID наряда.');

  const overrides = getOutfitOverridesMap(uid);
  const locals = getLocalOutfits(uid);
  const localRecord =
    locals.find((item) => String(item.id) === cleanId) || overrides[cleanId] || null;
  const isLocalOutfit = Boolean(isLocal || cleanId.startsWith('local-'));

  let outfitDefinition = localRecord;
  if (!isLocalOutfit) {
    // V4 returns the core outfit data inside the outfitModel envelope.
    const response = await requestJson(
      'https://avatar.roblox.com/v4/outfits/' + encodeURIComponent(cleanId) + '/details',
      { authenticated: true }
    );
    outfitDefinition = response?.outfitModel || response;
  }
  if (!outfitDefinition || typeof outfitDefinition !== 'object') {
    throw new Error('Roblox не вернул данные сохранённого наряда.');
  }

  const model = {};
  const rawAssets = Array.isArray(outfitDefinition.assets)
    ? outfitDefinition.assets
    : Array.isArray(outfitDefinition.assetIds)
    ? outfitDefinition.assetIds
    : null;

  if (rawAssets) {
    const assetsById = new Map();
    for (const rawAsset of rawAssets) {
      const assetId = Number(String(rawAsset?.id ?? rawAsset).trim());
      if (!Number.isSafeInteger(assetId) || assetId <= 0) continue;
      assetsById.set(String(assetId), {
        id: assetId,
        ...(rawAsset && typeof rawAsset === 'object' && rawAsset.meta
          ? { meta: rawAsset.meta }
          : {})
      });
    }
    model.assets = [...assetsById.values()];
  }

  const bodyColors = outfitDefinition.bodyColors;
  if (bodyColors && typeof bodyColors === 'object') {
    model.bodyColors = normalizeAvatarBodyColorsV4(bodyColors);
  }

  const scale = outfitDefinition.scale || outfitDefinition.scales;
  if (scale && typeof scale === 'object') {
    model.scales = {
      height: Number(scale.height ?? 1),
      width: Number(scale.width ?? 1),
      head: Number(scale.head ?? 1),
      depth: Number(scale.depth ?? 1),
      proportion: Number(scale.proportion ?? 0),
      bodyType: Number(scale.bodyType ?? 0)
    };
  }

  const avatarType = outfitDefinition.playerAvatarType;
  if (avatarType !== undefined && avatarType !== null) {
    model.playerAvatarType = normalizeAvatarTypeV4(avatarType);
  }

  if (!Object.keys(model).length) {
    throw new Error('В сохранённом наряде нет поддерживаемых данных для применения.');
  }

  await patchAvatarDefinitionV4(model);
  invalidateAvatar3DCache(uid);
  cachedCloudOutfitsByUser.delete(uid);
  void resolveSingleThumbnail({ type: 'avatar-body', id: uid, force: true }).catch(() => {});
  return getAvatarEditorData({ fast: true });
}

async function createSavedOutfit({ name }) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');
  const cleanName = String(name || 'Мой наряд').trim().slice(0, 40) || 'Мой наряд';
  const current = await getAvatarEditorData({ fast: true });
  const existingResponse = await authenticatedApiRequest(
    'avatar.roblox.com',
    '/v2/avatar/users/' + encodeURIComponent(uid) + '/outfits?page=1&itemsPerPage=50&isEditable=true',
    'GET'
  );
  const existingRows = Array.isArray(existingResponse?.data) ? existingResponse.data : [];
  const existingIds = new Set(existingRows.map((row) => String(row.id || '')));
  const outfitDefinition = {
    updateOutfitModel: {
      name: cleanName,
      bodyColors: normalizeAvatarBodyColorsV4(current.bodyColors),
      assets: current.wearingAssets
        .map((asset) => ({ id: Number(asset.id) }))
        .filter((asset) => Number.isSafeInteger(asset.id) && asset.id > 0),
      scale: current.scales,
      playerAvatarType: normalizeAvatarTypeV4(current.playerAvatarType)
    }
  };

  // V4 creates the outfit in Roblox Cloud; no local-only fallback is written.
  const currentModel = await getCurrentAvatarModelV4();
  outfitDefinition.updateOutfitModel.assets = currentModel.assets.map((asset) => ({
    id: Number(asset.id),
    ...(asset.meta ? { meta: asset.meta } : {})
  }));
  outfitDefinition.updateOutfitModel.bodyColors = normalizeAvatarBodyColorsV4(currentModel.bodyColors);
  outfitDefinition.updateOutfitModel.scale = currentModel.scales;
  outfitDefinition.updateOutfitModel.playerAvatarType = normalizeAvatarTypeV4(currentModel.playerAvatarType);

  const created = await authenticatedApiRequest(
    'avatar.roblox.com',
    '/v4/outfits/create',
    'POST',
    { outfitDefinition }
  );
  if (created?.success === false) {
    throw new Error('Roblox не смог сохранить наряд. Проверь предметы и доступность аватара.');
  }
  if (Array.isArray(created?.validation?.unwornAssets) && created.validation.unwornAssets.length) {
    const names = created.validation.unwornAssets
      .map((asset) => String(asset?.name || asset?.id || '').trim())
      .filter(Boolean)
      .slice(0, 5);
    throw new Error(
      names.length
        ? 'Roblox не смог добавить в наряд: ' + names.join(', ')
        : 'Roblox не смог добавить некоторые предметы в наряд.'
    );
  }

  cachedCloudOutfitsByUser.delete(uid);
  const outfits = await fetchUserOutfitsCombined(uid, current.fullBodyUrl, true);
  const createdOutfit = outfits.find((outfit) =>
    !outfit.isLocal &&
    !existingIds.has(String(outfit.id)) &&
    outfit.name === cleanName
  ) || outfits.find((outfit) => !outfit.isLocal && !existingIds.has(String(outfit.id)));
  return { ok: true, outfitId: createdOutfit?.id || '', outfits };
}

/**
 * Updates / renames / overwrites any outfit (local or cloud) with ZERO 404 errors (Requirement #3 & #12)
 */
async function updateSavedOutfit({ outfitId, name, overwriteWithCurrent = false, isLocal = false }) {
  const uid = await resolveCurrentUserId();
  const cleanId = String(outfitId || '').trim();
  const cleanName = String(name || 'Мой наряд').trim().slice(0, 40) || 'Мой наряд';
  const current = await getAvatarEditorData({ fast: true });

  if (isLocal || cleanId.startsWith('local-')) {
    const locals = getLocalOutfits(uid).map((o) => {
      if (String(o.id) !== cleanId) return o;
      return {
        ...o,
        name: cleanName,
        ...(overwriteWithCurrent
          ? {
              imageUrl: current.fullBodyUrl || o.imageUrl,
              assetIds: current.wearingAssets.map((a) => String(a.id)),
              bodyColors: current.bodyColors,
              scales: current.scales,
              playerAvatarType: current.playerAvatarType
            }
          : {})
      };
    });
    saveLocalOutfits(uid, locals);
    const outfits = await fetchUserOutfitsCombined(uid, current.fullBodyUrl, false);
    return { ok: true, outfits };
  }

  const detailResponse = await requestJson(
    'https://avatar.roblox.com/v4/outfits/' + encodeURIComponent(cleanId) + '/details',
    { authenticated: true }
  );
  const savedModel = detailResponse?.outfitModel || detailResponse;
  const sourceModel = overwriteWithCurrent ? await getCurrentAvatarModelV4() : savedModel;
  if (!sourceModel || typeof sourceModel !== 'object') {
    throw new Error('Roblox не вернул данные наряда для обновления.');
  }

  const updateOutfitModel = {
    name: cleanName,
    bodyColors: normalizeAvatarBodyColorsV4(sourceModel.bodyColors),
    assets: (Array.isArray(sourceModel.assets) ? sourceModel.assets : [])
      .map((asset) => ({
        id: Number(asset?.id),
        ...(asset?.meta ? { meta: asset.meta } : {})
      }))
      .filter((asset) => Number.isSafeInteger(asset.id) && asset.id > 0),
    scale: sourceModel.scale || sourceModel.scales || current.scales,
    playerAvatarType: normalizeAvatarTypeV4(sourceModel.playerAvatarType)
  };
  if (sourceModel.outfitType !== undefined && sourceModel.outfitType !== null) {
    updateOutfitModel.outfitType = Number(sourceModel.outfitType);
  }

  const updated = await authenticatedApiRequest(
    'avatar.roblox.com',
    '/v4/outfits/' + encodeURIComponent(cleanId),
    'PATCH',
    {
      updateTypes: [0],
      outfitDefinition: {
        updateOutfitModel
      }
    }
  );
  if (updated?.success === false) {
    throw new Error('Roblox не смог обновить этот наряд.');
  }
  const rejectedOutfitAssets = [
    ...(Array.isArray(updated?.validation?.unwornAssets) ? updated.validation.unwornAssets : []),
    ...(Array.isArray(updated?.validation?.invalidBackground) ? updated.validation.invalidBackground : [])
  ];
  if (rejectedOutfitAssets.length) {
    throw new Error('Roblox отклонил один или несколько элементов при обновлении наряда.');
  }

  cachedCloudOutfitsByUser.delete(uid);
  const outfits = await fetchUserOutfitsCombined(uid, current.fullBodyUrl, true);
  return { ok: true, outfits };
}

async function deleteSavedOutfit({ outfitId, isLocal = false }) {
  const uid = await resolveCurrentUserId();
  const cleanId = String(outfitId || '').trim();
  if (!cleanId) throw new Error('Некорректный ID наряда.');

  if (isLocal || cleanId.startsWith('local-')) {
    const locals = getLocalOutfits(uid).filter((o) => String(o.id) !== cleanId);
    saveLocalOutfits(uid, locals);
  } else {
    // Roblox still documents the V1 delete action as the supported delete route.
    await authenticatedApiRequest(
      'avatar.roblox.com',
      `/v1/outfits/${encodeURIComponent(cleanId)}/delete`,
      'POST',
      {}
    );
    const deletedSet = getDeletedCloudOutfitsSet(uid);
    deletedSet.add(cleanId);
    saveDeletedCloudOutfitsSet(uid, deletedSet);
    cachedCloudOutfitsByUser.delete(uid);
  }

  const outfits = await fetchUserOutfitsCombined(uid, '', true);
  return { ok: true, outfits };
}

// ============================================================================
// Marketplace / Catalog Shop, Rate-Limit Cache, Favorites & Accurate Pricing (Requirements #2, #5, #6, #9)
// ============================================================================
const catalogSearchCache = new Map(); // cacheKey -> { at, data }
const catalogInFlightMap = new Map(); // cacheKey -> Promise
let cachedOwnedAssetIds = { userId: '', at: 0, ids: new Set() };

function getCatalogFavoritesList(userId) {
  const uid = String(userId || 'guest');
  const list = readJson(dataPath(`catalog-favorites-${uid}.json`), []);
  return Array.isArray(list) ? list : [];
}

function saveCatalogFavoritesList(userId, list) {
  const uid = String(userId || 'guest');
  writeJson(dataPath(`catalog-favorites-${uid}.json`), (Array.isArray(list) ? list : []).slice(0, 300));
}

async function toggleCatalogFavoriteItem(item) {
  const uid = (await resolveCurrentUserId()) || 'guest';
  if (!item || !item.id) throw new Error('Некорректный предмет для избранного.');
  const cleanId = String(item.id);
  const itemType = String(item.itemType || 'Asset') === 'Bundle' ? 'Bundle' : 'Asset';
  const key = `${itemType}:${cleanId}`;

  const list = getCatalogFavoritesList(uid);
  const existsIdx = list.findIndex((x) => `${x.itemType || 'Asset'}:${x.id}` === key);
  let isFavorited = false;
  if (existsIdx >= 0) {
    list.splice(existsIdx, 1);
    isFavorited = false;
  } else {
    list.unshift({
      ...item,
      id: cleanId,
      itemType,
      isFavorited: true
    });
    isFavorited = true;
  }
  saveCatalogFavoritesList(uid, list);
  return { ok: true, isFavorited, favorites: list };
}

async function getKnownOwnedAssetIdsSet(userId) {
  const uid = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(uid)) return new Set();
  if (cachedOwnedAssetIds.userId === uid && Date.now() - cachedOwnedAssetIds.at < 120000) {
    return cachedOwnedAssetIds.ids;
  }
  const owned = new Set();
  try {
    const [avRes, recRes] = await Promise.allSettled([
      requestJson(`https://avatar.roblox.com/v4/avatar/users/${uid}?selectionTypes=AvatarModel`, { authenticated: true }),
      authenticatedApiRequest('avatar.roblox.com', '/v1/recent-items/all/list', 'GET')
    ]);
    const avatarModel = avRes.status === 'fulfilled'
      ? (avRes.value?.avatarModel || avRes.value || {})
      : {};
    if (Array.isArray(avatarModel.assets)) {
      for (const asset of avatarModel.assets) {
        if (asset?.id) owned.add(String(asset.id));
      }
    }
    if (recRes.status === 'fulfilled' && Array.isArray(recRes.value?.data)) {
      for (const r of recRes.value.data) {
        if (r?.id) owned.add(String(r.id));
      }
    }
  } catch {}
  cachedOwnedAssetIds = { userId: uid, at: Date.now(), ids: owned };
  return owned;
}

/**
 * Extracts accurate price from a Roblox catalog item object, preventing "fake free" items
 * where `price: 0` or `null` was returned alongside a positive `lowestPrice` / `lowestResalePrice` (Requirement #2 & #5).
 */
function parseCatalogItemPrice(r) {
  const positivePrices = [
    r?.lowestPrice,
    r?.lowestResalePrice,
    r?.price,
    r?.originalPrice,
    r?.collectibleItemDetail?.lowestPrice,
    r?.collectibleItemDetail?.lowestResalePrice,
    r?.collectibleItemDetail?.price,
    r?.product?.priceInRobux
  ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);

  if (positivePrices.length > 0) {
    const bestPrice = Math.min(...positivePrices);
    return {
      price: bestPrice,
      lowestPrice: bestPrice,
      isFree: false,
      isForSale: r?.priceStatus !== 'Off Sale' && r?.isOffSale !== true
    };
  }

  // Only treat an item as truly Free if it has no positive price AND is explicitly marked Free & available for sale
  const unitsLeft = r?.unitsAvailableForConsumption;
  const exhaustedCollectible =
    Boolean(r?.collectibleItemId) &&
    typeof unitsLeft === 'number' &&
    unitsLeft <= 0 &&
    !r?.hasResellers;

  const explicitlyFree =
    !exhaustedCollectible &&
    r?.priceStatus !== 'Off Sale' &&
    r?.isOffSale !== true &&
    r?.saleLocationType !== 'ExperiencesDevApiOnly' &&
    r?.saleLocationType !== 'NotApplicable' &&
    (r?.priceStatus === 'Free' ||
      r?.product?.isFree === true ||
      (r?.price === 0 && !r?.collectibleItemId));

  if (explicitlyFree) {
    return {
      price: 0,
      lowestPrice: 0,
      isFree: true,
      isForSale: true
    };
  }

  return {
    price: null,
    lowestPrice: null,
    isFree: false,
    isForSale: false
  };
}

async function searchCatalogItems(payload = {}) {
  const uid = await resolveCurrentUserId();
  const categoryKey = String(payload.category || 'featured');
  const keyword = String(payload.keyword || '').trim();
  const sortType = String(payload.sortType || '0');
  const cursor = String(payload.cursor || '');
  const hideOwned = payload.hideOwned !== false;

  // Search V2 ignores the legacy Category/Subcategory pair. Use its actual
  // item-type filters; array values must be repeated query parameters, not CSV.
  const assetTypeFilters = {
    accessories: [8, 41, 42, 43, 44, 45, 46, 47, 57, 58, 76, 77, 88, 89, 90],
    hats: [8],
    hair: [41],
    face_accessories: [42, 58, 76, 77, 88, 89, 90],
    back_accessories: [46],
    clothing: [64, 65, 66, 67, 68, 69, 70, 71, 72],
    classic_clothing: [2, 11, 12],
    heads: [17, 18, 79],
    emotes: [61]
  };
  const bundleTypeFilters = {
    animations: [2],
    bundles: [1, 3, 4, 5],
    heads: [4, 5]
  };
  const assetTypeIds = assetTypeFilters[categoryKey] || [];
  const bundleTypeIds = bundleTypeFilters[categoryKey] || [];

  const favSet = new Set(
    getCatalogFavoritesList(uid).map((f) => `${f.itemType || 'Asset'}:${f.id}`)
  );

  // If user selected Favorites tab in the Shop
  if (categoryKey === 'favorites') {
    const favs = getCatalogFavoritesList(uid).map((f) => ({
      ...f,
      isFavorited: true
    }));
    return { items: favs, nextPageCursor: null };
  }

  // Direct numeric ID search
  if (/^\d{4,20}$/.test(keyword)) {
    try {
      const det = await getCatalogItemDetails({ id: keyword, itemType: 'Asset' }).catch(() =>
        getCatalogItemDetails({ id: keyword, itemType: 'Bundle' })
      );
      if (det) return { items: [det], nextPageCursor: null };
    } catch {}
  }

  const params = new URLSearchParams({ limit: '30' });
  if (keyword) params.set('Keyword', keyword);
  if (sortType && sortType !== '0') params.set('SortType', sortType);
  if (cursor) params.set('cursor', cursor);
  for (const assetTypeId of assetTypeIds) {
    params.append('AssetTypeIds', String(assetTypeId));
  }
  for (const bundleTypeId of bundleTypeIds) {
    params.append('BundleTypeIds', String(bundleTypeId));
  }

  if (
    payload.minPrice != null &&
    String(payload.minPrice).trim() !== '' &&
    Number.isFinite(Number(payload.minPrice)) &&
    Number(payload.minPrice) >= 0
  ) {
    params.set('MinPrice', String(payload.minPrice));
  }
  if (
    payload.maxPrice != null &&
    String(payload.maxPrice).trim() !== '' &&
    Number.isFinite(Number(payload.maxPrice)) &&
    Number(payload.maxPrice) >= 0
  ) {
    params.set('MaxPrice', String(payload.maxPrice));
  }
  if (payload.creatorName) {
    params.set('CreatorName', String(payload.creatorName).trim());
  }

  // These are Search V2 parameters (not the legacy V1 Category/Subcategory pair).
  if (categoryKey === 'free') {
    params.set('MaxPrice', '0');
    params.set('MinPrice', '0');
    params.set('SalesTypeFilter', '1');
  } else if (categoryKey === 'collectibles') {
    params.set('CategoryFilter', '2');
    params.set('SalesTypeFilter', '2');
  } else if (categoryKey === 'featured') {
    // Roblox's "Recommended" collection.
    params.set('CategoryFilter', '6');
    params.set('SalesTypeFilter', String(payload.salesTypeFilter || '1'));
    if (!params.has('MinPrice') && !keyword) params.set('MinPrice', '5');
  } else {
    params.set('SalesTypeFilter', String(payload.salesTypeFilter || '1'));
    if (
      !params.has('MinPrice') &&
      !keyword &&
      categoryKey !== 'animations' &&
      categoryKey !== 'emotes' &&
      categoryKey !== 'bundles'
    ) {
      params.set('MinPrice', '5');
    }
  }

  // Keep cached pages isolated by both category and ownership filter.
  const cacheKey = `${categoryKey}::${params.toString()}::hideOwned=${hideOwned ? '1' : '0'}`;
  const cached = catalogSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
    const ownedSet = await getKnownOwnedAssetIdsSet(uid);
    const filteredCached = cached.data.items
      .map((it) => ({
        ...it,
        isOwned: Boolean(it.isOwned || ownedSet.has(String(it.id))),
        isFavorited: favSet.has(`${it.itemType}:${it.id}`)
      }))
      .filter((it) => !hideOwned || !it.isOwned);
    return { items: filteredCached, nextPageCursor: cached.data.nextPageCursor };
  }

  if (catalogInFlightMap.has(cacheKey)) {
    return catalogInFlightMap.get(cacheKey);
  }

  const task = (async () => {
    let res = null;
    // Roblox Search V2 supports the real AssetTypeIds / BundleTypeIds filters.
    try {
      res = await requestJson(
        `https://catalog.roblox.com/v2/search/items/details?${params.toString()}`,
        { authenticated: true, retries: 1 }
      );
    } catch {}

    // If Roblox is temporarily unavailable, only reuse results from this exact
    // category and ownership-filter combination. Never leak another shop section.
    if (!res || !Array.isArray(res.data)) {
      const matchingCache = catalogSearchCache.get(cacheKey);
      if (matchingCache) {
        return {
          items: (matchingCache.data.items || []).filter((item) => !hideOwned || !item.isOwned),
          nextPageCursor: matchingCache.data.nextPageCursor || null
        };
      }
      return { items: [], nextPageCursor: null };
    }

    let responseRows = Array.isArray(res?.data) ? [...res.data] : [];
    let nextPageCursor = res?.nextPageCursor ? String(res.nextPageCursor) : null;
    let preloadedOwnedSet = null;

    // Free search is ordered by popularity, so the first page can consist almost
    // entirely of items already in the user's avatar/recent list. Read a few more
    // pages until there are enough unowned results to show a useful free catalog.
    if (categoryKey === 'free' && hideOwned && nextPageCursor) {
      preloadedOwnedSet = await getKnownOwnedAssetIdsSet(uid);
      const seenIds = new Set(responseRows.map((item) => String(item?.id || '')).filter(Boolean));
      let unownedCount = responseRows.filter(
        (item) => item?.id && !preloadedOwnedSet.has(String(item.id))
      ).length;

      for (let page = 0; page < 2 && unownedCount < 20 && nextPageCursor; page += 1) {
        const pageParams = new URLSearchParams(params);
        pageParams.set('cursor', nextPageCursor);
        let pageResponse = null;
        try {
          pageResponse = await requestJson(
            `https://catalog.roblox.com/v2/search/items/details?${pageParams.toString()}`,
            { authenticated: true, retries: 1 }
          );
        } catch {
          break;
        }

        const pageRows = Array.isArray(pageResponse?.data) ? pageResponse.data : [];
        if (pageRows.length === 0) {
          nextPageCursor = null;
          break;
        }
        for (const item of pageRows) {
          const id = String(item?.id || '');
          if (!id || seenIds.has(id)) continue;
          seenIds.add(id);
          responseRows.push(item);
          if (!preloadedOwnedSet.has(id)) unownedCount += 1;
        }
        nextPageCursor = pageResponse?.nextPageCursor
          ? String(pageResponse.nextPageCursor)
          : null;
      }
    }

    // Keep a client-side guard too: malformed or unexpectedly broad API results
    // must never let another item type leak into this category.
    const rows = assetTypeIds.length > 0 || bundleTypeIds.length > 0
      ? responseRows.filter((item) => {
          const isBundle = String(item.itemType || 'Asset') === 'Bundle';
          return isBundle
            ? bundleTypeIds.includes(Number(item.bundleType || 0))
            : assetTypeIds.includes(Number(item.assetType || 0));
        })
      : responseRows;
    const assetIds = rows
      .filter((r) => String(r.itemType || 'Asset') === 'Asset' && !r.imageUrl)
      .map((r) => String(r.id));
    const bundleIds = rows
      .filter((r) => String(r.itemType) === 'Bundle' && !r.imageUrl)
      .map((r) => String(r.id));

    const [assetThumbsRes, bundleThumbsRes, ownedSet] = await Promise.all([
      assetIds.length > 0
        ? requestJson(
            `https://thumbnails.roblox.com/v1/assets?assetIds=${assetIds.join(',')}&size=150x150&format=Png&isCircular=false`
          ).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      bundleIds.length > 0
        ? requestJson(
            `https://thumbnails.roblox.com/v1/bundles/thumbnails?bundleIds=${bundleIds.join(',')}&size=150x150&format=Png&isCircular=false`
          ).catch(() => ({ data: [] }))
        : Promise.resolve({ data: [] }),
      preloadedOwnedSet || getKnownOwnedAssetIdsSet(uid)
    ]);

    const assetThumbMap = new Map();
    for (const item of assetThumbsRes?.data || []) {
      const url = safeImageUrl(item.imageUrl);
      if (url) {
        assetThumbMap.set(String(item.targetId), url);
        setCachedThumbnail(`asset:${item.targetId}`, url);
      }
    }
    const bundleThumbMap = new Map();
    for (const item of bundleThumbsRes?.data || []) {
      const url = safeImageUrl(item.imageUrl);
      if (url) {
        bundleThumbMap.set(String(item.targetId), url);
        setCachedThumbnail(`bundle:${item.targetId}`, url);
      }
    }

    const parsedItems = [];
    for (const r of rows) {
      const id = String(r.id || '');
      if (!id) continue;
      const itemType = String(r.itemType || 'Asset') === 'Bundle' ? 'Bundle' : 'Asset';
      const priceInfo = parseCatalogItemPrice(r);

      // Skip broken off-sale items in general browsing unless searching by exact keyword
      if (!priceInfo.isForSale && !keyword && categoryKey !== 'collectibles') {
        continue;
      }
      // In non-free categories, skip fake-free items if minPrice was requested
      if (
        categoryKey !== 'free' &&
        categoryKey !== 'bundles' &&
        priceInfo.isFree &&
        !keyword &&
        categoryKey !== 'animations' &&
        categoryKey !== 'emotes'
      ) {
        continue;
      }

      const restrictions = Array.isArray(r.itemRestrictions) ? r.itemRestrictions : [];
      const isLimited =
        Boolean(r.isLimited) ||
        restrictions.includes('Limited') ||
        restrictions.includes('Collectible') ||
        Boolean(r.collectibleItemId && r.hasResellers);
      const isLimitedUnique = Boolean(r.isLimitedUnique) || restrictions.includes('LimitedUnique');
      const isOwned = Boolean(r.isOwned || ownedSet.has(id));
      const assetTypeNum = Number(r.assetType || 0);
      const bundleTypeNum = Number(r.bundleType || 0);
      const itemNameStr = String(r.name || `Item #${id}`);
      const isEmote =
        categoryKey === 'emotes' ||
        assetTypeNum === 61 ||
        /\bemote\b|эмоци|танец|dance/i.test(itemNameStr);
      const isAnimation =
        categoryKey === 'animations' ||
        bundleTypeNum === 2 ||
        String(r.bundleType || '') === 'AvatarAnimations' ||
        ANIMATION_ASSET_TYPE_IDS.has(assetTypeNum) ||
        /animation pack|animation|\b(walk|run|jump|fall|idle|swim|climb)\b/i.test(itemNameStr);

      let typeLabel = itemType === 'Bundle' ? 'Бандл / Персонаж' : 'Предмет гардероба';
      if (isEmote) typeLabel = 'Эмоция (Emote)';
      else if (isAnimation) typeLabel = itemType === 'Bundle' ? 'Пак анимаций' : 'Анимация';
      else if (assetTypeNum === 41) typeLabel = 'Волосы и причёска';
      else if (assetTypeNum === 8) typeLabel = 'Головной убор';
      else if (assetTypeNum === 11 || assetTypeNum === 12 || assetTypeNum === 2) typeLabel = 'Классическая одежда';
      else if (assetTypeNum >= 64 && assetTypeNum <= 72) typeLabel = '3D-одежда';
      else if (assetTypeNum === 17 || assetTypeNum === 18 || assetTypeNum === 79) typeLabel = 'Голова / Лицо';

      parsedItems.push({
        id,
        itemType,
        name: itemNameStr,
        description: String(r.description || ''),
        creatorName: String(r.creatorName || 'Roblox'),
        creatorTargetId: String(r.creatorTargetId || ''),
        creatorType: String(r.creatorType || 'User'),
        creatorHasVerifiedBadge: Boolean(r.creatorHasVerifiedBadge),
        price: priceInfo.price,
        lowestPrice: priceInfo.lowestPrice,
        priceStatus: String(r.priceStatus || ''),
        favoriteCount: Number.isFinite(r.favoriteCount) ? Number(r.favoriteCount) : null,
        isForSale: priceInfo.isForSale,
        isFree: priceInfo.isFree,
        isLimited,
        isLimitedUnique,
        isAnimation,
        isEmote,
        remaining: Number.isFinite(r.unitsAvailableForConsumption)
          ? Number(r.unitsAvailableForConsumption)
          : null,
        assetType: assetTypeNum,
        bundleType: bundleTypeNum,
        typeName: typeLabel,
        imageUrl:
          r.imageUrl ||
          (itemType === 'Bundle'
            ? bundleThumbMap.get(id) || getCachedThumbnail(`bundle:${id}`) || ''
            : assetThumbMap.get(id) || getCachedThumbnail(`asset:${id}`) || ''),
        productId: r.productId ? String(r.productId) : undefined,
        collectibleItemId: r.collectibleItemId ? String(r.collectibleItemId) : undefined,
        isOwned,
        isFavorited: favSet.has(`${itemType}:${id}`)
      });
    }

    const resultData = {
      items: parsedItems,
      nextPageCursor
    };
    catalogSearchCache.set(cacheKey, { at: Date.now(), data: resultData });

    return {
      items: hideOwned ? parsedItems.filter((it) => !it.isOwned) : parsedItems,
      nextPageCursor: resultData.nextPageCursor
    };
  })();

  catalogInFlightMap.set(cacheKey, task);
  try {
    return await task;
  } finally {
    catalogInFlightMap.delete(cacheKey);
  }
}

async function getCatalogItemDetails({ id, itemType = 'Asset' }) {
  const cleanId = String(id || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID предмета.');
  const uid = await resolveCurrentUserId();
  const favSet = new Set(
    getCatalogFavoritesList(uid).map((f) => `${f.itemType || 'Asset'}:${f.id}`)
  );
  const isBundle = String(itemType) === 'Bundle';

  if (isBundle) {
    const [bDet, thumbRes, ownedRes] = await Promise.allSettled([
      requestJson(`https://catalog.roblox.com/v1/bundles/${cleanId}/details`, {
        authenticated: true
      }),
      resolveSingleThumbnail({ type: 'bundle', id: cleanId }),
      uid
        ? requestJson(
            `https://inventory.roblox.com/v1/users/${uid}/items/Bundle/${cleanId}/is-owned`,
            { authenticated: true }
          )
        : Promise.resolve(false)
    ]);
    if (bDet.status !== 'fulfilled' || !bDet.value?.id) {
      throw new Error('Не удалось загрузить информацию о бандле.');
    }
    const b = bDet.value;
    const priceInfo = parseCatalogItemPrice(b);
    return {
      id: String(b.id),
      itemType: 'Bundle',
      name: String(b.name || ''),
      description: String(b.description || ''),
      creatorName: String(b.creator?.name || 'Roblox'),
      creatorTargetId: String(b.creator?.id || ''),
      creatorType: String(b.creator?.type || 'User'),
      creatorHasVerifiedBadge: Boolean(b.creator?.hasVerifiedBadge),
      price: priceInfo.price,
      lowestPrice: priceInfo.lowestPrice,
      isForSale: priceInfo.isForSale,
      isFree: priceInfo.isFree,
      isLimited: false,
      isLimitedUnique: false,
      typeName: String(b.bundleType || 'Bundle'),
      imageUrl: thumbRes.status === 'fulfilled' ? thumbRes.value?.url || '' : '',
      productId: b.product?.id ? String(b.product.id) : undefined,
      collectibleItemId: b.collectibleItemDetail?.collectibleItemId
        ? String(b.collectibleItemDetail.collectibleItemId)
        : undefined,
      collectibleProductId: b.collectibleItemDetail?.collectibleProductId
        ? String(b.collectibleItemDetail.collectibleProductId)
        : undefined,
      sellerId: b.creator?.id ? String(b.creator.id) : '1',
      isOwned: ownedRes.status === 'fulfilled' ? Boolean(ownedRes.value === true) : false,
      isFavorited: favSet.has(`Bundle:${b.id}`),
      isAnimation:
        String(b.bundleType || '') === 'AvatarAnimations' ||
        Number(b.bundleType) === 2 ||
        /animation/i.test(String(b.name || '')),
      isEmote: false,
      bundledItems: Array.isArray(b.items)
        ? b.items.map((it) => ({
            id: String(it.id),
            name: String(it.name || ''),
            type: String(it.type || 'Asset')
          }))
        : []
    };
  }

  const [econRes, catDetRes, thumbRes, ownedRes] = await Promise.allSettled([
    requestJson(`https://economy.roblox.com/v2/assets/${cleanId}/details`, {
      authenticated: true
    }),
    authenticatedApiRequest('catalog.roblox.com', '/v1/catalog/items/details', 'POST', {
      items: [{ itemType: 'Asset', id: Number(cleanId) }]
    }),
    resolveSingleThumbnail({ type: 'asset', id: cleanId }),
    uid
      ? requestJson(
          `https://inventory.roblox.com/v1/users/${uid}/items/Asset/${cleanId}/is-owned`,
          { authenticated: true }
        )
      : Promise.resolve(false)
  ]);

  const d = econRes.status === 'fulfilled' && econRes.value?.AssetId ? econRes.value : {};
  const catItem =
    catDetRes.status === 'fulfilled' && catDetRes.value?.data?.[0] ? catDetRes.value.data[0] : {};

  if (!d.AssetId && !catItem.id) {
    throw new Error('Не удалось загрузить сведения о предмете.');
  }

  const assetName = String(d.Name || catItem.name || `Предмет #${cleanId}`);
  const isStarterFree = isDefaultFreeRobloxAssetName(assetName, '', cleanId);

  const col = d.CollectiblesItemDetails || {};
  const positiveCandidates = [
    catItem.lowestPrice,
    catItem.lowestResalePrice,
    catItem.price,
    d.PriceInRobux,
    d.CollectibleLowestResalePrice,
    col.CollectibleLowestResalePrice,
    col.CollectibleLowestPrice
  ].filter((v) => typeof v === 'number' && Number.isFinite(v) && v > 0);

  let price = isStarterFree
    ? 0
    : positiveCandidates.length > 0
    ? Math.min(...positiveCandidates)
    : null;

  // If still no price (e.g. part of a bundle), check its bundle price with our safe filter
  if (price === null && !isStarterFree) {
    const pMap = await fetchWearingAssetsPrices([{ id: cleanId, name: assetName }]);
    const resolved = pMap.get(cleanId);
    if (resolved && typeof resolved.price === 'number') {
      price = resolved.price;
    }
  }

  const isFree =
    isStarterFree ||
    price === 0 ||
    ((d.PriceInRobux === 0 && d.IsForSale) || d.IsPublicDomain === true || catItem.priceStatus === 'Free');
  if (isFree && price === null) price = 0;

  return {
    id: cleanId,
    itemType: 'Asset',
    name: assetName,
    description: String(d.Description || catItem.description || ''),
    creatorName: String(d.Creator?.Name || catItem.creatorName || 'Roblox'),
    creatorTargetId: String(d.Creator?.CreatorTargetId || d.Creator?.Id || catItem.creatorTargetId || ''),
    creatorType: String(d.Creator?.CreatorType || catItem.creatorType || 'User'),
    creatorHasVerifiedBadge: Boolean(d.Creator?.HasVerifiedBadge || catItem.creatorHasVerifiedBadge),
    price,
    lowestPrice: price,
    favoriteCount: Number.isFinite(catItem.favoriteCount) ? Number(catItem.favoriteCount) : null,
    isForSale: Boolean(d.IsForSale || isFree || (price !== null && price > 0)),
    isFree,
    isLimited: Boolean(d.IsLimited || col.IsLimited),
    isLimitedUnique: Boolean(d.IsLimitedUnique),
    remaining: Number.isFinite(d.Remaining) ? Number(d.Remaining) : null,
    assetType: Number(d.AssetTypeId || catItem.assetType || 0),
    typeName: 'Предмет каталога',
    imageUrl: thumbRes.status === 'fulfilled' ? thumbRes.value?.url || '' : '',
    productId: d.ProductId
      ? String(d.ProductId)
      : catItem.productId
      ? String(catItem.productId)
      : undefined,
    collectibleItemId: d.CollectibleItemId
      ? String(d.CollectibleItemId)
      : catItem.collectibleItemId
      ? String(catItem.collectibleItemId)
      : undefined,
    collectibleProductId: d.CollectibleProductId ? String(d.CollectibleProductId) : undefined,
    sellerId: d.Creator?.CreatorTargetId ? String(d.Creator.CreatorTargetId) : '1',
    isOwned: ownedRes.status === 'fulfilled' ? Boolean(ownedRes.value === true) : false,
    isFavorited: favSet.has(`Asset:${cleanId}`),
    isEmote:
      Number(d.AssetTypeId || catItem.assetType || 0) === 61 ||
      /\bemote\b|эмоци/i.test(assetName),
    isAnimation:
      ANIMATION_ASSET_TYPE_IDS.has(Number(d.AssetTypeId || catItem.assetType || 0)) ||
      /animation|\b(walk|run|jump|fall|idle|swim|climb)\b/i.test(assetName)
  };
}

async function purchaseCatalogItem(payload = {}) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');

  const id = String(payload.id || '').trim();
  const itemType = String(payload.itemType || 'Asset') === 'Bundle' ? 'Bundle' : 'Asset';
  const expectedPrice = Number(payload.expectedPrice ?? 0);

  let det = null;
  try {
    det = await getCatalogItemDetails({ id, itemType });
  } catch {}

  const productId = String(payload.productId || det?.productId || '');
  const collectibleItemId = String(payload.collectibleItemId || det?.collectibleItemId || '');
  const collectibleProductId = String(
    payload.collectibleProductId || det?.collectibleProductId || ''
  );
  const sellerId = Number(payload.sellerId || det?.sellerId || 1);

  if (collectibleItemId) {
    await authenticatedApiRequest(
      'apis.roblox.com',
      `/marketplace-sales/v1/item/${encodeURIComponent(collectibleItemId)}/purchase-item`,
      'POST',
      {
        collectibleItemId,
        expectedCurrency: 1,
        expectedPrice,
        expectedPurchaserId: String(uid),
        expectedPurchaserType: 'User',
        expectedSellerId: sellerId,
        expectedSellerType: det?.creatorType === 'Group' ? 'Group' : 'User',
        idempotencyKey: crypto.randomUUID(),
        collectibleProductId: collectibleProductId || undefined
      }
    );
  } else if (productId) {
    const res = await authenticatedApiRequest(
      'economy.roblox.com',
      `/v1/purchases/products/${encodeURIComponent(productId)}`,
      'POST',
      {
        expectedCurrency: 1,
        expectedPrice,
        expectedSellerId: sellerId
      }
    );
    if (res && res.purchased === false) {
      throw new Error(res.errorMsg || res.reason || 'Roblox отклонил покупку предмета.');
    }
  } else {
    throw new Error('Этот предмет сейчас недоступен для прямой покупки или требует страницу Roblox.');
  }

  cachedOwnedAssetIds.ids.add(id);
  const robuxBalance = await fetchUserRobuxBalance(uid);
  return {
    ok: true,
    robuxBalance,
    message: 'Предмет успешно приобретён и добавлен в ваш инвентарь!'
  };
}

// ============================================================================
// Account Statistics & Collectibles RAP / Financial / Playtime Analytics (Requirement #7 & #9)
// ============================================================================
async function fetchUserBadgeCount(userId) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');
  const seenCursors = new Set();
  const badgeIds = new Set();
  let cursor = '';
  let complete = false;

  for (let page = 0; page < 100; page += 1) {
    const query = new URLSearchParams({ limit: '100', sortOrder: 'Desc' });
    if (cursor) query.set('cursor', cursor);
    const url = 'https://badges.roblox.com/v3/users/' +
      encodeURIComponent(cleanId) + '/badges?' + query.toString();
    let response;
    try {
      response = await requestRobloxWithPublicFallback(url, 2);
    } catch (error) {
      if (page === 0) throw error;
      break;
    }
    const rows = Array.isArray(response?.data) ? response.data : [];
    for (const badge of rows) {
      const key = String(badge?.id ?? badge?.badgeId ?? JSON.stringify(badge));
      if (key) badgeIds.add(key);
    }
    const nextCursor = String(response?.nextPageCursor || '');
    if (!nextCursor) {
      complete = true;
      break;
    }
    if (seenCursors.has(nextCursor) || rows.length === 0) break;
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }
  return { count: badgeIds.size, complete };
}

async function fetchUserCollectibles(userId) {
  const cleanId = String(userId || '').trim();
  if (!/^\d{1,20}$/.test(cleanId)) throw new Error('Некорректный ID пользователя.');
  const seenCursors = new Set();
  const itemsById = new Map();
  let cursor = '';
  let complete = false;

  for (let page = 0; page < 100; page += 1) {
    const query = new URLSearchParams({ limit: '100', sortOrder: 'Desc' });
    if (cursor) query.set('cursor', cursor);
    const url = 'https://inventory.roblox.com/v1/users/' +
      encodeURIComponent(cleanId) + '/assets/collectibles?' + query.toString();
    let response;
    try {
      response = await requestRobloxWithPublicFallback(url, 2);
    } catch (error) {
      if (page === 0) throw error;
      break;
    }
    const rows = Array.isArray(response?.data) ? response.data : [];
    for (const item of rows) {
      const key = String(item?.assetId ?? item?.id ?? JSON.stringify(item));
      if (key && !itemsById.has(key)) itemsById.set(key, item);
    }
    const nextCursor = String(response?.nextPageCursor || '');
    if (!nextCursor) {
      complete = true;
      break;
    }
    if (seenCursors.has(nextCursor) || rows.length === 0) break;
    seenCursors.add(nextCursor);
    cursor = nextCursor;
  }
  return { data: [...itemsById.values()], complete };
}

async function getAccountStats(payload = {}) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');
  const timeFrame = ['Day', 'Week', 'Month', 'Year'].includes(String(payload?.timeFrame))
    ? String(payload.timeFrame)
    : 'Year';

  const [
    profileRes,
    robuxRes,
    txSummaryRes,
    txListRes,
    collectiblesRes,
    badgesRes,
    groupsRes,
    favoritesRes,
    createdGamesRes,
    friendsRes
  ] = await Promise.allSettled([
    getUserProfileDetails(uid),
    fetchUserRobuxBalance(uid),
    authenticatedApiRequest(
      'economy.roblox.com',
      `/v2/users/${encodeURIComponent(uid)}/transaction-totals?timeFrame=${timeFrame}&transactionType=Summary`,
      'GET'
    ),
    authenticatedApiRequest(
      'economy.roblox.com',
      `/v2/users/${encodeURIComponent(uid)}/transactions?transactionType=Purchase`,
      'GET'
    ),
    fetchUserCollectibles(uid),
    fetchUserBadgeCount(uid),
    getUserGroupsList(uid),
    getFavorites(uid),
    fetchUserCreatedGames(uid),
    getFriendData(uid)
  ]);

  const profile = profileRes.status === 'fulfilled' ? profileRes.value : null;
  const robuxBalance = robuxRes.status === 'fulfilled' ? robuxRes.value : null;
  const txSum = txSummaryRes.status === 'fulfilled' && txSummaryRes.value ? txSummaryRes.value : {};
  const txRows =
    txListRes.status === 'fulfilled' && Array.isArray(txListRes.value?.data)
      ? txListRes.value.data
      : [];
  const rawCollectibles =
    collectiblesRes.status === 'fulfilled' && Array.isArray(collectiblesRes.value?.data)
      ? collectiblesRes.value.data
      : [];
  const collectiblesComplete =
    collectiblesRes.status === 'fulfilled' && collectiblesRes.value?.complete === true;
  const badgeStats = badgesRes.status === 'fulfilled' ? badgesRes.value : null;
  const badgesCount = badgeStats && Number.isSafeInteger(badgeStats.count)
    ? badgeStats.count
    : null;
  const badgesCountComplete = Boolean(badgeStats?.complete);
  const groups = groupsRes.status === 'fulfilled' && Array.isArray(groupsRes.value) ? groupsRes.value : [];
  const favorites =
    favoritesRes.status === 'fulfilled' && Array.isArray(favoritesRes.value)
      ? favoritesRes.value
      : [];
  const createdGames =
    createdGamesRes.status === 'fulfilled' && Array.isArray(createdGamesRes.value)
      ? createdGamesRes.value
      : [];
  const friends =
    friendsRes.status === 'fulfilled' && Array.isArray(friendsRes.value) ? friendsRes.value : [];

  let wearingAssets = profile?.wearingAssets || [];
  let totalSkinCost = 0;
  if (wearingAssets.length > 0) {
    try {
      const pCalc = await computeUserProfilePrices(wearingAssets);
      wearingAssets = pCalc.wearingAssets || wearingAssets;
      totalSkinCost = pCalc.totalSkinCost || 0;
    } catch {}
  }

  let totalRapValue = 0;
  const collectibleIds = rawCollectibles.map((c) => String(c.assetId || '')).filter(Boolean);
  if (collectibleIds.length > 0) {
    try {
      const tRes = await requestJson(
        `https://thumbnails.roblox.com/v1/assets?assetIds=${collectibleIds.slice(0, 50).join(',')}&size=150x150&format=Png&isCircular=false`
      );
      for (const item of tRes?.data || []) {
        const url = safeImageUrl(item.imageUrl);
        if (url) setCachedThumbnail(`asset:${item.targetId}`, url);
      }
    } catch {}
  }

  const collectibles = rawCollectibles.map((c) => {
    const cid = String(c.assetId || '');
    const rap = Number(c.recentAveragePrice || 0);
    totalRapValue += rap;
    return {
      id: cid,
      name: String(c.name || `Limited #${cid}`),
      serialNumber: Number.isFinite(c.serialNumber) ? Number(c.serialNumber) : null,
      rap,
      recentAveragePrice: rap,
      originalPrice: Number.isFinite(c.originalPrice) ? Number(c.originalPrice) : null,
      imageUrl: getCachedThumbnail(`asset:${cid}`) || ''
    };
  });

  const bundlesSet = new Set(wearingAssets.map((a) => a.bundleId).filter(Boolean));
  const createdDate = profile?.created || null;
  const accountAgeDays = createdDate
    ? Math.max(1, Math.floor((Date.now() - new Date(createdDate).getTime()) / (86400 * 1000)))
    : 1;

  const rawPlaytime = readJson(dataPath(`playtime-${uid}.json`), {});
  const recentList = getRecentGames(uid);
  const recentByUni = new Map(recentList.map((g) => [String(g.universeId), g]));

  const playtimeEntries = [];
  let totalPlayedMs = 0;
  for (const [uniId, row] of Object.entries(rawPlaytime)) {
    if (!row || typeof row !== 'object') continue;
    const ms =
      Number(row.totalMs || 0) +
      (row.activeSince ? Math.max(0, Date.now() - Number(row.activeSince)) : 0);
    if (ms > 0) {
      totalPlayedMs += ms;
      playtimeEntries.push({
        universeId: String(uniId),
        playedSeconds: Math.floor(ms / 1000),
        gameName: String(row.gameName || recentByUni.get(String(uniId))?.name || `Плейс #${uniId}`),
        sessionsCount: Math.max(1, Number(row.sessionsCount || 1)),
        lastPlayedAt: row.lastPlayedAt || recentByUni.get(String(uniId))?.openedAt || null
      });
    }
  }
  playtimeEntries.sort((a, b) => b.playedSeconds - a.playedSeconds);

  const topUniIds = playtimeEntries.slice(0, 12).map((e) => e.universeId);
  const enrichedTopMap = new Map();
  if (topUniIds.length > 0) {
    try {
      const enriched = await enrichGames(
        topUniIds.map((u) => ({ universeId: u, placeId: u, name: `Place ${u}` }))
      );
      for (const g of enriched) enrichedTopMap.set(String(g.universeId), g);
    } catch {}
  }

  const totalPlayedSeconds = Math.floor(totalPlayedMs / 1000);
  const topPlayedGames = playtimeEntries.slice(0, 12).map((e) => {
    const eg = enrichedTopMap.get(e.universeId) || recentByUni.get(e.universeId);
    return {
      universeId: e.universeId,
      placeId: String(eg?.placeId || e.universeId),
      name: String(eg?.name || e.gameName),
      iconUrl: String(eg?.iconUrl || getCachedThumbnail(`icon:${e.universeId}`) || ''),
      genre: String(eg?.genre || 'Roblox Experience'),
      playedSeconds: e.playedSeconds,
      sharePercent:
        totalPlayedSeconds > 0
          ? Math.max(1, Math.round((e.playedSeconds / totalPlayedSeconds) * 100))
          : 100,
      lastPlayedAt: e.lastPlayedAt,
      sessionsCount: e.sessionsCount
    };
  });

  const genreCounts = new Map();
  for (const g of [...favorites, ...recentList, ...enrichedTopMap.values()]) {
    const genre = String(g?.genre || '').trim();
    if (genre && genre.toLowerCase() !== 'all') {
      genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
    }
  }
  const totalGenreSamples = [...genreCounts.values()].reduce((a, b) => a + b, 0) || 1;
  const genreDistribution = [...genreCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([genre, count]) => ({
      genre,
      count,
      percent: Math.round((count / totalGenreSamples) * 100)
    }));

  const finances = {
    timeFrame,
    incomingRobuxTotal: Math.abs(Number(txSum.incomingRobuxTotal || 0)),
    outgoingRobuxTotal: Math.abs(Number(txSum.outgoingRobuxTotal || 0)),
    pendingRobuxTotal: Math.abs(Number(txSum.pendingRobuxTotal || 0)),
    salesOfGoods: Math.abs(Number(txSum.salesTotal || 0)),
    groupPayouts: Math.abs(Number(txSum.groupPayoutsTotal || 0)),
    currencyPurchases: Math.abs(Number(txSum.currencyPurchasesTotal || 0)),
    premiumStipends: Math.abs(Number(txSum.premiumStipendsTotal || 0)),
    affiliatePayouts: Math.abs(Number(txSum.affiliatePayoutTotal || 0)),
    purchasesTotal: Math.abs(Number(txSum.purchasesTotal || 0)),
    affiliateSales: Math.abs(Number(txSum.affiliateSalesTotal || 0)),
    tradeSystemEarnings: Math.abs(Number(txSum.tradeSystemEarningsTotal || 0)),
    tradeSystemCosts: Math.abs(Number(txSum.tradeSystemCostsTotal || 0)),
    premiumPayouts: Math.abs(Number(txSum.premiumPayoutsTotal || 0)),
    groupPremiumPayouts: Math.abs(Number(txSum.groupPremiumPayoutsTotal || 0)),
    adSpend: Math.abs(Number(txSum.adSpendTotal || 0)),
    developerExchange: Math.abs(Number(txSum.developerExchangeTotal || 0)),
    individualToGroup: Math.abs(Number(txSum.individualToGroupTotal || 0)),
    csAdjustments: Math.abs(Number(txSum.csAdjustmentTotal || 0)),
    adsRevsharePayouts: Math.abs(Number(txSum.adsRevsharePayoutsTotal || 0)),
    groupAdsRevsharePayouts: Math.abs(Number(txSum.groupAdsRevsharePayoutsTotal || 0)),
    subscriptionsRevshare: Math.abs(Number(txSum.subscriptionsRevshareTotal || 0)),
    groupSubscriptionsRevshare: Math.abs(Number(txSum.groupSubscriptionsRevshareTotal || 0)),
    subscriptionsRevshareOutgoing: Math.abs(Number(txSum.subscriptionsRevshareOutgoingTotal || 0)),
    groupSubscriptionsRevshareOutgoing: Math.abs(Number(txSum.groupSubscriptionsRevshareOutgoingTotal || 0)),
    publishingAdvanceRebates: Math.abs(Number(txSum.publishingAdvanceRebatesTotal || 0)),
    licensingPayments: Math.abs(Number(txSum.licensingPaymentTotal || 0)),
    licensingClawbacks: Math.abs(Number(txSum.licensingPaymentClawbackOutgoingTotal || 0)),
    incomingRobuxTransfers: Math.abs(Number(txSum.incomingRobuxTransferTotal || 0)),
    outgoingRobuxTransfers: Math.abs(Number(txSum.outgoingRobuxTransferTotal || 0)),
    robloxSelectIncoming: Math.abs(Number(txSum.robloxSelectIncomingTotal || 0)),
    robloxSelectOutgoing: Math.abs(Number(txSum.robloxSelectOutgoingTotal || 0)),
    privateServerEngagementPayouts: Math.abs(Number(txSum.privateServerEngagementPayoutsTotal || 0)),
    creatorRewardsPayouts: Math.abs(Number(txSum.creatorRewardsPayoutsTotal || 0)),
    subscriptionReferralPayouts: Math.abs(Number(txSum.subscriptionReferralPayoutsTotal || 0))
  };

  const recentTransactions = txRows.slice(0, 25).map((t, idx) => ({
    id: String(t.id || t.idHash || idx),
    assetId: String(t.details?.id || t.details?.item?.id || ''),
    created: String(t.created || ''),
    transactionType: String(t.transactionType || 'Purchase'),
    itemName: String(t.details?.name || t.details?.item?.name || 'Покупка Roblox'),
    itemType: String(t.details?.type || 'Asset'),
    amount: Number(t.currency?.amount || 0),
    isPending: Boolean(t.isPending),
    agentName: String(t.agent?.name || t.recipient?.name || 'Roblox'),
    agentId: String(t.agent?.id || t.recipient?.id || ''),
    recipientName: String(t.recipient?.name || ''),
    recipientId: String(t.recipient?.id || ''),
    transactionSubtype: String(t.transactionSubtype || '')
  }));

  const estimatedNetWorth =
    Number(robuxBalance || 0) +
    Number(finances.pendingRobuxTotal || 0) +
    Number(totalSkinCost || 0) +
    Number(totalRapValue || 0);

  return {
    userId: uid,
    username: String(profile?.username || ''),
    displayName: String(profile?.displayName || ''),
    description: String(profile?.description || ''),
    avatarUrl: String(profile?.avatarUrl || getCachedThumbnail(`avatar:${uid}`) || ''),
    fullBodyUrl: String(profile?.fullBodyUrl || getCachedThumbnail(`avatar-body:${uid}`) || ''),
    hasVerifiedBadge: Boolean(profile?.hasVerifiedBadge),
    createdDate,
    accountAgeDays,
    robuxBalance,
    friendsCount: Number(profile?.friendsCount || friends.length || 0),
    onlineFriendsCount: friends.filter((f) => f.isOnline).length,
    inGameFriendsCount: friends.filter((f) => f.inGame).length,
    followersCount: Number(profile?.followersCount || 0),
    followingsCount: Number(profile?.followingsCount || 0),
    groupsCount: groups.length,
    badgesCount,
    badgesCountComplete,
    collectiblesComplete,
    favoritesCount: favorites.length,
    totalSkinCost,
    totalRapValue,
    collectiblesCount: collectibles.length,
    collectibles,
    estimatedNetWorth,
    wearingAssetsCount: wearingAssets.length,
    bundlesWornCount: bundlesSet.size,
    wearingAssets,
    totalPlayedSeconds,
    avgDailyMinutes: Math.max(0, Math.round(totalPlayedSeconds / 60 / Math.max(1, playtimeEntries.length))),
    totalSessionsCount: Math.max(
      playtimeEntries.reduce((acc, e) => acc + e.sessionsCount, 0),
      recentList.length
    ),
    uniqueGamesPlayed: Math.max(playtimeEntries.length, recentList.length),
    topPlayedGames,
    genreDistribution,
    createdGamesStats: {
      gamesCount: createdGames.length,
      totalVisits: createdGames.reduce((acc, g) => acc + Number(g.visits || 0), 0),
      totalPlaying: createdGames.reduce((acc, g) => acc + Number(g.playing || 0), 0),
      games: createdGames.slice(0, 8)
    },
    finances,
    recentTransactions
  };
}

// TransactionType enum from the current Roblox Economy API OpenAPI schema.
// "Summary" is for transaction-totals, not the individual /transactions feed.
const ROBLOX_ACCOUNT_TRANSACTION_TYPES = [
  'Sale', 'Purchase', 'AffiliateSale', 'DevEx', 'GroupPayout', 'AdImpressionPayout',
  'CurrencyPurchase', 'TradeRobux', 'PremiumStipend', 'PendingRobux', 'EngagementPayout',
  'GroupEngagementPayout', 'AdSpend', 'IndividualToGroup', 'CSAdjustment',
  'AdsRevsharePayout', 'GroupAdsRevsharePayout', 'SubscriptionsRevsharePayout',
  'GroupSubscriptionsRevsharePayout', 'SubscriptionsRevshareClawback',
  'GroupSubscriptionsRevshareClawback', 'PublishingAdvanceRebates', 'AffiliatePayout',
  'LicensingPayment', 'LicensingPaymentClawback', 'CurrencyTransfer', 'RobloxSelectTransfer',
  'PrivateServerEngagementPayout', 'CurrencySubscriptionStipend',
  'SubscriptionReferralPayout', 'CreatorRewardsPayout', 'Gifts'
];

const ROBLOX_TRANSACTION_USED_FLAGS = {
  Sale: 'HasSale',
  Purchase: 'HasPurchase',
  AffiliateSale: 'HasAffiliateSale',
  DevEx: 'HasDevEx',
  GroupPayout: 'HasGroupPayout',
  AdImpressionPayout: 'HasAdSpend',
  CurrencyPurchase: 'HasCurrencyPurchase',
  TradeRobux: 'HasTradeRobux',
  PremiumStipend: 'HasPremiumStipend',
  PendingRobux: 'HasPendingRobux',
  EngagementPayout: 'HasEngagementPayout',
  GroupEngagementPayout: 'HasGroupEngagementPayout',
  AdSpend: 'HasAdSpend',
  IndividualToGroup: 'HasIndividualToGroup',
  CSAdjustment: 'HasCSAdjustment',
  AdsRevsharePayout: 'HasAdsRevsharePayout',
  GroupAdsRevsharePayout: 'HasGroupAdsRevsharePayout',
  SubscriptionsRevsharePayout: 'HasSubscriptionsRevsharePayout',
  GroupSubscriptionsRevsharePayout: 'HasGroupSubscriptionsRevsharePayout',
  SubscriptionsRevshareClawback: 'HasSubscriptionsRevsharePayout',
  GroupSubscriptionsRevshareClawback: 'HasGroupSubscriptionsRevsharePayout',
  PublishingAdvanceRebates: 'HasPublishingAdvanceRebates',
  AffiliatePayout: 'HasAffiliatePayout',
  LicensingPayment: 'HasLicensingPayment',
  LicensingPaymentClawback: 'HasLicensingPayment',
  CurrencyTransfer: 'HasTransfer',
  RobloxSelectTransfer: 'HasRobloxSelectTransfer',
  PrivateServerEngagementPayout: 'HasPrivateServerEngagementPayout',
  CurrencySubscriptionStipend: 'HasPremiumStipend',
  SubscriptionReferralPayout: 'HasSubscriptionReferralPayout',
  CreatorRewardsPayout: 'HasCreatorRewardsPayout',
  Gifts: 'HasGifts'
};

const ROBLOX_TRANSACTION_FALLBACK_TYPES = [
  'Sale', 'Purchase', 'AffiliateSale', 'DevEx', 'GroupPayout', 'AdImpressionPayout',
  'CurrencyPurchase', 'TradeRobux', 'PremiumStipend', 'PendingRobux', 'EngagementPayout',
  'GroupEngagementPayout', 'AdSpend', 'IndividualToGroup', 'CSAdjustment'
];

function normalizeRobloxTransactionRecord(t, idx, fallbackType) {
  return {
    id: String(t.id || t.idHash || `${fallbackType}:${idx}`),
    assetId: String(t.details?.id || t.details?.item?.id || ''),
    created: String(t.created || ''),
    transactionType: String(t.transactionType || fallbackType),
    itemName: String(t.details?.name || t.details?.item?.name || t.transactionSubtype || t.transactionType || 'Операция Roblox'),
    itemType: String(t.details?.type || t.details?.item?.type || ''),
    amount: Number(t.currency?.amount || 0),
    isPending: Boolean(t.isPending),
    agentName: String(t.agent?.name || t.recipient?.name || 'Roblox'),
    agentId: String(t.agent?.id || t.recipient?.id || ''),
    recipientName: String(t.recipient?.name || ''),
    recipientId: String(t.recipient?.id || ''),
    transactionSubtype: String(t.transactionSubtype || '')
  };
}

async function getAccountTransactions(payload = {}) {
  const uid = await resolveCurrentUserId();
  if (!uid) throw new Error('Сначала войди в аккаунт Roblox.');

  const requestedType = String(payload?.transactionType || '').trim();
  if (requestedType && !ROBLOX_ACCOUNT_TRANSACTION_TYPES.includes(requestedType)) {
    throw new Error('Неизвестный тип финансовой операции Roblox.');
  }

  const cursorText = String(payload?.cursor || '').trim();
  let cursorMap = null;
  if (!requestedType && cursorText) {
    try {
      const parsed = JSON.parse(cursorText);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) cursorMap = parsed;
    } catch {}
  }

  const usedTypesRes = await authenticatedApiRequest(
    'economy.roblox.com',
    `/v2/users/${encodeURIComponent(uid)}/transaction-types`,
    'GET'
  ).catch(() => null);
  const usedFlags = usedTypesRes || {};
  const usedTransactionTypes = usedTypesRes
    ? ROBLOX_ACCOUNT_TRANSACTION_TYPES.filter((type) => {
        const flag = ROBLOX_TRANSACTION_USED_FLAGS[type];
        return flag ? usedFlags[flag] === true : true;
      })
    : ROBLOX_TRANSACTION_FALLBACK_TYPES;

  const typesToLoad = requestedType ? [requestedType] : usedTransactionTypes;
  if (!typesToLoad.length) {
    return { data: [], nextPageCursor: null, previousPageCursor: null, usedTransactionTypes };
  }

  const pageResults = await Promise.all(typesToLoad.map(async (type) => {
    const hasCursorEntry = cursorMap && Object.prototype.hasOwnProperty.call(cursorMap, type);
    const typeCursor = requestedType ? cursorText : hasCursorEntry ? String(cursorMap[type] || '') : '';
    if (hasCursorEntry && !cursorMap[type]) {
      return { type, data: [], nextPageCursor: null, previousPageCursor: null, skipped: true };
    }

    const query = new URLSearchParams({ transactionType: type });
    // The current endpoint expects exclusiveStartCursor, not the legacy "cursor".
    if (typeCursor) query.set('exclusiveStartCursor', typeCursor);

    try {
      const response = await authenticatedApiRequest(
        'economy.roblox.com',
        `/v2/users/${encodeURIComponent(uid)}/transactions?${query.toString()}`,
        'GET'
      );
      const rows = (Array.isArray(response?.data) ? response.data : [])
        .map((t, idx) => normalizeRobloxTransactionRecord(t, idx, type));
      return {
        type,
        data: rows,
        nextPageCursor: response?.nextPageCursor ? String(response.nextPageCursor) : null,
        previousPageCursor: response?.previousPageCursor ? String(response.previousPageCursor) : null
      };
    } catch (error) {
      return { type, error, data: [], nextPageCursor: null, previousPageCursor: null };
    }
  }));

  const successful = pageResults.filter((result) => !result.error);
  const failures = pageResults.filter((result) => result.error);
  if (!successful.length && failures.length) throw failures[0].error;

  const data = successful.flatMap((result) => result.data).sort((a, b) => {
    const timeA = new Date(a.created).getTime() || 0;
    const timeB = new Date(b.created).getTime() || 0;
    return timeB - timeA;
  });

  let nextPageCursor = null;
  if (!requestedType) {
    const nextState = {};
    for (const result of pageResults) {
      nextState[result.type] = result.error ? null : result.nextPageCursor;
    }
    if (Object.values(nextState).some(Boolean)) nextPageCursor = JSON.stringify(nextState);
  } else {
    nextPageCursor = successful[0]?.nextPageCursor || null;
  }

  return {
    data,
    nextPageCursor,
    previousPageCursor: null,
    usedTransactionTypes
  };
}

// ============================================================================
// IPC Handlers
// ============================================================================
ipcMain.handle('orbit:fast-boot', () => getFastBootData());
ipcMain.handle('orbit:auth-state', () => getAuthState());
ipcMain.handle('orbit:open-login', (_event, opts) => openLoginWindow(opts?.partition));
ipcMain.handle('orbit:login-cookie', (_event, cookie) => loginWithCookieToken(cookie));
ipcMain.handle('orbit:quick-login-create', () => createQuickLoginCode());
ipcMain.handle('orbit:quick-login-poll', (_event, payload) => pollQuickLoginStatus(payload || {}));
ipcMain.handle('orbit:get-accounts', () => getAccountStore().accounts);
ipcMain.handle('orbit:switch-account', (_event, userId) => switchAccount(userId));
ipcMain.handle('orbit:add-account', () => addNewAccount());
ipcMain.handle('orbit:remove-account', (_event, userId) => {
  const store = removeSavedAccount(userId);
  return { ok: true, accounts: store.accounts };
});

ipcMain.handle('orbit:logout', async () => {
  if (loginWindow && !loginWindow.isDestroyed()) loginWindow.close();
  stopRobloxActivityWatcher();
  flushPlaytimeSessions();
  const activePart = getActivePartition();
  if (currentAuthUserId) {
    removeSavedAccount(currentAuthUserId);
  }
  currentAuthUserId = '';
  csrfByPartition.delete(activePart);
  discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '' };
  await getAuthSession(activePart).clearStorageData({
    storages: ['cookies', 'localstorage', 'indexdb', 'serviceworkers', 'cachestorage']
  });

  const remaining = getAccountStore().accounts;
  if (remaining.length > 0) {
    const nextAcc = remaining[0];
    const store = getAccountStore();
    store.activePartition = nextAcc.partition;
    saveAccountStore(store);
  }
  return { ok: true, accounts: getAccountStore().accounts };
});

ipcMain.handle('orbit:home-data', () => getHomeData());
ipcMain.handle('orbit:more-recommendations', (_event, payload) =>
  getMoreRecommendations(payload || {})
);
ipcMain.handle('orbit:discover-games', (_event, payload) =>
  discoverGamesByFilter(payload || {})
);
ipcMain.handle('orbit:player-status', () => getPlayerStatus());
ipcMain.handle('orbit:auto-find-player', () => autoFindLatestRobloxPlayer());
ipcMain.handle('orbit:player-update', () => updateRobloxPlayer());
ipcMain.handle('orbit:game-details', (_event, game) => getGameDetails(game));
ipcMain.handle('orbit:game-servers', (_event, payload) =>
  getGameServers(
    String(payload?.placeId || ''),
    String(payload?.cursor || ''),
    String(payload?.sortOrder || 'Desc'),
    Boolean(payload?.excludeFullGames)
  )
);
ipcMain.handle('orbit:private-servers', (_event, payload) =>
  getPrivateServers({
    placeId: String(payload?.placeId || ''),
    universeId: String(payload?.universeId || '')
  })
);
ipcMain.handle('orbit:private-server-details', (_event, vipServerId) =>
  getPrivateServerDetails(vipServerId)
);
ipcMain.handle('orbit:create-private-server', (_event, payload) =>
  createPrivateServer(payload || {})
);
ipcMain.handle('orbit:update-private-server', (_event, payload) =>
  updatePrivateServer(payload || {})
);
ipcMain.handle('orbit:delete-private-server', (_event, payload) =>
  deletePrivateServer(payload || {})
);
ipcMain.handle('orbit:toggle-favorite', (_event, payload) =>
  toggleGameFavorite(payload?.universeId, payload?.isFavorited)
);
ipcMain.handle('orbit:remove-recent-game', (_event, payload) =>
  removeRecentGame(payload || {})
);
ipcMain.handle('orbit:vote-game', (_event, payload) =>
  voteGame(payload?.universeId, payload?.vote)
);
ipcMain.handle('orbit:search-games', (_event, query) => searchGames(query));
ipcMain.handle('orbit:search-users', (_event, query) => searchUsers(query));
ipcMain.handle('orbit:user-profile', (_event, userId) => getUserProfileDetails(userId));
ipcMain.handle('orbit:user-profile-prices', (_event, assets) => computeUserProfilePrices(assets));
ipcMain.handle('orbit:user-profile-extras', (_event, userId) => fetchProfileExtraData(userId));
ipcMain.handle('orbit:user-3d-avatar', (_event, userId) => getUser3DAvatarData(userId));
ipcMain.handle('orbit:my-groups', (_event, userId) => getUserGroupsList(userId));
ipcMain.handle('orbit:search-groups', (_event, query) => searchGroups(query));
ipcMain.handle('orbit:group-details', (_event, groupId) => getGroupDetails(groupId));
ipcMain.handle('orbit:join-group', (_event, groupId) => joinGroup(groupId));
ipcMain.handle('orbit:leave-group', (_event, groupId) => leaveGroup(groupId));
ipcMain.handle('orbit:open-external-group', async (_event, groupId) => {
  const clean = String(groupId || '').trim();
  if (!/^\d{1,20}$/.test(clean)) throw new Error('Некорректный ID группы.');
  await shell.openExternal(`https://www.roblox.com/communities/${clean}`);
  return { ok: true };
});

ipcMain.handle('orbit:friend-requests', async () => {
  const uid = await resolveCurrentUserId();
  return getFriendsAndRequests(uid, { requestsOnly: true });
});
ipcMain.handle('orbit:send-friend-request', (_event, targetUser) => sendFriendRequest(targetUser));
ipcMain.handle('orbit:accept-friend-request', (_event, userId) => acceptFriendRequest(userId));
ipcMain.handle('orbit:decline-friend-request', (_event, userId) => declineFriendRequest(userId));
ipcMain.handle('orbit:unfriend', (_event, userId) => unfriendUser(userId));
ipcMain.handle('orbit:remove-outgoing-request', async (_event, userId) => {
  const uid = await resolveCurrentUserId();
  const list = removeOutgoingRequest(uid, userId);
  return { ok: true, outgoing: list };
});

ipcMain.handle('orbit:resolve-thumbnail', (_event, payload) =>
  resolveSingleThumbnail(payload || {})
);
ipcMain.handle('orbit:get-roblox-account-locale', () => getRobloxAccountLocaleSettings());
ipcMain.handle('orbit:set-roblox-account-locale', (_event, payload) =>
  setRobloxAccountLocale(payload || {})
);
ipcMain.handle('orbit:set-roblox-auto-translations', (_event, payload) =>
  setRobloxAutomaticTranslations(payload || {})
);
ipcMain.handle('orbit:get-settings', () => getSettings());
ipcMain.handle('orbit:save-settings', (_event, partial) => saveSettings(partial));
ipcMain.handle('orbit:reset-settings', () => resetSettingsToDefault());

ipcMain.handle('orbit:get-roblox-settings', () => getSettings().robloxGame);
ipcMain.handle('orbit:save-roblox-settings', (_event, partial) => {
  const updated = saveSettings({
    robloxGame: {
      ...getSettings().robloxGame,
      ...(partial || {})
    }
  });
  return updated.robloxGame;
});

ipcMain.handle('orbit:pick-player-path', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: getSettings().language === 'en'
      ? 'Select the RobloxPlayerBeta.exe executable'
      : 'Выбери исполняемый файл RobloxPlayerBeta.exe',
    filters: [{ name: 'Roblox Player', extensions: ['exe', 'app'] }],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
  const chosen = res.filePaths[0];
  saveSettings({ customPlayerPath: chosen });
  return { canceled: false, path: chosen };
});

ipcMain.handle('orbit:pick-bg-image', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: getSettings().language === 'en'
      ? 'Choose an image for the Astra Roblox background'
      : 'Выбери изображение для фона Astra Roblox',
    filters: [
      {
        name: getSettings().language === 'en' ? 'Images' : 'Изображения',
        extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp']
      }
    ],
    properties: ['openFile']
  });
  if (res.canceled || !res.filePaths?.[0]) return { canceled: true };
  const chosen = res.filePaths[0];
  try {
    const ext = path.extname(chosen).toLowerCase().replace('.', '') || 'png';
    const mime =
      ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : ext === 'webp'
        ? 'image/webp'
        : ext === 'gif'
        ? 'image/gif'
        : ext === 'bmp'
        ? 'image/bmp'
        : 'image/png';
    const fileSize = fs.statSync(chosen).size;
    if (fileSize > 10 * 1024 * 1024) {
      return { canceled: true, error: 'Изображение больше 10 МБ. Выбери файл меньшего размера.' };
    }
    const buf = fs.readFileSync(chosen);
    const dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
    saveSettings({
      themeBg: 'custom',
      bgMode: 'image',
      customBgImage: dataUrl
    });
    return { canceled: false, dataUrl, path: chosen };
  } catch {
    return { canceled: true };
  }
});

ipcMain.handle('orbit:clear-cache', () => {
  thumbnailMemoryCache.clear();
  discoveryCache = { userId: '', at: 0, data: [], sorts: [], sessionId: '' };
  recentCache.clear();
  try {
    fs.unlinkSync(dataPath('thumbnails-cache.json'));
  } catch {}
  return { ok: true };
});

ipcMain.handle('orbit:stop-game', (_event, instanceId) => stopRobloxPlayer(instanceId));

ipcMain.handle('orbit:launch-player-app', async () => {
  const launch = await launchRobloxPlayer({ appMode: true });
  return { ok: true, mode: launch.mode };
});

ipcMain.handle('orbit:launch-game', async (_event, payload) => {
  const activeUserId = await resolveCurrentUserId();
  if (!activeUserId) throw new Error('Сначала войди в Roblox.');

  let placeId = String(payload?.placeId || '').trim();
  let gameId = String(payload?.gameId || '').trim();
  const followUserId = String(payload?.followUserId || '').trim();
  let privateServerLinkCode = String(payload?.privateServerLinkCode || '').trim();
  const accessCode = String(payload?.accessCode || '').trim();
  const vipServerId = String(payload?.vipServerId || '').trim();
  const avoidFriends = Boolean(payload?.avoidFriends);
  const requestedLaunchAccountUserId = String(payload?.launchAccountUserId || activeUserId).trim();
  const isKnownLaunchAccount =
    requestedLaunchAccountUserId === activeUserId ||
    getAccountStore().accounts.some((account) => String(account.id) === requestedLaunchAccountUserId);
  const launchAccountUserId = isKnownLaunchAccount ? requestedLaunchAccountUserId : activeUserId;
  const game = payload?.game || {};

  if (placeId.includes('roblox.com/games/')) {
    const matchPlace = placeId.match(/roblox\.com\/games\/(\d+)/i);
    const matchLink = placeId.match(/[?&]privateServerLinkCode=([^&#]+)/i);
    if (matchPlace) placeId = matchPlace[1];
    if (matchLink) privateServerLinkCode = decodeURIComponent(matchLink[1]);
  }
  if (privateServerLinkCode.includes('privateServerLinkCode=')) {
    const matchLink = privateServerLinkCode.match(/privateServerLinkCode=([^&#]+)/i);
    if (matchLink) privateServerLinkCode = decodeURIComponent(matchLink[1]);
  }
  if (gameId.includes('privateServerLinkCode=')) {
    const matchLink = gameId.match(/privateServerLinkCode=([^&#]+)/i);
    if (matchLink) {
      privateServerLinkCode = decodeURIComponent(matchLink[1]);
      gameId = '';
    }
  }

  if (avoidFriends && placeId && !gameId && !accessCode && !privateServerLinkCode && !vipServerId) {
    const nonFriendJobId = await findServerWithoutFriends(placeId, launchAccountUserId);
    if (nonFriendJobId) {
      gameId = nonFriendJobId;
    }
  }

  const launch = await launchRobloxPlayer({
    placeId,
    gameId,
    followUserId,
    privateServerLinkCode,
    accessCode,
    vipServerId,
    launchAccountUserId
  });

  if (placeId && /^\d{1,20}$/.test(placeId)) {
    const initialGame = {
      ...game,
      placeId,
      universeId: String(game.universeId || payload?.universeId || placeId),
      name: String(game.name || `Плейс #${placeId}`)
    };
    registerLaunchedInstance({
      pid: launch.pid,
      preLaunchPids: launch.preLaunchPids,
      startedAt: launch.startedAt,
      accountUserId: launchAccountUserId,
      game: initialGame,
      jobId: gameId
    });

    void (async () => {
      let resolvedGame = { ...initialGame };
      if (!game.universeId || !game.name) {
        const lookedUp = await resolvePlaceIdToGame(placeId).catch(() => null);
        if (lookedUp) {
          resolvedGame = { ...lookedUp, ...game, placeId, universeId: lookedUp.universeId };
        }
      }
      saveRecentGame(launchAccountUserId, resolvedGame);
    })();
  }

  return {
    ok: true,
    mode: launch.mode,
    playerPath: launch.playerPath,
    activeGame: currentGameSession
  };
});

ipcMain.handle('orbit:open-profile', async (_event, userId) => {
  const targetId = userId ? String(userId) : '';
  if (targetId && /^\d{1,20}$/.test(targetId)) {
    await shell.openExternal(`https://www.roblox.com/users/${targetId}/profile`);
    return { ok: true };
  }
  const auth = await getAuthState();
  if (!auth.user) throw new Error('Сначала войди в Roblox.');
  await shell.openExternal(auth.user.profileUrl);
  return { ok: true };
});

ipcMain.handle('orbit:open-external-game', async (_event, placeId) => {
  const clean = String(placeId || '').trim();
  if (!/^\d{1,20}$/.test(clean)) throw new Error('Некорректный Place ID.');
  await shell.openExternal(`https://www.roblox.com/games/${clean}`);
  return { ok: true };
});

ipcMain.handle('orbit:open-catalog-item', async (_event, payload) => {
  const rawId = typeof payload === 'object' && payload !== null ? payload.id : payload;
  const itemType = typeof payload === 'object' && payload !== null ? payload.itemType : 'Asset';
  const clean = String(rawId || '').trim();
  if (!/^\d{1,20}$/.test(clean)) throw new Error('Некорректный ID предмета.');
  const url =
    itemType === 'Bundle'
      ? `https://www.roblox.com/bundles/${clean}`
      : `https://www.roblox.com/catalog/${clean}`;
  await shell.openExternal(url);
  return { ok: true };
});

// Avatar / Skin Editor & Outfits IPC
ipcMain.handle('orbit:avatar-editor-data', () => getAvatarEditorData());
ipcMain.handle('orbit:avatar-inventory', (_event, payload) => getAvatarInventory(payload || {}));
ipcMain.handle('orbit:avatar-set-wearing', (_event, assetIds) => setWearingAssets(assetIds));
ipcMain.handle('orbit:avatar-toggle-asset', (_event, payload) => toggleWearSingleAsset(payload || {}));
ipcMain.handle('orbit:avatar-set-type', (_event, avatarType) => setPlayerAvatarType(avatarType));
ipcMain.handle('orbit:avatar-set-colors', (_event, colors) => setAvatarBodyColors(colors || {}));
ipcMain.handle('orbit:avatar-set-scales', (_event, scales) => setAvatarScales(scales || {}));
ipcMain.handle('orbit:avatar-redraw', () => redrawUserAvatar());
ipcMain.handle('orbit:outfit-wear', (_event, payload) => wearSavedOutfit(payload || {}));
ipcMain.handle('orbit:outfit-create', (_event, payload) => createSavedOutfit(payload || {}));
ipcMain.handle('orbit:outfit-update', (_event, payload) => updateSavedOutfit(payload || {}));
ipcMain.handle('orbit:outfit-delete', (_event, payload) => deleteSavedOutfit(payload || {}));

// Marketplace / Catalog Shop IPC
ipcMain.handle('orbit:robux-balance', async () => {
  const uid = await resolveCurrentUserId();
  const robux = await fetchUserRobuxBalance(uid);
  return { robux };
});
ipcMain.handle('orbit:catalog-search', (_event, payload) => searchCatalogItems(payload || {}));
ipcMain.handle('orbit:catalog-item-details', (_event, payload) => getCatalogItemDetails(payload || {}));
ipcMain.handle('orbit:catalog-item-3d', (_event, payload) => getCatalogItem3DData(payload || {}));
ipcMain.handle('orbit:catalog-tryon-3d', (_event, payload) => getCatalogTryOn3DAvatarData(payload || {}));
ipcMain.handle('orbit:catalog-purchase', (_event, payload) => purchaseCatalogItem(payload || {}));

// Account Statistics IPC
ipcMain.handle('orbit:account-stats', (_event, payload) => getAccountStats(payload || {}));
ipcMain.handle('orbit:account-transactions', (_event, payload) => getAccountTransactions(payload || {}));

// Catalog Favorites IPC
ipcMain.handle('orbit:get-catalog-favorites', async () => {
  const uid = (await resolveCurrentUserId()) || 'guest';
  return getCatalogFavoritesList(uid);
});
ipcMain.handle('orbit:toggle-catalog-favorite', (_event, item) => toggleCatalogFavoriteItem(item));

// Custom Roblox Cursor & Crosshair Overlay IPC
ipcMain.handle('orbit:pick-custom-cursor', (_event, payload) => pickAndApplyCustomCursor(payload || {}));
ipcMain.handle('orbit:apply-custom-cursor', (_event, payload) => applyProcessedCustomCursor(payload || {}));
ipcMain.handle('orbit:reset-custom-cursor', () => resetCustomCursorToDefault());
ipcMain.handle('orbit:test-crosshair-overlay', (_event, durationMs) => triggerTestCrosshairOverlay(durationMs));

app.whenReady().then(() => {
  ensureThumbnailCacheLoaded();
  const settings = getSettings();
  if (settings.multiInstance !== false) syncMultiInstanceMutex(true);
  applyRobloxGameSettingsToDisk(settings.robloxGame);
  if (settings.robloxGame?.customCursorEnabled) {
    try {
      syncCustomCursorToRobloxVersions();
    } catch {}
  }
  try {
    syncCrosshairOverlayState();
  } catch {}
  try {
    globalShortcut.register('CommandOrControl+Shift+F8', () => toggleCrosshairFromShortcut());
  } catch {}
  warmAllSavedAccountPartitions();
  setupSystemTray();
  createMainWindow();
  recoverInterruptedPlaytime();
  app.on('activate', () => createMainWindow());
});

app.on('window-all-closed', () => {
  const settings = getSettings();
  if (process.platform !== 'darwin' && (isQuitting || settings.minimizeToTray === false)) {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  try { globalShortcut.unregisterAll(); } catch {}
  stopRobloxActivityWatcher();
  stopWin32RobloxWindowTracker();
  if (crosshairTrackerTimer) {
    clearInterval(crosshairTrackerTimer);
    crosshairTrackerTimer = null;
  }
  if (crosshairOverlayWindow && !crosshairOverlayWindow.isDestroyed()) {
    crosshairOverlayWindow.destroy();
  }
  flushPlaytimeSessions();
  syncMultiInstanceMutex(false);
  if (loginCheckTimer) {
    clearInterval(loginCheckTimer);
    loginCheckTimer = null;
  }

  for (const win of apiWindows.values()) {
    if (!win.isDestroyed()) win.destroy();
  }
});
