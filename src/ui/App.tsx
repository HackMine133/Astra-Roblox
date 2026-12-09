import {
  getClientLocale,
  observeClientLanguage,
  setActiveClientLanguage,
  type ClientLanguage
} from './i18n';
import {
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type MouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type SVGProps
} from 'react';

type HomeData = OrbitHomeData;
type Page = 'home' | 'games' | 'avatar' | 'catalog' | 'friends' | 'groups' | 'stats' | 'settings';
type HomeSubView = 'main' | 'recent' | 'favorites';
type SettingsTab = 'general' | 'roblox' | 'appearance' | 'home-layout' | 'system';
type FriendsTabSection = 'all' | 'outgoing' | 'incoming' | 'search';
type FriendStatusFilter = 'all' | 'playing' | 'online' | 'offline';
type ServerSortMode = 'desc' | 'asc' | 'ping' | 'free';
type CatalogSortMode = 'popular' | 'playing' | 'rating' | 'visits';

type IconName =
  | 'home'
  | 'gamepad'
  | 'search'
  | 'refresh'
  | 'chevron-down'
  | 'chevron-up'
  | 'chevron-left'
  | 'chevron-right'
  | 'arrow-up'
  | 'external'
  | 'play'
  | 'lock'
  | 'logout'
  | 'users'
  | 'user-plus'
  | 'user-minus'
  | 'user-check'
  | 'star'
  | 'clock'
  | 'compass'
  | 'arrow-right'
  | 'x'
  | 'check'
  | 'alert'
  | 'monitor'
  | 'sparkles'
  | 'user'
  | 'sliders'
  | 'layers'
  | 'plus'
  | 'zap'
  | 'power'
  | 'folder'
  | 'thumbs-up'
  | 'thumbs-down'
  | 'shield'
  | 'cube'
  | 'image'
  | 'eye'
  | 'eye-off'
  | 'copy'
  | 'star-filled'
  | 'trash'
  | 'edit'
  | 'link'
  | 'shirt'
  | 'shopping-bag'
  | 'bar-chart'
  | 'palette'
  | 'cursor'
  | 'key';

const GENRE_OPTIONS: { id: string; label: string; query: string }[] = [
  { id: 'survival', label: 'Выживание', query: 'survival' },
  { id: 'rp', label: 'Ролевые (RP)', query: 'roleplay town' },
  { id: 'simulator', label: 'Симуляторы', query: 'simulator' },
  { id: 'tycoon', label: 'Тайкуны', query: 'tycoon' },
  { id: 'horror', label: 'Хоррор', query: 'horror scary' },
  { id: 'fighting', label: 'Файтинги / Экшен', query: 'fighting battlegrounds' },
  { id: 'obby', label: 'Обби и Паркур', query: 'obby parkour' },
  { id: 'racing', label: 'Гонки и Авто', query: 'racing driving cars' },
  { id: 'shooter', label: 'Шутеры (FPS)', query: 'shooter fps' },
  { id: 'anime', label: 'Аниме', query: 'anime' },
  { id: 'adventure', label: 'Приключения', query: 'adventure rpg' },
  { id: 'sandbox', label: 'Песочница', query: 'sandbox build' }
];

const HOME_SECTION_META: Record<
  OrbitHomeSectionId,
  { title: string; description: string; icon: IconName }
> = {
  welcome: {
    title: 'Приветствие и сводка',
    description: 'Аватар профиля, быстрые индикаторы друзей в сети, в игре и входящих запросов',
    icon: 'user'
  },
  friends: {
    title: 'Друзья онлайн и в игре',
    description: 'Горизонтальная лента друзей со статусами и быстрым переходом к 3D-профилю',
    icon: 'users'
  },
  recent: {
    title: 'Недавние плейсы',
    description: 'Игры, которые вы запускали недавно — быстрый возврат в один клик',
    icon: 'clock'
  },
  favorites: {
    title: 'Избранное',
    description: 'Ваши сохранённые любимые плейсы Roblox',
    icon: 'star'
  },
  recommendations: {
    title: 'Рекомендации',
    description: 'Бесконечная подборка популярных и трендовых плейсов Roblox',
    icon: 'compass'
  }
};

const DEFAULT_HOME_SECTIONS: OrbitHomeSectionItem[] = [
  { id: 'welcome', enabled: true },
  { id: 'friends', enabled: true },
  { id: 'recent', enabled: true },
  { id: 'favorites', enabled: true },
  { id: 'recommendations', enabled: true }
];

const DEFAULT_ROBLOX_SETTINGS: OrbitRobloxGameSettings = {
  fullscreen: false,
  renderingApi: 'auto',
  graphicsQualityLevel: 0,
  framerateCap: 144,
  masterVolume: 80,
  mouseSensitivity: 1.0,
  cameraMode: 0,
  movementMode: 0,
  shiftLockEnabled: true,
  cameraYInverted: false,
  reducedMotion: false,
  preferredTransparency: 0,
  preferredTextSize: 1,
  vignetteEnabled: true,
  uiNavigationKeyBindEnabled: true,
  chatVisible: true,
  playerNamesEnabled: true,
  hapticStrength: 100,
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
  customCursorOutlineColor: '#FFFFFF',
  customCursorReplaceShiftLock: false,
  customCursorHotspotMode: 'top-left',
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

const BG_PRESETS: {
  id: OrbitSettings['themeBg'];
  label: string;
  bg: string;
  sidebar: string;
  surface: string;
  surface2: string;
  isLight?: boolean;
}[] = [
  {
    id: 'obsidian',
    label: 'Графит',
    bg: '#141415',
    sidebar: '#0f0f10',
    surface: '#19191b',
    surface2: '#232325'
  },
  {
    id: 'oled',
    label: 'Чистый OLED',
    bg: '#000000',
    sidebar: '#050505',
    surface: '#0a0a0a',
    surface2: '#111111'
  },
  {
    id: 'graphite',
    label: 'Мягкий графит',
    bg: '#111318',
    sidebar: '#151820',
    surface: '#181c24',
    surface2: '#1f2430'
  },
  {
    id: 'midnight',
    label: 'Полночь',
    bg: '#080d1a',
    sidebar: '#0b1122',
    surface: '#10182e',
    surface2: '#16203c'
  },
  {
    id: 'cosmos',
    label: 'Космос',
    bg: '#0d0917',
    sidebar: '#120c20',
    surface: '#18112a',
    surface2: '#211838'
  },
  {
    id: 'forest',
    label: 'Изумрудный лес',
    bg: '#07120d',
    sidebar: '#0a1811',
    surface: '#0f2118',
    surface2: '#152c20'
  },
  {
    id: 'crimson-dark',
    label: 'Тёмный рубин',
    bg: '#140809',
    sidebar: '#1b0b0d',
    surface: '#241013',
    surface2: '#2e1519'
  },
  {
    id: 'cyberpunk',
    label: 'Киберпанк',
    bg: '#090b16',
    sidebar: '#0e1022',
    surface: '#141730',
    surface2: '#1b1f40'
  },
  {
    id: 'pearl',
    label: 'Светлый жемчуг',
    bg: '#f2f4f8',
    sidebar: '#ffffff',
    surface: '#ffffff',
    surface2: '#e9edf4',
    isLight: true
  },
  {
    id: 'ivory',
    label: 'Тёплый крем',
    bg: '#f6f3ec',
    sidebar: '#fdfbf7',
    surface: '#ffffff',
    surface2: '#ece7dc',
    isLight: true
  }
];

const GRADIENT_PRESETS: { label: string; c1: string; c2: string; angle: number }[] = [
  { label: 'Ночной неон', c1: '#090d1a', c2: '#1d1033', angle: 135 },
  { label: 'Северное сияние', c1: '#071418', c2: '#0f2922', angle: 145 },
  { label: 'Багровый закат', c1: '#18090d', c2: '#0b0d18', angle: 130 },
  { label: 'Глубокий океан', c1: '#060c18', c2: '#0d2238', angle: 160 },
  { label: 'Светлый рассвет', c1: '#eef2ff', c2: '#fce7f3', angle: 135 },
  { label: 'Кибер-фиолет', c1: '#120824', c2: '#071829', angle: 140 }
];

const EMPTY_HOME: HomeData = {
  isAuthenticated: false,
  user: null,
  accounts: [],
  friends: [],
  outgoingRequests: [],
  incomingRequests: [],
  favorites: [],
  recent: [],
  recommendations: [],
  totalPlayedSeconds: 0,
  activeGame: null
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = String(hex || '')
    .trim()
    .replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16)
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return [14, 14, 14];
}

function getHexLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function adjustHexBrightness(hex: string, delta: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v + delta)));
  const toHex = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(2)})`;
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) =>
    lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

/**
 * Vector SVG Robux Icon replacing all "R$" text across the client (Requirement #4).
 */
function RobuxIcon({ size = 13, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`robux-svg-icon ${className}`}
    >
      <path
        d="M12 2.2 20.6 7.1v9.8L12 21.8 3.4 16.9V7.1L12 2.2Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M12 5.4 17.7 8.7v6.6L12 18.6 6.3 15.3V8.7L12 5.4Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.65"
        strokeLinejoin="round"
      />
      <rect
        x="9.3"
        y="9.3"
        width="5.4"
        height="5.4"
        rx="1.1"
        fill="currentColor"
      />
    </svg>
  );
}

/**
 * Sleek Roblox-style Verified Seal Badge for verified players & groups (Requirement #2).
 */
function VerifiedBadge({
  size = 15,
  title = 'Подтверждено Roblox',
  className = ''
}: {
  size?: number;
  title?: string;
  className?: string;
}) {
  return (
    <span
      className={`verified-badge ${className}`.trim()}
      title={title}
      aria-label={title}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
        <path
          d="M12 1.6 14.7 3.7 18.1 3.2 19.4 6.4 22.5 7.9 21.8 11.3 23.6 14.2 21.2 16.7 21.3 20.1 17.9 20.9 16.1 23.8 12.8 22.7 9.8 24.2 7.6 21.5 4.2 21.3 3.7 17.9 1 15.8 2.3 12.6 1.2 9.4 4.1 7.6 4.9 4.2 8.3 4.3 10.6 1.8 12 1.6Z"
          fill="currentColor"
        />
        <path
          d="m8.2 12.3 2.5 2.5 5.3-5.4"
          stroke="#06101f"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function Icon({
  name,
  size = 16,
  strokeWidth = 1.5,
  ...props
}: SVGProps<SVGSVGElement> & { name: IconName; size?: number; strokeWidth?: number }) {
  const common = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const
  };
  const paths: Record<IconName, ReactNode> = {
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M9 21v-6h6v6" />
      </>
    ),
    gamepad: (
      <>
        <path d="M6.5 9.5h11a4.5 4.5 0 0 1 4.3 5.8l-.8 2.5a2.5 2.5 0 0 1-4.1 1.1L14.5 16.5h-5l-2.4 2.4A2.5 2.5 0 0 1 3 17.8l-.8-2.5a4.5 4.5 0 0 1 4.3-5.8Z" />
        <path d="M8 12v4M6 14h4M16.5 13h.01M18.5 15h.01" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m16.2 16.2 4.3 4.3" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M4.9 9A7.5 7.5 0 0 1 18.6 6L20 12M4 17v-5h5" />
        <path d="M19.1 15A7.5 7.5 0 0 1 5.4 18L4 12" />
      </>
    ),
    'chevron-down': <path d="m6 9 6 6 6-6" />,
    'chevron-up': <path d="m18 15-6-6-6 6" />,
    'chevron-left': <path d="m15 18-6-6 6-6" />,
    'chevron-right': <path d="m9 18 6-6-6-6" />,
    'arrow-up': (
      <>
        <path d="M12 19V5" />
        <path d="m5 12 7-7 7 7" />
      </>
    ),
    external: (
      <>
        <path d="M14 4h6v6M20 4l-9 9" />
        <path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" />
      </>
    ),
    play: <path d="m8 5 11 7-11 7V5Z" fill="currentColor" stroke="none" />,
    lock: (
      <>
        <rect x="4" y="10" width="16" height="10" rx="2" />
        <path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v2" />
      </>
    ),
    logout: (
      <>
        <path d="M10 17l5-5-5-5M15 12H4" />
        <path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" />
      </>
    ),
    users: (
      <>
        <path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20" />
        <circle cx="9.5" cy="7.5" r="3.5" />
        <path d="M21 20v-1.5a3.5 3.5 0 0 0-2.5-3.35M15.5 4.2a3.5 3.5 0 0 1 0 6.6" />
      </>
    ),
    'user-plus': (
      <>
        <path d="M15 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20" />
        <circle cx="8.5" cy="7.5" r="3.5" />
        <path d="M19 8v6M22 11h-6" />
      </>
    ),
    'user-minus': (
      <>
        <path d="M15 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20" />
        <circle cx="8.5" cy="7.5" r="3.5" />
        <path d="M22 11h-6" />
      </>
    ),
    'user-check': (
      <>
        <path d="M15 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20" />
        <circle cx="8.5" cy="7.5" r="3.5" />
        <path d="m16 11.5 2 2 4-4" />
      </>
    ),
    star: (
      <path d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3.5Z" />
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7.5V12l3 2" />
      </>
    ),
    compass: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="m15.5 8.5-2.2 4.8-4.8 2.2 2.2-4.8 4.8-2.2Z" />
      </>
    ),
    'arrow-right': (
      <>
        <path d="M4 12h15M13 6l6 6-6 6" />
      </>
    ),
    x: (
      <>
        <path d="m6 6 12 12M18 6 6 18" />
      </>
    ),
    check: <path d="m5 12.5 4.2 4.2L19 7" />,
    alert: (
      <>
        <path d="M10.3 4.5 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9.5v4M12 17h.01" />
      </>
    ),
    monitor: (
      <>
        <rect x="2.5" y="3.5" width="19" height="13" rx="2" />
        <path d="M8 20.5h8M12 16.5v4" />
      </>
    ),
    sparkles: (
      <>
        <path d="m12 3.5 1.6 4.9 4.9 1.6-4.9 1.6L12 16.5l-1.6-4.9L5.5 10l4.9-1.6L12 3.5Z" />
        <path d="m18.5 15 .7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.8" />
        <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h9M17 18h3" />
        <circle cx="15" cy="6" r="2" />
        <circle cx="9" cy="12" r="2" />
        <circle cx="15" cy="18" r="2" />
      </>
    ),
    layers: (
      <>
        <path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8 12 3.5Z" />
        <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    zap: <path d="M13 2.5 3.5 14h8.5l-1 7.5L20.5 10H12l1-7.5Z" />,
    power: (
      <>
        <path d="M12 3v9" />
        <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
      </>
    ),
    folder: (
      <path d="M21.5 18.5a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2h4.5l2 2.5h8.5a2 2 0 0 1 2 2v10.5Z" />
    ),
    'thumbs-up': (
      <path d="M7 10v11M15 5.88 14 10h5.5a2 2 0 0 1 1.9 2.5l-2.2 7.5a2 2 0 0 1-1.9 1.5H4.5a2 2 0 0 1-2-2v-7.5a2 2 0 0 1 2-2h2.7a2 2 0 0 0 1.8-1.1L12 2.5a3 3 0 0 1 3 3.38Z" />
    ),
    'thumbs-down': (
      <path d="M17 14V3M9 18.12 10 14H4.5a2 2 0 0 1-1.9-2.5l2.2-7.5A2 2 0 0 1 6.7 2.5h12.8a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2h-2.7a2 2 0 0 0-1.8 1.1L12 21.5a3 3 0 0 1-3-3.38Z" />
    ),
    shield: <path d="M12 21.5s7.5-3.8 7.5-9.5V5.5L12 2.5 4.5 5.5V12c0 5.7 7.5 9.5 7.5 9.5Z" />,
    cube: (
      <>
        <path d="m20.5 15.8-8.5 4.7-8.5-4.7V8.2L12 3.5l8.5 4.7v7.6Z" />
        <path d="M3.8 7.5 12 12l8.2-4.5M12 20.5V12" />
      </>
    ),
    image: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2.5" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    'eye-off': (
      <>
        <path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a13.2 13.2 0 0 1-1.7 2.7M6.6 6.6C4 8.3 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M2 2l20 20" />
      </>
    ),
    copy: (
      <>
        <rect x="9" y="9" width="11" height="11" rx="2" />
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
      </>
    ),
    'star-filled': (
      <path
        d="m12 3.5 2.7 5.5 6 .9-4.3 4.2 1 6-5.4-2.8-5.4 2.8 1-6-4.3-4.2 6-.9L12 3.5Z"
        fill="currentColor"
        stroke="currentColor"
      />
    ),
    trash: (
      <>
        <path d="M3 6h18" />
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
        <path d="M10 11v6M14 11v6" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5Z" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
      </>
    ),
    shirt: (
      <>
        <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23Z" />
      </>
    ),
    'shopping-bag': (
      <>
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </>
    ),
    'bar-chart': (
      <>
        <path d="M12 20V10" />
        <path d="M18 20V4" />
        <path d="M6 20v-6" />
      </>
    ),
    palette: (
      <>
        <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
        <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
        <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
        <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.43-.18-.83-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h1.99c3.05 0 5.55-2.5 5.55-5.55C21.96 6.01 17.46 2 12 2Z" />
      </>
    ),
    cursor: (
      <>
        <path d="m4 4 7.07 17 2.51-7.39L21 11.07 4 4Z" />
        <path d="m13.5 13.5 6 6" />
      </>
    ),
    key: (
      <>
        <circle cx="7.5" cy="15.5" r="5.5" />
        <path d="m21 2-9.6 9.6" />
        <path d="m15.5 7.5 3 3L22 7l-3-3" />
      </>
    )
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...common} {...props}>
      {paths[name]}
    </svg>
  );
}

function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand-mark${small ? ' brand-mark-small' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <path
          d="M20 3.5 35 12v16L20 36.5 5 28V12L20 3.5Z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
        />
        <path d="m12 25 8-13 8 13h-5l-3-5-3 5h-5Z" fill="currentColor" />
      </svg>
    </div>
  );
}

function SmartImage({
  src,
  alt = '',
  className = '',
  fallbackText = '',
  entityType,
  entityId
}: {
  src?: string | null;
  alt?: string;
  className?: string;
  fallbackText?: string;
  entityType?: 'avatar' | 'avatar-body' | 'icon' | 'banner' | 'badge' | 'group' | 'asset' | 'bundle' | 'outfit';
  entityId?: string;
}) {
  const [currentSrc, setCurrentSrc] = useState<string>(src ? String(src).trim() : '');
  const [loadedSrc, setLoadedSrc] = useState<string>('');
  const imageRef = useRef<HTMLImageElement | null>(null);
  const [resolving, setResolving] = useState(!src);
  const [failed, setFailed] = useState(false);
  const retryCountRef = useRef(0);
  const ipcTriedRef = useRef(false);

  useEffect(() => {
    const clean = src ? String(src).trim() : '';
    retryCountRef.current = 0;
    ipcTriedRef.current = false;
    if (clean) {
      setCurrentSrc(clean);
      setFailed(false);
      setResolving(false);
    } else if (entityType && entityId && window.orbit?.resolveThumbnail) {
      ipcTriedRef.current = true;
      setCurrentSrc('');
      setFailed(false);
      setResolving(true);
      window.orbit
        .resolveThumbnail({ type: entityType, id: entityId, force: false })
        .then((res) => {
          if (res?.url) {
            setCurrentSrc(res.url);
          } else {
            setFailed(true);
          }
        })
        .catch(() => setFailed(true))
        .finally(() => setResolving(false));
    } else {
      setCurrentSrc('');
      setFailed(true);
      setResolving(false);
    }
  }, [src, entityType, entityId]);

  // A cached image may finish loading before the initial source effect runs.
  // Read the DOM image state as well as listening for onLoad so it cannot remain
  // in the animated is-loading state after the browser has already loaded it.
  useEffect(() => {
    const image = imageRef.current;
    if (!failed && image?.complete && image.naturalWidth > 0) {
      setLoadedSrc(currentSrc);
    }
  }, [currentSrc, failed]);

  const handleError = useCallback(() => {
    if (retryCountRef.current < 2 && currentSrc && !currentSrc.startsWith('data:')) {
      retryCountRef.current += 1;
      const delay = 550 * retryCountRef.current;
      window.setTimeout(() => {
        try {
          const u = new URL(currentSrc);
          u.searchParams.set('_retry', String(retryCountRef.current));
          setCurrentSrc(u.toString());
        } catch {
          setCurrentSrc(currentSrc);
        }
      }, delay);
      return;
    }

    if (!ipcTriedRef.current && entityType && entityId && window.orbit?.resolveThumbnail) {
      ipcTriedRef.current = true;
      window.orbit
        .resolveThumbnail({ type: entityType, id: entityId, force: true, asDataUrl: true })
        .then((res) => {
          if (res?.url) {
            setCurrentSrc(res.url);
            setFailed(false);
          } else {
            setFailed(true);
          }
        })
        .catch(() => setFailed(true));
      return;
    }

    setFailed(true);
  }, [currentSrc, entityType, entityId]);

  if (!currentSrc && resolving) {
    return (
      <div className={`smart-image-fallback smart-image-resolving ${className}`} role="status" aria-label="Загрузка изображения">
        <span className="smart-image-spinner" />
      </div>
    );
  }

  if (!currentSrc || failed) {
    const letter = (fallbackText || 'A').trim().slice(0, 1).toUpperCase();
    return (
      <div className={`smart-image-fallback ${className}`} aria-hidden="true">
        <span>{letter}</span>
      </div>
    );
  }

  return (
    <img
      ref={imageRef}
      src={currentSrc}
      alt={alt}
      className={`${className}${loadedSrc === currentSrc ? ' is-loaded' : ' is-loading'}`}
      loading="lazy"
      decoding="async"
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth > 0) setLoadedSrc(currentSrc);
      }}
      onError={handleError}
    />
  );
}

function InlineLoadingIndicator({ label = 'Загрузка…' }: { label?: string }) {
  return (
    <div className="inline-loading-indicator" role="status" aria-live="polite">
      <span className="inline-loading-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

// ============================================================================
// WebGL 3D Avatar Viewer: Clean Static Pose + Fixed Head/Body Textures
// ============================================================================
function Avatar3DViewer({
  userId,
  fallbackUrl,
  refreshKey = 0,
  bodyColors
}: {
  userId: string;
  fallbackUrl: string;
  refreshKey?: number;
  bodyColors?: OrbitBodyColors;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const yawRef = useRef(0.28);
  const pitchRef = useRef(0.08);
  const zoomRef = useRef(1.0);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  // Prevent right column / modal / page scrolling when zooming 3D camera with mouse wheel
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      zoomRef.current = Math.max(0.55, Math.min(2.15, zoomRef.current - e.deltaY * 0.0012));
    };
    stageEl.addEventListener('wheel', handleWheelNative, { passive: false });
    return () => {
      stageEl.removeEventListener('wheel', handleWheelNative);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let animId = 0;
    let releaseGl = () => {};
    setLoading(true);
    setError('');
    yawRef.current = 0.28;
    pitchRef.current = 0.08;
    zoomRef.current = 1.0;

    window.orbit
      .getUser3DAvatar(userId)
      .then(async (data) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext('webgl', {
          antialias: true,
          alpha: true,
          depth: true,
          premultipliedAlpha: false
        });
        if (!gl) {
          throw new Error('WebGL недоступен.');
        }

        const groups = parseObjAndMtlForWebGL(data.objText, data.mtlText);
        if (!groups.length) {
          throw new Error('Пустая геометрия 3D-модели.');
        }

        const loadedTextures: Record<string, { source: TexImageSource; allZeroAlpha: boolean }> = {};
        const textureAliases = new Map<string, string[]>();
        for (const [hash, url] of Object.entries(data.texturesMap || {})) {
          if (!url) continue;
          const aliases = textureAliases.get(url) || [];
          aliases.push(hash);
          const baseKey = String(hash).split('/').pop() || '';
          if (baseKey && !aliases.includes(baseKey)) aliases.push(baseKey);
          textureAliases.set(url, aliases);
        }
        if (textureAliases.size === 0 && data.textureDataUrl) {
          textureAliases.set(data.textureDataUrl, ['default']);
        }
        const uniqueTextureEntries = [...textureAliases.entries()];

        for (let offset = 0; offset < uniqueTextureEntries.length; offset += 8) {
          await Promise.all(uniqueTextureEntries.slice(offset, offset + 8).map(async ([url, aliases]) => {
            const img = await new Promise<HTMLImageElement | null>((resolve) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => resolve(null);
              el.src = url;
            });
            if (!img) return;

            const offscreen = document.createElement('canvas');
            offscreen.width = img.width;
            offscreen.height = img.height;
            const octx = offscreen.getContext('2d', { willReadFrequently: true });
            if (!octx) return;
            octx.drawImage(img, 0, 0);
            const imgData = octx.getImageData(0, 0, offscreen.width, offscreen.height);
            const px = imgData.data;
            let nonZeroAlphaCount = 0;
            const totalPixels = Math.max(1, px.length / 4);
            for (let i = 3; i < px.length; i += 4) {
              if (px[i] > 20) nonZeroAlphaCount += 1;
            }
            const allZeroAlpha = nonZeroAlphaCount / totalPixels < 0.01;
            let source: TexImageSource = img;
            if (allZeroAlpha) {
              for (let i = 3; i < px.length; i += 4) px[i] = 255;
              octx.putImageData(imgData, 0, 0);
              source = offscreen;
            }
            const textureEntry = { source, allZeroAlpha };
            for (const alias of aliases) loadedTextures[alias] = textureEntry;
          }));
        }
        if (cancelled) return;

        const vsSource = `
          attribute vec3 aPos;
          attribute vec3 aNorm;
          attribute vec2 aUV;
          uniform mat4 uProj;
          uniform mat4 uView;
          varying vec2 vUV;
          varying float vLight;

          void main() {
            vec4 viewPos = uView * vec4(aPos, 1.0);
            gl_Position = uProj * viewPos;
            vUV = aUV;
            vec3 worldNorm = normalize(mat3(uView) * aNorm);
            vec3 lightDir1 = normalize(vec3(0.42, 0.68, 0.85));
            vec3 lightDir2 = normalize(vec3(-0.55, -0.22, 0.55));
            float diff1 = max(0.0, dot(worldNorm, lightDir1));
            float diff2 = max(0.0, dot(worldNorm, lightDir2)) * 0.32;
            vLight = clamp(0.46 + diff1 * 0.54 + diff2, 0.38, 1.06);
          }
        `;

        const fsSource = `
          precision mediump float;
          varying vec2 vUV;
          varying float vLight;
          uniform sampler2D uSampler;
          uniform vec3 uKd;
          uniform float uHasTex;

          void main() {
            vec3 baseColor = uKd;
            if (uHasTex > 0.5) {
              vec4 texColor = texture2D(uSampler, vec2(vUV.x, 1.0 - vUV.y));
              baseColor = mix(uKd, texColor.rgb, texColor.a);
            }
            gl_FragColor = vec4(baseColor * vLight, 1.0);
          }
        `;

        const prog = createWebGLProgram(gl, vsSource, fsSource);
        if (!prog) throw new Error('Ошибка компиляции шейдера WebGL.');
        gl.useProgram(prog);

        const aPosLoc = gl.getAttribLocation(prog, 'aPos');
        const aNormLoc = gl.getAttribLocation(prog, 'aNorm');
        const aUVLoc = gl.getAttribLocation(prog, 'aUV');
        const uProjLoc = gl.getUniformLocation(prog, 'uProj');
        const uViewLoc = gl.getUniformLocation(prog, 'uView');
        const uKdLoc = gl.getUniformLocation(prog, 'uKd');
        const uHasTexLoc = gl.getUniformLocation(prog, 'uHasTex');

        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const glTextures: Record<string, WebGLTexture> = {};
        for (const [hash, texEntry] of Object.entries(loadedTextures)) {
          const tex = gl.createTexture();
          if (!tex) continue;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texEntry.source);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          glTextures[hash] = tex;
        }

        const fallbackSkinKd: [number, number, number] | null = bodyColors?.headHex
          ? (() => {
              const [r, g, b] = hexToRgb(bodyColors.headHex);
              return [r / 255, g / 255, b / 255];
            })()
          : null;

        const gpuBatches = groups.map((g) => {
          const buf = gl.createBuffer();
          if (!buf) {
            return {
              buf: null, vertexCount: 0, kd: g.kd, tex: null,
              partKind: g.partKind, pivot: g.pivot
            };
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, g.interleaved, gl.STATIC_DRAW);
          const matchedTex = g.mapKd && glTextures[g.mapKd] ? glTextures[g.mapKd] : null;
          return {
            buf,
            vertexCount: g.vertexCount,
            kd: !matchedTex && fallbackSkinKd ? fallbackSkinKd : g.kd,
            tex: matchedTex
          };
        });
        releaseGl = () => {
          for (const texture of Object.values(glTextures)) gl.deleteTexture(texture);
          for (const batch of gpuBatches) if (batch.buf) gl.deleteBuffer(batch.buf);
          gl.deleteProgram(prog);
        };

        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.disable(gl.BLEND);
        setLoading(false);

        let lastDrawnYaw = NaN;
        let lastDrawnPitch = NaN;
        let lastDrawnZoom = NaN;
        let lastRenderAt = 0;
        const render = () => {
          if (cancelled) return;
          const now = performance.now();
          if (now - lastRenderAt < 33) {
            animId = window.requestAnimationFrame(render);
            return;
          }
          lastRenderAt = now;
          const isEco = document.body.classList.contains('astra-eco-idle');
          const unchanged =
            Math.abs(yawRef.current - lastDrawnYaw) < 0.0001 &&
            Math.abs(pitchRef.current - lastDrawnPitch) < 0.0001 &&
            Math.abs(zoomRef.current - lastDrawnZoom) < 0.0001;
          if (unchanged && !draggingRef.current && isEco) {
            animId = window.setTimeout(() => {
              if (!cancelled) animId = window.requestAnimationFrame(render);
            }, 250) as unknown as number;
            return;
          }
          lastDrawnYaw = yawRef.current;
          lastDrawnPitch = pitchRef.current;
          lastDrawnZoom = zoomRef.current;

          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

          const proj = makePerspectiveMatrix(
            (38 * Math.PI) / 180,
            canvas.width / canvas.height,
            0.1,
            25.0
          );
          const view = makeOrbitViewMatrix(yawRef.current, pitchRef.current, 3.05 / zoomRef.current);

          gl.uniformMatrix4fv(uProjLoc, false, proj);
          gl.uniformMatrix4fv(uViewLoc, false, view);

          const stride = 8 * 4;
          for (const batch of gpuBatches) {
            if (!batch.buf || batch.vertexCount === 0) continue;
            gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf);
            gl.enableVertexAttribArray(aPosLoc);
            gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, stride, 0);
            gl.enableVertexAttribArray(aNormLoc);
            gl.vertexAttribPointer(aNormLoc, 3, gl.FLOAT, false, stride, 3 * 4);
            gl.enableVertexAttribArray(aUVLoc);
            gl.vertexAttribPointer(aUVLoc, 2, gl.FLOAT, false, stride, 6 * 4);

            gl.uniform3fv(uKdLoc, batch.kd);
            if (batch.tex) {
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, batch.tex);
              gl.uniform1f(uHasTexLoc, 1.0);
            } else {
              gl.uniform1f(uHasTexLoc, 0.0);
            }
            gl.drawArrays(gl.TRIANGLES, 0, batch.vertexCount);
          }

          animId = window.requestAnimationFrame(render);
        };
        animId = window.requestAnimationFrame(render);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoading(false);
          setError(err instanceof Error ? err.message : '3D-модель недоступна');
        }
      });

    return () => {
      cancelled = true;
      if (animId) {
        window.cancelAnimationFrame(animId);
        window.clearTimeout(animId);
      }
      releaseGl();
    };
  }, [userId, refreshKey]);

  return (
    <div className="avatar-3d-stage" ref={stageRef}>
      {loading && (
        <div className="avatar-3d-status" role="status" aria-label="Загрузка 3D-модели">
          <div className="boot-spinner" />
        </div>
      )}
      {error && !loading && (
        <div className="avatar-3d-fallback">
          <SmartImage
            src={fallbackUrl}
            entityType="avatar-body"
            entityId={userId}
            fallbackText="R"
            className="profile-skin-2d-img"
          />
          <small>{error}</small>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={680}
        height={760}
        className={`avatar-3d-canvas${loading || error ? ' hidden' : ''}`}
        onMouseDown={(e) => {
          draggingRef.current = true;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
        }}
        onMouseMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastMouseRef.current.x;
          const dy = e.clientY - lastMouseRef.current.y;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
          yawRef.current += dx * 0.011;
          pitchRef.current = Math.max(-0.75, Math.min(0.75, pitchRef.current + dy * 0.009));
        }}
        onMouseUp={() => {
          draggingRef.current = false;
        }}
        onMouseLeave={() => {
          draggingRef.current = false;
        }}
        onWheel={(e) => {
          e.stopPropagation();
          zoomRef.current = Math.max(0.65, Math.min(1.85, zoomRef.current - e.deltaY * 0.001));
        }}
      />
      {!loading && !error && (
        <div className="avatar-3d-hint">
          <span>ЛКМ — вращение · Колёсико — масштаб</span>
          <button
            type="button"
            className="avatar-reset-view-btn"
            onClick={() => {
              yawRef.current = 0.28;
              pitchRef.current = 0.08;
              zoomRef.current = 1.0;
            }}
            title="Сбросить ракурс"
          >
            Сброс
          </button>
        </div>
      )}
    </div>
  );
}

function createWebGLProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string) {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  return prog;
}

function makePerspectiveMatrix(fovRad: number, aspect: number, near: number, far: number) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect,
    0,
    0,
    0,
    0,
    f,
    0,
    0,
    0,
    0,
    (far + near) * nf,
    -1,
    0,
    0,
    2 * far * near * nf,
    0
  ]);
}

function makeOrbitViewMatrix(yaw: number, pitch: number, dist: number) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  return new Float32Array([
    cy,
    sp * sy,
    -cp * sy,
    0,
    0,
    cp,
    sp,
    0,
    sy,
    -sp * cy,
    cp * cy,
    0,
    0,
    0.09,
    -dist,
    1
  ]);
}

function parseObjAndMtlForWebGL(objText: string, mtlText: string) {
  const materials: Record<
    string,
    { kd: [number, number, number]; mapKd: string; opacity: number }
  > = {};
  let currentMtl = 'default';
  materials[currentMtl] = { kd: [0.85, 0.85, 0.85], mapKd: '', opacity: 1.0 };

  if (mtlText) {
    for (const rawLine of mtlText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith('newmtl ')) {
        currentMtl = line.slice(7).trim();
        if (!materials[currentMtl]) {
          materials[currentMtl] = { kd: [0.85, 0.85, 0.85], mapKd: '', opacity: 1.0 };
        }
      } else if (line.startsWith('Kd ')) {
        const p = line.split(/\s+/);
        const r = parseFloat(p[1]);
        const g = parseFloat(p[2]);
        const b = parseFloat(p[3]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          materials[currentMtl].kd = [r, g, b];
        }
      } else if (/^d\s+/i.test(line)) {
        const p = line.split(/\s+/);
        const dVal = parseFloat(p[1]);
        if (Number.isFinite(dVal)) {
          materials[currentMtl].opacity = dVal;
        }
      } else if (/^Tr\s+/i.test(line)) {
        const p = line.split(/\s+/);
        const trVal = parseFloat(p[1]);
        if (Number.isFinite(trVal)) {
          materials[currentMtl].opacity = 1.0 - trVal;
        }
      } else if (/^map_Kd\s+/i.test(line)) {
        const p = line.split(/\s+/);
        const hash = p[p.length - 1]?.trim();
        if (hash && !hash.startsWith('-')) {
          materials[currentMtl].mapKd = hash;
        }
      } else if (/^map_Ka\s+/i.test(line) && !materials[currentMtl].mapKd) {
        const p = line.split(/\s+/);
        const hash = p[p.length - 1]?.trim();
        if (hash && !hash.startsWith('-')) {
          materials[currentMtl].mapKd = hash;
        }
      }
    }
  }

  const rawV: [number, number, number][] = [];
  const rawUV: [number, number][] = [];
  const rawN: [number, number, number][] = [];

  let minX = Infinity,
    minY = Infinity,
    minZ = Infinity;
  let maxX = -Infinity,
    maxY = -Infinity,
    maxZ = -Infinity;

  const groupTriangles: Record<string, number[][]> = {};
  const groupMetadata: Record<string, { objectName: string; materialName: string }> = {};
  let activeMtl = 'default';
  let activeObject = 'default';

  for (const rawLine of objText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith('o ') || line.startsWith('g ')) {
      activeObject = line.slice(2).trim() || 'default';
    } else if (line.startsWith('v ')) {
      const p = line.split(/\s+/);
      const x = parseFloat(p[1]);
      const y = parseFloat(p[2]);
      const z = parseFloat(p[3]);
      if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        rawV.push([x, y, z]);
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }
    } else if (line.startsWith('vt ')) {
      const p = line.split(/\s+/);
      rawUV.push([parseFloat(p[1]) || 0, parseFloat(p[2]) || 0]);
    } else if (line.startsWith('vn ')) {
      const p = line.split(/\s+/);
      rawN.push([parseFloat(p[1]) || 0, parseFloat(p[2]) || 0, parseFloat(p[3]) || 1]);
    } else if (line.startsWith('usemtl ')) {
      activeMtl = line.slice(7).trim() || 'default';
    } else if (line.startsWith('f ')) {
      const mtlInfo = materials[activeMtl];
      if (mtlInfo && mtlInfo.opacity < 0.05 && !mtlInfo.mapKd) {
        continue;
      }
      const tokens = line.split(/\s+/).slice(1);
      const parsedVerts = tokens.map((tok) => {
        const s = tok.split('/');
        const vi = parseInt(s[0], 10);
        const ti = s[1] ? parseInt(s[1], 10) : NaN;
        const ni = s[2] ? parseInt(s[2], 10) : NaN;
        return [
          vi > 0 ? vi - 1 : rawV.length + vi,
          Number.isFinite(ti) ? (ti > 0 ? ti - 1 : rawUV.length + ti) : -1,
          Number.isFinite(ni) ? (ni > 0 ? ni - 1 : rawN.length + ni) : -1
        ];
      });
      const groupKey = `${activeObject}__${activeMtl}`;
      if (!groupTriangles[groupKey]) {
        groupTriangles[groupKey] = [];
        groupMetadata[groupKey] = { objectName: activeObject, materialName: activeMtl };
      }
      for (let i = 1; i + 1 < parsedVerts.length; i += 1) {
        groupTriangles[groupKey].push(
          parsedVerts[0],
          parsedVerts[i],
          parsedVerts[i + 1]
        );
      }
    }
  }

  const cx = (minX + maxX) / 2 || 0;
  const cy = (minY + maxY) / 2 || 0;
  const cz = (minZ + maxZ) / 2 || 0;
  const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.001);
  const scale = 1.85 / span;

  const normV: [number, number, number][] = rawV.map(([x, y, z]) => [
    -(x - cx) * scale,
    (y - cy) * scale,
    -(z - cz) * scale
  ]);

  const result: {
    interleaved: Float32Array;
    vertexCount: number;
    kd: [number, number, number];
    mapKd: string;
    partKind: number;
    pivot: [number, number, number];
    objectName: string;
  }[] = [];

  const inferPartKind = (objectName: string) => {
    const n = objectName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (n.includes('head')) return 1;
    if (n.includes('torso') || n === 'upperbody' || n === 'body') return 2;
    if (n.includes('leftlowerarm') || n.includes('leftforearm')) return 5;
    if (n.includes('rightlowerarm') || n.includes('rightforearm')) return 6;
    if (n.includes('leftupperarm') || n === 'leftarm') return 3;
    if (n.includes('rightupperarm') || n === 'rightarm') return 4;
    if (n.includes('lefthand')) return 7;
    if (n.includes('righthand')) return 8;
    if (n.includes('leftlowerleg') || n.includes('leftcalf')) return 11;
    if (n.includes('rightlowerleg') || n.includes('rightcalf')) return 12;
    if (n.includes('leftupperleg') || n === 'leftleg') return 9;
    if (n.includes('rightupperleg') || n === 'rightleg') return 10;
    if (n.includes('leftfoot')) return 13;
    if (n.includes('rightfoot')) return 14;
    return 0;
  };

  for (const [groupKey, verts] of Object.entries(groupTriangles)) {
    if (!verts.length) continue;
    const meta = groupMetadata[groupKey] || { objectName: 'default', materialName: 'default' };
    const mtl = materials[meta.materialName] || materials.default;
    const namedPartKind = inferPartKind(meta.objectName);
    let partMinX = Infinity, partMaxX = -Infinity;
    let partMinY = Infinity, partMaxY = -Infinity;
    let partMinZ = Infinity, partMaxZ = -Infinity;
    for (const vertex of verts) {
      const p = normV[vertex[0]] || [0, 0, 0];
      partMinX = Math.min(partMinX, p[0]);
      partMaxX = Math.max(partMaxX, p[0]);
      partMinY = Math.min(partMinY, p[1]);
      partMaxY = Math.max(partMaxY, p[1]);
      partMinZ = Math.min(partMinZ, p[2]);
      partMaxZ = Math.max(partMaxZ, p[2]);
    }
    const partCenterX = (partMinX + partMaxX) * 0.5;
    const partCenterY = (partMinY + partMaxY) * 0.5;
    // Some OBJ exports use generic group names. When they still split the body
    // into independent objects, infer the limb from each object's bounds.
    const spatialPartKind = meta.objectName !== 'default'
      ? partCenterY > 0.36 && Math.abs(partCenterX) < 0.25
        ? 1
        : Math.abs(partCenterX) > 0.22 && partCenterY > -0.18 && partCenterY < 0.45
          ? (partCenterX < 0 ? 3 : 4)
          : Math.abs(partCenterX) > 0.025 && partCenterY <= -0.08
            ? (partCenterX < 0 ? 9 : 10)
            : Math.abs(partCenterX) < 0.24
              ? 2
              : 0
      : 0;
    const partKind = namedPartKind || spatialPartKind;
    const pivotY = partKind === 1 ? partMinY : partKind === 2
      ? (partMinY + partMaxY) * 0.5
      : partMaxY;
    const pivot: [number, number, number] = [
      (partMinX + partMaxX) * 0.5,
      pivotY,
      (partMinZ + partMaxZ) * 0.5
    ];
    const data = new Float32Array(verts.length * 8);
    let ptr = 0;

    for (let i = 0; i < verts.length; i += 3) {
      const v0 = normV[verts[i][0]] || [0, 0, 0];
      const v1 = normV[verts[i + 1][0]] || [0, 0, 0];
      const v2 = normV[verts[i + 2][0]] || [0, 0, 0];

      const ax = v1[0] - v0[0],
        ay = v1[1] - v0[1],
        az = v1[2] - v0[2];
      const bx = v2[0] - v0[0],
        by = v2[1] - v0[1],
        bz = v2[2] - v0[2];
      let fnx = ay * bz - az * by;
      let fny = az * bx - ax * bz;
      let fnz = ax * by - ay * bx;
      const flen = Math.hypot(fnx, fny, fnz) || 1;
      fnx /= flen;
      fny /= flen;
      fnz /= flen;

      for (let k = 0; k < 3; k += 1) {
        const [vi, ti, ni] = verts[i + k];
        const pos = normV[vi] || [0, 0, 0];
        const uv = ti >= 0 && rawUV[ti] ? rawUV[ti] : [0, 0];
        const nrm =
          ni >= 0 && rawN[ni] ? [-rawN[ni][0], rawN[ni][1], -rawN[ni][2]] : [fnx, fny, fnz];

        data[ptr++] = pos[0];
        data[ptr++] = pos[1];
        data[ptr++] = pos[2];
        data[ptr++] = nrm[0];
        data[ptr++] = nrm[1];
        data[ptr++] = nrm[2];
        data[ptr++] = uv[0];
        data[ptr++] = uv[1];
      }
    }

    result.push({
      interleaved: data,
      vertexCount: verts.length,
      kd: mtl.kd,
      mapKd: mtl.mapKd,
      partKind,
      pivot,
      objectName: meta.objectName
    });
  }

  return result;
}

function App() {
  const [home, setHome] = useState<HomeData>(EMPTY_HOME);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [loadingHome, setLoadingHome] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [launchingId, setLaunchingId] = useState<string>('');
  const [page, setPage] = useState<Page>('home');
  const [homeSubView, setHomeSubView] = useState<HomeSubView>('main');
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [ecoMode, setEcoMode] = useState<'active' | 'unfocused' | 'minimized'>('active');
  const [avatarRefreshKey, setAvatarRefreshKey] = useState<number>(0);

  // Scroll-to-Top Floating Button State (Requirement #7)
  const [showScrollTop, setShowScrollTop] = useState(false);

  // 2-slider state for Accent Color: Hue (Цвет) & Lightness (Яркость)
  const [accentHue, setAccentHue] = useState<number>(212);
  const [accentLightness, setAccentLightness] = useState<number>(65);

  // Places Search & Rich Genre Discovery State
  const [searchValue, setSearchValue] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<OrbitGame[]>([]);
  const [searchSuggestions, setSearchSuggestions] = useState<OrbitGame[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // Places Catalog Filters
  const [catalogCategory, setCatalogCategory] = useState<string>('all');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [genreDropdownOpen, setGenreDropdownOpen] = useState(false);
  const [minOnlineFilter, setMinOnlineFilter] = useState<number>(0);
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const [catalogSort, setCatalogSort] = useState<CatalogSortMode>('popular');
  const [filteredCatalogGames, setFilteredCatalogGames] = useState<OrbitGame[] | null>(null);
  const catalogGamesRequestRef = useRef(0);
  const loadMoreRequestRef = useRef(0);
  const genreMenuRef = useRef<HTMLDivElement | null>(null);

  // Friends Tab state (Все | Заявки | Запросы | Поиск игроков)
  const [friendsSection, setFriendsSection] = useState<FriendsTabSection>('all');
  const [friendStatusFilter, setFriendStatusFilter] = useState<FriendStatusFilter>('all');
  const [friendSearch, setFriendSearch] = useState('');
  const [userSearchInput, setUserSearchInput] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<OrbitSearchedUser[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [visibleFriendsLimit, setVisibleFriendsLimit] = useState<number>(60);
  const friendsInfiniteScrollRef = useRef<HTMLDivElement | null>(null);

  // Infinite Recommendations state
  const [loadingMoreRecs, setLoadingMoreRecs] = useState(false);
  const [recPage, setRecPage] = useState(0);
  const infiniteScrollRef = useRef<HTMLDivElement | null>(null);

  // Account Switcher Menu state (bottom-left popup)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Active Game Session elapsed timer
  const [sessionElapsedSec, setSessionElapsedSec] = useState(0);

  // Modals state
  const [selectedGame, setSelectedGame] = useState<OrbitGame | null>(null);
  const [gameDetails, setGameDetails] = useState<OrbitGameDetails | null>(null);
  const [gameServers, setGameServers] = useState<OrbitServer[]>([]);
  const [lastServerId, setLastServerId] = useState<string>('');
  const [serverCursor, setServerCursor] = useState<string | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [serversLoading, setServersLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [selectedCatalogItem, setSelectedCatalogItem] = useState<OrbitCatalogItem | null>(null);
  const [catalogFavoritesVersion, setCatalogFavoritesVersion] = useState<number>(0);

  // Right-click Context Menu state for Place Cards (Requirements #9 & #10)
  const [placeContextMenu, setPlaceContextMenu] = useState<{
    x: number;
    y: number;
    game: OrbitGame;
    isRecent: boolean;
  } | null>(null);

  // Groups Page state (Мои группы | Поиск групп)
  const [groupsTab, setGroupsTab] = useState<'my' | 'search'>('my');
  const [myGroups, setMyGroups] = useState<OrbitUserGroup[]>([]);
  const [loadingMyGroups, setLoadingMyGroups] = useState(false);
  const [groupFilterInput, setGroupFilterInput] = useState('');
  const [groupSearchInput, setGroupSearchInput] = useState('');
  const [groupSearchResults, setGroupSearchResults] = useState<OrbitUserGroup[]>([]);
  const [searchingGroups, setSearchingGroups] = useState(false);

  const [toast, setToast] = useState('');
  const [playerStatus, setPlayerStatus] = useState<OrbitPlayerStatus>({
    installed: null,
    platform: 'unknown'
  });
  const [settings, setSettings] = useState<OrbitSettings>({
    launchMethod: 'auto',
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
    themeAccent: 'custom',
    accentHue: 212,
    accentLightness: 65,
    customAccentColor: '#58a6ff',
    themeBg: 'obsidian',
    bgMode: 'solid',
    customBgColor: '#090909',
    customBgColor2: '#161b26',
    bgGradientAngle: 135,
    customBgImage: '',
    bgImageBlur: 8,
    bgImageDim: 65,
    surfaceOpacity: 88,
    cardDensity: 'normal',
    uiRadius: 'normal',
    uiFont: 'inter',
    homeSections: DEFAULT_HOME_SECTIONS,
    robloxGame: DEFAULT_ROBLOX_SETTINGS
  });

  const clientLanguage: ClientLanguage = settings.language === 'en' ? 'en' : 'ru';
  const [robloxAccountLocaleSettings, setRobloxAccountLocaleSettings] =
    useState<OrbitRobloxAccountLocaleSettings | null>(null);
  const [pendingRobloxAccountLocale, setPendingRobloxAccountLocale] = useState('');
  const [loadingRobloxAccountLocale, setLoadingRobloxAccountLocale] = useState(false);
  const [savingRobloxAccountLocale, setSavingRobloxAccountLocale] = useState(false);
  const [savingRobloxTranslations, setSavingRobloxTranslations] = useState(false);
  const [robloxAccountLocaleError, setRobloxAccountLocaleError] = useState('');
  const robloxAccountLocaleRequestRef = useRef(0);

  useEffect(() => observeClientLanguage(clientLanguage), [clientLanguage]);

  const homeRefreshRequestRef = useRef(0);
  const gameDetailsRequestRef = useRef(0);
  const friendsStripRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const robloxSettingSaveTimersRef = useRef<Map<keyof OrbitRobloxGameSettings, number>>(new Map());

  const authenticated = Boolean(home.isAuthenticated && home.user);
  const onlineFriends = useMemo(
    () => home.friends.filter((friend) => friend.isOnline).length,
    [home.friends]
  );
  const inGameFriends = useMemo(
    () => home.friends.filter((friend) => friend.inGame).length,
    [home.friends]
  );
  const incomingRequestsCount = home.incomingRequests?.length || 0;
  const outgoingRequestsCount = home.outgoingRequests?.length || 0;

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4000);
  }, []);

  // Track window scroll position for the bottom-right Scroll-to-Top button on Home & Places (Requirement #7)
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!selectedGame) gameDetailsRequestRef.current += 1;
  }, [selectedGame]);

  // Lock background client scroll whenever a modal is open
  useEffect(() => {
    if (selectedUserId || selectedGame || selectedGroupId || selectedCatalogItem) {
      document.body.classList.add('modal-open-lock');
    } else {
      document.body.classList.remove('modal-open-lock');
    }
    return () => {
      document.body.classList.remove('modal-open-lock');
    };
  }, [selectedUserId, selectedGame, selectedGroupId, selectedCatalogItem]);

  const navigateToPage = useCallback((targetPage: Page) => {
    setSearchValue('');
    setSearchQuery('');
    setSearchResults([]);
    setSearchSuggestions([]);
    setSearchError('');
    setHomeSubView('main');
    setPage(targetPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!placeContextMenu) return;
    const closeMenu = () => setPlaceContextMenu(null);
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('scroll', closeMenu, true);
      window.removeEventListener('resize', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [placeContextMenu]);

  const handleOpenPlaceContextMenu = useCallback(
    (game: OrbitGame, e: MouseEvent, isRecent = false) => {
      e.preventDefault();
      e.stopPropagation();
      const menuWidth = 220;
      const menuHeight = isRecent ? 188 : 146;
      const x = Math.max(12, Math.min(e.clientX, window.innerWidth - menuWidth - 12));
      const y = Math.max(12, Math.min(e.clientY, window.innerHeight - menuHeight - 12));
      setPlaceContextMenu({ x, y, game, isRecent });
    },
    []
  );

  useEffect(() => {
    if (!accountMenuOpen && !genreDropdownOpen) return;
    const onMouseDown = (e: globalThis.MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (genreMenuRef.current && !genreMenuRef.current.contains(e.target as Node)) {
        setGenreDropdownOpen(false);
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    return () => window.removeEventListener('mousedown', onMouseDown);
  }, [accountMenuOpen, genreDropdownOpen]);

  useEffect(() => {
    if (!window.orbit?.onSessionState) return;
    const unsubscribe = window.orbit.onSessionState((sessionState) => {
      setHome((prev) => ({
        ...prev,
        activeGame: sessionState
      }));
    });
    return () => unsubscribe();
  }, []);

  // Tray Context Menu Navigation listener (Requirement #7)
  useEffect(() => {
    if (!window.orbit?.onNavigate) return;
    const unsubscribe = window.orbit.onNavigate((targetPage) => {
      setSelectedGame(null);
      setSelectedUserId(null);
      setSelectedGroupId(null);
      navigateToPage(targetPage);
    });
    return () => unsubscribe();
  }, [navigateToPage]);

  // Smart Background / Second-Monitor Eco Mode listener (Requirement #8)
  useEffect(() => {
    if (!window.orbit?.onEcoState) return;
    const unsubscribe = window.orbit.onEcoState((state) => {
      const nextMode = state?.enabled === false ? 'active' : state?.mode || 'active';
      setEcoMode(nextMode);
      if (nextMode !== 'active') {
        document.body.classList.add('astra-eco-idle');
      } else {
        document.body.classList.remove('astra-eco-idle');
      }
    });
    return () => {
      unsubscribe();
      document.body.classList.remove('astra-eco-idle');
    };
  }, []);

  // Keep the settings UI in sync when the in-game global shortcut toggles the HUD.
  useEffect(() => {
    if (!window.orbit?.onCrosshairToggled) return;
    return window.orbit.onCrosshairToggled((enabled) => {
      setSettings((prev) => ({
        ...prev,
        robloxGame: { ...(prev.robloxGame || DEFAULT_ROBLOX_SETTINGS), crosshairEnabled: enabled }
      }));
      notify(enabled ? 'Прицел включен (Ctrl+Shift+F8).' : 'Прицел выключен (Ctrl+Shift+F8).');
    });
  }, [notify]);

  // Progressive Streaming Home Data updates ("грузится на глазах" — Requirement #6)
  useEffect(() => {
    if (!window.orbit?.onHomePartial) return;
    const unsubscribe = window.orbit.onHomePartial((chunk) => {
      if (!chunk) return;
      setCheckingAuth(false);
      setHome((prev) => {
        const chunkUserId = String(chunk.userId || chunk.user?.id || '');
        if (
          chunkUserId &&
          ((prev.user?.id && String(prev.user.id) !== chunkUserId) ||
            (!prev.user?.id && !chunk.user?.id))
        ) return prev;
        const next = { ...prev };
        if (chunk.isAuthenticated !== undefined) next.isAuthenticated = chunk.isAuthenticated;
        if (chunk.user) {
          next.user = {
            id: String(chunk.user.id || prev.user?.id || ''),
            username: String(chunk.user.username || prev.user?.username || ''),
            displayName: String(chunk.user.displayName || prev.user?.displayName || ''),
            hasVerifiedBadge: Boolean(chunk.user.hasVerifiedBadge ?? prev.user?.hasVerifiedBadge),
            avatarUrl: String(chunk.user.avatarUrl || prev.user?.avatarUrl || ''),
            profileUrl: String(chunk.user.profileUrl || prev.user?.profileUrl || '')
          };
        }
        if (Array.isArray(chunk.accounts)) next.accounts = chunk.accounts;
        if (Array.isArray(chunk.friends)) next.friends = chunk.friends;
        if (Array.isArray(chunk.outgoingRequests)) next.outgoingRequests = chunk.outgoingRequests;
        if (Array.isArray(chunk.incomingRequests)) next.incomingRequests = chunk.incomingRequests;
        if (Array.isArray(chunk.favorites)) next.favorites = chunk.favorites;
        if (Array.isArray(chunk.recent)) next.recent = chunk.recent;
        if (Array.isArray(chunk.recommendations) && chunk.recommendations.length > 0) {
          next.recommendations = chunk.recommendations;
        }
        if (typeof chunk.totalPlayedSeconds === 'number') {
          next.totalPlayedSeconds = chunk.totalPlayedSeconds;
        }
        if (chunk.robuxBalance !== undefined) {
          next.robuxBalance = chunk.robuxBalance;
        }
        if (chunk.groupsCount !== undefined) {
          next.groupsCount = chunk.groupsCount;
        }
        if (chunk.activeGame !== undefined) {
          next.activeGame = chunk.activeGame;
        }
        return next;
      });
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!home.activeGame) {
      setSessionElapsedSec(0);
      return;
    }
    const updateClock = () => {
      setSessionElapsedSec(
        Math.max(
          0,
          Math.floor((Date.now() - Number(home.activeGame!.startedAt || Date.now())) / 1000)
        )
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, [home.activeGame]);

  const refreshPlayerStatus = useCallback(async () => {
    const [statusResult, settingsResult] = await Promise.allSettled([
      window.orbit.getPlayerStatus(),
      window.orbit.getSettings ? window.orbit.getSettings() : Promise.resolve(null)
    ]);

    if (statusResult.status === 'fulfilled') {
      setPlayerStatus(statusResult.value);
    } else {
      setPlayerStatus({ installed: null, platform: 'unknown' });
    }

    if (settingsResult.status === 'fulfilled' && settingsResult.value) {
      const savedSettings = settingsResult.value;
      const savedLanguage: ClientLanguage = savedSettings.language === 'en' ? 'en' : 'ru';
      setActiveClientLanguage(savedLanguage);
      setSettings({
        ...savedSettings,
        language: savedLanguage
      });
      if (Number.isFinite(savedSettings.accentHue)) setAccentHue(Number(savedSettings.accentHue));
      if (Number.isFinite(savedSettings.accentLightness)) {
        setAccentLightness(Number(savedSettings.accentLightness));
      }
    }
  }, []);


  const refreshFriendRequestsQuick = useCallback(async () => {
    if (!window.orbit?.getFriendRequests) return;
    try {
      const res = await window.orbit.getFriendRequests();
      setHome((prev) => ({
        ...prev,
        outgoingRequests: Array.isArray(res?.outgoing) ? res.outgoing : prev.outgoingRequests,
        incomingRequests: Array.isArray(res?.incoming) ? res.incoming : prev.incomingRequests
      }));
    } catch {}
  }, []);

  const refreshHome = useCallback(
    async (quiet = false) => {
      const requestId = ++homeRefreshRequestRef.current;
      if (!quiet) setLoadingHome(true);
      setRefreshing(true);
      try {
        const data = await window.orbit.getHomeData();
        if (requestId !== homeRefreshRequestRef.current) return;
        setHome((prev) => {
          if (!data.isAuthenticated) return data;
          const isSameUser = prev.user?.id === data.user?.id;
          const prevFriendAvatars = isSameUser
            ? new Map(prev.friends.map((f) => [f.id, f.avatarUrl]))
            : new Map();
          const mergedFriends = (data.friends || []).map((f) => ({
            ...f,
            avatarUrl: f.avatarUrl || prevFriendAvatars.get(f.id) || ''
          }));
          const existingRecs =
            isSameUser &&
            quiet &&
            prev.recommendations.length > data.recommendations.length
              ? prev.recommendations
              : data.recommendations;
          return {
            ...data,
            user: data.user
              ? {
                  ...data.user,
                  avatarUrl:
                    data.user.avatarUrl || (isSameUser ? prev.user?.avatarUrl : '') || ''
                }
              : null,
            friends: mergedFriends,
            outgoingRequests:
              Array.isArray(data.outgoingRequests) && data.outgoingRequests.length > 0
                ? data.outgoingRequests
                : isSameUser && quiet && (prev.outgoingRequests?.length || 0) > 0
                ? prev.outgoingRequests
                : data.outgoingRequests || [],
            incomingRequests: Array.isArray(data.incomingRequests)
              ? data.incomingRequests
              : prev.incomingRequests || [],
            recommendations: existingRecs
          };
        });
      } catch (error) {
        if (requestId === homeRefreshRequestRef.current) {
          notify(
            error instanceof Error ? error.message : 'Не удалось загрузить главную страницу Roblox.'
          );
        }
      } finally {
        if (requestId === homeRefreshRequestRef.current) {
          setLoadingHome(false);
          setRefreshing(false);
          setCheckingAuth(false);
        }
      }
    },
    [notify]
  );

  const loadRobloxAccountLocaleSettings = useCallback(async () => {
    if (!authenticated) {
      setRobloxAccountLocaleSettings(null);
      setPendingRobloxAccountLocale('');
      setRobloxAccountLocaleError('');
      return;
    }

    const requestId = ++robloxAccountLocaleRequestRef.current;
    setLoadingRobloxAccountLocale(true);
    setRobloxAccountLocaleError('');
    try {
      const result = await window.orbit.getRobloxAccountLocale();
      if (requestId !== robloxAccountLocaleRequestRef.current) return;
      setRobloxAccountLocaleSettings(result);
      setPendingRobloxAccountLocale(result.currentLocale || '');
    } catch (error) {
      if (requestId !== robloxAccountLocaleRequestRef.current) return;
      setRobloxAccountLocaleError(
        error instanceof Error ? error.message : 'Не удалось получить настройки языка Roblox-аккаунта.'
      );
    } finally {
      if (requestId === robloxAccountLocaleRequestRef.current) {
        setLoadingRobloxAccountLocale(false);
      }
    }
  }, [authenticated, home.user?.id]);

  const applyRobloxAccountLocale = useCallback(async () => {
    if (!authenticated || !pendingRobloxAccountLocale) return;
    setSavingRobloxAccountLocale(true);
    setRobloxAccountLocaleError('');
    try {
      const result = await window.orbit.setRobloxAccountLocale(pendingRobloxAccountLocale);
      setRobloxAccountLocaleSettings(result);
      setPendingRobloxAccountLocale(result.currentLocale || pendingRobloxAccountLocale);
      notify('Язык выбранного Roblox-аккаунта изменён.');
      // Refresh game titles and descriptions in the background so the Apply
      // button is not kept in its loading state while the Home feed reloads.
      void refreshHome();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Не удалось изменить язык Roblox-аккаунта.';
      setRobloxAccountLocaleError(message);
      notify(message);
    } finally {
      setSavingRobloxAccountLocale(false);
    }
  }, [authenticated, pendingRobloxAccountLocale, notify, refreshHome]);

  const updateRobloxAutomaticTranslations = useCallback(async (enabled: boolean) => {
    if (!authenticated) return;
    setSavingRobloxTranslations(true);
    setRobloxAccountLocaleError('');
    try {
      const result = await window.orbit.setRobloxAutoTranslations(enabled);
      setRobloxAccountLocaleSettings(result);
      notify(enabled
        ? 'Автоматические переводы Roblox включены.'
        : 'Автоматические переводы Roblox выключены.');
      await refreshHome();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Не удалось изменить настройку переводов Roblox.';
      setRobloxAccountLocaleError(message);
      notify(message);
    } finally {
      setSavingRobloxTranslations(false);
    }
  }, [authenticated, notify, refreshHome]);

  useEffect(() => {
    if (page !== 'settings' || settingsTab !== 'general') return;
    void loadRobloxAccountLocaleSettings();
  }, [page, settingsTab, loadRobloxAccountLocaleSettings]);

  const refreshMyGroups = useCallback(async (quiet = false) => {
    if (!window.orbit?.getMyGroups) return;
    if (!quiet) setLoadingMyGroups(true);
    try {
      const list = await window.orbit.getMyGroups();
      if (Array.isArray(list)) {
        setMyGroups(list);
      }
    } catch {
      // Ignore transient group errors
    } finally {
      setLoadingMyGroups(false);
    }
  }, []);

  useEffect(() => {
    if (!authenticated) {
      setMyGroups([]);
      return;
    }
    void refreshMyGroups(true);
  }, [authenticated, home.user?.id, refreshMyGroups]);

  useEffect(() => {
    if (!authenticated || page !== 'groups') return;
    void refreshMyGroups(myGroups.length > 0);
  }, [authenticated, page, refreshMyGroups]);

  useEffect(() => {
    if (!authenticated || page !== 'friends') return;
    void refreshFriendRequestsQuick();
  }, [authenticated, page, friendsSection, refreshFriendRequestsQuick]);

  // If any friend is InGame but their gameName is still generic ("В игре"), probe their profile in background
  const probedFriendsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!authenticated || !home.friends.length) return;
    const missingGameFriends = home.friends
      .filter(
        (f) =>
          f.inGame &&
          (!f.gameName || /^(в игре|in game|playing|website)$/i.test(f.gameName.trim())) &&
          !probedFriendsRef.current.has(f.id)
      )
      .slice(0, 6);
    if (!missingGameFriends.length) return;

    for (const mf of missingGameFriends) {
      probedFriendsRef.current.add(mf.id);
      window.orbit
        .getUserProfile(mf.id)
        .then((prof) => {
          if (
            prof &&
            prof.inGame &&
            prof.gameName &&
            !/^(в игре|in game|playing|website)$/i.test(prof.gameName.trim())
          ) {
            setHome((prev) => ({
              ...prev,
              friends: prev.friends.map((fr) =>
                fr.id === mf.id
                  ? {
                      ...fr,
                      gameName: prof.gameName,
                      placeId: prof.placeId || fr.placeId,
                      universeId: prof.universeId || fr.universeId,
                      gameId: prof.gameId || fr.gameId
                    }
                  : fr
              )
            }));
          }
        })
        .catch(() => {});
    }
  }, [authenticated, home.friends]);

  const checkAuth = useCallback(async () => {
    const authRequestId = ++homeRefreshRequestRef.current;
    try {
      const result = await window.orbit.getAuthState();
      if (authRequestId !== homeRefreshRequestRef.current) return;
      if (result.isAuthenticated && result.user) {
        setHome((current) => {
          const switched = current.user?.id !== result.user?.id;
          return {
            ...(switched ? EMPTY_HOME : current),
            isAuthenticated: true,
            user: result.user,
            accounts: result.accounts || current.accounts
          };
        });
        await refreshHome(false);
      } else {
        setHome({ ...EMPTY_HOME, accounts: result.accounts || [] });
        setCheckingAuth(false);
      }
    } catch {
      if (authRequestId === homeRefreshRequestRef.current) {
        setHome((current) => (current.user ? current : EMPTY_HOME));
        setCheckingAuth(false);
      }
    }
  }, [refreshHome]);

  useEffect(() => {
    let mounted = true;
    const boot = async () => {
      try {
        // Step 1: Instant Fast Boot from local snapshot (<20ms) so UI opens immediately without waiting!
        if (window.orbit.getFastBootData) {
          const fast = await window.orbit.getFastBootData();
          if (mounted && fast && fast.isAuthenticated && fast.user) {
            setHome((prev) => ({
              ...prev,
              ...fast
            }));
            setCheckingAuth(false);
          }
        }

        // Step 2: Stream live data from Roblox APIs right before the user's eyes
        const [result] = await Promise.all([window.orbit.getAuthState(), refreshPlayerStatus()]);
        if (!mounted) return;
        if (result.isAuthenticated && result.user) {
          const authUser = result.user;
          setHome((current) => ({
            ...current,
            isAuthenticated: true,
            user: {
              id: String(authUser.id || current.user?.id || ''),
              username: String(authUser.username || current.user?.username || ''),
              displayName: String(authUser.displayName || current.user?.displayName || ''),
              hasVerifiedBadge: Boolean(authUser.hasVerifiedBadge ?? current.user?.hasVerifiedBadge),
              avatarUrl: String(authUser.avatarUrl || current.user?.avatarUrl || ''),
              profileUrl: String(authUser.profileUrl || current.user?.profileUrl || '')
            },
            accounts: result.accounts || current.accounts || []
          }));
          setCheckingAuth(false);
          await refreshHome(true);
        } else {
          setHome({ ...EMPTY_HOME, accounts: result.accounts || [] });
        }
      } catch {
        // Sign-in screen remains available
      } finally {
        if (mounted) setCheckingAuth(false);
      }
    };
    const unsubscribe = window.orbit.onAuthUpdated(() => {
      void checkAuth();
    });
    void boot();
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [checkAuth, refreshHome, refreshPlayerStatus]);

  useEffect(() => {
    if (ecoMode === 'minimized') return;
    const intervalMs = !authenticated ? 5000 : ecoMode === 'unfocused' ? 90000 : 35000;
    const timer = window.setInterval(() => {
      if (authenticated) {
        void refreshHome(true);
        void refreshFriendRequestsQuick();
      } else {
        void checkAuth();
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [authenticated, ecoMode, checkAuth, refreshHome, refreshFriendRequestsQuick]);

  useEffect(() => {
    if (!authenticated || page !== 'games') {
      loadMoreRequestRef.current += 1;
      setLoadingMoreRecs(false);
      return;
    }
    const requestId = ++catalogGamesRequestRef.current;
    // Any in-flight pagination belongs to the previous category/filter.
    loadMoreRequestRef.current += 1;
    setLoadingMoreRecs(false);

    // "Для вас" uses the home recommendations directly. Always clear the previous
    // filter request state when returning to this tab, otherwise its cancelled
    // request can leave the whole page stuck in the loading state.
    if (catalogCategory === 'all' && selectedGenres.length === 0) {
      setFilteredCatalogGames(null);
      setSearching(false);
      setRecPage(0);
      return () => {
        if (catalogGamesRequestRef.current === requestId) catalogGamesRequestRef.current += 1;
        loadMoreRequestRef.current += 1;
      };
    }

    setSearching(true);
    setRecPage(0);
    const genreQueries = selectedGenres
      .map((id) => GENRE_OPTIONS.find((g) => g.id === id)?.query || id)
      .filter(Boolean);

    window.orbit
      .discoverGames({
        category: catalogCategory,
        genres: genreQueries
      })
      .then((res) => {
        if (catalogGamesRequestRef.current === requestId) {
          setFilteredCatalogGames(Array.isArray(res) ? res : []);
        }
      })
      .catch(() => {
        if (catalogGamesRequestRef.current === requestId) setFilteredCatalogGames([]);
      })
      .finally(() => {
        if (catalogGamesRequestRef.current === requestId) setSearching(false);
      });

    return () => {
      if (catalogGamesRequestRef.current === requestId) catalogGamesRequestRef.current += 1;
      loadMoreRequestRef.current += 1;
    };
  }, [authenticated, page, catalogCategory, selectedGenres]);

  const loadMoreRecommendations = useCallback(async () => {
    if (loadingMoreRecs || !authenticated) return;
    const requestId = ++loadMoreRequestRef.current;
    setLoadingMoreRecs(true);
    try {
      const currentList = filteredCatalogGames || home.recommendations;
      const seenIds = currentList.map((g) => g.universeId);
      const nextPage = recPage + 1;
      const genreQueries = selectedGenres
        .map((id) => GENRE_OPTIONS.find((g) => g.id === id)?.query || id)
        .filter(Boolean);
      const more = await window.orbit.getMoreRecommendations({
        seenIds,
        page: nextPage,
        genres: page === 'games' ? genreQueries : [],
        category: page === 'games' ? catalogCategory : 'all'
      });
      if (loadMoreRequestRef.current !== requestId) return;
      if (more && more.length > 0) {
        setRecPage(nextPage);
        if (page === 'games' && filteredCatalogGames) {
          setFilteredCatalogGames((prev) => {
            const list = prev || [];
            const existing = new Set(list.map((g) => g.universeId));
            return [...list, ...more.filter((g) => !existing.has(g.universeId))];
          });
        } else {
          setHome((prev) => {
            const existing = new Set(prev.recommendations.map((g) => g.universeId));
            const uniqueMore = more.filter((g) => !existing.has(g.universeId));
            return {
              ...prev,
              recommendations: [...prev.recommendations, ...uniqueMore]
            };
          });
        }
      }
    } catch {
      // Ignore transient errors
    } finally {
      if (loadMoreRequestRef.current === requestId) setLoadingMoreRecs(false);
    }
  }, [
    loadingMoreRecs,
    authenticated,
    filteredCatalogGames,
    home.recommendations,
    recPage,
    selectedGenres,
    page,
    catalogCategory
  ]);

  useEffect(() => {
    const target = infiniteScrollRef.current;
    if (!target || !authenticated || (page !== 'home' && page !== 'games')) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loadingMoreRecs && !loadingHome && !searching) {
          void loadMoreRecommendations();
        }
      },
      { rootMargin: '420px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [authenticated, page, loadingMoreRecs, loadingHome, searching, loadMoreRecommendations]);

  useEffect(() => {
    setVisibleFriendsLimit(60);
  }, [friendStatusFilter, friendSearch, friendsSection, page]);

  useEffect(() => {
    const target = friendsInfiniteScrollRef.current;
    if (!target || page !== 'friends' || friendsSection !== 'all') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleFriendsLimit((prev) => prev + 60);
        }
      },
      { rootMargin: '320px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [page, friendsSection, home.friends.length, friendStatusFilter, friendSearch]);

  useEffect(() => {
    const query = searchValue.trim();
    if (!authenticated || query.length < 2 || (page === 'games' && query === searchQuery)) {
      setSearchSuggestions([]);
      return;
    }
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const results = await window.orbit.searchGames(query);
        if (active) setSearchSuggestions(results.slice(0, 6));
      } catch {
        if (active) setSearchSuggestions([]);
      }
    }, 340);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchValue, authenticated, page, searchQuery]);

  function chooseSearchSuggestion(game: OrbitGame) {
    setSearchSuggestions([]);
    void openGameDetails(game);
  }

  function openGameDetails(game: OrbitGame) {
    const requestId = ++gameDetailsRequestRef.current;
    setSelectedGame(game);
    setGameDetails(null);
    setGameServers([]);
    setLastServerId('');
    setServerCursor(null);
    setDetailsError('');
    setDetailsLoading(true);
    setServersLoading(true);

    window.orbit
      .getGameDetails(game)
      .then((detailVal) => {
        if (requestId !== gameDetailsRequestRef.current) return;
        setGameDetails(detailVal);
        if (detailVal?.lastServerId) setLastServerId(detailVal.lastServerId);
      })
      .catch((err) => {
        if (requestId !== gameDetailsRequestRef.current) return;
        setDetailsError(
          err instanceof Error ? err.message : 'Не удалось загрузить описание плейса.'
        );
      })
      .finally(() => {
        if (requestId === gameDetailsRequestRef.current) setDetailsLoading(false);
      });

    window.orbit
      .getGameServers({ placeId: game.placeId, sortOrder: 'Desc' })
      .then((serverVal) => {
        if (requestId !== gameDetailsRequestRef.current) return;
        setGameServers(serverVal?.data || []);
        setServerCursor(serverVal?.nextPageCursor || null);
        if (serverVal?.lastServerId) setLastServerId(serverVal.lastServerId);
      })
      .catch(() => {})
      .finally(() => {
        if (requestId === gameDetailsRequestRef.current) setServersLoading(false);
      });
  }


  async function reloadServersWithOrder(sortOrder: 'Asc' | 'Desc', excludeFullGames: boolean) {
    if (!selectedGame) return;
    const requestId = gameDetailsRequestRef.current;
    const placeId = selectedGame.placeId;
    setServersLoading(true);
    setServerCursor(null);
    try {
      const res = await window.orbit.getGameServers({
        placeId,
        sortOrder,
        excludeFullGames
      });
      if (requestId !== gameDetailsRequestRef.current) return;
      setGameServers(res.data || []);
      setServerCursor(res.nextPageCursor || null);
    } catch (error) {
      if (requestId === gameDetailsRequestRef.current) {
        notify(error instanceof Error ? error.message : 'Не удалось обновить серверы.');
      }
    } finally {
      if (requestId === gameDetailsRequestRef.current) setServersLoading(false);
    }
  }


  async function loadMoreServers(sortOrder: 'Asc' | 'Desc', excludeFullGames: boolean) {
    if (!selectedGame || !serverCursor || serversLoading) return;
    const requestId = gameDetailsRequestRef.current;
    const placeId = selectedGame.placeId;
    const cursor = serverCursor;
    setServersLoading(true);
    try {
      const result = await window.orbit.getGameServers({
        placeId,
        cursor,
        sortOrder,
        excludeFullGames
      });
      if (requestId !== gameDetailsRequestRef.current) return;
      setGameServers((current) => [...current, ...(result.data || [])]);
      setServerCursor(result.nextPageCursor || null);
    } catch (error) {
      if (requestId === gameDetailsRequestRef.current) {
        notify(error instanceof Error ? error.message : 'Не удалось загрузить серверы.');
      }
    } finally {
      if (requestId === gameDetailsRequestRef.current) setServersLoading(false);
    }
  }


  async function updatePlayer() {
    try {
      const result = await window.orbit.updatePlayer();
      notify(
        result.mode === 'download-page'
          ? 'Открыта официальная страница загрузки Roblox Player.'
          : 'Запущена проверка обновлений Roblox Player.'
      );
      window.setTimeout(() => {
        void refreshPlayerStatus();
      }, 15000);
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Не удалось запустить обновление Roblox Player.'
      );
    }
  }

  async function stopRunningGame(instanceId?: string) {
    try {
      await window.orbit.stopGame(instanceId);
      notify('Окно Roblox Player закрыто.');
      await refreshHome(true);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось закрыть Roblox Player.');
    }
  }

  async function beginLogin() {
    setLoginBusy(true);
    try {
      await window.orbit.openLogin();
      notify('Войди в аккаунт в открывшемся окне Roblox.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось открыть окно входа Roblox.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleCookieLogin(cookie: string) {
    setLoginBusy(true);
    try {
      const state = await window.orbit.loginWithCookie(cookie);
      if (state.isAuthenticated && state.user) {
        setHome({
          ...EMPTY_HOME,
          isAuthenticated: true,
          user: state.user,
          accounts: state.accounts || []
        });
        await refreshHome(false);
        notify(`Вход выполнен: ${state.user.displayName}`);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось войти по токену.');
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleSwitchAccount(targetUserId: string) {
    setAccountMenuOpen(false);
    if (home.user?.id === targetUserId) return;
    setLoadingHome(true);
    try {
      const state = await window.orbit.switchAccount(targetUserId);
      setRecPage(0);
      setFilteredCatalogGames(null);
      setHome({
        ...EMPTY_HOME,
        isAuthenticated: true,
        user: state.user,
        accounts: state.accounts || []
      });
      await refreshHome(false);
      notify(`Аккаунт переключён на ${state.user?.displayName || ''}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось переключить аккаунт.');
    } finally {
      setLoadingHome(false);
    }
  }

  async function handleAddAccount() {
    setAccountMenuOpen(false);
    try {
      await window.orbit.addAccount();
      notify('Войди в новый аккаунт Roblox в открывшемся окне.');
    } catch (error) {
      notify(
        error instanceof Error ? error.message : 'Не удалось открыть окно добавления аккаунта.'
      );
    }
  }

  async function handleRemoveSavedAccount(userId: string, e: MouseEvent) {
    e.stopPropagation();
    try {
      const res = await window.orbit.removeAccount(userId);
      setHome((prev) => ({ ...prev, accounts: res.accounts }));
      notify('Аккаунт удалён из списка.');
    } catch {}
  }

  async function signOut() {
    setAccountMenuOpen(false);
    try {
      const res = await window.orbit.logout();
      setSearchResults([]);
      setUserSearchResults([]);
      setSearchQuery('');
      setSearchValue('');
      setPage('home');
      if (res.accounts && res.accounts.length > 0) {
        notify('Выход выполнен. Переключаемся на сохранённый аккаунт…');
        await checkAuth();
      } else {
        setHome({ ...EMPTY_HOME, accounts: [] });
        notify('Выход из аккаунта выполнен.');
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось выйти из аккаунта.');
    }
  }

  async function executePlaceSearch(queryText: string) {
    const query = queryText.trim();
    setPage('games');
    setSearchQuery(query);
    setSearchSuggestions([]);
    setSearchError('');
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const genreQueries = selectedGenres
        .map((id) => GENRE_OPTIONS.find((g) => g.id === id)?.query || id)
        .filter(Boolean);
      const results = await window.orbit.discoverGames({
        query,
        genres: genreQueries,
        category: catalogCategory
      });
      setSearchResults(results);
      if (!results.length) setSearchError('Плейсы по этому запросу не найдены.');
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Не удалось выполнить поиск.');
    } finally {
      setSearching(false);
    }
  }

  async function searchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await executePlaceSearch(searchValue);
  }

  async function handleSearchUsersSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = userSearchInput.trim();
    if (q.length < 2) return;
    setSearchingUsers(true);
    setFriendsSection('search');
    try {
      const users = await window.orbit.searchUsers(q);
      setUserSearchResults(users);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось найти игроков.');
    } finally {
      setSearchingUsers(false);
    }
  }

  async function handleSearchGroupsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const q = groupSearchInput.trim();
    if (q.length < 2) return;
    setSearchingGroups(true);
    setGroupsTab('search');
    try {
      const groups = await window.orbit.searchGroups(q);
      setGroupSearchResults(groups || []);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось выполнить поиск групп.');
    } finally {
      setSearchingGroups(false);
    }
  }

  async function handleSendFriendRequest(targetUser: OrbitSearchedUser | OrbitUserProfile) {
    const newOutItem: OrbitOutgoingRequest = {
      id: String(targetUser.id),
      username: String(targetUser.username || ''),
      displayName: String(targetUser.displayName || targetUser.username || ''),
      avatarUrl: String(targetUser.avatarUrl || ''),
      sentAt: new Date().toISOString()
    };

    setUserSearchResults((prev) =>
      prev.map((u) => (u.id === targetUser.id ? { ...u, requestSent: true } : u))
    );
    setHome((prev) => {
      const filtered = (prev.outgoingRequests || []).filter((o) => String(o.id) !== newOutItem.id);
      return {
        ...prev,
        outgoingRequests: [newOutItem, ...filtered]
      };
    });

    try {
      const res = await window.orbit.sendFriendRequest(targetUser);
      if (res?.outgoing) {
        setHome((prev) => ({
          ...prev,
          outgoingRequests: res.outgoing,
          incomingRequests: res.incoming ?? prev.incomingRequests
        }));
      }
      if (res?.autoAccepted) {
        notify(`Встречный запрос принят: @${targetUser.username} добавлен в друзья`);
        void refreshHome(true);
      } else {
        notify(`Заявка в друзья отправлена @${targetUser.username}`);
        void refreshFriendRequestsQuick();
      }
    } catch (error) {
      setUserSearchResults((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, requestSent: false } : u))
      );
      setHome((prev) => ({
        ...prev,
        outgoingRequests: (prev.outgoingRequests || []).filter(
          (o) => String(o.id) !== newOutItem.id
        )
      }));
      notify(error instanceof Error ? error.message : 'Не удалось отправить заявку в друзья.');
    }
  }

  async function handleAcceptRequest(userId: string) {
    const acceptedReq = (home.incomingRequests || []).find((r) => String(r.id) === String(userId));
    setHome((prev) => ({
      ...prev,
      incomingRequests: (prev.incomingRequests || []).filter(
        (r) => String(r.id) !== String(userId)
      ),
      outgoingRequests: (prev.outgoingRequests || []).filter(
        (o) => String(o.id) !== String(userId)
      )
    }));

    try {
      const res = await window.orbit.acceptFriendRequest(userId);
      setHome((prev) => ({
        ...prev,
        outgoingRequests: res?.outgoing ?? prev.outgoingRequests,
        incomingRequests: res?.incoming ?? prev.incomingRequests,
        friends:
          acceptedReq && !prev.friends.some((f) => String(f.id) === String(userId))
            ? [
                {
                  id: acceptedReq.id,
                  username: acceptedReq.username,
                  displayName: acceptedReq.displayName,
                  avatarUrl: acceptedReq.avatarUrl,
                  presenceType: 0,
                  isOnline: false,
                  inGame: false,
                  gameName: '',
                  gameIcon: '',
                  placeId: '',
                  gameId: '',
                  universeId: ''
                },
                ...prev.friends
              ]
            : prev.friends
      }));
      notify('Запрос в друзья принят');
      void refreshHome(true);
    } catch (error) {
      void refreshFriendRequestsQuick();
      notify(error instanceof Error ? error.message : 'Не удалось принять запрос.');
    }
  }

  async function handleDeclineRequest(userId: string) {
    setHome((prev) => ({
      ...prev,
      incomingRequests: (prev.incomingRequests || []).filter(
        (r) => String(r.id) !== String(userId)
      )
    }));
    try {
      const res = await window.orbit.declineFriendRequest(userId);
      if (res?.incoming) {
        setHome((prev) => ({ ...prev, incomingRequests: res.incoming }));
      }
      notify('Запрос в друзья отклонён.');
    } catch (error) {
      void refreshFriendRequestsQuick();
      notify(error instanceof Error ? error.message : 'Не удалось отклонить запрос.');
    }
  }

  async function handleUnfriend(userId: string, displayName: string) {
    if (
      settings.confirmBeforeUnfriend !== false &&
      !window.confirm(`Удалить ${displayName} из списка друзей?`)
    ) {
      return;
    }
    setHome((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => String(f.id) !== String(userId))
    }));
    try {
      await window.orbit.unfriend(userId);
      notify(`${displayName} удалён из друзей.`);
      void refreshHome(true);
    } catch (error) {
      void refreshHome(true);
      notify(error instanceof Error ? error.message : 'Не удалось удалить из друзей.');
    }
  }

  async function handleRemoveOutgoing(userId: string) {
    setHome((prev) => ({
      ...prev,
      outgoingRequests: (prev.outgoingRequests || []).filter(
        (o) => String(o.id) !== String(userId)
      )
    }));
    try {
      const res = await window.orbit.removeOutgoingRequest(userId);
      setHome((prev) => ({ ...prev, outgoingRequests: res.outgoing }));
      notify('Заявка убрана из списка.');
    } catch {}
  }

  async function playGame(
    game: OrbitGame,
    options: {
      gameId?: string;
      followUserId?: string;
      privateServerLinkCode?: string;
      accessCode?: string;
      vipServerId?: string;
      avoidFriends?: boolean;
      launchAccountUserId?: string;
    } = {}
  ) {
    const busyKey = game.placeId || options.followUserId || 'launch';
    setLaunchingId(busyKey);
    try {
      notify(
        options.avoidFriends
          ? `Подбираем сервер без друзей и запускаем «${game.name}»…`
          : options.accessCode || options.privateServerLinkCode || options.vipServerId
          ? `Входим на приватный сервер «${game.name}»…`
          : `Запускаем «${game.name}» в Roblox Player…`
      );
      if (options.gameId) {
        setLastServerId(options.gameId);
      }
      const result = await window.orbit.launchGame({
        placeId: game.placeId,
        universeId: game.universeId,
        gameId: options.gameId || '',
        followUserId: options.followUserId || '',
        privateServerLinkCode: options.privateServerLinkCode || '',
        accessCode: options.accessCode || '',
        vipServerId: options.vipServerId || '',
        avoidFriends: Boolean(options.avoidFriends),
        launchAccountUserId: options.launchAccountUserId || '',
        game
      });
      setSelectedGame(null);
      if (result.activeGame) {
        setHome((prev) => ({ ...prev, activeGame: result.activeGame }));
      }
      window.setTimeout(() => {
        void refreshHome(true);
      }, 2500);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось запустить Roblox Player.');
    } finally {
      setLaunchingId('');
    }
  }

  async function joinFriend(friend: {
    id: string;
    displayName: string;
    inGame: boolean;
    placeId: string;
    gameId: string;
    universeId: string;
    gameName: string;
    gameIcon?: string;
  }) {
    if (!friend.inGame) return;
    const game: OrbitGame = {
      universeId: friend.universeId || friend.placeId || friend.id,
      placeId: friend.placeId || '',
      name: friend.gameName || `Игра ${friend.displayName}`,
      creator: '',
      playing: null,
      visits: null,
      iconUrl: friend.gameIcon || ''
    };
    await playGame(game, {
      gameId: friend.gameId || '',
      followUserId: friend.id
    });
  }

  function openFriendGameDetails(friend: OrbitFriend) {
    if (!friend.placeId && !friend.universeId) return;
    const game: OrbitGame = {
      universeId: friend.universeId || friend.placeId,
      placeId: friend.placeId || friend.universeId,
      name: friend.gameName || 'Плейс друга',
      creator: '',
      playing: null,
      visits: null,
      iconUrl: friend.gameIcon || ''
    };
    void openGameDetails(game);
  }

  async function handleToggleFavoriteGame(game: OrbitGame | OrbitGameDetails) {
    const isFavProp = 'isFavorited' in game ? game.isFavorited : undefined;
    const currentlyFav = Boolean(
      isFavProp ?? home.favorites.some((f) => String(f.universeId) === String(game.universeId))
    );
    const nextFav = !currentlyFav;

    // Optimistic update for favorites list & open game details modal
    setHome((prev) => {
      const exists = prev.favorites.some((f) => String(f.universeId) === String(game.universeId));
      const nextFavorites = nextFav
        ? exists
          ? prev.favorites
          : [game, ...prev.favorites]
        : prev.favorites.filter((f) => String(f.universeId) !== String(game.universeId));
      return { ...prev, favorites: nextFavorites };
    });
    setGameDetails((prev) =>
      prev && String(prev.universeId) === String(game.universeId)
        ? { ...prev, isFavorited: nextFav }
        : prev
    );

    try {
      await window.orbit.toggleFavorite({
        universeId: game.universeId,
        isFavorited: nextFav
      });
      notify(
        nextFav ? `«${game.name}» добавлен в избранное` : `«${game.name}» убран из избранного`
      );
      void refreshHome(true);
    } catch (error) {
      void refreshHome(true);
      notify(error instanceof Error ? error.message : 'Не удалось изменить статус избранного.');
    }
  }

  async function handleRemoveRecentGame(game: OrbitGame) {
    setHome((prev) => ({
      ...prev,
      recent: prev.recent.filter(
        (r) =>
          String(r.universeId) !== String(game.universeId) &&
          String(r.placeId) !== String(game.placeId)
      )
    }));
    try {
      const res = await window.orbit.removeRecentGame({
        universeId: game.universeId,
        placeId: game.placeId
      });
      if (res?.recent) {
        setHome((prev) => ({ ...prev, recent: res.recent! }));
      }
      notify(`«${game.name}» удалён из недавних.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось удалить плейс из недавних.');
    }
  }

  async function handleVoteGame(game: OrbitGameDetails, voteVal: boolean) {
    const nextVote = game.userVote === voteVal ? null : voteVal;
    try {
      const res = await window.orbit.voteGame({
        universeId: game.universeId,
        vote: nextVote
      });
      setGameDetails((prev) =>
        prev
          ? {
              ...prev,
              userVote: res.userVote,
              upVotes: res.upVotes ?? prev.upVotes,
              downVotes: res.downVotes ?? prev.downVotes
            }
          : prev
      );
      notify(
        nextVote === true
          ? 'Оценка «Нравится» сохранена'
          : nextVote === false
          ? 'Оценка «Не нравится» сохранена.'
          : 'Оценка убрана.'
      );
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : 'Чтобы оценить плейс, нужно сначала зайти в него в Roblox.'
      );
    }
  }

  async function persistPartialSettings(
    partial: Partial<OrbitSettings>,
    quietToast = false
  ): Promise<boolean> {
    try {
      const updated = await window.orbit.saveSettings(partial);
      if (partial.language !== undefined) {
        setActiveClientLanguage(partial.language === 'en' ? 'en' : 'ru');
      }
      setSettings(updated);
      if (!quietToast) notify('Настройки сохранены.');
      return true;
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось сохранить настройки.');
      return false;
    }
  }

  async function savePartialSettings(
    partial: Partial<OrbitSettings>,
    quietToast = false
  ): Promise<void> {
    await persistPartialSettings(partial, quietToast);
  }

  async function updateSetting<K extends keyof OrbitSettings>(
    key: K,
    value: OrbitSettings[K],
    quietToast = false
  ) {
    const saved = await persistPartialSettings({ [key]: value }, quietToast);
    if (saved && key === 'preferredLocale' && authenticated) {
      void refreshHome();
    }
  }

  async function updateRobloxSetting<K extends keyof OrbitRobloxGameSettings>(
    key: K,
    value: OrbitRobloxGameSettings[K]
  ) {
    setSettings((prev) => ({
      ...prev,
      launchFullscreen: key === 'fullscreen' ? Boolean(value) : prev.launchFullscreen,
      robloxGame: {
        ...(prev.robloxGame || DEFAULT_ROBLOX_SETTINGS),
        [key]: value
      }
    }));

    const existingTimer = robloxSettingSaveTimersRef.current.get(key);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      robloxSettingSaveTimersRef.current.delete(key);
    }

    const saveValue = async () => {
      try {
        const savedRoblox = await window.orbit.saveRobloxGameSettings({ [key]: value });
        setSettings((prev) => ({
          ...prev,
          launchFullscreen: key === 'fullscreen'
            ? Boolean(savedRoblox.fullscreen)
            : prev.launchFullscreen,
          robloxGame: {
            ...(prev.robloxGame || DEFAULT_ROBLOX_SETTINGS),
            [key]: savedRoblox[key]
          }
        }));
        notify('Настройка игры применена к Roblox Player.');
      } catch (error) {
        notify(error instanceof Error ? error.message : 'Не удалось сохранить настройку Roblox.');
      }
    };

    const shouldDebounce = [
      'graphicsQualityLevel',
      'preferredTransparency',
      'masterVolume',
      'mouseSensitivity',
      'hapticStrength'
    ].includes(String(key));
    if (!shouldDebounce) {
      await saveValue();
      return;
    }

    const timer = window.setTimeout(() => {
      robloxSettingSaveTimersRef.current.delete(key);
      void saveValue();
    }, 180);
    robloxSettingSaveTimersRef.current.set(key, timer);
  }

  async function resetRobloxGameSettings() {
    if (!window.confirm('Сбросить только настройки игры Roblox к исходным значениям?')) return;
    for (const timer of robloxSettingSaveTimersRef.current.values()) {
      window.clearTimeout(timer);
    }
    robloxSettingSaveTimersRef.current.clear();
    try {
      const savedRoblox = await window.orbit.saveRobloxGameSettings(DEFAULT_ROBLOX_SETTINGS);
      setSettings((prev) => ({
        ...prev,
        launchFullscreen: Boolean(savedRoblox.fullscreen),
        robloxGame: { ...DEFAULT_ROBLOX_SETTINGS, ...savedRoblox }
      }));
      notify('Настройки Roblox восстановлены по умолчанию.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось сбросить настройки Roblox.');
    }
  }

  async function handlePickBackgroundImage() {
    try {
      const res = await window.orbit.pickBackgroundImage();
      if (res.error) {
        notify(res.error);
        return;
      }
      if (!res.canceled && res.dataUrl) {
        const updated = await window.orbit.getSettings();
        setSettings(updated);
        notify('Фоновое изображение установлено');
      }
    } catch {
      notify('Не удалось выбрать фоновое изображение.');
    }
  }

  async function handleResetAllSettings() {
    if (!window.confirm('Сбросить все настройки Astra Roblox и оформления к значениям по умолчанию?')) {
      return;
    }
    try {
      const reset = await window.orbit.resetSettings();
      setActiveClientLanguage('ru');
      setSettings(reset);
      notify('Настройки сброшены по умолчанию.');
    } catch {
      notify('Не удалось сбросить настройки.');
    }
  }

  function moveHomeSection(index: number, direction: -1 | 1) {
    const list = [...(settings.homeSections || DEFAULT_HOME_SECTIONS)];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIdx];
    list[targetIdx] = temp;
    void updateSetting('homeSections', list, true);
  }

  function toggleHomeSectionEnabled(id: OrbitHomeSectionId) {
    const list = (settings.homeSections || DEFAULT_HOME_SECTIONS).map((item) =>
      item.id === id ? { ...item, enabled: !item.enabled } : item
    );
    void updateSetting('homeSections', list, true);
  }

  async function handlePickPlayerPath() {
    try {
      const res = await window.orbit.pickPlayerPath();
      if (!res.canceled && res.path) {
        await refreshPlayerStatus();
        notify('Путь к Roblox Player обновлён.');
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Не удалось выбрать путь.');
    }
  }

  async function handleClearCache() {
    try {
      await window.orbit.clearCache();
      notify('Кэш миниатюр очищен.');
      await refreshHome();
    } catch {
      notify('Не удалось очистить кэш.');
    }
  }

  function scrollFriendsStrip(direction: 'left' | 'right') {
    if (!friendsStripRef.current) return;
    friendsStripRef.current.scrollBy({
      left: direction === 'left' ? -520 : 520,
      behavior: 'smooth'
    });
  }

  function toggleGenreCheckbox(genreId: string) {
    setSelectedGenres((prev) =>
      prev.includes(genreId) ? prev.filter((g) => g !== genreId) : [...prev, genreId]
    );
  }

  const displayedCatalogGames = useMemo(() => {
    const base = searchQuery
      ? searchResults
      : filteredCatalogGames !== null
      ? filteredCatalogGames
      : home.recommendations;

    const filtered = base.filter((g) => {
      if (minOnlineFilter > 0 && (g.playing ?? 0) < minOnlineFilter) return false;
      if (minRatingFilter > 0) {
        const up = g.upVotes ?? 0;
        const down = g.downVotes ?? 0;
        const pct = up + down > 0 ? Math.round((up / (up + down)) * 100) : 0;
        if (pct < minRatingFilter) return false;
      }
      return true;
    });

    if (catalogSort === 'popular') return filtered;
    const copy = [...filtered];
    if (catalogSort === 'playing') {
      copy.sort((a, b) => (b.playing ?? -1) - (a.playing ?? -1));
    } else if (catalogSort === 'rating') {
      const rate = (g: OrbitGame) => {
        const up = g.upVotes ?? 0;
        const down = g.downVotes ?? 0;
        return up + down > 0 ? up / (up + down) : -1;
      };
      copy.sort((a, b) => rate(b) - rate(a));
    } else if (catalogSort === 'visits') {
      copy.sort((a, b) => (b.visits ?? -1) - (a.visits ?? -1));
    }
    return copy;
  }, [
    searchQuery,
    searchResults,
    filteredCatalogGames,
    home.recommendations,
    minOnlineFilter,
    minRatingFilter,
    catalogSort
  ]);

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    return home.friends.filter((f) => {
      if (friendStatusFilter === 'playing' && !f.inGame) return false;
      if (friendStatusFilter === 'online' && !f.isOnline) return false;
      if (friendStatusFilter === 'offline' && f.isOnline) return false;
      if (!q) return true;
      return (
        f.displayName.toLowerCase().includes(q) ||
        f.username.toLowerCase().includes(q) ||
        (f.gameName && f.gameName.toLowerCase().includes(q))
      );
    });
  }, [home.friends, friendStatusFilter, friendSearch]);

  /**
   * Adaptive Theme & Contrast Engine (Requirement #6):
   * Automatically switches all text, borders, inputs, and surfaces between light and dark contrast
   * based on the luminance of the chosen background theme or custom color!
   */
  const { customThemeStyle, isLightTheme } = useMemo(() => {
    const vars: Record<string, string> = {};

    const surfAlpha = Math.max(0.35, Math.min(1, (settings.surfaceOpacity ?? 88) / 100));
    const presetBg = BG_PRESETS.find((b) => b.id === settings.themeBg);
    const baseHex =
      settings.themeBg === 'custom'
        ? settings.customBgColor || '#090909'
        : presetBg?.bg || '#090909';

    const bgLum =
      settings.bgMode === 'image'
        ? 0.1
        : settings.bgMode === 'gradient'
        ? (getHexLuminance(settings.customBgColor || baseHex) +
            getHexLuminance(settings.customBgColor2 || '#161b26')) /
          2
        : getHexLuminance(baseHex);

    const lightMode = bgLum > 0.52;

    const sidebarHex =
      settings.themeBg === 'custom'
        ? adjustHexBrightness(baseHex, lightMode ? 12 : 6)
        : presetBg?.sidebar || (lightMode ? '#ffffff' : '#0d0d0d');
    const surfaceHex =
      settings.themeBg === 'custom'
        ? adjustHexBrightness(baseHex, lightMode ? 18 : 12)
        : presetBg?.surface || (lightMode ? '#ffffff' : '#111111');
    const surface2Hex =
      settings.themeBg === 'custom'
        ? adjustHexBrightness(baseHex, lightMode ? -10 : 20)
        : presetBg?.surface2 || (lightMode ? '#e9edf4' : '#161616');
    const surface3Hex = adjustHexBrightness(surface2Hex, lightMode ? -10 : 10);

    // Accent color computation from the 2 sliders (Hue + Lightness)
    const hueVal = Number.isFinite(settings.accentHue) ? Number(settings.accentHue) : accentHue;
    const lightVal = Number.isFinite(settings.accentLightness)
      ? Number(settings.accentLightness)
      : accentLightness;
    const resolvedAccent = settings.customAccentColor || hslToHex(hueVal, 88, lightVal);
    const accLum = getHexLuminance(resolvedAccent);
    const resolvedAccentFg = accLum > 0.56 ? '#0d0d0d' : '#ffffff';

    const resolvedSidebarWidth = Math.max(
      180,
      Math.min(320, settings.compactSidebar
        ? Math.min(Number(settings.sidebarWidth ?? 248), 210)
        : Number(settings.sidebarWidth ?? 248))
    );
    const resolvedSidebarHeight = Math.max(64, Math.min(116, Number(settings.sidebarHeight ?? 76)));
    vars['--sidebar-width'] = `${resolvedSidebarWidth}px`;
    vars['--sidebar-height'] = `${resolvedSidebarHeight}px`;
    vars['--accent'] = resolvedAccent;
    vars['--accent-fg'] = resolvedAccentFg;
    vars['--bg'] = baseHex;
    vars['--sidebar'] =
      settings.bgMode !== 'solid' || surfAlpha < 0.99
        ? rgbaFromHex(sidebarHex, Math.min(1, surfAlpha + 0.05))
        : sidebarHex;
    vars['--surface'] =
      settings.bgMode !== 'solid' || surfAlpha < 0.99
        ? rgbaFromHex(surfaceHex, surfAlpha)
        : surfaceHex;
    vars['--surface-2'] =
      settings.bgMode !== 'solid' || surfAlpha < 0.99
        ? rgbaFromHex(surface2Hex, Math.min(1, surfAlpha + 0.04))
        : surface2Hex;
    vars['--surface-3'] = surface3Hex;

    if (lightMode) {
      vars['--text'] = '#111520';
      vars['--text-2'] = '#2b3242';
      vars['--muted'] = '#566074';
      vars['--muted-2'] = '#727c90';
      vars['--line'] = 'rgba(15, 23, 42, 0.15)';
      vars['--line-soft'] = 'rgba(15, 23, 42, 0.09)';
      vars['--surface-hover'] = 'rgba(15, 23, 42, 0.06)';
      vars['--topbar-bg'] = 'rgba(255, 255, 255, 0.88)';
      vars['--modal-bg'] = '#ffffff';
      vars['--input-bg'] = '#eef1f6';
    } else {
      vars['--text'] = '#f4f4f4';
      vars['--text-2'] = '#d4d4d4';
      vars['--muted'] = '#8a8a8a';
      vars['--muted-2'] = '#686868';
      vars['--line'] = '#2b2b2b';
      vars['--line-soft'] = '#1f1f1f';
      vars['--surface-hover'] = '#222222';
      vars['--topbar-bg'] = 'rgba(10, 10, 12, 0.86)';
      vars['--modal-bg'] = '#101012';
      vars['--input-bg'] = '#141416';
    }

    if (settings.bgMode === 'gradient') {
      const c1 = settings.customBgColor || baseHex;
      const c2 = settings.customBgColor2 || '#161b26';
      const angle = Number.isFinite(settings.bgGradientAngle) ? settings.bgGradientAngle : 135;
      vars['--app-bg-image'] = `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 100%)`;
    } else {
      vars['--app-bg-image'] = 'none';
    }

    return { customThemeStyle: vars as CSSProperties, isLightTheme: lightMode };
  }, [settings]);

  if (checkingAuth) {
    return (
      <div className="boot-screen">
        <BrandMark />
        <div className="boot-name">Astra Roblox</div>
        <div className="boot-caption">Подключаемся к аккаунту Roblox…</div>
        <div className="boot-spinner" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <LoginScreen
        onLogin={beginLogin}
        onCookieLogin={(c) => void handleCookieLogin(c)}
        busy={loginBusy}
        toast={toast}
        savedAccounts={home.accounts || []}
        onSelectAccount={(id) => void handleSwitchAccount(id)}
      />
    );
  }

  const user = home.user!;
  const savedAccounts =
    home.accounts && home.accounts.length > 0
      ? home.accounts
      : [
          {
            id: user.id,
            username: user.username,
            displayName: user.displayName,
            avatarUrl: user.avatarUrl,
            partition: ''
          }
        ];
  const friendIdsSet = new Set(home.friends.map((f) => f.id));
  const outgoingIdsSet = new Set((home.outgoingRequests || []).map((o) => o.id));
  const incomingIdsSet = new Set((home.incomingRequests || []).map((i) => i.id));
  const favUniverseIdsSet = new Set(home.favorites.map((g) => g.universeId));

  const pageTitleMap: Record<Page, string> = {
    home:
      homeSubView === 'recent'
        ? 'Недавние плейсы'
        : homeSubView === 'favorites'
        ? 'Избранные плейсы'
        : 'Главная',
    games: searchQuery ? `Поиск: ${searchQuery}` : 'Плейсы',
    avatar: 'Редактор скина и гардероб',
    catalog: 'Магазин предметов (Catalog)',
    friends: 'Друзья',
    groups: 'Группы и сообщества',
    stats: 'Статистика аккаунта',
    settings: 'Настройки'
  };

  const orderedHomeSections = settings.homeSections?.length
    ? settings.homeSections
    : DEFAULT_HOME_SECTIONS;

  const robloxGame = settings.robloxGame || DEFAULT_ROBLOX_SETTINGS;

  const themeClass = [
    isLightTheme ? 'theme-mode-light' : 'theme-mode-dark',
    `theme-accent-${settings.themeAccent || 'silver'}`,
    `theme-bg-${settings.themeBg || 'obsidian'}`,
    `density-${settings.cardDensity || 'normal'}`,
    `radius-${settings.uiRadius || 'normal'}`,
    `font-${settings.uiFont || 'inter'}`,
    settings.compactSidebar ? 'compact-sidebar' : '',
    `sidebar-position-${settings.sidebarPosition || 'left'}`,
    settings.uiAnimations === false ? 'no-animations' : '',
    ecoMode !== 'active' && settings.backgroundOptimization !== false ? `eco-mode-${ecoMode}` : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`app-shell ${themeClass}`} style={customThemeStyle}>
      {settings.bgMode === 'image' && settings.customBgImage && (
        <div className="custom-wallpaper-layer" aria-hidden="true">
          <div
            className="custom-wallpaper-img"
            style={{
              backgroundImage: `url("${settings.customBgImage}")`,
              filter: `blur(${settings.bgImageBlur ?? 8}px)`
            }}
          />
          <div
            className="custom-wallpaper-dim"
            style={{
              background: `rgba(5, 6, 8, ${Math.max(0.1, Math.min(0.95, (settings.bgImageDim ?? 65) / 100))})`
            }}
          />
        </div>
      )}



      <aside className="sidebar">
        <div className="sidebar-brand">
          <BrandMark />
          <div>
            <strong>Astra Roblox</strong>
          </div>
        </div>

        <nav className="side-nav" aria-label="Навигация">
          <button
            className={`nav-item${page === 'home' ? ' active' : ''}`}
            onClick={() => navigateToPage('home')}
          >
            <Icon name="home" />
            <span>Главная</span>
          </button>
          <button
            className={`nav-item${page === 'games' ? ' active' : ''}`}
            onClick={() => navigateToPage('games')}
          >
            <Icon name="gamepad" />
            <span>Плейсы</span>
          </button>
          <button
            className={`nav-item${page === 'avatar' ? ' active' : ''}`}
            onClick={() => navigateToPage('avatar')}
          >
            <Icon name="shirt" />
            <span>Редактор скина</span>
          </button>
          <button
            className={`nav-item${page === 'catalog' ? ' active' : ''}`}
            onClick={() => navigateToPage('catalog')}
          >
            <Icon name="shopping-bag" />
            <span>Магазин</span>
          </button>
          <button
            className={`nav-item${page === 'friends' ? ' active' : ''}`}
            onClick={() => navigateToPage('friends')}
          >
            <Icon name="users" />
            <span>Друзья</span>
            {incomingRequestsCount > 0 ? (
              <em className="nav-badge request">{incomingRequestsCount}</em>
            ) : onlineFriends > 0 ? (
              <em className="nav-badge online">{onlineFriends}</em>
            ) : null}
          </button>
          <button
            className={`nav-item${page === 'groups' ? ' active' : ''}`}
            onClick={() => navigateToPage('groups')}
          >
            <Icon name="shield" />
            <span>Группы</span>
            {(myGroups.length || home.groupsCount || 0) > 0 && (
              <em className="nav-badge">{myGroups.length || home.groupsCount}</em>
            )}
          </button>
          <button
            className={`nav-item${page === 'stats' ? ' active' : ''}`}
            onClick={() => navigateToPage('stats')}
          >
            <Icon name="bar-chart" />
            <span>Статистика</span>
          </button>
          <button
            className={`nav-item${page === 'settings' ? ' active' : ''}`}
            onClick={() => navigateToPage('settings')}
          >
            <Icon name="sliders" />
            <span>Настройки</span>
          </button>
        </nav>

        <div className="sidebar-spacer" />

        <div
          className={`player-status-card${
            home.activeGame
              ? ' active-playing'
              : playerStatus.installed
              ? ' ready'
              : ' missing'
          }`}
        >
          <div className="player-status-icon">
            <Icon name={home.activeGame ? 'gamepad' : 'monitor'} size={17} />
          </div>
          <div className="player-status-copy">
            <strong>
              {home.activeGame
                ? home.activeGame.runningCount && home.activeGame.runningCount > 1
                  ? `${home.activeGame.name} (${home.activeGame.runningCount} окна)`
                  : home.activeGame.name
                : 'Roblox Player'}
            </strong>
            <span>
              {home.activeGame
                ? home.activeGame.status === 'launching'
                  ? 'Запуск процесса…'
                  : home.activeGame.status === 'joining'
                  ? 'Вход на сервер…'
                  : `В игре · ${formatClock(sessionElapsedSec)}`
                : playerStatus.installed === null
                ? 'Проверка…'
                : playerStatus.updateAvailable
                ? 'Доступно обновление'
                : 'Готов к запуску'}
            </span>
          </div>
          <span className="player-status-dot" />
        </div>

        <div className="sidebar-user-container" ref={accountMenuRef}>
          {accountMenuOpen && (
            <div className="account-switcher-popup">
              <div className="account-switcher-header">
                <span>Аккаунты Roblox</span>
                <small>{savedAccounts.length}</small>
              </div>

              <div className="account-switcher-list">
                {savedAccounts.map((acc) => {
                  const isCurrent = String(acc.id) === String(user.id);
                  return (
                    <div
                      key={acc.id}
                      className={`account-switcher-item${isCurrent ? ' active' : ''}`}
                      onClick={() => {
                        if (isCurrent) {
                          setAccountMenuOpen(false);
                          setSelectedUserId(user.id);
                        } else {
                          void handleSwitchAccount(acc.id);
                        }
                      }}
                    >
                      <SmartImage
                        src={acc.avatarUrl}
                        entityType="avatar"
                        entityId={acc.id}
                        fallbackText={acc.displayName || acc.username}
                        className="account-switcher-avatar"
                      />
                      <div className="account-switcher-copy">
                        <strong className="name-with-badge">
                          <span>{acc.displayName || acc.username}</span>
                          {acc.hasVerifiedBadge && <VerifiedBadge size={13} />}
                        </strong>
                        <span>@{acc.username}</span>
                      </div>
                      {isCurrent ? (
                        <span className="account-active-check" title="Активный аккаунт">
                          <Icon name="check" size={14} />
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="account-remove-btn"
                          title="Убрать из списка"
                          onClick={(e) => void handleRemoveSavedAccount(acc.id, e)}
                        >
                          <Icon name="x" size={12} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="account-switcher-footer">
                <button
                  type="button"
                  className="account-action-btn logout"
                  onClick={() => void signOut()}
                >
                  <Icon name="logout" size={14} />
                  <span>Выйти</span>
                </button>
                <button
                  type="button"
                  className="account-action-btn add"
                  onClick={() => void handleAddAccount()}
                >
                  <Icon name="plus" size={14} />
                  <span>Добавить аккаунт</span>
                </button>
              </div>
            </div>
          )}

          <div className="sidebar-user">
            <div
              className="sidebar-user-main"
              onClick={() => setSelectedUserId(user.id)}
              title="Открыть мой профиль"
            >
              <SmartImage
                src={user.avatarUrl}
                entityType="avatar"
                entityId={user.id}
                fallbackText={user.displayName || user.username}
                className="sidebar-user-avatar"
              />
              <div className="sidebar-user-copy">
                <strong className="name-with-badge">
                  <span>{user.displayName || user.username}</span>
                  {user.hasVerifiedBadge && <VerifiedBadge size={13} />}
                </strong>
                <span>@{user.username}</span>
              </div>
            </div>
            <button
              type="button"
              className={`icon-button user-menu-trigger${accountMenuOpen ? ' open' : ''}`}
              title="Сменить аккаунт"
              onClick={() => setAccountMenuOpen((open) => !open)}
            >
              <Icon name={accountMenuOpen ? 'chevron-down' : 'chevron-up'} size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">
            <span className="topbar-breadcrumb">Astra</span>
            <Icon name="arrow-right" size={13} />
            <strong>{pageTitleMap[page]}</strong>
          </div>

          <form className="global-search" onSubmit={searchSubmit}>
            <Icon name="search" size={15} />
            <input
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Поиск плейсов"
              aria-label="Поиск плейсов"
            />
            {searchValue && (
              <button
                type="button"
                className="search-clear"
                onClick={() => {
                  setSearchValue('');
                  setSearchQuery('');
                  setSearchResults([]);
                  setSearchSuggestions([]);
                  setSearchError('');
                }}
                aria-label="Очистить поиск"
              >
                <Icon name="x" size={14} />
              </button>
            )}

            {searchSuggestions.length > 0 && (
              <div className="search-suggestions">
                {searchSuggestions.map((game) => (
                  <div key={game.universeId} className="search-suggestion-row">
                    <button
                      type="button"
                      className="search-suggestion-main"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => chooseSearchSuggestion(game)}
                    >
                      <SmartImage
                        src={game.iconUrl}
                        entityType="icon"
                        entityId={game.universeId}
                        fallbackText={game.name}
                        className="search-suggestion-img"
                      />
                      <span>
                        <strong>{game.name}</strong>
                        <small>
                          {game.playing != null
                            ? `${formatCompact(game.playing)} играют`
                            : game.creator || 'Roblox Experience'}
                        </small>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="search-suggestion-play"
                      title="Играть"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setSearchSuggestions([]);
                        void playGame(game);
                      }}
                    >
                      <Icon name="play" size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>

          <div className="topbar-actions">
            {ecoMode !== 'active' && settings.backgroundOptimization !== false && (
              <span
                className="eco-active-pill"
                title="Окно не в фокусе: включён энергосберегающий режим (таймер игры продолжает работать в реальном времени)"
              >
                <Icon name="zap" size={12} />
                <span>Эко-режим</span>
              </span>
            )}
            {home.robuxBalance != null && (
              <button
                type="button"
                className="topbar-robux-pill"
                title="Ваш баланс Robux — нажмите для перехода к статистике и финансам"
                onClick={() => navigateToPage('stats')}
              >
                <RobuxIcon size={14} />
                <strong>{home.robuxBalance.toLocaleString(getClientLocale())}</strong>
              </button>
            )}
            {page === 'home' && (
              <button
                type="button"
                className="section-link-btn"
                title="Настроить порядок и видимость разделов главной страницы"
                onClick={() => {
                  setSettingsTab('home-layout');
                  navigateToPage('settings');
                }}
              >
                <Icon name="layers" size={13} />
                <span>Слои меню</span>
              </button>
            )}
            <button
              className="icon-button refresh-icon-button"
              onClick={() => {
                void refreshHome();
                void refreshPlayerStatus();
              }}
              disabled={refreshing}
              title="Обновить"
            >
              <Icon name="refresh" size={16} />
            </button>
          </div>
        </header>

        <main className="page-content">
          {home.activeGame && (
            <div className={`active-session-banner state-${home.activeGame.status}`}>
              <div className="active-session-left">
                <span className="active-session-pulse" />
                <SmartImage
                  src={home.activeGame.iconUrl}
                  entityType="icon"
                  entityId={home.activeGame.universeId}
                  fallbackText={home.activeGame.name}
                  className="active-session-icon"
                />
                <div>
                  <span className="active-session-label">
                    {home.activeGame.status === 'launching'
                      ? 'Запуск Roblox Player'
                      : home.activeGame.status === 'joining'
                      ? 'Подключение к серверу'
                      : `В игре · ${formatClock(sessionElapsedSec)}${
                          home.activeGame.runningCount && home.activeGame.runningCount > 1
                            ? ` · окон: ${home.activeGame.runningCount}`
                            : ''
                        }`}
                  </span>
                  <strong>{home.activeGame.name}</strong>
                </div>
              </div>
              <div className="active-session-actions">
                <button
                  className="session-btn"
                  onClick={() =>
                    void playGame({
                      universeId: home.activeGame!.universeId,
                      placeId: home.activeGame!.placeId,
                      name: home.activeGame!.name,
                      creator: '',
                      playing: null,
                      visits: null,
                      iconUrl: home.activeGame!.iconUrl || ''
                    })
                  }
                >
                  <Icon name="refresh" size={13} /> Перезайти
                </button>
                <button
                  className="session-btn danger"
                  onClick={() => void stopRunningGame(home.activeGame?.instanceId)}
                >
                  <Icon name="power" size={13} />{' '}
                  {home.activeGame.runningCount && home.activeGame.runningCount > 1
                    ? 'Закрыть окно'
                    : 'Выйти из игры'}
                </button>
              </div>
            </div>
          )}

          {page === 'home' && homeSubView !== 'main' && (
            <section
              key={`home-sub-${homeSubView}`}
              className="subview-page page-view-animated"
            >
              <div className="subview-header-bar">
                <button
                  type="button"
                  className="hero-secondary-btn"
                  onClick={() => {
                    setHomeSubView('main');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <Icon name="chevron-left" size={15} />
                  <span>Назад на Главную</span>
                </button>
              </div>

              {homeSubView === 'recent' ? (
                <GameSection
                  icon="clock"
                  title="Все недавние плейсы"
                  subtitle="Полный список недавно запущенных режимов (ПКМ по карточке — меню и удаление)"
                  games={home.recent}
                  loading={false}
                  launchingId={launchingId}
                  emptyMessage="Вы ещё не запускали плейсы."
                  onSelect={openGameDetails}
                  onQuickPlay={(game) => void playGame(game)}
                  onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, true)}
                />
              ) : (
                <GameSection
                  icon="star"
                  title="Все избранные плейсы"
                  subtitle="Полный список ваших любимых плейсов Roblox"
                  games={home.favorites}
                  loading={false}
                  launchingId={launchingId}
                  emptyMessage="Список избранных плейсов пока пуст."
                  onSelect={openGameDetails}
                  onQuickPlay={(game) => void playGame(game)}
                  onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
                />
              )}
            </section>
          )}

          {page === 'home' && homeSubView === 'main' && (
            <div key="home-main" className="page-view-animated">
              {orderedHomeSections
                .filter((sec) => sec.enabled)
                .map((sec) => {
                  if (sec.id === 'welcome') {
                    return (
                      <section key="welcome" className="welcome-panel compact">
                        <div className="welcome-user-row">
                          <div
                            className="welcome-avatar-click"
                            onClick={() => setSelectedUserId(user.id)}
                            title="Открыть мой профиль"
                          >
                            <SmartImage
                              src={user.avatarUrl}
                              entityType="avatar"
                              entityId={user.id}
                              fallbackText={user.displayName || user.username}
                              className="welcome-avatar"
                            />
                          </div>
                          <div className="welcome-copy">
                            <h1 className="name-with-badge">
                              <span>{user.displayName || user.username}</span>
                              {user.hasVerifiedBadge && (
                                <VerifiedBadge size={20} title="Подтверждённый аккаунт Roblox" />
                              )}
                            </h1>
                            <div className="welcome-metrics">
                              <button
                                className="metric-pill"
                                onClick={() => navigateToPage('friends')}
                              >
                                <span className="metric-dot online" />
                                <strong>{onlineFriends}</strong>
                                <span>в сети</span>
                              </button>
                              <button
                                className="metric-pill"
                                onClick={() => {
                                  setFriendsSection('all');
                                  setFriendStatusFilter('playing');
                                  navigateToPage('friends');
                                }}
                              >
                                <span className="metric-dot playing" />
                                <strong>{inGameFriends}</strong>
                                <span>в игре</span>
                              </button>
                              {incomingRequestsCount > 0 && (
                                <button
                                  className="metric-pill highlight"
                                  onClick={() => {
                                    setFriendsSection('incoming');
                                    navigateToPage('friends');
                                  }}
                                >
                                  <Icon name="user-plus" size={12} />
                                  <strong>{incomingRequestsCount}</strong>
                                  <span>запросов в друзья</span>
                                </button>
                              )}
                              {outgoingRequestsCount > 0 && (
                                <button
                                  className="metric-pill"
                                  onClick={() => {
                                    setFriendsSection('outgoing');
                                    navigateToPage('friends');
                                  }}
                                >
                                  <Icon name="clock" size={12} />
                                  <strong>{outgoingRequestsCount}</strong>
                                  <span>отправлено заявок</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </section>
                    );
                  }

                  if (sec.id === 'friends') {
                    if (settings.hideEmptyHomeSections && home.friends.length === 0 && !loadingHome) {
                      return null;
                    }
                    return (
                      <section key="friends" className="content-section friends-section">
                        <div className="section-heading">
                          <div className="section-title-wrap">
                            <div className="section-icon">
                              <Icon name="users" size={16} />
                            </div>
                            <div>
                              <h2>Друзья ({home.friends.length})</h2>
                              <span>
                                Наведи на друга с известным плейсом или нажми для открытия 3D-профиля
                              </span>
                            </div>
                          </div>
                          <div className="section-controls">
                            <div className="strip-arrows">
                              <button
                                type="button"
                                className="strip-arrow-btn"
                                onClick={() => scrollFriendsStrip('left')}
                                aria-label="Влево"
                              >
                                <Icon name="chevron-left" size={15} />
                              </button>
                              <button
                                type="button"
                                className="strip-arrow-btn"
                                onClick={() => scrollFriendsStrip('right')}
                                aria-label="Вправо"
                              >
                                <Icon name="chevron-right" size={15} />
                              </button>
                            </div>
                            <button
                              className="section-link-btn"
                              onClick={() => navigateToPage('friends')}
                            >
                              <span>Все друзья</span>
                              <Icon name="arrow-right" size={13} />
                            </button>
                          </div>
                        </div>

                        {loadingHome && home.friends.length === 0 ? (
                          <FriendSkeletons />
                        ) : home.friends.length > 0 ? (
                          <div className="friends-strip" ref={friendsStripRef}>
                            {home.friends.map((friend) => (
                              <FriendCard
                                key={friend.id}
                                friend={friend}
                                hideUsername={Boolean(settings.hideFriendUsernamesOnHome)}
                                busy={launchingId === (friend.placeId || friend.id)}
                                onJoin={() => void joinFriend(friend)}
                                onOpenGameDetails={() => openFriendGameDetails(friend)}
                                onOpenProfile={() => setSelectedUserId(friend.id)}
                              />
                            ))}
                          </div>
                        ) : (
                          <EmptyState
                            icon="users"
                            title="Друзья пока не отображаются"
                            text="Перейди во вкладку «Друзья», чтобы найти игроков и отправить заявку."
                          />
                        )}
                      </section>
                    );
                  }

                  if (sec.id === 'recent') {
                    if (settings.hideEmptyHomeSections && home.recent.length === 0) {
                      return null;
                    }
                    if (home.recent.length === 0) return null;
                    return (
                      <GameHorizontalSection
                        key="recent"
                        icon="clock"
                        title="Недавние"
                        subtitle="Продолжить игру с последнего места (ПКМ по карточке — меню и удаление)"
                        games={home.recent}
                        launchingId={launchingId}
                        onSelect={openGameDetails}
                        onQuickPlay={(game) => void playGame(game)}
                        onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, true)}
                        onViewAll={() => {
                          setHomeSubView('recent');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      />
                    );
                  }

                  if (sec.id === 'favorites') {
                    if (settings.hideEmptyHomeSections && home.favorites.length === 0) {
                      return null;
                    }
                    if (home.favorites.length === 0) return null;
                    return (
                      <GameHorizontalSection
                        key="favorites"
                        icon="star"
                        title="Избранное"
                        subtitle="Твои любимые плейсы Roblox (слева новее)"
                        games={home.favorites}
                        launchingId={launchingId}
                        onSelect={openGameDetails}
                        onQuickPlay={(game) => void playGame(game)}
                        onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
                        onViewAll={() => {
                          setHomeSubView('favorites');
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      />
                    );
                  }

                  if (sec.id === 'recommendations') {
                    return (
                      <div key="recommendations">
                        <GameSection
                          icon="compass"
                          title="Рекомендации"
                          subtitle="Бесконечная лента плейсов — листай вниз для подгрузки новых игр"
                          games={home.recommendations}
                          loading={loadingHome && home.recommendations.length === 0}
                          launchingId={launchingId}
                          emptyMessage="Не удалось загрузить рекомендации."
                          onSelect={openGameDetails}
                          onQuickPlay={(game) => void playGame(game)}
                          onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
                        />

                        <div ref={infiniteScrollRef} className="infinite-scroll-sentinel">
                          {loadingMoreRecs ? (
                            <div className="infinite-loading">
                              <div className="boot-spinner" />
                              <span>Подгружаем ещё рекомендации…</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="load-more-servers"
                              onClick={() => void loadMoreRecommendations()}
                            >
                              Загрузить ещё плейсы
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  }

                  return null;
                })}
            </div>
          )}

          {page === 'games' && (
            <section key="page-games" className="games-page page-view-animated">
              <div className="catalog-filter-panel">
                <div className="catalog-filter-top">
                  <div className="pill-tabs">
                    <button
                      type="button"
                      className={catalogCategory === 'all' ? 'active' : ''}
                      onClick={() => setCatalogCategory('all')}
                    >
                      Для вас
                    </button>
                    <button
                      type="button"
                      className={catalogCategory === 'top-trending' ? 'active' : ''}
                      onClick={() => setCatalogCategory('top-trending')}
                    >
                      В тренде
                    </button>
                    <button
                      type="button"
                      className={catalogCategory === 'top-playing-now' ? 'active' : ''}
                      onClick={() => setCatalogCategory('top-playing-now')}
                    >
                      Топ онлайна
                    </button>
                    <button
                      type="button"
                      className={catalogCategory === 'up-and-coming' ? 'active' : ''}
                      onClick={() => setCatalogCategory('up-and-coming')}
                    >
                      Набирающие популярность
                    </button>
                    <button
                      type="button"
                      className={catalogCategory === 'most-engaging' ? 'active' : ''}
                      onClick={() => setCatalogCategory('most-engaging')}
                    >
                      Лидеры удержания
                    </button>
                  </div>

                  <div className="catalog-controls-right">
                    <div className="genre-dropdown-wrap" ref={genreMenuRef}>
                      <button
                        type="button"
                        className={`genre-dropdown-trigger${
                          selectedGenres.length > 0 ? ' has-selection' : ''
                        }`}
                        onClick={() => setGenreDropdownOpen((o) => !o)}
                      >
                        <Icon name="layers" size={14} />
                        <span>
                          {selectedGenres.length > 0
                            ? `Жанры (${selectedGenres.length})`
                            : 'Выбрать жанры'}
                        </span>
                        <Icon name="chevron-down" size={14} />
                      </button>

                      {genreDropdownOpen && (
                        <div className="genre-dropdown-menu">
                          <div className="genre-dropdown-head">
                            <strong>Жанры по вкусу</strong>
                            {selectedGenres.length > 0 && (
                              <button type="button" onClick={() => setSelectedGenres([])}>
                                Сбросить
                              </button>
                            )}
                          </div>
                          <div className="genre-checkbox-list">
                            {GENRE_OPTIONS.map((g) => {
                              const checked = selectedGenres.includes(g.id);
                              return (
                                <label
                                  key={g.id}
                                  className={`genre-checkbox-item${checked ? ' checked' : ''}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleGenreCheckbox(g.id)}
                                  />
                                  <span className="custom-checkbox">
                                    {checked && <Icon name="check" size={11} />}
                                  </span>
                                  <span>{g.label}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <select
                      className="settings-select"
                      value={minOnlineFilter}
                      onChange={(e) => setMinOnlineFilter(Number(e.target.value))}
                      title="Минимальный онлайн"
                    >
                      <option value={0}>Любой онлайн</option>
                      <option value={100}>100+ играют</option>
                      <option value={1000}>1 000+ играют</option>
                      <option value={10000}>10 000+ играют</option>
                    </select>

                    <select
                      className="settings-select"
                      value={minRatingFilter}
                      onChange={(e) => setMinRatingFilter(Number(e.target.value))}
                      title="Минимальный рейтинг"
                    >
                      <option value={0}>Любой рейтинг</option>
                      <option value={70}>Рейтинг от 70%</option>
                      <option value={80}>Рейтинг от 80%</option>
                      <option value={90}>Рейтинг от 90%</option>
                    </select>

                    <select
                      className="settings-select"
                      value={catalogSort}
                      onChange={(e) => setCatalogSort(e.target.value as CatalogSortMode)}
                      title="Сортировка"
                    >
                      <option value="popular">По популярности</option>
                      <option value="playing">По онлайну</option>
                      <option value="rating">По оценкам</option>
                      <option value="visits">По посещениям</option>
                    </select>
                  </div>
                </div>

                {(selectedGenres.length > 0 || searchQuery) && (
                  <div className="active-filters-strip">
                    {searchQuery && (
                      <span className="active-filter-chip">
                        Поиск: «{searchQuery}»
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSearchValue('');
                            setSearchResults([]);
                          }}
                        >
                          <Icon name="x" size={11} />
                        </button>
                      </span>
                    )}
                    {selectedGenres.map((gid) => {
                      const info = GENRE_OPTIONS.find((x) => x.id === gid);
                      return (
                        <span key={gid} className="active-filter-chip">
                          {info?.label || gid}
                          <button type="button" onClick={() => toggleGenreCheckbox(gid)}>
                            <Icon name="x" size={11} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <GameSection
                icon={searchQuery ? 'search' : 'compass'}
                title={
                  searchQuery
                    ? `Плейсы по запросу «${searchQuery}»`
                    : selectedGenres.length > 0
                    ? 'Подборка по выбранным жанрам'
                    : 'Каталог плейсов'
                }
                subtitle={`${displayedCatalogGames.length} плейсов отображается`}
                games={displayedCatalogGames}
                loading={searching || (loadingHome && home.recommendations.length === 0)}
                launchingId={launchingId}
                emptyMessage={
                  searchError ||
                  'По выбранным фильтрам ничего не найдено. Попробуй ослабить фильтр онлайна или жанров.'
                }
                onSelect={openGameDetails}
                onQuickPlay={(game) => void playGame(game)}
                onContextMenu={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
              />

              {!searchQuery && (
                <div ref={infiniteScrollRef} className="infinite-scroll-sentinel">
                  {loadingMoreRecs ? (
                    <div className="infinite-loading">
                      <div className="boot-spinner" />
                      <span>Подгружаем ещё плейсы…</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="load-more-servers"
                      onClick={() => void loadMoreRecommendations()}
                    >
                      Загрузить ещё плейсы
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {page === 'friends' && (
            <section key="page-friends" className="friends-page page-view-animated">
              <div className="friends-page-toolbar">
                <div className="pill-tabs">
                  <button
                    className={friendsSection === 'all' ? 'active' : ''}
                    onClick={() => setFriendsSection('all')}
                  >
                    <Icon name="users" size={13} />
                    <span>Все ({home.friends.length})</span>
                  </button>
                  <button
                    className={friendsSection === 'outgoing' ? 'active' : ''}
                    onClick={() => setFriendsSection('outgoing')}
                  >
                    <Icon name="user-plus" size={13} />
                    <span>Заявки ({outgoingRequestsCount})</span>
                  </button>
                  <button
                    className={friendsSection === 'incoming' ? 'active' : ''}
                    onClick={() => setFriendsSection('incoming')}
                  >
                    <Icon name="sparkles" size={13} />
                    <span>Запросы ({incomingRequestsCount})</span>
                  </button>
                  <button
                    className={friendsSection === 'search' ? 'active' : ''}
                    onClick={() => setFriendsSection('search')}
                  >
                    <Icon name="search" size={13} />
                    <span>Найти игрока</span>
                  </button>
                </div>

                {friendsSection === 'all' && (
                  <div className="friends-subfilters">
                    <div className="games-page-search friends-search-box">
                      <Icon name="search" size={15} />
                      <input
                        value={friendSearch}
                        onChange={(e) => setFriendSearch(e.target.value)}
                        placeholder="Поиск друзей"
                      />
                      {friendSearch && (
                        <button
                          type="button"
                          className="search-clear"
                          onClick={() => setFriendSearch('')}
                        >
                          <Icon name="x" size={13} />
                        </button>
                      )}
                    </div>

                    <div className="pill-tabs compact">
                      <button
                        className={friendStatusFilter === 'all' ? 'active' : ''}
                        onClick={() => setFriendStatusFilter('all')}
                      >
                        Все
                      </button>
                      <button
                        className={friendStatusFilter === 'playing' ? 'active' : ''}
                        onClick={() => setFriendStatusFilter('playing')}
                      >
                        В игре ({inGameFriends})
                      </button>
                      <button
                        className={friendStatusFilter === 'online' ? 'active' : ''}
                        onClick={() => setFriendStatusFilter('online')}
                      >
                        В сети ({onlineFriends})
                      </button>
                      <button
                        className={friendStatusFilter === 'offline' ? 'active' : ''}
                        onClick={() => setFriendStatusFilter('offline')}
                      >
                        Не в сети
                      </button>
                    </div>
                  </div>
                )}

                {(friendsSection === 'outgoing' || friendsSection === 'incoming') && (
                  <button
                    type="button"
                    className="hero-secondary-btn"
                    onClick={() => void refreshFriendRequestsQuick()}
                  >
                    <Icon name="refresh" size={13} />
                    <span>Обновить список</span>
                  </button>
                )}

                {friendsSection === 'search' && (
                  <form className="user-search-form" onSubmit={handleSearchUsersSubmit}>
                    <Icon name="search" size={15} />
                    <input
                      value={userSearchInput}
                      onChange={(e) => setUserSearchInput(e.target.value)}
                      placeholder="Никнейм или ID игрока"
                    />
                    <button type="submit" disabled={searchingUsers}>
                      {searchingUsers ? 'Поиск…' : 'Найти'}
                    </button>
                  </form>
                )}
              </div>

              <div key={friendsSection} className="tab-view-animated">
              {friendsSection === 'all' &&
                (filteredFriends.length > 0 ? (
                  <>
                    <div className="friends-directory-grid">
                      {filteredFriends.slice(0, visibleFriendsLimit).map((friend) => (
                        <FriendDirectoryCard
                          key={friend.id}
                          friend={friend}
                          onOpenProfile={() => setSelectedUserId(friend.id)}
                        />
                      ))}
                    </div>
                    {filteredFriends.length > visibleFriendsLimit && (
                      <div ref={friendsInfiniteScrollRef} className="infinite-scroll-sentinel">
                        <div className="infinite-loading">
                          <div className="boot-spinner" />
                          <span>
                            Показано {visibleFriendsLimit} из {filteredFriends.length} друзей…
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <EmptyState
                    icon="users"
                    title="Друзья не найдены"
                    text="Попробуй изменить фильтр или перейди во вкладку «Найти игрока»."
                  />
                ))}

              {friendsSection === 'outgoing' &&
                (outgoingRequestsCount > 0 ? (
                  <div className="friends-directory-grid">
                    {(home.outgoingRequests || []).map((req) => (
                      <article
                        key={req.id}
                        className="friend-dir-card clickable"
                        onClick={() => setSelectedUserId(req.id)}
                      >
                        <div className="friend-dir-avatar-wrap">
                          <SmartImage
                            src={req.avatarUrl}
                            entityType="avatar"
                            entityId={req.id}
                            fallbackText={req.displayName}
                            className="friend-dir-avatar"
                          />
                        </div>
                        <div className="friend-dir-body">
                          <div className="friend-dir-names">
                            <strong className="name-with-badge">
                              <span>{req.displayName}</span>
                              {req.hasVerifiedBadge && <VerifiedBadge size={14} />}
                            </strong>
                            <span>@{req.username}</span>
                          </div>
                          <div className="friend-dir-status">
                            <span>Заявка отправлена · Ожидает подтверждения</span>
                          </div>
                        </div>
                        <div
                          className="friend-dir-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="icon-button"
                            title="Убрать из списка заявок"
                            onClick={() => void handleRemoveOutgoing(req.id)}
                          >
                            <Icon name="x" size={14} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="user-plus"
                    title="Нет отправленных заявок"
                    text="Найди игрока во вкладке «Найти игрока» и отправь ему заявку в друзья."
                  />
                ))}

              {friendsSection === 'incoming' &&
                (incomingRequestsCount > 0 ? (
                  <div className="friends-directory-grid">
                    {(home.incomingRequests || []).map((req) => (
                      <article
                        key={req.id}
                        className="friend-dir-card clickable"
                        onClick={() => setSelectedUserId(req.id)}
                      >
                        <div className="friend-dir-avatar-wrap">
                          <SmartImage
                            src={req.avatarUrl}
                            entityType="avatar"
                            entityId={req.id}
                            fallbackText={req.displayName}
                            className="friend-dir-avatar"
                          />
                        </div>
                        <div className="friend-dir-body">
                          <div className="friend-dir-names">
                            <strong className="name-with-badge">
                              <span>{req.displayName}</span>
                              {req.hasVerifiedBadge && <VerifiedBadge size={14} />}
                            </strong>
                            <span>@{req.username}</span>
                          </div>
                          {req.sourceGameName ? (
                            <div className="friend-request-origin">
                              <Icon name="gamepad" size={11} />
                              <span>Из игры: {req.sourceGameName}</span>
                            </div>
                          ) : (
                            <div className="friend-dir-status">
                              <span>Входящий запрос в друзья</span>
                            </div>
                          )}
                        </div>
                        <div
                          className="friend-dir-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="join-button dir-join"
                            onClick={() => void handleAcceptRequest(req.id)}
                          >
                            <Icon name="check" size={12} />
                            <span>Принять</span>
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            title="Отклонить запрос"
                            onClick={() => void handleDeclineRequest(req.id)}
                          >
                            <Icon name="x" size={14} />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="sparkles"
                    title="Входящих запросов в друзья нет"
                    text="Когда кто-то отправит тебе запрос в друзья (в игре или через поиск), он отобразится здесь."
                  />
                ))}

              {friendsSection === 'search' &&
                (searchingUsers ? (
                  <FriendSkeletons />
                ) : userSearchResults.length > 0 ? (
                  <div className="friends-directory-grid">
                    {userSearchResults.map((u) => {
                      const isFriend = friendIdsSet.has(u.id);
                      const isRequested = Boolean(u.requestSent || outgoingIdsSet.has(u.id));
                      const isIncomingReq = incomingIdsSet.has(u.id);
                      const isSelf = u.id === user.id;
                      return (
                        <article
                          key={u.id}
                          className="friend-dir-card clickable"
                          onClick={() => setSelectedUserId(u.id)}
                        >
                          <div className="friend-dir-avatar-wrap">
                            <SmartImage
                              src={u.avatarUrl}
                              entityType="avatar"
                              entityId={u.id}
                              fallbackText={u.displayName}
                              className="friend-dir-avatar"
                            />
                            <span
                              className={`presence-dot ${
                                u.inGame ? 'playing' : u.isOnline ? 'online' : 'offline'
                              }`}
                            />
                          </div>
                          <div className="friend-dir-body">
                            <div className="friend-dir-names">
                              <strong className="name-with-badge">
                                <span>{u.displayName}</span>
                                {u.hasVerifiedBadge && <VerifiedBadge size={14} />}
                              </strong>
                              <span>@{u.username}</span>
                            </div>
                            <div
                              className={`friend-dir-status ${
                                u.inGame ? 'playing' : u.isOnline ? 'online' : 'offline'
                              }`}
                            >
                              <span>
                                {u.inGame
                                  ? u.gameName || 'В игре'
                                  : u.isOnline
                                  ? 'В сети'
                                  : `ID: ${u.id}`}
                              </span>
                            </div>
                          </div>
                          <div
                            className="friend-dir-actions"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isSelf ? (
                              <span className="status-tag">Это вы</span>
                            ) : isFriend ? (
                              <span className="status-tag friend">
                                <Icon name="user-check" size={12} /> В друзьях
                              </span>
                            ) : isIncomingReq ? (
                              <button
                                type="button"
                                className="join-button dir-join"
                                onClick={() => void handleAcceptRequest(u.id)}
                              >
                                <Icon name="check" size={12} />
                                <span>Принять</span>
                              </button>
                            ) : isRequested ? (
                              <span className="status-tag pending">Заявка отправлена</span>
                            ) : (
                              <button
                                type="button"
                                className="join-button dir-join"
                                onClick={() => void handleSendFriendRequest(u)}
                              >
                                <Icon name="user-plus" size={12} />
                                <span>В друзья</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <EmptyState
                    icon="search"
                    title="Поиск игроков Roblox"
                    text="Введи никнейм или ID игрока в поле выше и нажми «Найти», чтобы посмотреть профиль или отправить заявку в друзья."
                  />
                ))}
              </div>
            </section>
          )}

          {page === 'avatar' && (
            <AvatarEditorPage
              userId={user.id}
              onNotify={notify}
              avatarRefreshKey={avatarRefreshKey}
              onTriggerAvatarRefresh={() => {
                setAvatarRefreshKey((k) => k + 1);
                void refreshHome(true);
              }}
              onOpenCatalog={() => navigateToPage('catalog')}
              onInspectItem={(item) => setSelectedCatalogItem(item)}
            />
          )}

          {page === 'catalog' && (
            <CatalogShopPage
              onNotify={notify}
              onOpenAvatarEditor={() => navigateToPage('avatar')}
              onInspectItem={(item) => setSelectedCatalogItem(item)}
              favoritesVersion={catalogFavoritesVersion}
            />
          )}

          {page === 'stats' && (
            <AccountStatsPage
              user={user}
              onNotify={notify}
              onSelectGame={openGameDetails}
              onQuickPlayGame={(g) => void playGame(g)}
              onNavigate={navigateToPage}
              onInspectItem={(item) => setSelectedCatalogItem(item)}
            />
          )}

          {page === 'groups' && (
            <section key="page-groups" className="friends-page groups-page page-view-animated">
              <div className="friends-page-toolbar">
                <div className="pill-tabs">
                  <button
                    type="button"
                    className={groupsTab === 'my' ? 'active' : ''}
                    onClick={() => setGroupsTab('my')}
                  >
                    <Icon name="shield" size={13} />
                    <span>Мои группы ({myGroups.length})</span>
                  </button>
                  <button
                    type="button"
                    className={groupsTab === 'search' ? 'active' : ''}
                    onClick={() => setGroupsTab('search')}
                  >
                    <Icon name="search" size={13} />
                    <span>Поиск групп</span>
                  </button>
                </div>

                {groupsTab === 'my' && (
                  <div className="friends-subfilters">
                    <div className="games-page-search friends-search-box">
                      <Icon name="search" size={15} />
                      <input
                        value={groupFilterInput}
                        onChange={(e) => setGroupFilterInput(e.target.value)}
                        placeholder="Поиск по группам"
                      />
                      {groupFilterInput && (
                        <button
                          type="button"
                          className="search-clear"
                          onClick={() => setGroupFilterInput('')}
                        >
                          <Icon name="x" size={13} />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      onClick={() => void refreshMyGroups(false)}
                      disabled={loadingMyGroups}
                    >
                      <Icon name="refresh" size={13} />
                      <span>{loadingMyGroups ? 'Обновляем…' : 'Обновить'}</span>
                    </button>
                  </div>
                )}

                {groupsTab === 'search' && (
                  <form className="user-search-form" onSubmit={handleSearchGroupsSubmit}>
                    <Icon name="search" size={15} />
                    <input
                      value={groupSearchInput}
                      onChange={(e) => setGroupSearchInput(e.target.value)}
                      placeholder="Название группы"
                    />
                    <button type="submit" disabled={searchingGroups}>
                      {searchingGroups ? 'Поиск…' : 'Найти'}
                    </button>
                  </form>
                )}
              </div>

              <div key={groupsTab} className="tab-view-animated">
                {groupsTab === 'my' &&
                  (loadingMyGroups && myGroups.length === 0 ? (
                    <FriendSkeletons />
                  ) : myGroups.length > 0 ? (
                    <div className="groups-directory-grid">
                      {myGroups
                        .filter((g) => {
                          const q = groupFilterInput.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            g.name.toLowerCase().includes(q) ||
                            (g.roleName && g.roleName.toLowerCase().includes(q))
                          );
                        })
                        .map((grp) => (
                          <article
                            key={grp.id}
                            className="group-dir-card clickable"
                            onClick={() => setSelectedGroupId(grp.id)}
                          >
                            <SmartImage
                              src={grp.iconUrl}
                              entityType="group"
                              entityId={grp.id}
                              fallbackText={grp.name}
                              className="group-dir-icon"
                            />
                            <div className="group-dir-body">
                              <div className="group-dir-title-row">
                                <strong>{grp.name}</strong>
                                {grp.hasVerifiedBadge && (
                                  <VerifiedBadge size={15} title="Подтверждённая группа" />
                                )}
                              </div>
                              <span className="group-dir-role">
                                {grp.roleName || 'Участник'}
                              </span>
                              <small className="group-dir-members">
                                {formatCompact(grp.memberCount || 0)} участников · ID: {grp.id}
                              </small>
                            </div>
                            <Icon name="arrow-right" size={15} className="group-dir-arrow" />
                          </article>
                        ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon="shield"
                      title="Вы пока не состоите в группах"
                      text="Перейди во вкладку «Поиск групп», чтобы найти интересные сообщества Roblox и вступить в них."
                    />
                  ))}

                {groupsTab === 'search' &&
                  (searchingGroups ? (
                    <FriendSkeletons />
                  ) : groupSearchResults.length > 0 ? (
                    <div className="groups-directory-grid">
                      {groupSearchResults.map((grp) => {
                        const joined = myGroups.find((m) => String(m.id) === String(grp.id));
                        return (
                          <article
                            key={grp.id}
                            className="group-dir-card clickable"
                            onClick={() => setSelectedGroupId(grp.id)}
                          >
                            <SmartImage
                              src={grp.iconUrl}
                              entityType="group"
                              entityId={grp.id}
                              fallbackText={grp.name}
                              className="group-dir-icon"
                            />
                            <div className="group-dir-body">
                              <div className="group-dir-title-row">
                                <strong>{grp.name}</strong>
                                {grp.hasVerifiedBadge && (
                                  <VerifiedBadge size={15} title="Подтверждённая группа" />
                                )}
                              </div>
                              <span className="group-dir-role">
                                {joined
                                  ? `Вы в группе (${joined.roleName})`
                                  : grp.publicEntryAllowed === false
                                  ? 'Закрытое вступление'
                                  : 'Открытая группа'}
                              </span>
                              <small className="group-dir-members">
                                {formatCompact(grp.memberCount || 0)} участников · ID: {grp.id}
                              </small>
                            </div>
                            <Icon name="arrow-right" size={15} className="group-dir-arrow" />
                          </article>
                        );
                      })}
                    </div>
                  ) : (
                    <EmptyState
                      icon="search"
                      title="Поиск групп и сообществ Roblox"
                      text="Введи название группы или студии выше и нажми «Найти», чтобы открыть страницу группы, посмотреть её плейсы и вступить."
                    />
                  ))}
              </div>
            </section>
          )}

          {page === 'settings' && (
            <section key="page-settings" className="settings-page page-view-animated">
              <div className="settings-tabs-bar">
                <div className="pill-tabs">
                  <button
                    type="button"
                    className={settingsTab === 'general' ? 'active' : ''}
                    onClick={() => setSettingsTab('general')}
                  >
                    <Icon name="monitor" size={14} />
                    <span>Клиент и запуск</span>
                  </button>
                  <button
                    type="button"
                    className={settingsTab === 'roblox' ? 'active' : ''}
                    onClick={() => setSettingsTab('roblox')}
                  >
                    <Icon name="gamepad" size={14} />
                    <span>Настройки игры Roblox</span>
                  </button>
                  <button
                    type="button"
                    className={settingsTab === 'appearance' ? 'active' : ''}
                    onClick={() => setSettingsTab('appearance')}
                  >
                    <Icon name="sparkles" size={14} />
                    <span>Интерфейс и фон</span>
                  </button>
                  <button
                    type="button"
                    className={settingsTab === 'home-layout' ? 'active' : ''}
                    onClick={() => setSettingsTab('home-layout')}
                  >
                    <Icon name="layers" size={14} />
                    <span>Главное меню (Слои)</span>
                  </button>
                  <button
                    type="button"
                    className={settingsTab === 'system' ? 'active' : ''}
                    onClick={() => setSettingsTab('system')}
                  >
                    <Icon name="shield" size={14} />
                    <span>Система и данные</span>
                  </button>
                </div>
              </div>

              {settingsTab === 'general' && (
                <div key="tab-general" className="settings-grid two-col tab-view-animated">
                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="monitor" size={16} />
                      </div>
                      <div>
                        <h3>Запуск Roblox Player и мульти-аккаунты</h3>
                        <span>Управление окнами игры, быстрым запуском и выходом из плейсов</span>
                      </div>
                    </div>

                    <div className="settings-status-box">
                      <div>
                        <span>Статус Roblox Player:</span>
                        <strong>
                          {playerStatus.installed
                            ? `Установлен (${playerStatus.build || 'Локальная сборка'})`
                            : 'Запуск через системный протокол roblox-player://'}
                        </strong>
                      </div>
                      {playerStatus.path && (
                        <div>
                          <span>Исполняемый файл:</span>
                          <code>{playerStatus.path}</code>
                        </div>
                      )}
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Мульти-окно Roblox (Multi-Instance)</strong>
                        <span>
                          Позволяет запускать 2 и более аккаунтов одновременно. При выходе из одного
                          окна остальные окна продолжают работать.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.multiInstance ? ' on' : ''}`}
                        onClick={() => void updateSetting('multiInstance', !settings.multiInstance)}
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Закрывать окно Roblox при выходе из плейса (Leave)</strong>
                        <span>
                          Закрывает именно то окно Roblox, в котором вы вышли из режима, не затрагивая
                          другие запущенные аккаунты.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.closePlayerOnLeave ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting('closePlayerOnLeave', !settings.closePlayerOnLeave)
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Возвращать фокус в Astra после выхода из игры</strong>
                        <span>
                          Автоматически разворачивает Astra Roblox, когда закрываются все игровые
                          окна.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.focusAstraOnLeave ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting('focusAstraOnLeave', !settings.focusAstraOnLeave)
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Способ запуска Roblox Player</strong>
                        <span>Прямой запуск процесса .exe (быстрее для мульти-окон) или протокол.</span>
                      </div>
                      <select
                        className="settings-select"
                        value={settings.launchMethod}
                        onChange={(e) =>
                          void updateSetting(
                            'launchMethod',
                            e.target.value as OrbitSettings['launchMethod']
                          )
                        }
                      >
                        <option value="auto">Автоматически (Рекомендуется)</option>
                        <option value="direct">Прямой запуск (.exe)</option>
                        <option value="protocol">Протокол (roblox-player://)</option>
                      </select>
                    </div>

                    <div className="settings-button-bar">
                      <button
                        type="button"
                        className="game-details-play"
                        onClick={async () => {
                          try {
                            notify('Ищем последнюю установленную версию RobloxPlayerBeta.exe…');
                            const res = await window.orbit.autoFindPlayer();
                            if (res?.found && res.path) {
                              if (res.status) setPlayerStatus(res.status);
                              notify(
                                res.isLatest
                                  ? `Найдена актуальная версия: ${res.path}`
                                  : `Найден Roblox Player: ${res.path}. Проверь обновление через кнопку ниже.`
                              );
                            } else {
                              if (res?.status) setPlayerStatus(res.status);
                              notify('Установленный Roblox Player не найден.');
                            }
                          } catch (err) {
                            notify(
                              err instanceof Error
                                ? err.message
                                : 'Не удалось выполнить авто-поиск Roblox Player.'
                            );
                          }
                        }}
                      >
                        <Icon name="search" size={14} />
                        <span>Авто-поиск последней версии</span>
                      </button>
                      <button
                        type="button"
                        className="hero-secondary-btn"
                        onClick={() => void handlePickPlayerPath()}
                      >
                        <Icon name="folder" size={14} />
                        <span>Выбрать RobloxPlayerBeta.exe вручную</span>
                      </button>
                      <button
                        type="button"
                        className="hero-secondary-btn"
                        onClick={() => void updatePlayer()}
                      >
                        <Icon name="refresh" size={14} />
                        <span>Проверить обновления Player</span>
                      </button>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="sliders" size={16} />
                      </div>
                      <div>
                        <h3>Поведение клиента Astra Roblox</h3>
                        <span>Системный трей, язык запуска и социальные уведомления</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Язык клиента</strong>
                        <span>Язык интерфейса Astra Roblox.</span>
                      </div>
                      <select
                        className="settings-select"
                        value={clientLanguage}
                        onChange={(e) => void updateSetting('language', e.target.value as ClientLanguage)}
                        aria-label="Язык клиента"
                      >
                        <option value="ru">Русский</option>
                        <option value="en">English</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Сворачивать Astra Roblox в системный трей</strong>
                        <span>
                          При нажатии на крестик клиент остаётся в трее Windows (ПКМ по иконке — быстрое меню всех разделов).
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.minimizeToTray ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting('minimizeToTray', !settings.minimizeToTray)
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Умная оптимизация в фоне и на втором мониторе (Eco Mode)</strong>
                        <span>
                          Когда вы играете или держите Astra на втором мониторе, клиент снижает нагрузку на GPU/CPU и очищает фоновую память, сохраняя живой таймер времени в игре.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.backgroundOptimization !== false ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting(
                            'backgroundOptimization',
                            !(settings.backgroundOptimization !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Автоматическая докачка миниатюр и иконок</strong>
                        <span>
                          Повторно запрашивает иконки игр и аватары, если CDN Roblox временно не
                          отдал картинку.
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.autoRetryThumbnails !== false ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting(
                            'autoRetryThumbnails',
                            !(settings.autoRetryThumbnails !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Подтверждение перед удалением из друзей</strong>
                        <span>Запрашивать подтверждение при нажатии «Удалить из друзей».</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${settings.confirmBeforeUnfriend !== false ? ' on' : ''}`}
                        onClick={() =>
                          void updateSetting(
                            'confirmBeforeUnfriend',
                            !(settings.confirmBeforeUnfriend !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Локализация внутри игры Roblox</strong>
                        <span>Язык интерфейса и чата, передаваемый при запуске плейса.</span>
                      </div>
                      <select
                        className="settings-select"
                        value={settings.preferredLocale || 'ru_ru'}
                        onChange={(e) => void updateSetting('preferredLocale', e.target.value)}
                      >
                        <option value="ru_ru">Русский (ru_ru)</option>
                        <option value="en_us">English (en_us)</option>
                        <option value="de_de">Deutsch (de_de)</option>
                        <option value="es_es">Español (es_es)</option>
                        <option value="fr_fr">Français (fr_fr)</option>
                        <option value="pt_br">Português (pt_br)</option>
                      </select>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="gamepad" size={16} />
                      </div>
                      <div>
                        <h3>Язык Roblox-аккаунта</h3>
                        <span>
                          Меняет язык непосредственно в выбранном Roblox-аккаунте, отдельно от языка Astra и языка запуска игры.
                        </span>
                      </div>
                    </div>

                    <div className="settings-status-box">
                      <div>
                        <span>Активный аккаунт:</span>
                        <strong>{authenticated ? home.user?.displayName || home.user?.username : 'Не выполнен вход'}</strong>
                      </div>
                    </div>

                    {!authenticated ? (
                      <p className="settings-description">
                        Войди в Roblox, чтобы просматривать и менять язык аккаунта.
                      </p>
                    ) : loadingRobloxAccountLocale ? (
                      <p className="settings-description">Загружаем настройки языка аккаунта Roblox…</p>
                    ) : robloxAccountLocaleError && !robloxAccountLocaleSettings ? (
                      <p className="settings-description">{robloxAccountLocaleError}</p>
                    ) : (
                      <>
                        <div className="settings-row">
                          <div className="settings-row-copy">
                            <strong>Язык аккаунта</strong>
                            <span>
                              Roblox использует его для локализации названий и описаний игр, если перевод доступен.
                            </span>
                          </div>
                          <select
                            className="settings-select"
                            value={pendingRobloxAccountLocale}
                            disabled={
                              !robloxAccountLocaleSettings?.supportedLocalesAvailable ||
                              robloxAccountLocaleSettings?.supportedLocales?.length === 0 ||
                              savingRobloxAccountLocale ||
                              loadingRobloxAccountLocale
                            }
                            onChange={(event) => setPendingRobloxAccountLocale(event.target.value)}
                          >
                            <option value="">Язык по умолчанию Roblox</option>
                            {robloxAccountLocaleSettings?.supportedLocales.map((locale) => (
                              <option key={locale.locale} value={locale.locale}>
                                {locale.nativeName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="settings-button-bar">
                          <button
                            type="button"
                            className="game-details-play"
                            disabled={
                              !pendingRobloxAccountLocale ||
                              pendingRobloxAccountLocale === robloxAccountLocaleSettings?.currentLocale ||
                              savingRobloxAccountLocale
                            }
                            onClick={() => void applyRobloxAccountLocale()}
                          >
                            <Icon name="check" size={14} />
                            <span>{savingRobloxAccountLocale ? 'Сохраняем…' : 'Применить язык аккаунта'}</span>
                          </button>
                          <button
                            type="button"
                            className="game-details-play"
                            disabled={loadingRobloxAccountLocale || savingRobloxAccountLocale || savingRobloxTranslations}
                            onClick={() => void loadRobloxAccountLocaleSettings()}
                          >
                            <Icon name="refresh" size={14} />
                            <span>Обновить</span>
                          </button>
                        </div>

                        {robloxAccountLocaleSettings?.translationsSettingAvailable ? (
                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Автоматические переводы Roblox</strong>
                              <span>
                                Позволяет Roblox переводить названия и описания игр на язык аккаунта.
                              </span>
                            </div>
                            <button
                              type="button"
                              className={`toggle-switch${
                                robloxAccountLocaleSettings?.showRobloxTranslations ? ' on' : ''
                              }`}
                              disabled={savingRobloxTranslations}
                              onClick={() =>
                                void updateRobloxAutomaticTranslations(
                                  !robloxAccountLocaleSettings?.showRobloxTranslations
                                )
                              }
                              aria-label="Автоматические переводы Roblox"
                            >
                              <span />
                            </button>
                          </div>
                        ) : (
                          <p className="settings-description">
                            Состояние автоматических переводов Roblox сейчас недоступно через API.
                          </p>
                        )}
                      </>
                    )}

                    {robloxAccountLocaleError && robloxAccountLocaleSettings && (
                      <p className="settings-description">{robloxAccountLocaleError}</p>
                    )}
                    <p className="settings-description">
                      Изменение применяется на стороне Roblox и влияет только на выбранный аккаунт.
                    </p>
                  </div>
                </div>
              )}

              {settingsTab === 'roblox' && (
                <div key="tab-roblox" className="settings-grid two-col tab-view-animated">
                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="zap" size={16} />
                      </div>
                      <div>
                        <h3>Экран, графика и частота кадров</h3>
                        <span>
                          Официальные настройки Roblox (GlobalBasicSettings_13.xml) — 100% безопасно
                          и без нарушения правил Roblox
                        </span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Полноэкранный режим Roblox</strong>
                        <span>Запускать окно игры сразу в полноэкранном режиме (Fullscreen).</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.fullscreen ? ' on' : ''}`}
                        onClick={() => void updateRobloxSetting('fullscreen', !robloxGame.fullscreen)}
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Система рендера (Графический API Roblox)</strong>
                        <span>
                          Выбор графического движка рендеринга (Vulkan, Direct3D 11, Direct3D 10, OpenGL). Применяется при следующем запуске плейса.
                        </span>
                      </div>
                      <select
                        className="settings-select"
                        value={robloxGame.renderingApi || 'auto'}
                        onChange={(e) =>
                          void updateRobloxSetting(
                            'renderingApi',
                            e.target.value as OrbitRobloxRenderApi
                          )
                        }
                      >
                        <option value="auto">Автоматически (По умолчанию)</option>
                        <option value="vulkan">Vulkan (Высокий FPS)</option>
                        <option value="d3d11">Direct3D 11 (DirectX 11)</option>
                        <option value="d3d10">Direct3D 10 (Для слабых ПК)</option>
                        <option value="opengl">OpenGL</option>
                        <option value="metal">Metal (macOS)</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Максимальная частота кадров (FramerateCap)</strong>
                        <span>
                          Официальная настройка лимита кадров в клиенте Roblox Player.
                        </span>
                      </div>
                      <select
                        className="settings-select"
                        value={robloxGame.framerateCap || 144}
                        onChange={(e) =>
                          void updateRobloxSetting('framerateCap', Number(e.target.value))
                        }
                      >
                        <option value={60}>60 кадров/с</option>
                        <option value={120}>120 кадров/с</option>
                        <option value={144}>144 кадра/с</option>
                        <option value={165}>165 кадров/с</option>
                        <option value={240}>240 кадров/с</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>
                          Уровень качества графики:{' '}
                          {robloxGame.graphicsQualityLevel === 0
                            ? 'Автоматически'
                            : `${robloxGame.graphicsQualityLevel} / 10`}
                        </strong>
                        <span>0 — автоматический режим Roblox, 1–10 — ручной уровень графики.</span>
                      </div>
                      <div className="settings-slider-wrap">
                        <input
                          type="range"
                          min={0}
                          max={10}
                          step={1}
                          value={robloxGame.graphicsQualityLevel ?? 0}
                          onChange={(e) =>
                            void updateRobloxSetting('graphicsQualityLevel', Number(e.target.value))
                          }
                        />
                        <span className="slider-val-badge">
                          {robloxGame.graphicsQualityLevel === 0
                            ? 'Авто'
                            : robloxGame.graphicsQualityLevel}
                        </span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>
                          Прозрачность меню и интерфейса в игре ({robloxGame.preferredTransparency ?? 0}%)
                        </strong>
                        <span>Официальная настройка прозрачности панелей Roblox (PreferredTransparency).</span>
                      </div>
                      <div className="settings-slider-wrap">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={robloxGame.preferredTransparency ?? 0}
                          onChange={(e) =>
                            void updateRobloxSetting('preferredTransparency', Number(e.target.value))
                          }
                        />
                        <span className="slider-val-badge">
                          {robloxGame.preferredTransparency ?? 0}%
                        </span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Размер текста интерфейса и чата в игре</strong>
                        <span>Официальный масштаб шрифта внутри Roblox (PreferredTextSize).</span>
                      </div>
                      <select
                        className="settings-select"
                        value={robloxGame.preferredTextSize ?? 1}
                        onChange={(e) =>
                          void updateRobloxSetting('preferredTextSize', Number(e.target.value))
                        }
                      >
                        <option value={1}>Обычный (По умолчанию)</option>
                        <option value={2}>Средний</option>
                        <option value={3}>Крупный</option>
                        <option value={4}>Очень крупный</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Эффект виньетки экрана (Vignette)</strong>
                        <span>Мягкое затемнение краёв экрана в интерфейсе Roblox.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.vignetteEnabled !== false ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'vignetteEnabled',
                            !(robloxGame.vignetteEnabled !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="gamepad" size={16} />
                      </div>
                      <div>
                        <h3>Звук, мышь и камера в Roblox</h3>
                        <span>Громкость, чувствительность мыши, Shift Lock и управление</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Общая громкость игры ({robloxGame.masterVolume ?? 80}%)</strong>
                        <span>Уровень звука MasterVolume внутри Roblox Player.</span>
                      </div>
                      <div className="settings-slider-wrap">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={robloxGame.masterVolume ?? 80}
                          onChange={(e) =>
                            void updateRobloxSetting('masterVolume', Number(e.target.value))
                          }
                        />
                        <span className="slider-val-badge">{robloxGame.masterVolume ?? 80}%</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>
                          Чувствительность мыши ({Number(robloxGame.mouseSensitivity ?? 1).toFixed(2)})
                        </strong>
                        <span>Скорость поворота камеры от 0.10 до 4.00 (от 1-го и 3-го лица).</span>
                      </div>
                      <div className="settings-slider-wrap">
                        <input
                          type="range"
                          min={0.1}
                          max={4.0}
                          step={0.05}
                          value={robloxGame.mouseSensitivity ?? 1.0}
                          onChange={(e) =>
                            void updateRobloxSetting('mouseSensitivity', Number(e.target.value))
                          }
                        />
                        <span className="slider-val-badge">
                          {Number(robloxGame.mouseSensitivity ?? 1).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Переключение Shift Lock</strong>
                        <span>Разрешает фиксацию курсора клавишей Shift в играх Roblox.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.shiftLockEnabled ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting('shiftLockEnabled', !robloxGame.shiftLockEnabled)
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Режим камеры в игре</strong>
                        <span>Предпочитаемый тип поведения камеры на ПК.</span>
                      </div>
                      <select
                        className="settings-select"
                        value={robloxGame.cameraMode ?? 0}
                        onChange={(e) =>
                          void updateRobloxSetting('cameraMode', Number(e.target.value))
                        }
                      >
                        <option value={0}>По умолчанию (Default)</option>
                        <option value={1}>Классический (Classic)</option>
                        <option value={2}>Следование (Follow)</option>
                        <option value={3}>Орбитальная (Orbital)</option>
                        <option value={4}>CameraToggle</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Режим передвижения</strong>
                        <span>Способ управления персонажем в Roblox.</span>
                      </div>
                      <select
                        className="settings-select"
                        value={robloxGame.movementMode ?? 0}
                        onChange={(e) =>
                          void updateRobloxSetting('movementMode', Number(e.target.value))
                        }
                      >
                        <option value={0}>По умолчанию (Default)</option>
                        <option value={1}>Клавиатура + Мышь (WASD)</option>
                        <option value={2}>Перемещение кликом (Click to Move)</option>
                      </select>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Инвертировать камеру по вертикали</strong>
                        <span>Обратное движение камеры вверх/вниз.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.cameraYInverted ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting('cameraYInverted', !robloxGame.cameraYInverted)
                        }
                      >
                        <span />
                      </button>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="users" size={16} />
                      </div>
                      <div>
                        <h3>Чат, имена игроков и комфорт</h3>
                        <span>Официальные параметры видимости чата, ников и доступности</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Отображать игровой чат (ChatVisible)</strong>
                        <span>Показывать окно чата при входе в плейсы по умолчанию.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.chatVisible !== false ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'chatVisible',
                            !(robloxGame.chatVisible !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Отображать имена игроков (PlayerNamesEnabled)</strong>
                        <span>Показывать никнеймы других игроков над их аватарами.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${
                          robloxGame.playerNamesEnabled !== false ? ' on' : ''
                        }`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'playerNamesEnabled',
                            !(robloxGame.playerNamesEnabled !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Уменьшение тряски камеры (Reduced Motion)</strong>
                        <span>Снижает интенсивность резких анимаций и тряски экрана в плейсах.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.reducedMotion ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting('reducedMotion', !robloxGame.reducedMotion)
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Навигация по UI с клавиатуры (клавиша \)</strong>
                        <span>Разрешает выделение кнопок интерфейса игры с помощью клавиатуры.</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${
                          robloxGame.uiNavigationKeyBindEnabled !== false ? ' on' : ''
                        }`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'uiNavigationKeyBindEnabled',
                            !(robloxGame.uiNavigationKeyBindEnabled !== false)
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Сила вибрации геймпада ({robloxGame.hapticStrength ?? 100}%)</strong>
                        <span>Интенсивность тактильной отдачи при игре с контроллером.</span>
                      </div>
                      <div className="settings-slider-wrap">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={10}
                          value={robloxGame.hapticStrength ?? 100}
                          onChange={(e) =>
                            void updateRobloxSetting('hapticStrength', Number(e.target.value))
                          }
                        />
                        <span className="slider-val-badge">
                          {robloxGame.hapticStrength ?? 100}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="shield" size={16} />
                      </div>
                      <div>
                        <h3>Официальная диагностика Roblox</h3>
                        <span>Встроенные панели мониторинга сети, пинга и нагрузки</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Панель статистики производительности (Performance Stats)</strong>
                        <span>Отображает официальную верхнюю панель метрик (Ping, CPU, GPU, RAM).</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.performanceStatsVisible ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'performanceStatsVisible',
                            !robloxGame.performanceStatsVisible
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Экранный профайлер (MicroProfiler)</strong>
                        <span>Включает встроенный график времени кадра Roblox (Ctrl+F6).</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${robloxGame.microProfilerEnabled ? ' on' : ''}`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'microProfilerEnabled',
                            !robloxGame.microProfilerEnabled
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Локальный веб-сервер MicroProfiler</strong>
                        <span>Позволяет анализировать дампы кадров в браузере (официальная опция).</span>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${
                          robloxGame.microProfilerWebServerEnabled ? ' on' : ''
                        }`}
                        onClick={() =>
                          void updateRobloxSetting(
                            'microProfilerWebServerEnabled',
                            !robloxGame.microProfilerWebServerEnabled
                          )
                        }
                      >
                        <span />
                      </button>
                    </div>
                  </div>

                  {/* Non-Intrusive Crosshair Overlay Attached to Roblox Window (Requirement #1) */}
                  <CrosshairSettingsCard
                    robloxGame={robloxGame}
                    onUpdateRobloxSetting={updateRobloxSetting}
                    onSavePartialSettings={savePartialSettings}
                    onNotify={notify}
                  />

                  {/* Custom Roblox Cursor Card with Top-Left (0,0) Hotspot & Outline (Requirement #4) */}
                  <CustomCursorSettingsCard
                    robloxGame={robloxGame}
                    onUpdateSettings={(updated) => setSettings(updated)}
                    onNotify={notify}
                  />

                  <div className="settings-button-bar" style={{ gridColumn: '1 / -1' }}>
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      onClick={() => void resetRobloxGameSettings()}
                    >
                      <Icon name="refresh" size={14} />
                      <span>Сбросить настройки Roblox</span>
                    </button>
                  </div>
                </div>
              )}

              {settingsTab === 'appearance' && (
                <div key="tab-appearance" className="settings-appearance-stack tab-view-animated">
                  <div className="settings-grid two-col">
                    <div className="settings-card">
                      <div className="settings-card-header">
                        <div className="section-icon">
                          <Icon name="image" size={16} />
                        </div>
                        <div>
                          <h3>Настройка фона и темы (Тёмная / Светлая)</h3>
                          <span>
                            Цвет текста автоматически адаптируется под яркость выбранного фона
                          </span>
                        </div>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Режим оформления фона</strong>
                          <span>Сплошной цвет, двухцветный градиент или своя картинка.</span>
                        </div>
                        <div className="pill-tabs compact">
                          <button
                            type="button"
                            className={settings.bgMode === 'solid' ? 'active' : ''}
                            onClick={() => void updateSetting('bgMode', 'solid', true)}
                          >
                            Цвет
                          </button>
                          <button
                            type="button"
                            className={settings.bgMode === 'gradient' ? 'active' : ''}
                            onClick={() => void updateSetting('bgMode', 'gradient', true)}
                          >
                            Градиент
                          </button>
                          <button
                            type="button"
                            className={settings.bgMode === 'image' ? 'active' : ''}
                            onClick={() => void updateSetting('bgMode', 'image', true)}
                          >
                            Обои / Фото
                          </button>
                        </div>
                      </div>

                      {settings.bgMode === 'solid' && (
                        <>
                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Готовые темы фона (Тёмные и Светлые)</strong>
                              <span>
                                При выборе светлой темы весь текст автоматически становится тёмным.
                              </span>
                            </div>
                          </div>
                          <div className="bg-presets-grid">
                            {BG_PRESETS.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                className={`bg-preset-card${
                                  settings.themeBg === preset.id ? ' active' : ''
                                }`}
                                onClick={() =>
                                  void savePartialSettings({
                                    themeBg: preset.id,
                                    customBgColor: preset.bg
                                  })
                                }
                              >
                                <span
                                  className="bg-preset-preview"
                                  style={{
                                    background: `linear-gradient(135deg, ${preset.bg} 55%, ${preset.surface2} 100%)`
                                  }}
                                />
                                <strong>{preset.label}</strong>
                              </button>
                            ))}
                          </div>

                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Свой цвет фона</strong>
                              <span>Выбери любой тёмный или светлый оттенок фона.</span>
                            </div>
                            <div className="color-picker-group">
                              <input
                                type="color"
                                className="native-color-input"
                                value={settings.customBgColor || '#090909'}
                                onChange={(e) =>
                                  void savePartialSettings(
                                    {
                                      themeBg: 'custom',
                                      customBgColor: e.target.value
                                    },
                                    true
                                  )
                                }
                              />
                              <input
                                type="text"
                                className="hex-text-input"
                                value={settings.customBgColor || '#090909'}
                                onChange={(e) =>
                                  void savePartialSettings(
                                    {
                                      themeBg: 'custom',
                                      customBgColor: e.target.value
                                    },
                                    true
                                  )
                                }
                                maxLength={7}
                              />
                            </div>
                          </div>
                        </>
                      )}

                      {settings.bgMode === 'gradient' && (
                        <>
                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Готовые градиенты</strong>
                              <span>Выбери пресет или собери свой градиент из двух цветов.</span>
                            </div>
                          </div>
                          <div className="bg-presets-grid">
                            {GRADIENT_PRESETS.map((gp) => (
                              <button
                                key={gp.label}
                                type="button"
                                className={`bg-preset-card${
                                  settings.customBgColor === gp.c1 &&
                                  settings.customBgColor2 === gp.c2
                                    ? ' active'
                                    : ''
                                }`}
                                onClick={() =>
                                  void savePartialSettings({
                                    themeBg: 'custom',
                                    bgMode: 'gradient',
                                    customBgColor: gp.c1,
                                    customBgColor2: gp.c2,
                                    bgGradientAngle: gp.angle
                                  })
                                }
                              >
                                <span
                                  className="bg-preset-preview"
                                  style={{
                                    background: `linear-gradient(${gp.angle}deg, ${gp.c1}, ${gp.c2})`
                                  }}
                                />
                                <strong>{gp.label}</strong>
                              </button>
                            ))}
                          </div>

                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Цвета градиента (Цвет 1 и Цвет 2)</strong>
                              <span>Настрой начальный и конечный оттенок градиента.</span>
                            </div>
                            <div className="color-picker-group">
                              <input
                                type="color"
                                className="native-color-input"
                                value={settings.customBgColor || '#090909'}
                                onChange={(e) =>
                                  void savePartialSettings(
                                    {
                                      themeBg: 'custom',
                                      customBgColor: e.target.value
                                    },
                                    true
                                  )
                                }
                              />
                              <input
                                type="color"
                                className="native-color-input"
                                value={settings.customBgColor2 || '#161b26'}
                                onChange={(e) =>
                                  void savePartialSettings(
                                    {
                                      themeBg: 'custom',
                                      customBgColor2: e.target.value
                                    },
                                    true
                                  )
                                }
                              />
                            </div>
                          </div>

                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Угол наклона градиента ({settings.bgGradientAngle ?? 135}°)</strong>
                              <span>Направление цветового перехода от 0° до 360°.</span>
                            </div>
                            <div className="settings-slider-wrap">
                              <input
                                type="range"
                                min={0}
                                max={360}
                                step={5}
                                value={settings.bgGradientAngle ?? 135}
                                onChange={(e) =>
                                  void updateSetting('bgGradientAngle', Number(e.target.value), true)
                                }
                              />
                              <span className="slider-val-badge">
                                {settings.bgGradientAngle ?? 135}°
                              </span>
                            </div>
                          </div>
                        </>
                      )}

                      {settings.bgMode === 'image' && (
                        <>
                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Фоновое изображение с компьютера</strong>
                              <span>Поддерживаются PNG, JPG, WEBP и анимированные GIF.</span>
                            </div>
                            <div className="color-picker-group">
                              <button
                                type="button"
                                className="hero-secondary-btn"
                                onClick={() => void handlePickBackgroundImage()}
                              >
                                <Icon name="folder" size={14} />
                                <span>Выбрать файл…</span>
                              </button>
                              {settings.customBgImage && (
                                <button
                                  type="button"
                                  className="hero-secondary-btn danger"
                                  onClick={() =>
                                    void savePartialSettings({
                                      customBgImage: '',
                                      bgMode: 'solid'
                                    })
                                  }
                                >
                                  <Icon name="x" size={14} />
                                  <span>Убрать</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Размытие обоев ({settings.bgImageBlur ?? 8} px)</strong>
                              <span>Мягкий эффект стекла поверх фоновой картинки.</span>
                            </div>
                            <div className="settings-slider-wrap">
                              <input
                                type="range"
                                min={0}
                                max={30}
                                step={1}
                                value={settings.bgImageBlur ?? 8}
                                onChange={(e) =>
                                  void updateSetting('bgImageBlur', Number(e.target.value), true)
                                }
                              />
                              <span className="slider-val-badge">{settings.bgImageBlur ?? 8}px</span>
                            </div>
                          </div>

                          <div className="settings-row">
                            <div className="settings-row-copy">
                              <strong>Затемнение фона ({settings.bgImageDim ?? 65}%)</strong>
                              <span>Контрастность текста поверх ярких изображений.</span>
                            </div>
                            <div className="settings-slider-wrap">
                              <input
                                type="range"
                                min={15}
                                max={95}
                                step={5}
                                value={settings.bgImageDim ?? 65}
                                onChange={(e) =>
                                  void updateSetting('bgImageDim', Number(e.target.value), true)
                                }
                              />
                              <span className="slider-val-badge">{settings.bgImageDim ?? 65}%</span>
                            </div>
                          </div>
                        </>
                      )}

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>
                            Плотность (непрозрачность) карточек и панелей (
                            {settings.surfaceOpacity ?? 88}%)
                          </strong>
                          <span>
                            Позволяет сделать панели полупрозрачными над градиентом или обоями.
                          </span>
                        </div>
                        <div className="settings-slider-wrap">
                          <input
                            type="range"
                            min={40}
                            max={100}
                            step={2}
                            value={settings.surfaceOpacity ?? 88}
                            onChange={(e) =>
                              void updateSetting('surfaceOpacity', Number(e.target.value), true)
                            }
                          />
                          <span className="slider-val-badge">{settings.surfaceOpacity ?? 88}%</span>
                        </div>
                      </div>
                    </div>

                    {/* Accent Color: strictly 2 sliders — Цвет (Hue) and Яркость (Lightness) (Requirement #2) */}
                    <div className="settings-card">
                      <div className="settings-card-header">
                        <div className="section-icon">
                          <Icon name="sparkles" size={16} />
                        </div>
                        <div>
                          <h3>Акцентный цвет и геометрия</h3>
                          <span>Настройка цвета и яркости акцента двумя ползунками</span>
                        </div>
                      </div>

                      <div className="accent-two-sliders-box">
                        <div className="accent-slider-block">
                          <div className="accent-slider-head">
                            <strong>Цвет ({accentHue}°)</strong>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={360}
                            step={1}
                            value={accentHue}
                            className="hue-rainbow-slider"
                            onChange={(e) => {
                              const h = Number(e.target.value);
                              setAccentHue(h);
                              const hex = hslToHex(h, 88, accentLightness);
                              void savePartialSettings(
                                {
                                  themeAccent: 'custom',
                                  accentHue: h,
                                  accentLightness,
                                  customAccentColor: hex
                                },
                                true
                              );
                            }}
                          />
                        </div>

                        <div className="accent-slider-block">
                          <div className="accent-slider-head">
                            <strong>Яркость ({accentLightness}%)</strong>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            step={1}
                            value={accentLightness}
                            className="brightness-slider"
                            style={{
                              background: `linear-gradient(90deg, ${hslToHex(
                                accentHue,
                                88,
                                10
                              )} 0%, ${hslToHex(accentHue, 88, 55)} 50%, ${hslToHex(
                                accentHue,
                                88,
                                100
                              )} 100%)`
                            }}
                            onChange={(e) => {
                              const l = Number(e.target.value);
                              setAccentLightness(l);
                              const hex = hslToHex(accentHue, 88, l);
                              void savePartialSettings(
                                {
                                  themeAccent: 'custom',
                                  accentHue,
                                  accentLightness: l,
                                  customAccentColor: hex
                                },
                                true
                              );
                            }}
                          />
                        </div>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Шрифт интерфейса клиента</strong>
                          <span>Выбери стиль типографики для всех разделов Astra Roblox.</span>
                        </div>
                        <select
                          className="settings-select"
                          value={settings.uiFont || 'inter'}
                          onChange={(e) =>
                            void updateSetting(
                              'uiFont',
                              e.target.value as OrbitSettings['uiFont'],
                              true
                            )
                          }
                        >
                          <option value="inter">Inter (Стандартный)</option>
                          <option value="manrope">Manrope (Геометрический)</option>
                          <option value="montserrat">Montserrat (Широкий игровой)</option>
                          <option value="rubik">Rubik (Мягкий скруглённый)</option>
                          <option value="nunito">Nunito (Дружелюбный)</option>
                          <option value="comfortaa">Comfortaa (Округлый)</option>
                          <option value="unbounded">Unbounded (Киберспорт)</option>
                          <option value="jetbrains">JetBrains Mono (Моноширинный)</option>
                        </select>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Размер карточек плейсов</strong>
                          <span>Количество карточек игр в одном ряду сетки.</span>
                        </div>
                        <select
                          className="settings-select"
                          value={settings.cardDensity || 'normal'}
                          onChange={(e) =>
                            void updateSetting(
                              'cardDensity',
                              e.target.value as OrbitSettings['cardDensity']
                            )
                          }
                        >
                          <option value="compact">Компактные (6 в ряд)</option>
                          <option value="normal">Стандартные (5 в ряд)</option>
                          <option value="large">Крупные (4 в ряд)</option>
                        </select>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Скругление углов интерфейса</strong>
                          <span>Геометрия карточек, рамок, кнопок и модальных окон.</span>
                        </div>
                        <select
                          className="settings-select"
                          value={settings.uiRadius || 'normal'}
                          onChange={(e) =>
                            void updateSetting(
                              'uiRadius',
                              e.target.value as OrbitSettings['uiRadius']
                            )
                          }
                        >
                          <option value="sharp">Строгие углы</option>
                          <option value="normal">Стандартное скругление</option>
                          <option value="round">Мягкое скругление</option>
                        </select>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Компактная боковая панель</strong>
                          <span>Уменьшает ширину левого меню для большего пространства под игры.</span>
                        </div>
                        <button
                          type="button"
                          className={`toggle-switch${settings.compactSidebar ? ' on' : ''}`}
                          onClick={() =>
                            void updateSetting('compactSidebar', !settings.compactSidebar, true)
                          }
                        >
                          <span />
                        </button>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Расположение боковой панели</strong>
                          <span>Перемещает главное меню в любую сторону окна.</span>
                        </div>
                        <select
                          className="settings-select"
                          value={settings.sidebarPosition || 'left'}
                          onChange={(e) =>
                            void updateSetting(
                              'sidebarPosition',
                              e.target.value as OrbitSettings['sidebarPosition'],
                              true
                            )
                          }
                        >
                          <option value="left">Слева</option>
                          <option value="right">Справа</option>
                          <option value="top">Сверху</option>
                          <option value="bottom">Снизу</option>
                        </select>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Ширина вертикальной панели</strong>
                          <span>Размер меню при расположении слева или справа.</span>
                        </div>
                        <div className="settings-slider-wrap">
                          <input
                            type="range"
                            min={180}
                            max={320}
                            step={4}
                            value={settings.sidebarWidth ?? 248}
                            onChange={(e) => void updateSetting('sidebarWidth', Number(e.target.value), true)}
                          />
                          <span className="slider-val-badge">{settings.sidebarWidth ?? 248}px</span>
                        </div>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Высота горизонтальной панели</strong>
                          <span>Размер меню при расположении сверху или снизу.</span>
                        </div>
                        <div className="settings-slider-wrap">
                          <input
                            type="range"
                            min={64}
                            max={116}
                            step={2}
                            value={settings.sidebarHeight ?? 76}
                            onChange={(e) => void updateSetting('sidebarHeight', Number(e.target.value), true)}
                          />
                          <span className="slider-val-badge">{settings.sidebarHeight ?? 76}px</span>
                        </div>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Плавные переходы и анимации интерфейса</strong>
                          <span>
                            Плавное переключение разделов, вкладок настроек и открытие окон
                            подробностей.
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`toggle-switch${settings.uiAnimations !== false ? ' on' : ''}`}
                          onClick={() =>
                            void updateSetting(
                              'uiAnimations',
                              !(settings.uiAnimations !== false),
                              true
                            )
                          }
                        >
                          <span />
                        </button>
                      </div>

                      <div className="settings-row">
                        <div className="settings-row-copy">
                          <strong>Скрывать юзернеймы (@username) друзей на главной</strong>
                          <span>
                            Отображает на карточках друзей в главном меню только их основное имя и
                            статус.
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`toggle-switch${settings.hideFriendUsernamesOnHome ? ' on' : ''}`}
                          onClick={() =>
                            void updateSetting(
                              'hideFriendUsernamesOnHome',
                              !settings.hideFriendUsernamesOnHome,
                              true
                            )
                          }
                        >
                          <span />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {settingsTab === 'home-layout' && (
                <div key="tab-home-layout" className="settings-card tab-view-animated">
                  <div className="settings-card-header">
                    <div className="section-icon">
                      <Icon name="layers" size={16} />
                    </div>
                    <div>
                      <h3>Настройка слоёв главного меню</h3>
                      <span>
                        Меняй высоту (порядок отображения сверху вниз) разделов на Главной странице
                        и отключай лишние блоки
                      </span>
                    </div>
                  </div>

                  <div className="home-layers-list">
                    {orderedHomeSections.map((item, idx) => {
                      const meta = HOME_SECTION_META[item.id];
                      if (!meta) return null;
                      return (
                        <div
                          key={item.id}
                          className={`home-layer-row${item.enabled ? '' : ' is-disabled'}`}
                        >
                          <span className="home-layer-rank">#{idx + 1}</span>
                          <div className="section-icon">
                            <Icon name={meta.icon} size={16} />
                          </div>
                          <div className="home-layer-copy">
                            <strong>{meta.title}</strong>
                            <span>{meta.description}</span>
                          </div>
                          <div className="home-layer-controls">
                            <button
                              type="button"
                              className="icon-button"
                              disabled={idx === 0}
                              title="Поднять выше"
                              onClick={() => moveHomeSection(idx, -1)}
                            >
                              <Icon name="chevron-up" size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-button"
                              disabled={idx === orderedHomeSections.length - 1}
                              title="Опустить ниже"
                              onClick={() => moveHomeSection(idx, 1)}
                            >
                              <Icon name="chevron-down" size={15} />
                            </button>
                            <button
                              type="button"
                              className={`layer-visibility-btn${item.enabled ? ' on' : ''}`}
                              onClick={() => toggleHomeSectionEnabled(item.id)}
                            >
                              <Icon name={item.enabled ? 'eye' : 'eye-off'} size={13} />
                              <span>{item.enabled ? 'Включён' : 'Скрыт'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Скрывать юзернеймы (@username) друзей</strong>
                      <span>Отключает строку с @username у друзей на главной странице и в профиле игрока.</span>
                    </div>
                    <button
                      type="button"
                      className={`toggle-switch${settings.hideFriendUsernamesOnHome ? ' on' : ''}`}
                      onClick={() =>
                        void updateSetting(
                          'hideFriendUsernamesOnHome',
                          !settings.hideFriendUsernamesOnHome
                        )
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Автоматически скрывать пустые разделы</strong>
                      <span>Не показывать разделы на главной, если в них пока нет элементов.</span>
                    </div>
                    <button
                      type="button"
                      className={`toggle-switch${settings.hideEmptyHomeSections ? ' on' : ''}`}
                      onClick={() =>
                        void updateSetting(
                          'hideEmptyHomeSections',
                          !settings.hideEmptyHomeSections
                        )
                      }
                    >
                      <span />
                    </button>
                  </div>

                  <div className="settings-button-bar">
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      onClick={() =>
                        void updateSetting(
                          'homeSections',
                          DEFAULT_HOME_SECTIONS.map((s) => ({ ...s }))
                        )
                      }
                    >
                      <Icon name="refresh" size={14} />
                      <span>Восстановить порядок по умолчанию</span>
                    </button>
                  </div>
                </div>
              )}

              {settingsTab === 'system' && (
                <div key="tab-system" className="settings-grid two-col tab-view-animated">
                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="shield" size={16} />
                      </div>
                      <div>
                        <h3>Кэш, хранилище и сброс</h3>
                        <span>Управление локальными данными Astra Roblox</span>
                      </div>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Кэш иконок, баннеров и аватаров</strong>
                        <span>
                          Очищает локальный кэш миниатюр и перезапрашивает свежие превью с серверов
                          Roblox.
                        </span>
                      </div>
                      <button
                        type="button"
                        className="hero-secondary-btn"
                        onClick={() => void handleClearCache()}
                      >
                        <Icon name="sparkles" size={14} />
                        <span>Очистить кэш</span>
                      </button>
                    </div>

                    <div className="settings-row">
                      <div className="settings-row-copy">
                        <strong>Сброс всех настроек</strong>
                        <span>
                          Возвращает настройки клиента, темы оформления и слоёв главного меню к
                          исходным.
                        </span>
                      </div>
                      <button
                        type="button"
                        className="hero-secondary-btn danger"
                        onClick={() => void handleResetAllSettings()}
                      >
                        <Icon name="refresh" size={14} />
                        <span>Сбросить настройки</span>
                      </button>
                    </div>
                  </div>

                  <div className="settings-card">
                    <div className="settings-card-header">
                      <div className="section-icon">
                        <Icon name="cube" size={16} />
                      </div>
                      <div>
                        <h3>О клиенте Astra Roblox</h3>
                        <span>Сведения о сборке и подключённых модулях</span>
                      </div>
                    </div>

                    <div className="settings-status-box">
                      <div>
                        <span>Версия клиента:</span>
                        <strong>Astra Roblox v1.0.0 Desktop</strong>
                      </div>
                      <div>
                        <span>Активный аккаунт:</span>
                        <strong>
                          {user.displayName} (@{user.username} · ID: {user.id})
                        </strong>
                      </div>
                      <div>
                        <span>Сохранённых аккаунтов в хранилище:</span>
                        <strong>{savedAccounts.length}</strong>
                      </div>
                      <div>
                        <span>Общее время в играх через Astra:</span>
                        <strong>{formatPlaytime(home.totalPlayedSeconds || 0)}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </main>
      </div>

      {/* Floating Scroll-to-Top Button on Home and Places pages (Requirement #7) */}
      {(page === 'home' || page === 'games') && showScrollTop && (
        <button
          type="button"
          className="scroll-top-fab"
          title="Вернуться на самый верх"
          aria-label="Наверх"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <Icon name="arrow-up" size={20} strokeWidth={2.2} />
        </button>
      )}

      {selectedGame && (
        <GameDetailsModal
          game={{
            ...(gameDetails || selectedGame),
            isFavorited:
              gameDetails?.isFavorited ??
              favUniverseIdsSet.has((gameDetails || selectedGame).universeId)
          }}
          loading={detailsLoading}
          error={detailsError}
          servers={gameServers}
          lastServerId={lastServerId || gameDetails?.lastServerId || ''}
          onNotify={notify}
          serversLoading={serversLoading}
          hasMoreServers={Boolean(serverCursor)}
          launchingId={launchingId}
          savedAccounts={savedAccounts}
          currentUserId={user.id}
          onReloadServers={(order, excludeFull) => void reloadServersWithOrder(order, excludeFull)}
          onLoadMore={(order, excludeFull) => void loadMoreServers(order, excludeFull)}
          onPlay={(game, opts) => void playGame(game, opts)}
          onToggleFavorite={(g) => void handleToggleFavoriteGame(g)}
          onVote={(g, v) => void handleVoteGame(g, v)}
          onOpenExternal={(placeId) => void window.orbit.openExternalGame(placeId)}
          onOpenCreatorGroup={(groupId) => {
            setSelectedGame(null);
            setSelectedGroupId(groupId);
          }}
          onOpenCreatorUser={(creatorUserId) => {
            setSelectedGame(null);
            setSelectedUserId(creatorUserId);
          }}
          onClose={() => setSelectedGame(null)}
        />
      )}

      {selectedUserId && (
        <UserProfileModal
          userId={selectedUserId}
          currentUserId={user.id}
          isFriend={friendIdsSet.has(selectedUserId)}
          isOutgoing={outgoingIdsSet.has(selectedUserId)}
          isIncoming={incomingIdsSet.has(selectedUserId)}
          hideFriendUsernames={Boolean(settings.hideFriendUsernamesOnHome)}
          onInspectItem={(item) => setSelectedCatalogItem(item)}
          onClose={() => setSelectedUserId(null)}
          onSelectUser={(nextId) => setSelectedUserId(nextId)}
          onSelectGroup={(groupId) => {
            setSelectedUserId(null);
            setSelectedGroupId(groupId);
          }}
          onSelectGame={(game) => {
            setSelectedUserId(null);
            openGameDetails(game);
          }}
          onQuickPlayGame={(game) => {
            setSelectedUserId(null);
            void playGame(game);
          }}
          onContextMenuGame={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
          onSendFriendRequest={(profile) => void handleSendFriendRequest(profile)}
          onAcceptFriendRequest={(id) => void handleAcceptRequest(id)}
          onDeclineFriendRequest={(id) => void handleDeclineRequest(id)}
          onUnfriend={(id, name) => void handleUnfriend(id, name)}
          onJoinUser={(profile) =>
            void joinFriend({
              id: profile.id,
              displayName: profile.displayName,
              inGame: profile.inGame,
              placeId: profile.placeId,
              gameId: profile.gameId,
              universeId: profile.universeId,
              gameName: profile.gameName
            })
          }
        />
      )}

      {selectedGroupId && (
        <GroupDetailsModal
          groupId={selectedGroupId}
          onClose={() => setSelectedGroupId(null)}
          onNotify={notify}
          onMembershipChanged={() => void refreshMyGroups(true)}
          onSelectUser={(uid) => {
            setSelectedGroupId(null);
            setSelectedUserId(uid);
          }}
          onSelectGame={(game) => {
            setSelectedGroupId(null);
            openGameDetails(game);
          }}
          onQuickPlayGame={(game) => {
            setSelectedGroupId(null);
            void playGame(game);
          }}
          onContextMenuGame={(game, e) => handleOpenPlaceContextMenu(game, e, false)}
        />
      )}

      {selectedCatalogItem && (
        <GlobalItemDetailsModal
          item={selectedCatalogItem}
          userId={user?.id || ''}
          robuxBalance={home.robuxBalance ?? null}
          onClose={() => setSelectedCatalogItem(null)}
          onNotify={notify}
          onRobuxChanged={(newRobux) => {
            if (typeof newRobux === 'number') {
              setHome((prev) => ({ ...prev, robuxBalance: newRobux }));
            }
          }}
          onAvatarChanged={() => {
            setAvatarRefreshKey((k) => k + 1);
            void refreshHome(true);
          }}
          onFavoritesChanged={() => {
            setCatalogFavoritesVersion((v) => v + 1);
          }}
        />
      )}

      {placeContextMenu && (
        <div
          className="place-context-menu"
          style={{ left: placeContextMenu.x, top: placeContextMenu.y }}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="place-context-menu-header">
            <SmartImage
              src={placeContextMenu.game.iconUrl}
              entityType="icon"
              entityId={placeContextMenu.game.universeId}
              fallbackText={placeContextMenu.game.name}
              className="place-context-menu-icon"
            />
            <strong>{placeContextMenu.game.name}</strong>
          </div>
          <button
            type="button"
            className="place-context-item primary"
            onClick={() => {
              const target = placeContextMenu.game;
              setPlaceContextMenu(null);
              void playGame(target);
            }}
          >
            <Icon name="play" size={14} />
            <span>Играть</span>
          </button>
          <button
            type="button"
            className="place-context-item"
            onClick={() => {
              const target = placeContextMenu.game;
              setPlaceContextMenu(null);
              openGameDetails(target);
            }}
          >
            <Icon name="compass" size={14} />
            <span>Подробнее</span>
          </button>
          {(() => {
            const isFav = favUniverseIdsSet.has(placeContextMenu.game.universeId);
            return (
              <button
                type="button"
                className={`place-context-item fav${isFav ? ' is-favorited' : ''}`}
                onClick={() => {
                  const target = placeContextMenu.game;
                  setPlaceContextMenu(null);
                  void handleToggleFavoriteGame(target);
                }}
              >
                <Icon name={isFav ? 'star-filled' : 'star'} size={14} />
                <span>Избранные</span>
              </button>
            );
          })()}
          {placeContextMenu.isRecent && (
            <button
              type="button"
              className="place-context-item danger"
              onClick={() => {
                const target = placeContextMenu.game;
                setPlaceContextMenu(null);
                void handleRemoveRecentGame(target);
              }}
            >
              <Icon name="trash" size={14} />
              <span>Удалить</span>
            </button>
          )}
        </div>
      )}

      {toast && (
        <div className="toast">
          <span className="toast-indicator" />
          {toast}
        </div>
      )}
    </div>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
  meta
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  meta?: string;
}) {
  return (
    <div className="section-heading">
      <div className="section-title-wrap">
        <div className="section-icon">
          <Icon name={icon} size={16} />
        </div>
        <div>
          <h2>{title}</h2>
          <span>{subtitle}</span>
        </div>
      </div>
      {meta && <span className="section-meta">{meta}</span>}
    </div>
  );
}

function LoginScreen({
  onLogin,
  onCookieLogin,
  busy,
  toast,
  savedAccounts,
  onSelectAccount
}: {
  onLogin: () => void;
  onCookieLogin: (cookie: string) => void;
  busy: boolean;
  toast: string;
  savedAccounts: OrbitSavedAccount[];
  onSelectAccount: (id: string) => void;
}) {
  const [showCookieBox, setShowCookieBox] = useState(false);
  const [cookieInput, setCookieInput] = useState('');
  const [quickCodeState, setQuickCodeState] = useState<{
    code: string;
    privateKey: string;
    status: string;
    accountName?: string;
  } | null>(null);
  const [quickLoading, setQuickLoading] = useState(false);

  useEffect(() => {
    if (!quickCodeState?.code || !quickCodeState?.privateKey) return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const res = await window.orbit.pollQuickLogin({
          code: quickCodeState.code,
          privateKey: quickCodeState.privateKey
        });
        if (!active || !res) return;
        setQuickCodeState((prev) =>
          prev
            ? {
                ...prev,
                status: res.status || prev.status,
                accountName: res.accountName || prev.accountName
              }
            : null
        );
      } catch {}
    }, 3000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [quickCodeState?.code, quickCodeState?.privateKey]);

  const handleGenerateQuickCode = async () => {
    setQuickLoading(true);
    try {
      const created = await window.orbit.createQuickLogin();
      setQuickCodeState(created);
    } catch {
      setQuickCodeState(null);
    } finally {
      setQuickLoading(false);
    }
  };

  return (
    <div className="login-screen">
      <div className="login-top-brand">
        <BrandMark />
        <div>
          <strong>Astra Roblox</strong>
          <span>Десктопный клиент</span>
        </div>
      </div>
      <div className="login-card">
        <div className="login-emblem">
          <BrandMark />
        </div>
        <h1>Вход в Astra Roblox</h1>
        <p>
          Управляй аккаунтами, друзьями и запускай плейсы напрямую через официальный Roblox Player.
        </p>

        {savedAccounts.length > 0 && (
          <div className="login-saved-accounts">
            <span>Сохранённые аккаунты</span>
            {savedAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                className="login-saved-item"
                onClick={() => onSelectAccount(acc.id)}
              >
                <SmartImage
                  src={acc.avatarUrl}
                  entityType="avatar"
                  entityId={acc.id}
                  fallbackText={acc.displayName || acc.username}
                  className="account-switcher-avatar"
                />
                <div>
                  <strong className="name-with-badge">
                    <span>{acc.displayName || acc.username}</span>
                    {acc.hasVerifiedBadge && <VerifiedBadge size={13} />}
                  </strong>
                  <small>@{acc.username}</small>
                </div>
                <Icon name="arrow-right" size={14} />
              </button>
            ))}
          </div>
        )}

        <button className="roblox-login-button" onClick={onLogin} disabled={busy}>
          {busy ? (
            <span className="button-spinner" />
          ) : (
            <span className="roblox-button-icon">R</span>
          )}
          {busy ? 'Открываем Roblox…' : 'Войти через Roblox'}
          <Icon name="arrow-right" size={17} />
        </button>

        <div className="login-alt-methods">
          <button
            type="button"
            className="hero-secondary-btn quick-login-trigger"
            disabled={quickLoading}
            onClick={() => void handleGenerateQuickCode()}
          >
            <Icon name="key" size={14} />
            <span>
              {quickLoading
                ? 'Генерируем код…'
                : quickCodeState
                ? 'Обновить код быстрого входа'
                : 'Быстрый вход по 6-значному коду (с телефона / браузера)'}
            </span>
          </button>

          {quickCodeState && (
            <div className="quick-login-code-card">
              <span className="quick-login-eyebrow">
                Введите код в Roblox (Настройки → Быстрый вход)
              </span>
              <strong className="quick-login-digits">
                {quickCodeState.code.slice(0, 3)} {quickCodeState.code.slice(3)}
              </strong>
              <small>
                {quickCodeState.status === 'UserLinked'
                  ? `Подтверди вход в аккаунт ${quickCodeState.accountName || ''} на втором устройстве…`
                  : 'Ожидаем ввода кода на вашем телефоне или в браузере (без пароля и USB-флешек)…'}
              </small>
            </div>
          )}

          <button
            type="button"
            className="cookie-toggle-link"
            onClick={() => setShowCookieBox((v) => !v)}
          >
            {showCookieBox
              ? 'Скрыть вход по токену .ROBLOSECURITY'
              : 'Войти напрямую по токену .ROBLOSECURITY'}
          </button>
        </div>

        {showCookieBox && (
          <form
            className="cookie-login-box"
            onSubmit={(e) => {
              e.preventDefault();
              if (cookieInput.trim()) onCookieLogin(cookieInput.trim());
            }}
          >
            <input
              type="password"
              value={cookieInput}
              onChange={(e) => setCookieInput(e.target.value)}
              placeholder="Токен .ROBLOSECURITY"
            />
            <button type="submit" disabled={busy || !cookieInput.trim()}>
              Войти
            </button>
          </form>
        )}
      </div>
      {toast && (
        <div className="toast">
          <span className="toast-indicator" />
          {toast}
        </div>
      )}
    </div>
  );
}

function FriendCard({
  friend,
  hideUsername = false,
  busy,
  onJoin,
  onOpenGameDetails,
  onOpenProfile
}: {
  friend: OrbitFriend;
  hideUsername?: boolean;
  busy?: boolean;
  onJoin: () => void;
  onOpenGameDetails: () => void;
  onOpenProfile: () => void;
}) {
  const statusClass = friend.inGame
    ? 'playing'
    : friend.inStudio
    ? 'studio'
    : friend.isOnline
    ? 'online'
    : 'offline';

  const hasKnownGame = Boolean(
    friend.inGame &&
      friend.gameName &&
      !/^(в игре|in game|playing|website|roblox)$/i.test(friend.gameName.trim())
  );

  return (
    <article
      className={`friend-card friend-status-${statusClass}${hasKnownGame ? ' has-known-game' : ''}`}
      onClick={onOpenProfile}
      title={`${friend.displayName} (@${friend.username})`}
    >
      <div className="friend-avatar-wrap">
        <SmartImage
          src={friend.avatarUrl}
          entityType="avatar"
          entityId={friend.id}
          fallbackText={friend.displayName}
          className="friend-avatar"
        />
        <span className={`presence-dot ${statusClass}`} />
        {hasKnownGame && friend.gameIcon && (
          <SmartImage
            src={friend.gameIcon}
            entityType="icon"
            entityId={friend.universeId}
            fallbackText={friend.gameName}
            className="friend-mini-game-badge"
          />
        )}
      </div>

      <div className="friend-name name-with-badge-center">
        <span>{friend.displayName}</span>
        {friend.hasVerifiedBadge && <VerifiedBadge size={13} title="Подтверждённый игрок" />}
      </div>
      {!hideUsername && <div className="friend-handle">@{friend.username}</div>}

      <div className={`friend-presence ${statusClass}`}>
        <span>
          {friend.inGame
            ? hasKnownGame
              ? friend.gameName
              : 'В игре'
            : friend.inStudio
            ? 'В Studio'
            : friend.isOnline
            ? 'В сети'
            : 'Не в сети'}
        </span>
      </div>

      {hasKnownGame && (
        <div
          className="friend-game-popover"
          onClick={(e: MouseEvent) => e.stopPropagation()}
        >
          <div className="popover-banner-wrap">
            <SmartImage
              src={friend.gameBanner || friend.gameIcon}
              entityType="banner"
              entityId={friend.universeId}
              fallbackText={friend.gameName}
              className="popover-banner-img"
            />
          </div>
          <div className="popover-body">
            <strong>{friend.gameName}</strong>
            <div className="popover-actions">
              <button
                type="button"
                className="popover-join-btn"
                disabled={busy}
                onClick={() => onJoin()}
              >
                <Icon name="play" size={10} />
                <span>{busy ? 'Вход…' : 'Войти'}</span>
              </button>
              <button
                type="button"
                className="popover-details-btn"
                onClick={() => onOpenGameDetails()}
              >
                Подробнее
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function FriendDirectoryCard({
  friend,
  onOpenProfile
}: {
  friend: OrbitFriend;
  onOpenProfile: () => void;
}) {
  const statusClass = friend.inGame
    ? 'playing'
    : friend.inStudio
    ? 'studio'
    : friend.isOnline
    ? 'online'
    : 'offline';

  return (
    <article
      className={`friend-dir-card clickable friend-status-${statusClass}`}
      onClick={onOpenProfile}
    >
      <div className="friend-dir-avatar-wrap">
        <SmartImage
          src={friend.avatarUrl}
          entityType="avatar"
          entityId={friend.id}
          fallbackText={friend.displayName}
          className="friend-dir-avatar"
        />
        <span className={`presence-dot ${statusClass}`} />
      </div>

      <div className="friend-dir-body">
        <div className="friend-dir-names">
          <strong className="name-with-badge">
            <span>{friend.displayName}</span>
            {friend.hasVerifiedBadge && <VerifiedBadge size={14} title="Подтверждённый игрок" />}
          </strong>
          <span>@{friend.username}</span>
        </div>

        <div className={`friend-dir-status ${statusClass}`}>
          {friend.inGame && friend.gameIcon && (
            <SmartImage
              src={friend.gameIcon}
              entityType="icon"
              entityId={friend.universeId}
              fallbackText={friend.gameName}
              className="friend-dir-game-icon"
            />
          )}
          <span>
            {friend.inGame
              ? friend.gameName && !/^в игре$/i.test(friend.gameName)
                ? `В игре: ${friend.gameName}`
                : 'В игре'
              : friend.inStudio
              ? 'В Roblox Studio'
              : friend.isOnline
              ? 'В сети'
              : 'Не в сети'}
          </span>
        </div>
      </div>
    </article>
  );
}

function FriendSkeletons() {
  return (
    <div className="friends-strip">
      {Array.from({ length: 9 }, (_, index) => (
        <div className="friend-skeleton" key={index}>
          <div className="skeleton skeleton-avatar" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-small" />
        </div>
      ))}
    </div>
  );
}

/**
 * Horizontal Carousel for "Недавние" and "Избранное" on the Home page (Requirement #3):
 * - Scrolls left-to-right (newest on the left)
 * - Vertical side scroll buttons on left and right edges
 * - "Посмотреть все" button positioned right above the right scroll button
 */
function GameHorizontalSection({
  icon,
  title,
  subtitle,
  games,
  launchingId,
  onSelect,
  onQuickPlay,
  onContextMenu,
  onViewAll
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  games: OrbitGame[];
  launchingId?: string;
  onSelect: (game: OrbitGame) => void;
  onQuickPlay: (game: OrbitGame) => void;
  onContextMenu?: (game: OrbitGame, e: MouseEvent) => void;
  onViewAll: () => void;
}) {
  const stripRef = useRef<HTMLDivElement | null>(null);

  const scrollStrip = (dir: -1 | 1) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({
      left: dir * 640,
      behavior: 'smooth'
    });
  };

  return (
    <section className="content-section games-carousel-section">
      <div className="section-heading">
        <div className="section-title-wrap">
          <div className="section-icon">
            <Icon name={icon} size={16} />
          </div>
          <div>
            <h2>{title}</h2>
            <span>{subtitle}</span>
          </div>
        </div>
        <div className="section-controls">
          <button type="button" className="section-link-btn" onClick={onViewAll}>
            <span>Посмотреть все</span>
            <Icon name="arrow-right" size={13} />
          </button>
        </div>
      </div>

      <div className="game-carousel-shell">
        <button
          type="button"
          className="carousel-side-btn left"
          onClick={() => scrollStrip(-1)}
          aria-label="Листать влево"
          title="Листать влево"
        >
          <Icon name="chevron-left" size={18} />
        </button>

        <div className="games-horizontal-strip" ref={stripRef}>
          {games.map((game) => (
            <div className="games-horizontal-item" key={`${game.universeId}-${game.placeId}`}>
              <GameCard
                game={game}
                busy={launchingId === game.placeId}
                onSelect={() => onSelect(game)}
                onQuickPlay={() => onQuickPlay(game)}
                onContextMenu={onContextMenu ? (e) => onContextMenu(game, e) : undefined}
              />
            </div>
          ))}
        </div>

        <button
          type="button"
          className="carousel-side-btn right"
          onClick={() => scrollStrip(1)}
          aria-label="Листать вправо"
          title="Листать вправо"
        >
          <Icon name="chevron-right" size={18} />
        </button>
      </div>
    </section>
  );
}

function GameSection({
  icon,
  title,
  subtitle,
  games,
  loading,
  launchingId,
  emptyMessage,
  onSelect,
  onQuickPlay,
  onContextMenu
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  games: OrbitGame[];
  loading: boolean;
  launchingId?: string;
  emptyMessage: string;
  onSelect: (game: OrbitGame) => void;
  onQuickPlay: (game: OrbitGame) => void;
  onContextMenu?: (game: OrbitGame, e: MouseEvent) => void;
}) {
  return (
    <section className="content-section games-section">
      <SectionHeading
        icon={icon}
        title={title}
        subtitle={subtitle}
        meta={games.length > 0 ? `${games.length} ПЛЕЙСОВ` : undefined}
      />
      {loading ? (
        <div className="game-loading-panel">
          <InlineLoadingIndicator label="Загружаем плейсы…" />
          <div className="games-grid">
            {Array.from({ length: 4 }, (_, index) => (
              <div className="game-skeleton" key={index}>
                <div className="skeleton skeleton-cover" />
                <div className="skeleton skeleton-line" />
                <div className="skeleton skeleton-small" />
              </div>
            ))}
          </div>
        </div>
      ) : games.length > 0 ? (
        <div className="games-grid">
          {games.map((game) => (
            <GameCard
              key={`${game.universeId}-${game.placeId}`}
              game={game}
              busy={launchingId === game.placeId}
              onSelect={() => onSelect(game)}
              onQuickPlay={() => onQuickPlay(game)}
              onContextMenu={onContextMenu ? (e) => onContextMenu(game, e) : undefined}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={icon} title="Плейсы не найдены" text={emptyMessage} />
      )}
    </section>
  );
}

/**
 * GameCard (Requirements #2 & #5):
 * - Full 16:9 banner without duplicate overlay badges
 * - Single online indicator & single SVG thumbs-up rating indicator (no emojis)
 */
function GameCard({
  game,
  busy,
  onSelect,
  onQuickPlay,
  onContextMenu
}: {
  game: OrbitGame;
  busy?: boolean;
  onSelect: () => void;
  onQuickPlay: () => void;
  onContextMenu?: (e: MouseEvent) => void;
}) {
  const ratingPercent =
    game.upVotes != null &&
    game.downVotes != null &&
    game.upVotes + game.downVotes > 0
      ? Math.round((game.upVotes / (game.upVotes + game.downVotes)) * 100)
      : null;

  const primaryBannerSrc = game.bannerUrl || game.iconUrl;

  return (
    <article
      className="game-card"
      onClick={onSelect}
      onContextMenu={onContextMenu}
      title={game.name}
    >
      <div className="game-cover-wrap">
        {primaryBannerSrc && (
          <img
            src={primaryBannerSrc}
            alt=""
            aria-hidden="true"
            className="game-cover-ambient"
          />
        )}
        <SmartImage
          src={primaryBannerSrc}
          entityType="banner"
          entityId={game.universeId}
          fallbackText={game.name}
          className="game-cover"
        />
        <div className="game-card-overlay">
          <button
            type="button"
            className="game-card-quick-play"
            disabled={busy}
            onClick={(e) => {
              e.stopPropagation();
              onQuickPlay();
            }}
          >
            <Icon name="play" size={14} />
            <span>{busy ? 'Запуск…' : 'Играть'}</span>
          </button>
          <button
            type="button"
            className="game-card-details-btn"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
            }}
          >
            <span>Подробнее</span>
          </button>
        </div>
      </div>

      <div className="game-card-copy">
        <div className="game-card-head-row">
          <SmartImage
            src={game.iconUrl}
            entityType="icon"
            entityId={game.universeId}
            fallbackText={game.name}
            className="game-card-mini-icon"
          />
          <div className="game-card-titles">
            <strong title={game.name}>{game.name}</strong>
            <span className="game-card-creator name-with-badge">
              <span>{game.creator ? `От ${game.creator}` : 'Roblox Experience'}</span>
              {game.creatorVerified && <VerifiedBadge size={12} title="Подтверждённый создатель" />}
            </span>
          </div>
        </div>
        <div className="game-card-meta">
          <span className="game-card-stat-pill">
            <span className={`game-launch-dot${game.playing ? ' active' : ''}`} />
            <span>
              {game.playing != null ? `${formatCompact(game.playing)} онлайн` : 'Плейс Roblox'}
            </span>
          </span>
          {ratingPercent != null && (
            <span className="game-card-rating-pill">
              <Icon name="thumbs-up" size={11} />
              <span>{ratingPercent}%</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function GameDetailsModal({
  game,
  loading,
  error,
  servers,
  lastServerId,
  onNotify,
  serversLoading,
  hasMoreServers,
  launchingId,
  savedAccounts,
  currentUserId,
  onReloadServers,
  onLoadMore,
  onPlay,
  onToggleFavorite,
  onVote,
  onOpenExternal,
  onOpenCreatorGroup,
  onOpenCreatorUser,
  onClose
}: {
  game: OrbitGameDetails;
  loading: boolean;
  error: string;
  servers: OrbitServer[];
  lastServerId?: string;
  onNotify: (msg: string) => void;
  serversLoading: boolean;
  hasMoreServers: boolean;
  launchingId?: string;
  savedAccounts: OrbitSavedAccount[];
  currentUserId: string;
  onReloadServers: (sortOrder: 'Asc' | 'Desc', excludeFull: boolean) => void;
  onLoadMore: (sortOrder: 'Asc' | 'Desc', excludeFull: boolean) => void;
  onPlay: (
    game: OrbitGame,
    opts?: {
      gameId?: string;
      privateServerLinkCode?: string;
      accessCode?: string;
      vipServerId?: string;
      avoidFriends?: boolean;
      launchAccountUserId?: string;
    }
  ) => void;
  onToggleFavorite: (game: OrbitGameDetails) => void;
  onVote: (game: OrbitGameDetails, vote: boolean) => void;
  onOpenExternal: (placeId: string) => void;
  onOpenCreatorGroup: (groupId: string) => void;
  onOpenCreatorUser: (userId: string) => void;
  onClose: () => void;
}) {
  const [serverSort, setServerSort] = useState<ServerSortMode>('desc');
  const [hideFull, setHideFull] = useState(false);
  const [customJobId, setCustomJobId] = useState('');
  const [copiedServerId, setCopiedServerId] = useState<string>('');
  const [selectedLaunchAccountId, setSelectedLaunchAccountId] = useState<string>(currentUserId);
  const [launchAccMenuOpen, setLaunchAccMenuOpen] = useState(false);
  const [serverPage, setServerPage] = useState<number>(1);

  // Private Servers state (Requirement #12)
  const [privateServers, setPrivateServers] = useState<OrbitPrivateServer[]>([]);
  const [privateServersLoading, setPrivateServersLoading] = useState<boolean>(false);
  const [privateFilter, setPrivateFilter] = useState<'all' | 'mine' | 'friends'>('all');
  const [createVipAllowed, setCreateVipAllowed] = useState<boolean>(true);
  const [vipServerPrice, setVipServerPrice] = useState<number | null>(null);
  const [privateLinkInput, setPrivateLinkInput] = useState<string>('');

  // Create Private Server form state
  const [showCreatePrivate, setShowCreatePrivate] = useState<boolean>(false);
  const [newPrivateName, setNewPrivateName] = useState<string>('');
  const [creatingPrivate, setCreatingPrivate] = useState<boolean>(false);
  const [vipCooldownUntil, setVipCooldownUntil] = useState<number>(0);
  const [vipCooldownSeconds, setVipCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    if (!vipCooldownUntil) {
      setVipCooldownSeconds(0);
      return;
    }
    const updateCooldown = () => {
      const remaining = Math.max(0, Math.ceil((vipCooldownUntil - Date.now()) / 1000));
      setVipCooldownSeconds(remaining);
      if (remaining === 0) setVipCooldownUntil(0);
    };
    updateCooldown();
    const timer = window.setInterval(updateCooldown, 250);
    return () => window.clearInterval(timer);
  }, [vipCooldownUntil]);

  // Edit / Configure Private Server modal/panel state
  const [editingServer, setEditingServer] = useState<OrbitPrivateServer | null>(null);
  const [editName, setEditName] = useState<string>('');
  const [editActive, setEditActive] = useState<boolean>(true);
  const [editFriendsAllowed, setEditFriendsAllowed] = useState<boolean>(true);
  const [editInviteHandle, setEditInviteHandle] = useState<string>('');
  const [savingPrivate, setSavingPrivate] = useState<boolean>(false);

  const loadPrivateServers = useCallback(async () => {
    if (!window.orbit?.getPrivateServers || !game.placeId) return;
    setVipServerPrice(null);
    setPrivateServersLoading(true);
    try {
      const res = await window.orbit.getPrivateServers({
        placeId: game.placeId,
        universeId: game.universeId
      });
      if (res) {
        setPrivateServers(Array.isArray(res.data) ? res.data : []);
        setCreateVipAllowed(res.createVipServersAllowed !== false);
        setVipServerPrice(
          typeof res.vipServerPrice === 'number' &&
          Number.isSafeInteger(res.vipServerPrice) &&
          res.vipServerPrice >= 0
            ? res.vipServerPrice
            : null
        );
      }
    } catch {
      // Ignore transient errors
    } finally {
      setPrivateServersLoading(false);
    }
  }, [game.placeId, game.universeId]);

  useEffect(() => {
    setServerPage(1);
  }, [game.placeId, serverSort, hideFull, customJobId]);

  useEffect(() => {
    setEditingServer(null);
    setShowCreatePrivate(false);
    void loadPrivateServers();
  }, [game.placeId, loadPrivateServers]);

  const handleCreatePrivateServer = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingPrivate) return;
    if (vipCooldownUntil > Date.now()) {
      onNotify(`Повторная попытка будет доступна через ${vipCooldownSeconds} сек.`);
      return;
    }
    const cleanName = newPrivateName.trim() || `VIP Server`;
    if (vipServerPrice === null) {
      onNotify('Roblox не предоставил Astra подтверждённую цену этого VIP-сервера. Для этой игры стоимость недоступна через API текущего аккаунта.');
      return;
    }
    setCreatingPrivate(true);
    try {
      const res = await window.orbit.createPrivateServer({
        universeId: game.universeId,
        placeId: game.placeId,
        name: cleanName,
        expectedPrice: vipServerPrice
      });
      if (res?.ok) {
        const createdServer = res.server;
        if (createdServer?.vipServerId) {
          setPrivateServers((prev) => [
            createdServer,
            ...prev.filter((srv) => String(srv.vipServerId || srv.id) !== String(createdServer.vipServerId))
          ]);
        }
        onNotify(`Приватный сервер «${cleanName}» создан`);
        setShowCreatePrivate(false);
        setNewPrivateName('');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Не удалось создать приватный сервер.';
      if (/429|ограничил частоту запросов/i.test(message)) {
        const retryAt = Date.now() + 15000;
        setVipCooldownUntil(retryAt);
        setVipCooldownSeconds(15);
        onNotify(`${message} Astra заблокирует повторную отправку на 15 секунд.`);
      } else {
        onNotify(message);
      }
    } finally {
      setCreatingPrivate(false);
    }
  };

  const openEditPrivateServer = async (srv: OrbitPrivateServer) => {
    setEditingServer(srv);
    setEditName(srv.name);
    setEditActive(srv.active !== false);
    setEditFriendsAllowed(srv.permissions?.friendsAllowed !== false);
    setEditInviteHandle('');
    if (srv.vipServerId && window.orbit?.getPrivateServerDetails) {
      try {
        const full = await window.orbit.getPrivateServerDetails(srv.vipServerId);
        if (full) {
          setEditingServer((prev) => (prev && prev.id === srv.id ? { ...prev, ...full } : prev));
          setEditName(full.name || srv.name);
          setEditActive(full.active);
          setEditFriendsAllowed(full.permissions?.friendsAllowed !== false);
        }
      } catch {}
    }
  };

  const handleSavePrivateServer = async (
    extraOpts: {
      newJoinCode?: boolean;
      inviteUsername?: string;
      removeUserId?: string;
    } = {}
  ) => {
    if (!editingServer || !editingServer.vipServerId) return;
    setSavingPrivate(true);
    try {
      const res = await window.orbit.updatePrivateServer({
        vipServerId: editingServer.vipServerId,
        placeId: game.placeId,
        universeId: game.universeId,
        name: editName.trim() || editingServer.name,
        active: editActive,
        friendsAllowed: editFriendsAllowed,
        newJoinCode: extraOpts.newJoinCode,
        inviteUsername: extraOpts.inviteUsername,
        usersToRemove: extraOpts.removeUserId ? [extraOpts.removeUserId] : undefined
      });
      if (res?.server) {
        setEditingServer((prev) => (prev ? { ...prev, ...res.server } : prev));
      }
      if (extraOpts.inviteUsername) {
        setEditInviteHandle('');
        onNotify(`Игрок @${extraOpts.inviteUsername.replace(/^@/, '')} добавлен на приватный сервер`);
      } else if (extraOpts.removeUserId) {
        onNotify('Игрок убран из списка доступа.');
      } else if (extraOpts.newJoinCode) {
        onNotify('Ссылка приглашения обновлена');
      } else {
        onNotify('Настройки приватного сервера сохранены');
        setEditingServer(null);
      }
      await loadPrivateServers();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Не удалось обновить настройки приватного сервера.'
      );
    } finally {
      setSavingPrivate(false);
    }
  };

  const handleDeletePrivateServer = async (srv: OrbitPrivateServer) => {
    if (!srv.vipServerId) return;
    if (
      !window.confirm(
        `Удалить / отключить приватный сервер «${srv.name}»? Сервер будет деактивирован и убран из списка.`
      )
    ) {
      return;
    }
    try {
      await window.orbit.deletePrivateServer({
        vipServerId: srv.vipServerId,
        placeId: game.placeId,
        universeId: game.universeId,
        name: srv.name,
        price: srv.subscription?.price ?? vipServerPrice ?? 0
      });
      setPrivateServers((prev) =>
        prev.filter((item) => String(item.vipServerId) !== String(srv.vipServerId))
      );
      if (editingServer && String(editingServer.vipServerId) === String(srv.vipServerId)) {
        setEditingServer(null);
      }
      onNotify(`Приватный сервер «${srv.name}» удалён.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Не удалось удалить приватный сервер.'
      );
    }
  };

  const handleCopyServerId = (srvId: string) => {
    if (!srvId) return;
    navigator.clipboard?.writeText(srvId).catch(() => {});
    setCopiedServerId(srvId);
    onNotify(`ID сервера скопирован: ${srvId}`);
    window.setTimeout(() => {
      setCopiedServerId((prev) => (prev === srvId ? '' : prev));
    }, 2000);
  };

  const apiSortOrder: 'Asc' | 'Desc' = serverSort === 'asc' ? 'Asc' : 'Desc';

  const displayedServers = useMemo(() => {
    let list = [...servers];
    if (hideFull) {
      list = list.filter((s) => !s.maxPlayers || s.playing < s.maxPlayers);
    }
    if (serverSort === 'ping') {
      list.sort((a, b) => (a.ping ?? 9999) - (b.ping ?? 9999));
    } else if (serverSort === 'free') {
      list.sort((a, b) => b.maxPlayers - b.playing - (a.maxPlayers - a.playing));
    } else if (serverSort === 'asc') {
      list.sort((a, b) => a.playing - b.playing);
    } else {
      list.sort((a, b) => b.playing - a.playing);
    }
    return list;
  }, [servers, hideFull, serverSort]);

  const activeLaunchAcc =
    savedAccounts.find((a) => String(a.id) === String(selectedLaunchAccountId)) ||
    savedAccounts[0];

  const canClickCreator = Boolean(
    game.creatorId && (game.creatorType === 'Group' || game.creatorType === 'User')
  );

  return (
    <div
      className="game-details-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="game-details-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Описание ${game.name}`}
      >
        <button className="game-details-close" onClick={onClose} aria-label="Закрыть">
          <Icon name="x" />
        </button>

        <div className="game-details-banner">
          <SmartImage
            src={game.bannerUrl || game.iconUrl}
            entityType="banner"
            entityId={game.universeId}
            fallbackText={game.name}
            className="game-details-banner-img"
          />
          <div className="game-details-banner-fade" />
        </div>

        <div className="game-details-body">
          <div className="game-details-heading">
            <SmartImage
              src={game.iconUrl}
              entityType="icon"
              entityId={game.universeId}
              fallbackText={game.name}
              className="game-details-icon"
            />
            <div className="game-details-title">
              <h2>{game.name}</h2>
              <span className="game-details-creator-line">
                {game.creator ? (
                  canClickCreator ? (
                    <button
                      type="button"
                      className="creator-link-btn"
                      title={
                        game.creatorType === 'Group'
                          ? 'Открыть группу создателя'
                          : 'Открыть профиль создателя'
                      }
                      onClick={() => {
                        if (game.creatorType === 'Group' && game.creatorId) {
                          onOpenCreatorGroup(game.creatorId);
                        } else if (game.creatorType === 'User' && game.creatorId) {
                          onOpenCreatorUser(game.creatorId);
                        }
                      }}
                    >
                      <Icon
                        name={game.creatorType === 'Group' ? 'shield' : 'user'}
                        size={12}
                      />
                      <span>От {game.creator}</span>
                      {game.creatorVerified && (
                        <VerifiedBadge size={13} title="Подтверждённый создатель" />
                      )}
                    </button>
                  ) : (
                    <span className="name-with-badge">
                      <span>От {game.creator}</span>
                      {game.creatorVerified && (
                        <VerifiedBadge size={13} title="Подтверждённый создатель" />
                      )}
                    </span>
                  )
                ) : (
                  'Roblox Experience'
                )}{' '}
                · Place ID: {game.placeId}
              </span>
            </div>

            <div className="game-details-cta">
              {savedAccounts.length >= 2 && activeLaunchAcc && (
                <div className="launch-account-picker">
                  <button
                    type="button"
                    className="launch-account-trigger"
                    title="Выбрать аккаунт для запуска окна Roblox"
                    onClick={() => setLaunchAccMenuOpen((o) => !o)}
                  >
                    <SmartImage
                      src={activeLaunchAcc.avatarUrl}
                      entityType="avatar"
                      entityId={activeLaunchAcc.id}
                      fallbackText={activeLaunchAcc.displayName}
                      className="launch-account-avatar"
                    />
                    <span>{activeLaunchAcc.displayName || activeLaunchAcc.username}</span>
                    <Icon name="chevron-down" size={13} />
                  </button>

                  {launchAccMenuOpen && (
                    <div className="launch-account-dropdown">
                      <div className="launch-account-dropdown-title">
                        ЗАПУСТИТЬ С АККАУНТА (БЫСТРОЕ МУЛЬТИ-ОКНО)
                      </div>
                      {savedAccounts.map((acc) => {
                        const isSel = String(acc.id) === String(selectedLaunchAccountId);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            className={`launch-account-option${isSel ? ' selected' : ''}`}
                            onClick={() => {
                              setSelectedLaunchAccountId(acc.id);
                              setLaunchAccMenuOpen(false);
                            }}
                          >
                            <SmartImage
                              src={acc.avatarUrl}
                              entityType="avatar"
                              entityId={acc.id}
                              fallbackText={acc.displayName}
                              className="launch-account-avatar"
                            />
                            <div>
                              <strong>{acc.displayName || acc.username}</strong>
                              <small>@{acc.username}</small>
                            </div>
                            {isSel && <Icon name="check" size={13} />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <button
                className="game-details-play"
                disabled={Boolean(launchingId)}
                onClick={() =>
                  onPlay(game, { launchAccountUserId: selectedLaunchAccountId })
                }
              >
                <Icon name="play" size={15} />
                <span>{launchingId ? 'Запускаем…' : 'Играть'}</span>
              </button>

              <button
                className="hero-secondary-btn no-friends-play"
                disabled={Boolean(launchingId)}
                title="Зайти на любой свободный сервер, где нет ваших друзей"
                onClick={() =>
                  onPlay(game, {
                    avoidFriends: true,
                    launchAccountUserId: selectedLaunchAccountId
                  })
                }
              >
                <Icon name="play" size={13} />
                <span>Без друзей</span>
              </button>
            </div>
          </div>

          <div className="game-social-actions-bar">
            <button
              type="button"
              className={`social-action-pill${game.isFavorited ? ' active-fav' : ''}`}
              onClick={() => onToggleFavorite(game)}
            >
              <Icon name="star" size={14} />
              <span>{game.isFavorited ? 'В избранном' : 'В избранное'}</span>
            </button>

            <button
              type="button"
              className={`social-action-pill${game.userVote === true ? ' active-like' : ''}`}
              onClick={() => onVote(game, true)}
            >
              <Icon name="thumbs-up" size={14} />
              <span>
                Нравится {game.upVotes != null ? `(${formatCompact(game.upVotes)})` : ''}
              </span>
            </button>

            <button
              type="button"
              className={`social-action-pill${
                game.userVote === false ? ' active-dislike' : ''
              }`}
              onClick={() => onVote(game, false)}
            >
              <Icon name="thumbs-down" size={14} />
              <span>
                Не нравится{' '}
                {game.downVotes != null ? `(${formatCompact(game.downVotes)})` : ''}
              </span>
            </button>

            <button
              type="button"
              className="social-action-pill external"
              onClick={() => onOpenExternal(game.placeId)}
            >
              <Icon name="external" size={13} />
              <span>Открыть на roblox.com</span>
            </button>
          </div>

          <div className="game-details-stats">
            <div>
              <strong>{game.playing != null ? formatCompact(game.playing) : '—'}</strong>
              <span>Сейчас играют</span>
            </div>
            <div>
              <strong>{game.visits != null ? formatCompact(game.visits) : '—'}</strong>
              <span>Посещений</span>
            </div>
            <div>
              <strong>{game.maxPlayers ?? '—'}</strong>
              <span>Макс. на сервере</span>
            </div>
            <div>
              <strong>
                {game.upVotes != null &&
                game.downVotes != null &&
                game.upVotes + game.downVotes > 0
                  ? `${Math.round((game.upVotes / (game.upVotes + game.downVotes)) * 100)}%`
                  : '—'}
              </strong>
              <span>Рейтинг</span>
            </div>
            <div>
              <strong>{formatPlaytime(game.playedSeconds || 0)}</strong>
              <span>Время в игре</span>
            </div>
          </div>

          <div className="game-details-description">
            <h3>Об игре</h3>
            <p>
              {loading && !game.description
                ? 'Подгружаем полное описание плейса…'
                : game.description || 'Описание для этого плейса не указано.'}
            </p>
            {game.genre && <span className="game-genre-chip">{game.genre}</span>}
            {error && <small>{error}</small>}
          </div>

          {game.gallery && game.gallery.length > 0 && (
            <div className="game-gallery">
              {game.gallery.map((url, i) => (
                <SmartImage
                  key={`${url}-${i}`}
                  src={url}
                  entityType="banner"
                  entityId={game.universeId}
                  fallbackText={game.name}
                  className="game-gallery-img"
                  alt="Скриншот игры"
                />
              ))}
            </div>
          )}

          {/* Private Servers Section (Requirement #12): Mine & Friends', Create, Edit/Configure, Delete */}
          <div className="game-servers-section private-servers-section">
            <div className="game-servers-heading">
              <div className="private-servers-title-block">
                <h3>
                  <Icon name="lock" size={14} />
                  <span>Приватные серверы ({privateServers.length})</span>
                </h3>
                <span className="private-servers-subtitle">
                  <span>Мои приватные серверы и серверы друзей</span>
                  <span>·</span>
                  {vipServerPrice === null ? (
                    <span>Цена уточняется Roblox</span>
                  ) : vipServerPrice === 0 ? (
                    <strong className="vip-free-badge">Создание: Бесплатно</strong>
                  ) : (
                    <span className="price-with-robux">
                      Стоимость: <RobuxIcon size={11} /> {vipServerPrice.toLocaleString(getClientLocale())}
                    </span>
                  )}
                </span>
              </div>

              <div className="server-filters-row">
                <div className="pill-tabs compact">
                  <button
                    type="button"
                    className={privateFilter === 'all' ? 'active' : ''}
                    onClick={() => setPrivateFilter('all')}
                  >
                    Все ({privateServers.length})
                  </button>
                  <button
                    type="button"
                    className={privateFilter === 'mine' ? 'active' : ''}
                    onClick={() => setPrivateFilter('mine')}
                  >
                    Мои ({privateServers.filter((s) => s.isOwned).length})
                  </button>
                  <button
                    type="button"
                    className={privateFilter === 'friends' ? 'active' : ''}
                    onClick={() => setPrivateFilter('friends')}
                  >
                    Друзей ({privateServers.filter((s) => !s.isOwned).length})
                  </button>
                </div>

                <div className="custom-job-join private-link-join">
                  <input
                    value={privateLinkInput}
                    onChange={(e) => setPrivateLinkInput(e.target.value)}
                    placeholder="Ссылка или код VIP-сервера"
                  />
                  {privateLinkInput.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlay(game, {
                          privateServerLinkCode: privateLinkInput.trim(),
                          launchAccountUserId: selectedLaunchAccountId
                        })
                      }
                    >
                      Войти
                    </button>
                  )}
                </div>

                {createVipAllowed && (
                  <button
                    type="button"
                    className="hero-secondary-btn create-private-btn"
                    onClick={() => {
                      setShowCreatePrivate(false);
                      void window.orbit.openExternalGame(game.placeId).catch((err) => {
                        onNotify(err instanceof Error ? err.message : 'Не удалось открыть страницу игры Roblox.');
                      });
                    }}
                  >
                    <Icon name="external" size={13} />
                    <span>Создать VIP-сервер в Roblox</span>
                  </button>
                )}

                <button
                  type="button"
                  className="icon-button"
                  title="Обновить приватные серверы"
                  onClick={() => void loadPrivateServers()}
                >
                  <Icon name="refresh" size={14} />
                </button>
              </div>
            </div>

            {showCreatePrivate && (
              <form className="private-server-panel" onSubmit={(e) => void handleCreatePrivateServer(e)}>
                <div className="private-panel-head">
                  <strong>Создание нового приватного сервера</strong>
                  <span className="status-tag">
                    {vipServerPrice === null ? (
                      'Цена недоступна через API'
                    ) : vipServerPrice === 0 ? (
                      'Бесплатно'
                    ) : (
                      <span className="price-with-robux">
                        <RobuxIcon size={12} /> {vipServerPrice.toLocaleString(getClientLocale())}
                      </span>
                    )}
                  </span>
                </div>
                <div className="private-panel-row">
                  <input
                    type="text"
                    className="private-server-input"
                    value={newPrivateName}
                    onChange={(e) => setNewPrivateName(e.target.value)}
                    placeholder="Название приватного сервера"
                    maxLength={50}
                    required
                  />
                  <button
                    type="submit"
                    className="game-details-play"
                    disabled={
                      creatingPrivate ||
                      vipCooldownSeconds > 0 ||
                      !newPrivateName.trim() ||
                      vipServerPrice === null
                    }
                  >
                    <Icon name="plus" size={13} />
                    <span>
                      {creatingPrivate
                        ? 'Создаём…'
                        : vipCooldownSeconds > 0
                          ? `Подожди ${vipCooldownSeconds} сек.`
                          : 'Создать'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="hero-secondary-btn"
                    onClick={() => setShowCreatePrivate(false)}
                  >
                    Отмена
                  </button>
                </div>
                {vipServerPrice === null && (
                  <p className="vip-price-note">
                    Roblox не публикует цену через открытый API. Astra запрашивает её из API настроек создателя игры; пока Roblox не вернёт точную сумму, создание отключено. Для платных серверов действует ежемесячная подписка.
                  </p>
                )}
                {vipServerPrice !== null && vipServerPrice > 0 && (
                  <p className="vip-price-note">
                    Платный приватный сервер оформляется как ежемесячная подписка Roblox.
                  </p>
                )}
              </form>
            )}

            {editingServer && (
              <div className="private-server-panel edit-mode">
                <div className="private-panel-head">
                  <div className="private-panel-head-title">
                    <span className="private-panel-eyebrow">Управление VIP-сервером</span>
                    <strong>Настройка приватного сервера: {editingServer.name}</strong>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setEditingServer(null)}
                    title="Закрыть настройки"
                  >
                    <Icon name="x" size={14} />
                  </button>
                </div>

                <div className="private-edit-grid">
                  <div className="private-edit-card">
                    <div className="private-edit-field">
                      <label>Название приватного сервера</label>
                      <input
                        type="text"
                        className="private-server-input"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Название сервера"
                        maxLength={50}
                      />
                    </div>
                    <div className="private-edit-meta-row">
                      <span className={`private-tag ${editActive ? 'mine' : 'inactive'}`}>
                        {editActive ? 'Сервер включён' : 'Сервер отключён'}
                      </span>
                      <span className="private-edit-sub-note">
                        ID: {editingServer.vipServerId}
                      </span>
                    </div>
                  </div>

                  <div className="private-edit-toggles">
                    <div
                      className="private-toggle-item clickable"
                      onClick={() => setEditActive((v) => !v)}
                    >
                      <div className="private-toggle-copy">
                        <strong>Сервер активен (Разрешить вход)</strong>
                        <small>Открывает доступ к серверу из клиента и по ссылке</small>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${editActive ? ' on' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditActive((v) => !v);
                        }}
                      >
                        <span />
                      </button>
                    </div>
                    <div
                      className="private-toggle-item clickable"
                      onClick={() => setEditFriendsAllowed((v) => !v)}
                    >
                      <div className="private-toggle-copy">
                        <strong>Разрешить вход друзьям</strong>
                        <small>Все ваши друзья в Roblox смогут заходить на сервер</small>
                      </div>
                      <button
                        type="button"
                        className={`toggle-switch${editFriendsAllowed ? ' on' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditFriendsAllowed((v) => !v);
                        }}
                      >
                        <span />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Invite Link Management Box */}
                <div className="private-edit-section-box">
                  <div className="private-box-label-row">
                    <label>Ссылка приглашения (VIP-ссылка)</label>
                    <span>Поделитесь ссылкой, чтобы друзья могли войти напрямую</span>
                  </div>
                  <div className="private-link-manage-row">
                    <input
                      type="text"
                       readOnly
                      className="private-server-input readonly-link"
                      value={
                        editingServer.linkUrl ||
                        'Ссылка ещё не создана — нажмите «Сгенерировать ссылку»'
                      }
                      onClick={(e) => (e.currentTarget as HTMLInputElement).select()}
                    />
                    {editingServer.linkUrl && (
                      <button
                        type="button"
                        className="hero-secondary-btn"
                        onClick={() => {
                          navigator.clipboard?.writeText(editingServer.linkUrl || '').catch(() => {});
                          onNotify('Ссылка скопирована');
                        }}
                      >
                        <Icon name="copy" size={13} />
                        <span>Скопировать</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      disabled={savingPrivate}
                      onClick={() => void handleSavePrivateServer({ newJoinCode: true })}
                    >
                      <Icon name="link" size={13} />
                      <span>
                        {editingServer.linkUrl ? 'Обновить ссылку' : 'Сгенерировать ссылку'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Individual Players Access Management Box */}
                <div className="private-edit-section-box">
                  <div className="private-box-label-row">
                    <label>
                      Приглашённые игроки ({editingServer.permissions?.users?.length || 0})
                    </label>
                    <span>Добавьте игроков по @username или ID для персонального доступа</span>
                  </div>
                  <div className="private-invite-box">
                    <input
                      type="text"
                      className="private-server-input"
                      value={editInviteHandle}
                      onChange={(e) => setEditInviteHandle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && editInviteHandle.trim() && !savingPrivate) {
                          e.preventDefault();
                          void handleSavePrivateServer({ inviteUsername: editInviteHandle.trim() });
                        }
                      }}
                      placeholder="Никнейм или User ID"
                    />
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      disabled={savingPrivate || !editInviteHandle.trim()}
                      onClick={() =>
                        void handleSavePrivateServer({ inviteUsername: editInviteHandle.trim() })
                      }
                    >
                      <Icon name="user-plus" size={13} />
                      <span>Добавить игрока</span>
                    </button>
                  </div>

                  {editingServer.permissions?.users && editingServer.permissions.users.length > 0 ? (
                    <div className="private-allowed-chips">
                      {editingServer.permissions.users.map((u) => (
                        <span key={u.id} className="active-filter-chip private-user-chip">
                          <span>
                            {u.displayName} <small>@{u.username}</small>
                          </span>
                          <button
                            type="button"
                            title="Убрать игрока из доступа"
                            onClick={() => void handleSavePrivateServer({ removeUserId: u.id })}
                          >
                            <Icon name="x" size={11} />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="private-empty-users-hint">
                      Список отдельных приглашённых игроков пуст.
                    </span>
                  )}
                </div>

                <div className="private-panel-footer">
                  <button
                    type="button"
                    className="hero-secondary-btn danger"
                    disabled={savingPrivate}
                    onClick={() => void handleDeletePrivateServer(editingServer)}
                  >
                    <Icon name="trash" size={13} />
                    <span>Удалить сервер</span>
                  </button>
                  <div className="private-panel-footer-right">
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      disabled={savingPrivate}
                      onClick={() => setEditingServer(null)}
                    >
                      <span>Отмена</span>
                    </button>
                    <button
                      type="button"
                      className="game-details-play"
                      disabled={savingPrivate}
                      onClick={() => void handleSavePrivateServer()}
                    >
                      <Icon name="check" size={13} />
                      <span>{savingPrivate ? 'Сохраняем…' : 'Сохранить изменения'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {(() => {
              const filteredPriv = privateServers.filter((s) => {
                if (privateFilter === 'mine') return s.isOwned;
                if (privateFilter === 'friends') return !s.isOwned;
                return true;
              });

              if (privateServersLoading && filteredPriv.length === 0) {
                return (
                  <div className="game-servers-empty">
                    Загружаем приватные серверы (ваши и друзей)…
                  </div>
                );
              }

              if (filteredPriv.length === 0) {
                return (
                  <div className="game-servers-empty">
                    {privateFilter === 'mine'
                      ? 'У вас пока нет созданных приватных серверов в этом плейсе.'
                      : privateFilter === 'friends'
                      ? 'Приватные серверы друзей не найдены.'
                      : 'Доступных приватных серверов пока нет. Нажми «Создать приватный сервер» или вставь ссылку выше.'}
                  </div>
                );
              }

              return (
                <div className="game-servers-list">
                  {filteredPriv.map((srv) => (
                    <div
                      key={srv.id}
                      className={`game-server-row private-server-row${srv.isOwned ? ' owned-private' : ''}`}
                    >
                      <div className="private-server-owner">
                        <SmartImage
                          src={srv.owner?.avatarUrl}
                          entityType="avatar"
                          entityId={srv.owner?.id}
                          fallbackText={srv.owner?.displayName || srv.name}
                          className="private-owner-avatar"
                        />
                        <div className="private-server-titles">
                          <div className="private-server-name-row">
                            <strong>{srv.name}</strong>
                            <span className={`private-tag${srv.isOwned ? ' mine' : ' friend'}`}>
                              {srv.isOwned ? 'Мой сервер' : 'Сервер друга'}
                            </span>
                            {!srv.active && (
                              <span className="private-tag inactive">Выключен</span>
                            )}
                          </div>
                          <span className="private-owner-sub name-with-badge">
                            <span>
                              Владелец: {srv.owner?.displayName || 'Игрок'}
                              {srv.owner?.username ? ` (@${srv.owner.username})` : ''}
                            </span>
                            {srv.owner?.hasVerifiedBadge && <VerifiedBadge size={12} />}
                          </span>
                        </div>
                      </div>

                      <div className="server-meta">
                        <span>
                          <strong>
                            {srv.playing} / {srv.maxPlayers || game.maxPlayers || '—'}
                          </strong>{' '}
                          игроков
                        </span>
                        {srv.ping != null && <span>Пинг: {Math.round(srv.ping)} мс</span>}
                      </div>

                      <div className="private-server-actions">
                        {srv.isOwned && srv.vipServerId && (
                          <>
                            <button
                              type="button"
                              className="hero-secondary-btn compact-btn"
                              title="Изменить и настроить приватный сервер"
                              onClick={() => void openEditPrivateServer(srv)}
                            >
                              <Icon name="edit" size={12} />
                              <span>Изменить</span>
                            </button>
                            <button
                              type="button"
                              className="hero-secondary-btn danger compact-btn"
                              title="Удалить / отключить приватный сервер"
                              onClick={() => void handleDeletePrivateServer(srv)}
                            >
                              <Icon name="trash" size={12} />
                              <span>Удалить</span>
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="server-join-btn"
                          disabled={!srv.active}
                          onClick={() =>
                            onPlay(game, {
                              accessCode: srv.accessCode || '',
                              privateServerLinkCode: srv.joinCode || '',
                              vipServerId: srv.vipServerId || '',
                              launchAccountUserId: selectedLaunchAccountId
                            })
                          }
                        >
                          <Icon name="play" size={11} /> Join
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          <div className="game-servers-section">
            <div className="game-servers-heading">
              <div>
                <h3>Публичные серверы ({displayedServers.length})</h3>
                <span>Максимум 15 серверов на странице · Последний сервер закреплён первым</span>
              </div>

              <div className="server-filters-row">
                <div className="custom-job-join">
                  <input
                    value={customJobId}
                    onChange={(e) => setCustomJobId(e.target.value)}
                    placeholder="Поиск или ID сервера"
                  />
                  {customJobId.trim() && (
                    <button
                      type="button"
                      onClick={() =>
                        onPlay(game, {
                          gameId: customJobId.trim(),
                          launchAccountUserId: selectedLaunchAccountId
                        })
                      }
                    >
                      Войти по ID
                    </button>
                  )}
                </div>

                <select
                  className="settings-select"
                  value={serverSort}
                  onChange={(e) => {
                    const next = e.target.value as ServerSortMode;
                    setServerSort(next);
                    if ((next === 'asc') !== (serverSort === 'asc')) {
                      onReloadServers(next === 'asc' ? 'Asc' : 'Desc', hideFull);
                    }
                  }}
                >
                  <option value="desc">Больше игроков</option>
                  <option value="asc">Меньше игроков</option>
                  <option value="ping">Лучший пинг</option>
                  <option value="free">Больше свободных мест</option>
                </select>

                <button
                  type="button"
                  className={`filter-toggle-btn${hideFull ? ' active' : ''}`}
                  onClick={() => {
                    const next = !hideFull;
                    setHideFull(next);
                    onReloadServers(apiSortOrder, next);
                  }}
                >
                  Без полных
                </button>

                <button
                  type="button"
                  className="icon-button"
                  title="Обновить список серверов"
                  onClick={() => onReloadServers(apiSortOrder, hideFull)}
                >
                  <Icon name="refresh" size={14} />
                </button>
              </div>
            </div>

            {(() => {
              const cleanLastId = String(lastServerId || '').trim();
              const matchedLastSrv = cleanLastId
                ? servers.find((s) => s.id === cleanLastId)
                : undefined;
              const qId = customJobId.trim().toLowerCase();
              const otherServers = displayedServers.filter(
                (s) =>
                  s.id !== cleanLastId &&
                  (!qId || s.id.toLowerCase().includes(qId))
              );

              if (!cleanLastId && otherServers.length === 0) {
                return (
                  <div className="game-servers-empty">
                    {serversLoading
                      ? 'Загружаем список серверов…'
                      : 'Публичные серверы по выбранному фильтру не найдены.'}
                  </div>
                );
              }

              // Maximum 15 servers per page:
              // If "Последний сервер" exists, it occupies slot #1 on EVERY page + up to 14 other servers!
              const otherPerPage = cleanLastId ? 14 : 15;
              const loadedPages = Math.max(1, Math.ceil(otherServers.length / otherPerPage));
              const safePage = Math.min(Math.max(1, serverPage), loadedPages);
              const startIdx = (safePage - 1) * otherPerPage;
              const pageServers = otherServers.slice(startIdx, startIdx + otherPerPage);
              const canGoNext = safePage < loadedPages || hasMoreServers;

              const handlePrevPage = () => {
                if (safePage > 1) {
                  setServerPage(safePage - 1);
                }
              };

              const handleNextPage = () => {
                if (safePage < loadedPages) {
                  setServerPage(safePage + 1);
                } else if (hasMoreServers && !serversLoading) {
                  onLoadMore(apiSortOrder, hideFull);
                  setServerPage(safePage + 1);
                }
              };

              return (
                <>
                  <div className="game-servers-list">
                    {cleanLastId && (
                      <div className="game-server-row last-played-server" key={`last-${cleanLastId}-p${safePage}`}>
                        <div className="server-main">
                          <strong className="last-server-badge">
                            <Icon name="clock" size={12} />
                            <span>Последний сервер</span>
                          </strong>
                          <span>
                            {matchedLastSrv
                              ? `${matchedLastSrv.playing} / ${matchedLastSrv.maxPlayers} игроков`
                              : 'Недавняя игровая сессия'}
                          </span>
                        </div>
                        <div className="server-meta">
                          <span>
                            {matchedLastSrv?.ping != null
                              ? `Пинг: ${Math.round(matchedLastSrv.ping)} мс`
                              : 'Закреплён первым'}
                          </span>
                          <div className="server-id-copy-group">
                            <code className="server-id-chip">ID: {cleanLastId.slice(0, 14)}…</code>
                            <button
                              type="button"
                              className="copy-server-id-btn"
                              title="Скопировать ID сервера"
                              onClick={() => handleCopyServerId(cleanLastId)}
                            >
                              <Icon
                                name={copiedServerId === cleanLastId ? 'check' : 'copy'}
                                size={13}
                              />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="server-join-btn"
                          onClick={() =>
                            onPlay(game, {
                              gameId: cleanLastId,
                              launchAccountUserId: selectedLaunchAccountId
                            })
                          }
                        >
                          <Icon name="play" size={11} /> Join
                        </button>
                      </div>
                    )}

                    {pageServers.map((server) => (
                      <div className="game-server-row" key={server.id}>
                        <div className="server-main">
                          <strong>
                            {server.playing} / {server.maxPlayers}
                          </strong>
                          <span>игроков</span>
                        </div>
                        <div className="server-meta">
                          <span>
                            {server.ping != null ? `Пинг: ${Math.round(server.ping)} мс` : 'Пинг: —'}
                          </span>
                          <div className="server-id-copy-group">
                            <code className="server-id-chip">ID: {server.id.slice(0, 14)}…</code>
                            <button
                              type="button"
                              className="copy-server-id-btn"
                              title="Скопировать ID сервера"
                              onClick={() => handleCopyServerId(server.id)}
                            >
                              <Icon
                                name={copiedServerId === server.id ? 'check' : 'copy'}
                                size={13}
                              />
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="server-join-btn"
                          onClick={() =>
                            onPlay(game, {
                              gameId: server.id,
                              launchAccountUserId: selectedLaunchAccountId
                            })
                          }
                        >
                          <Icon name="play" size={11} /> Join
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="servers-pagination-bar">
                    <button
                      type="button"
                      className="pagination-arrow-btn"
                      disabled={safePage <= 1}
                      onClick={handlePrevPage}
                      title="Предыдущая страница серверов"
                      aria-label="Предыдущая страница"
                    >
                      <Icon name="chevron-left" size={16} />
                    </button>

                    <div className="pagination-page-indicator">
                      <strong>Страница {safePage}</strong>
                      <span>
                        из {hasMoreServers ? `${loadedPages}+` : loadedPages} · показано{' '}
                        {pageServers.length + (cleanLastId ? 1 : 0)} из макс. 15
                      </span>
                    </div>

                    <button
                      type="button"
                      className="pagination-arrow-btn"
                      disabled={!canGoNext || serversLoading}
                      onClick={handleNextPage}
                      title="Следующая страница серверов"
                      aria-label="Следующая страница"
                    >
                      {serversLoading ? (
                        <span className="button-spinner" />
                      ) : (
                        <Icon name="chevron-right" size={16} />
                      )}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * ProfileHorizontalStrip:
 * Horizontal scrollable strip for Worn Items, Created Places, Favorite Places, Friends, Groups, and Badges
 */
function ProfileHorizontalStrip({
  title,
  count,
  loading = false,
  hiddenByPrivacy = false,
  hiddenText = '',
  emptyText = '',
  children
}: {
  title: string;
  count: number;
  loading?: boolean;
  hiddenByPrivacy?: boolean;
  hiddenText?: string;
  emptyText?: string;
  children?: ReactNode;
}) {
  const stripRef = useRef<HTMLDivElement | null>(null);

  const scrollByAmount = (dir: -1 | 1) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({
      left: dir * 420,
      behavior: 'smooth'
    });
  };

  return (
    <div className="profile-carousel-block">
      <div className="wearing-header-row">
        <h3>
          {title} {loading && count === 0 ? '' : hiddenByPrivacy && count === 0 ? '(Скрыто)' : `(${count})`}
        </h3>
        {loading ? (
          <span className="profile-section-streaming-pill">
            <span className="mini-pulse-dot" /> Загружается…
          </span>
        ) : hiddenByPrivacy && count === 0 ? (
          <span className="profile-section-privacy-pill">
            <Icon name="lock" size={11} /> Скрыто настройками приватности
          </span>
        ) : null}
      </div>

      {loading && count === 0 ? (
        <div className="profile-strip-skeleton-row">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton profile-strip-skeleton-card" />
          ))}
        </div>
      ) : count === 0 && hiddenByPrivacy ? (
        <div className="profile-strip-empty-box is-private-hidden">
          <Icon name="lock" size={14} />
          <span>{hiddenText || 'Этот раздел скрыт настройками приватности Roblox.'}</span>
        </div>
      ) : count === 0 ? (
        <div className="profile-strip-empty-box">{emptyText || 'Список пуст.'}</div>
      ) : (
        <div className="profile-carousel-shell">
          <button
            type="button"
            className="carousel-side-btn compact left"
            onClick={() => scrollByAmount(-1)}
            aria-label="Листать влево"
            title="Листать влево"
          >
            <Icon name="chevron-left" size={16} />
          </button>

          <div className="profile-horizontal-strip" ref={stripRef}>
            {children}
          </div>

          <button
            type="button"
            className="carousel-side-btn compact right"
            onClick={() => scrollByAmount(1)}
            aria-label="Листать вправо"
            title="Листать вправо"
          >
            <Icon name="chevron-right" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function isDefaultFallbackAssetClientCheck(name: string, id?: string): boolean {
  const cleanId = String(id || '').trim();
  if (
    cleanId === '2510233257' ||
    cleanId === '2510235059' ||
    cleanId === '2510236649' ||
    cleanId === '2510238627' ||
    cleanId === '2510240620' ||
    cleanId === '2510242378' ||
    cleanId === '2510230574'
  ) {
    return true;
  }
  const n = String(name || '').trim();
  if (!n) return false;
  return (
    /^DefaultFallBack/i.test(n) ||
    /^Default\s*(Mood|Animation|Face|Head)/i.test(n) ||
    /^Rthro\s+(Run|Walk|Fall|Jump|Idle|Swim|Climb|Animation)/i.test(n) ||
    /^ROBLOX\s*(Girl|Boy|Man|Woman)\s*-/i.test(n)
  );
}

function UserProfileModal({
  userId,
  currentUserId,
  isFriend,
  isOutgoing,
  isIncoming,
  hideFriendUsernames = false,
  onInspectItem,
  onClose,
  onSelectUser,
  onSelectGroup,
  onSelectGame,
  onQuickPlayGame,
  onContextMenuGame,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onUnfriend,
  onJoinUser
}: {
  userId: string;
  currentUserId: string;
  isFriend: boolean;
  isOutgoing: boolean;
  isIncoming: boolean;
  hideFriendUsernames?: boolean;
  onInspectItem?: (item: OrbitCatalogItem) => void;
  onClose: () => void;
  onSelectUser: (id: string) => void;
  onSelectGroup: (groupId: string) => void;
  onSelectGame: (game: OrbitGame) => void;
  onQuickPlayGame: (game: OrbitGame) => void;
  onContextMenuGame?: (game: OrbitGame, e: MouseEvent) => void;
  onSendFriendRequest: (profile: OrbitUserProfile) => void;
  onAcceptFriendRequest: (id: string) => void;
  onDeclineFriendRequest: (id: string) => void;
  onUnfriend: (id: string, name: string) => void;
  onJoinUser: (profile: OrbitUserProfile) => void;
}) {
  const [profile, setProfile] = useState<OrbitUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [pricesLoading, setPricesLoading] = useState(false);
  const [extrasLoading, setExtrasLoading] = useState(false);
  const [error, setError] = useState('');
  const [skinMode, setSkinMode] = useState<'2d' | '3d'>('3d');

  useEffect(() => {
    let active = true;
    let resolvedExtras: OrbitUserProfileExtras | null = null;
    setProfile(null);
    setLoading(true);
    setPricesLoading(true);
    setExtrasLoading(true);
    setError('');

    // Step 1: Fast core profile load -> immediately render modal and merge any already-arrived extras
    window.orbit
      .getUserProfile(userId)
      .then((coreData) => {
        if (!active) return;
        setProfile((prev) => ({
          ...coreData,
          createdGames: resolvedExtras?.createdGames ?? prev?.createdGames ?? coreData.createdGames ?? [],
          favoriteGames: resolvedExtras?.favoriteGames ?? prev?.favoriteGames ?? coreData.favoriteGames ?? [],
          friends: resolvedExtras?.friends ?? prev?.friends ?? coreData.friends ?? [],
          groups: resolvedExtras?.groups ?? prev?.groups ?? coreData.groups ?? [],
          badges: resolvedExtras?.badges ?? prev?.badges ?? coreData.badges ?? [],
          hiddenSections: resolvedExtras?.hiddenSections ?? prev?.hiddenSections ?? coreData.hiddenSections
        }));
        setLoading(false);

        // Step 2: Stream accurate skin prices in parallel
        if (window.orbit.getUserProfilePrices && coreData.wearingAssets?.length > 0) {
          window.orbit
            .getUserProfilePrices({
              userId: coreData.id,
              assets: coreData.wearingAssets
            })
            .then((priceRes) => {
              if (!active || !priceRes) return;
              setProfile((prev) => {
                if (!prev || String(prev.id) !== String(coreData.id)) return prev;
                const mergedWearing = Array.isArray(priceRes.wearingAssets)
                  ? priceRes.wearingAssets
                  : prev.wearingAssets.map((item) => {
                      const pInfo = priceRes.prices?.[item.id];
                      return pInfo ? { ...item, ...pInfo } : item;
                    });
                return {
                  ...prev,
                  wearingAssets: mergedWearing,
                  totalSkinCost: priceRes.totalSkinCost
                };
              });
            })
            .catch(() => {})
            .finally(() => {
              if (active) setPricesLoading(false);
            });
        } else {
          setPricesLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить профиль.');
          setLoading(false);
          setPricesLoading(false);
        }
      });

    // Step 3: Stream profile extras (Created Places, Favorite Places, Friends, Groups, Badges) without race conditions
    if (window.orbit.getUserProfileExtras) {
      window.orbit
        .getUserProfileExtras(userId)
        .then((extras) => {
          if (!active || !extras) return;
          resolvedExtras = extras;
          setProfile((prev) =>
            prev
              ? {
                  ...prev,
                  createdGames: extras.createdGames || [],
                  favoriteGames: extras.favoriteGames || [],
                  friends: extras.friends || [],
                  groups: extras.groups || [],
                  badges: extras.badges || [],
                  hiddenSections: extras.hiddenSections
                }
              : prev
          );
        })
        .catch(() => {})
        .finally(() => {
          if (active) setExtrasLoading(false);
        });
    } else {
      setExtrasLoading(false);
    }

    return () => {
      active = false;
    };
  }, [userId]);

  const isSelf = String(userId) === String(currentUserId);
  const statusClass = profile?.inGame
    ? 'playing'
    : profile?.inStudio
    ? 'studio'
    : profile?.isOnline
    ? 'online'
    : 'offline';

  // Accurate outfit Robux calculation (excluding DefaultFallBack* and deduplicating Bundles & Animation Packs — Requirement #2)
  const totalOutfitRobux = useMemo(() => {
    if (!profile || !profile.wearingAssets) return 0;
    if (typeof profile.totalSkinCost === 'number' && profile.totalSkinCost >= 0) {
      return profile.totalSkinCost;
    }
    const seenBundles = new Set<string>();
    let total = 0;
    for (const item of profile.wearingAssets) {
      if (isDefaultFallbackAssetClientCheck(item.name)) continue;
      if (item.isBundleDuplicate) continue;
      if (typeof item.price === 'number' && item.price > 0) {
        const packKey = item.bundleId || getClientAnimationPackKey(item.name, item.typeName);
        if (packKey) {
          if (seenBundles.has(packKey)) continue;
          seenBundles.add(packKey);
        }
        total += item.price;
      }
    }
    return total;
  }, [profile]);

  return (
    <div
      className="game-details-backdrop"
      onWheel={(e) => e.stopPropagation()}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="game-details-modal user-profile-modal" role="dialog" aria-modal="true">
        {loading && !profile ? (
          <>
            <button className="game-details-close" onClick={onClose} aria-label="Закрыть">
              <Icon name="x" />
            </button>
            <div className="profile-modal-loading" role="status" aria-label="Загрузка профиля">
              <div className="boot-spinner" />
            </div>
          </>
        ) : error || !profile ? (
          <>
            <button className="game-details-close" onClick={onClose} aria-label="Закрыть">
              <Icon name="x" />
            </button>
            <div className="profile-modal-loading">
              <p>{error || 'Профиль недоступен.'}</p>
            </div>
          </>
        ) : (
          <div className="user-profile-shell">
            {/* Pinned Top Header: Avatar, Nickname, @username, ID, Status, Join/Friend/External/Close buttons stay fixed in place */}
            <header className="user-profile-pinned-header">
              <div className="user-profile-head-main">
                <SmartImage
                  src={profile.avatarUrl}
                  entityType="avatar"
                  entityId={profile.id}
                  fallbackText={profile.displayName}
                  className="user-profile-mini-avatar"
                />
                <div>
                  <h2>
                    <span>{profile.displayName}</span>
                    {profile.hasVerifiedBadge && (
                      <VerifiedBadge size={20} title="Подтверждённый профиль" />
                    )}
                  </h2>
                  <span className="user-profile-handle">
                    @{profile.username} · ID: {profile.id}
                  </span>
                  <div className={`user-profile-presence ${statusClass}`}>
                    <i />
                    <span>
                      {profile.inGame
                        ? `В игре: ${profile.gameName}`
                        : profile.inStudio
                        ? 'В Roblox Studio'
                        : profile.isOnline
                        ? 'В сети'
                        : 'Не в сети'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="user-profile-actions">
                {profile.inGame && !isSelf && (
                  <button
                    type="button"
                    className="game-details-play"
                    onClick={() => {
                      onClose();
                      onJoinUser(profile);
                    }}
                  >
                    <Icon name="play" size={13} />
                    <span>Присоединиться</span>
                  </button>
                )}

                {!isSelf &&
                  (isFriend ? (
                    <button
                      type="button"
                      className="hero-secondary-btn danger"
                      onClick={() => onUnfriend(profile.id, profile.displayName)}
                    >
                      <Icon name="user-minus" size={14} />
                      <span>Удалить из друзей</span>
                    </button>
                  ) : isIncoming ? (
                    <>
                      <button
                        type="button"
                        className="game-details-play"
                        onClick={() => onAcceptFriendRequest(profile.id)}
                      >
                        <Icon name="check" size={14} />
                        <span>Принять запрос</span>
                      </button>
                      <button
                        type="button"
                        className="hero-secondary-btn"
                        onClick={() => onDeclineFriendRequest(profile.id)}
                      >
                        <span>Отклонить</span>
                      </button>
                    </>
                  ) : isOutgoing ? (
                    <span className="status-tag pending">Заявка отправлена</span>
                  ) : (
                    <button
                      type="button"
                      className="game-details-play"
                      onClick={() => onSendFriendRequest(profile)}
                    >
                      <Icon name="user-plus" size={14} />
                      <span>Добавить в друзья</span>
                    </button>
                  ))}

                <button
                  type="button"
                  className="icon-button modal-external-btn"
                  title="Открыть профиль на roblox.com"
                  onClick={() => void window.orbit.openProfile(profile.id)}
                >
                  <Icon name="external" size={15} />
                </button>

                <button
                  type="button"
                  className="icon-button modal-external-btn"
                  onClick={onClose}
                  title="Закрыть профиль"
                  aria-label="Закрыть"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            </header>

            {/* Two-column body: Pinned Left 3D/2D Preview + Vertically Scrollable Right Content */}
            <div className="user-profile-body-grid">
              <aside className="user-profile-left-col">
                <div className="user-profile-skin-panel">
                  <div className="skin-mode-bar">
                    <span className="rig-badge">{profile.playerAvatarType}</span>
                    <div className="pill-tabs compact">
                      <button
                        type="button"
                        className={skinMode === '3d' ? 'active' : ''}
                        onClick={() => setSkinMode('3d')}
                      >
                        <Icon name="cube" size={12} /> 3D
                      </button>
                      <button
                        type="button"
                        className={skinMode === '2d' ? 'active' : ''}
                        onClick={() => setSkinMode('2d')}
                      >
                        2D
                      </button>
                    </div>
                  </div>

                  <div className="skin-viewport">
                    {skinMode === '2d' ? (
                      <SmartImage
                        src={profile.fullBodyUrl || ''}
                        entityType="avatar-body"
                        entityId={profile.id}
                        fallbackText={profile.displayName}
                        className="profile-skin-2d-img"
                      />
                    ) : (
                      <Avatar3DViewer
                        userId={profile.id}
                        fallbackUrl={profile.fullBodyUrl || profile.avatarUrl}
                      />
                    )}
                  </div>
                </div>

                <div className="skin-cost-under-frame">
                  <span className="skin-cost-label">Стоимость скина</span>
                  <strong className="skin-cost-amount">
                    <RobuxIcon size={15} />
                    <span>
                      {pricesLoading && totalOutfitRobux === 0
                        ? 'Считаем…'
                        : totalOutfitRobux.toLocaleString(getClientLocale())}
                    </span>
                  </strong>
                </div>
              </aside>

              <div className="user-profile-scroll-col">
                <div className="user-profile-stats">
                  <div>
                    <strong>{formatCompact(profile.friendsCount)}</strong>
                    <span>Друзей</span>
                  </div>
                  <div>
                    <strong>{formatCompact(profile.followersCount)}</strong>
                    <span>Подписчиков</span>
                  </div>
                  <div>
                    <strong>{formatCompact(profile.followingsCount)}</strong>
                    <span>Подписок</span>
                  </div>
                  <div>
                    <strong>
                      {profile.created
                        ? new Date(profile.created).toLocaleDateString(getClientLocale())
                        : '—'}
                    </strong>
                    <span>Дата создания</span>
                  </div>
                </div>

                <div className="user-profile-bio">
                  <h3>Описание профиля</h3>
                  <p>{profile.description || 'Пользователь не указал описание профиля.'}</p>
                </div>

                {/* 1. Horizontal Worn Items Carousel */}
                <ProfileHorizontalStrip
                  title="Надетые предметы"
                  count={profile.wearingAssets.length}
                  loading={pricesLoading && profile.wearingAssets.length === 0}
                  emptyText="На игроке нет надетых предметов."
                >
                  {profile.wearingAssets.map((item) => {
                    const isDefaultFree = isDefaultFallbackAssetClientCheck(item.name, item.id);
                    const effPrice = isDefaultFree ? 0 : item.price;
                    const isPackDup = Boolean(item.isBundleDuplicate);
                    const hasRobuxPrice = !isPackDup && typeof effPrice === 'number' && effPrice > 0;
                    const isFreeItem = !isPackDup && effPrice === 0;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        className="wearing-item horizontal-card"
                        title={`${item.name}${
                          item.bundleName
                            ? ` (Пак / Бандл: ${item.bundleName})`
                            : item.typeName
                            ? ` (${item.typeName})`
                            : ''
                        }\nНажми, чтобы открыть подробности предмета`}
                        onClick={() => {
                          if (onInspectItem) {
                            onInspectItem({
                              id: String(item.bundleId || item.id),
                              itemType: item.bundleId ? 'Bundle' : 'Asset',
                              name: item.bundleName || item.name,
                              description: '',
                              price: typeof effPrice === 'number' ? effPrice : null,
                              lowestPrice: typeof effPrice === 'number' ? effPrice : null,
                              isFree: Boolean(isFreeItem),
                              isForSale: typeof effPrice === 'number' && effPrice >= 0,
                              isLimited: false,
                              isLimitedUnique: false,
                              creatorName: 'Roblox Catalog',
                              creatorHasVerifiedBadge: false,
                              imageUrl: item.imageUrl || ''
                            });
                          } else {
                            void window.orbit.openCatalogItem?.(item.id);
                          }
                        }}
                      >
                        <SmartImage
                          src={item.imageUrl}
                          entityType="asset"
                          entityId={item.id}
                          fallbackText={item.name}
                          className="wearing-item-img"
                        />
                        <span className="wearing-item-name">{item.name}</span>
                        {item.bundleName && (
                          <small className="wearing-bundle-tag" title={item.bundleName}>
                            {item.bundleName}
                          </small>
                        )}
                        <em
                          className={`wearing-item-price${
                            hasRobuxPrice
                              ? ' robux'
                              : isPackDup
                              ? ' bundle-included'
                              : isFreeItem
                              ? ' free'
                              : ' offsale'
                          }`}
                        >
                          {pricesLoading && (effPrice === null || effPrice === undefined) ? (
                            '…'
                          ) : isPackDup ? (
                            'Входит в пак'
                          ) : hasRobuxPrice ? (
                            <>
                              <RobuxIcon size={11} />
                              <span>{effPrice!.toLocaleString(getClientLocale())}</span>
                            </>
                          ) : isFreeItem ? (
                            'Бесплатно'
                          ) : (
                            'Не в продаже'
                          )}
                        </em>
                      </button>
                    );
                  })}
                </ProfileHorizontalStrip>

                {/* 2. Created Places Carousel */}
                <ProfileHorizontalStrip
                  title="Созданные плейсы"
                  count={profile.createdGames?.length || 0}
                  loading={extrasLoading}
                  hiddenByPrivacy={Boolean(profile.hiddenSections?.createdGames)}
                  hiddenText="Игрок скрыл свои созданные плейсы в настройках приватности Roblox."
                  emptyText="У игрока нет публичных созданных плейсов."
                >
                  {(profile.createdGames || []).map((g) => (
                    <div
                      className="profile-game-slide"
                      key={`created-${g.universeId}-${g.placeId}`}
                    >
                      <GameCard
                        game={g}
                        onSelect={() => onSelectGame(g)}
                        onQuickPlay={() => onQuickPlayGame(g)}
                        onContextMenu={
                          onContextMenuGame ? (e) => onContextMenuGame(g, e) : undefined
                        }
                      />
                    </div>
                  ))}
                </ProfileHorizontalStrip>

                {/* 3. Favorite Places Carousel */}
                <ProfileHorizontalStrip
                  title="Избранные плейсы"
                  count={profile.favoriteGames?.length || 0}
                  loading={extrasLoading}
                  hiddenByPrivacy={Boolean(profile.hiddenSections?.favoriteGames)}
                  hiddenText="Игрок скрыл свои избранные плейсы в настройках приватности Roblox."
                  emptyText="Игрок ещё не добавил плейсы в избранное."
                >
                  {(profile.favoriteGames || []).map((g) => (
                    <div className="profile-game-slide" key={`fav-${g.universeId}-${g.placeId}`}>
                      <GameCard
                        game={g}
                        onSelect={() => onSelectGame(g)}
                        onQuickPlay={() => onQuickPlayGame(g)}
                        onContextMenu={
                          onContextMenuGame ? (e) => onContextMenuGame(g, e) : undefined
                        }
                      />
                    </div>
                  ))}
                </ProfileHorizontalStrip>

                {/* 4. Horizontal Friends List (Requirements #6 & #7: no status dot, respects hideFriendUsernames) */}
                <ProfileHorizontalStrip
                  title="Друзья игрока"
                  count={profile.friends?.length || 0}
                  loading={extrasLoading}
                  hiddenByPrivacy={Boolean(
                    profile.hiddenSections?.friends ||
                      (!extrasLoading &&
                        profile.friendsCount > 0 &&
                        (profile.friends?.length || 0) === 0)
                  )}
                  hiddenText="Игрок скрыл список своих друзей в настройках приватности Roblox."
                  emptyText="У игрока пока нет добавленных друзей."
                >
                  {(profile.friends || []).map((fr) => (
                    <button
                      type="button"
                      key={fr.id}
                      className="profile-mini-friend-card"
                      title={
                        hideFriendUsernames
                          ? fr.displayName
                          : `${fr.displayName} (@${fr.username})`
                      }
                      onClick={() => onSelectUser(fr.id)}
                    >
                      <div className="profile-mini-friend-avatar-wrap">
                        <SmartImage
                          src={fr.avatarUrl}
                          entityType="avatar"
                          entityId={fr.id}
                          fallbackText={fr.displayName}
                          className="profile-mini-friend-avatar"
                        />
                      </div>
                      <strong className="name-with-badge-center">
                        <span>{fr.displayName}</span>
                        {fr.hasVerifiedBadge && <VerifiedBadge size={12} />}
                      </strong>
                      {!hideFriendUsernames && <span>@{fr.username}</span>}
                    </button>
                  ))}
                </ProfileHorizontalStrip>

                {/* 5. Groups Carousel (Clickable -> Opens GroupDetailsModal) */}
                <ProfileHorizontalStrip
                  title="Группы и сообщества"
                  count={profile.groups?.length || 0}
                  loading={extrasLoading}
                  hiddenByPrivacy={Boolean(profile.hiddenSections?.groups)}
                  hiddenText="Игрок скрыл свои группы в настройках приватности Roblox."
                  emptyText="Игрок не состоит ни в одной группе."
                >
                  {(profile.groups || []).map((grp) => (
                    <button
                      type="button"
                      key={grp.id}
                      className="profile-group-card clickable"
                      title={`${grp.name} — нажми, чтобы открыть окно группы`}
                      onClick={() => onSelectGroup(grp.id)}
                    >
                      <SmartImage
                        src={grp.iconUrl}
                        entityType="group"
                        entityId={grp.id}
                        fallbackText={grp.name}
                        className="profile-group-icon"
                      />
                      <div className="profile-group-copy">
                        <strong className="name-with-badge">
                          <span>{grp.name}</span>
                          {grp.hasVerifiedBadge && (
                            <VerifiedBadge size={13} title="Подтверждённая группа" />
                          )}
                        </strong>
                        <span>{grp.roleName}</span>
                        <small>{formatCompact(grp.memberCount)} участн.</small>
                      </div>
                    </button>
                  ))}
                </ProfileHorizontalStrip>

                {/* 6. Badges Carousel (Requirement #5) */}
                <ProfileHorizontalStrip
                  title="Бейджи игрока"
                  count={profile.badges?.length || 0}
                  loading={extrasLoading}
                  hiddenByPrivacy={Boolean(profile.hiddenSections?.badges)}
                  hiddenText="Игрок скрыл свой инвентарь и бейджи в настройках приватности Roblox."
                  emptyText="Недавние бейджи отсутствуют."
                >
                  {(profile.badges || []).map((bdg) => (
                    <div
                      key={bdg.id}
                      className="profile-badge-card"
                      title={bdg.description ? `${bdg.name}\n${bdg.description}` : bdg.name}
                    >
                      <SmartImage
                        src={bdg.iconUrl}
                        entityType="badge"
                        entityId={bdg.id}
                        fallbackText={bdg.name}
                        className="profile-badge-icon"
                      />
                      <strong>{bdg.name}</strong>
                    </div>
                  ))}
                </ProfileHorizontalStrip>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * GroupDetailsModal (Requirement #3):
 * Full Roblox group window with Join / Leave actions, Shout, Description, Group Places, Roles, and Wall Posts
 */
function GroupDetailsModal({
  groupId,
  onClose,
  onNotify,
  onMembershipChanged,
  onSelectUser,
  onSelectGame,
  onQuickPlayGame,
  onContextMenuGame
}: {
  groupId: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onMembershipChanged: () => void;
  onSelectUser: (userId: string) => void;
  onSelectGame: (game: OrbitGame) => void;
  onQuickPlayGame: (game: OrbitGame) => void;
  onContextMenuGame?: (game: OrbitGame, e: MouseEvent) => void;
}) {
  const [group, setGroup] = useState<OrbitGroupDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');

  const loadDetails = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await window.orbit.getGroupDetails(groupId);
      setGroup(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить данные группы.');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const handleJoin = async () => {
    if (!group || actionBusy) return;
    setActionBusy(true);
    try {
      const res = await window.orbit.joinGroup(group.id);
      if (res?.pending) {
        onNotify(`Заявка в группу «${group.name}» отправлена`);
      } else {
        onNotify(`Вы вступили в группу «${group.name}»`);
      }
      onMembershipChanged();
      await loadDetails();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось вступить в группу.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!group || actionBusy) return;
    if (!window.confirm(`Выйти из группы «${group.name}»?`)) return;
    setActionBusy(true);
    try {
      await window.orbit.leaveGroup(group.id);
      onNotify(`Вы вышли из группы «${group.name}».`);
      onMembershipChanged();
      await loadDetails();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось выйти из группы.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div
      className="game-details-backdrop"
      onWheel={(e) => e.stopPropagation()}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="game-details-modal group-details-modal" role="dialog" aria-modal="true">
        <button className="game-details-close" onClick={onClose} aria-label="Закрыть">
          <Icon name="x" />
        </button>

        {loading && !group ? (
          <div className="profile-modal-loading">
            <div className="boot-spinner" />
            <span>Загружаем информацию о группе Roblox…</span>
          </div>
        ) : error || !group ? (
          <div className="profile-modal-loading">
            <p>{error || 'Группа недоступна.'}</p>
          </div>
        ) : (
          <div className="group-modal-content">
            <header className="group-modal-header">
              <SmartImage
                src={group.iconUrl}
                entityType="group"
                entityId={group.id}
                fallbackText={group.name}
                className="group-modal-icon"
              />
              <div className="group-modal-title-block">
                <h2>
                  <span>{group.name}</span>
                  {group.hasVerifiedBadge && (
                    <VerifiedBadge size={20} title="Подтверждённая группа" />
                  )}
                </h2>
                <div className="group-modal-submeta">
                  <span>ID: {group.id}</span>
                  {group.owner && (
                    <>
                      <span>·</span>
                      <button
                        type="button"
                        className="creator-link-btn"
                        onClick={() => onSelectUser(group.owner!.id)}
                      >
                        <Icon name="user" size={12} />
                        <span>
                          Владелец: {group.owner.displayName} (@{group.owner.username})
                        </span>
                        {group.owner.hasVerifiedBadge && <VerifiedBadge size={13} />}
                      </button>
                    </>
                  )}
                </div>
                <div className="group-modal-badges">
                  <span className="status-tag">
                    <Icon name="users" size={12} /> {formatCompact(group.memberCount)} участников
                  </span>
                  <span className={`status-tag${group.isMember ? ' friend' : ''}`}>
                    {group.isMember
                      ? `Ваша роль: ${group.myRoleName || 'Участник'}`
                      : group.publicEntryAllowed
                      ? 'Свободное вступление'
                      : 'Вступление по заявке'}
                  </span>
                </div>
              </div>

              <div className="group-modal-actions">
                {group.isMember ? (
                  <button
                    type="button"
                    className="hero-secondary-btn danger"
                    disabled={actionBusy}
                    onClick={() => void handleLeave()}
                  >
                    <Icon name="logout" size={14} />
                    <span>{actionBusy ? 'Выход…' : 'Выйти из группы'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="game-details-play"
                    disabled={actionBusy}
                    onClick={() => void handleJoin()}
                  >
                    <Icon name="plus" size={14} />
                    <span>
                      {actionBusy
                        ? 'Обработка…'
                        : group.publicEntryAllowed
                        ? 'Вступить в группу'
                        : 'Подать заявку'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  className="icon-button modal-external-btn"
                  title="Открыть группу на roblox.com"
                  onClick={() => void window.orbit.openExternalGroup(group.id)}
                >
                  <Icon name="external" size={15} />
                </button>
              </div>
            </header>

            {group.shout && group.shout.body && (
              <div className="group-shout-banner">
                <div className="group-shout-head">
                  <strong>Объявление группы</strong>
                  <span>
                    {group.shout.posterName}
                    {group.shout.updated
                      ? ` · ${new Date(group.shout.updated).toLocaleDateString(getClientLocale())}`
                      : ''}
                  </span>
                </div>
                <p>{group.shout.body}</p>
              </div>
            )}

            <div className="user-profile-bio">
              <h3>Описание группы</h3>
              <p>{group.description || 'Описание группы не указано.'}</p>
            </div>

            <ProfileHorizontalStrip
              title="Плейсы группы"
              count={group.games?.length || 0}
              hiddenByPrivacy={Boolean(group.hiddenSections?.games)}
              hiddenText="Группа скрыла свои плейсы в настройках приватности Roblox."
              emptyText="У этой группы пока нет опубликованных плейсов."
            >
              {(group.games || []).map((g) => (
                <div className="profile-game-slide" key={`grp-game-${g.universeId}-${g.placeId}`}>
                  <GameCard
                    game={g}
                    onSelect={() => onSelectGame(g)}
                    onQuickPlay={() => onQuickPlayGame(g)}
                    onContextMenu={
                      onContextMenuGame ? (e) => onContextMenuGame(g, e) : undefined
                    }
                  />
                </div>
              ))}
            </ProfileHorizontalStrip>

            {group.roles && group.roles.length > 0 && (
              <div className="group-roles-section">
                <h3>Роли и ранги в группе ({group.roles.length})</h3>
                <div className="group-roles-grid">
                  {group.roles.map((r) => (
                    <div key={r.id} className="group-role-pill">
                      <div>
                        <strong>{r.name}</strong>
                        <small>Ранг {r.rank}</small>
                      </div>
                      <span>{formatCompact(r.memberCount)} уч.</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {group.hiddenSections?.wall && (!group.wallPosts || group.wallPosts.length === 0) ? (
              <div className="group-wall-section">
                <div className="wearing-header-row">
                  <h3>Стена группы (Скрыто)</h3>
                  <span className="profile-section-privacy-pill">
                    <Icon name="lock" size={11} /> Скрыто настройками группы
                  </span>
                </div>
                <div className="profile-strip-empty-box is-private-hidden">
                  <Icon name="lock" size={14} />
                  <span>
                    Стена этой группы скрыта настройками приватности группы Roblox (просмотр доступен только участникам или отключён владельцем).
                  </span>
                </div>
              </div>
            ) : group.wallPosts && group.wallPosts.length > 0 ? (
              <div className="group-wall-section">
                <h3>Стена группы ({group.wallPosts.length})</h3>
                <div className="group-wall-list">
                  {group.wallPosts.map((post) => {
                    const pId = post.posterId || post.poster?.id || '';
                    const pDisplayName =
                      post.posterDisplayName || post.poster?.displayName || 'Игрок';
                    const pUsername = post.posterUsername || post.poster?.username || '';
                    const pVerified = Boolean(
                      post.posterVerified || post.poster?.hasVerifiedBadge
                    );
                    return (
                      <div key={post.id} className="group-wall-post">
                        <div className="group-wall-post-head">
                          <button
                            type="button"
                            className="creator-link-btn"
                            onClick={() => {
                              if (pId) onSelectUser(pId);
                            }}
                          >
                            <strong>{pDisplayName}</strong>
                            {pVerified && <VerifiedBadge size={12} />}
                            {pUsername && <span>@{pUsername}</span>}
                          </button>
                        <small>
                          {post.created
                            ? new Date(post.created).toLocaleString(getClientLocale())
                            : ''}
                        </small>
                      </div>
                        <p>{post.body}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}

function EmptyState({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">
        <Icon name={icon} size={20} />
      </div>
      <div>
        <strong>{title}</strong>
        <p>{text}</p>
      </div>
    </div>
  );
}

function formatPlaytime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours} ч ${minutes} мин` : `${minutes} мин`;
}

function formatClock(totalSeconds: number) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

function formatCompact(value: number) {
  return new Intl.NumberFormat(getClientLocale(), {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(value);
}


function getClientAnimationPackKey(name?: string, typeName?: string): string {
  const n = String(name || '').trim();
  const t = String(typeName || '').trim();
  if (!n) return '';
  const isAnim =
    /animation|climb|fall|idle|jump|run|swim|walk|pose|mood|emote/i.test(t) ||
    /\b(walk|run|jump|fall|idle|swim|climb|pose|animation)\b/i.test(n);
  if (!isAnim) return '';
  const cleaned = n
    .replace(/\s*[-–—]?\s*(?:walk|run|jump|fall|idle|swim|climb|pose|mood|death|animation|anim|pack)\s*$/gi, '')
    .replace(/\s*[-–—]?\s*(?:walk|run|jump|fall|idle|swim|climb|pose|mood|death|animation|anim|pack)\s*$/gi, '')
    .trim()
    .toLowerCase();
  return cleaned ? `clientpack:${cleaned}` : '';
}

// ============================================================================
// Avatar / Skin Editor Page (Requirement #1: Outfits, Wardrobe, Body Colors, Scales)
// ============================================================================
const WARDROBE_CATEGORIES: { id: string; label: string }[] = [
  { id: 'recent', label: 'Недавние' },
  { id: 'hair', label: 'Волосы' },
  { id: 'hats', label: 'Аксессуары и шляпы' },
  { id: 'shirts', label: 'Рубашки' },
  { id: 'pants', label: 'Штаны' },
  { id: 'tshirts', label: 'Футболки' },
  { id: 'layered', label: '3D-одежда' },
  { id: 'heads', label: 'Головы и Лица' },
  { id: 'body', label: 'Части тела' },
  { id: 'animations', label: 'Анимации' },
  { id: 'emotes', label: 'Эмоции' },
  { id: 'gear', label: 'Снаряжение' }
];

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16)
    ];
  }
  if (clean.length >= 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return [245, 205, 48];
}

function findNearestBrickSwatch(
  hex: string,
  palette: OrbitColorPaletteItem[]
): OrbitColorPaletteItem | null {
  if (!palette || !palette.length) return null;
  const [r1, g1, b1] = hexToRgbTuple(hex);
  let best = palette[0];
  let bestDist = Infinity;
  for (const sw of palette) {
    const [r2, g2, b2] = hexToRgbTuple(sw.hexColor);
    const dist = (r1 - r2) ** 2 * 0.3 + (g1 - g2) ** 2 * 0.59 + (b1 - b2) ** 2 * 0.11;
    if (dist < bestDist) {
      bestDist = dist;
      best = sw;
    }
  }
  return best;
}

// ============================================================================
// Compact Crosshair Overlay Settings & Live Preview (Requirement #1 & #3)
// ============================================================================
type CrosshairShapeId = NonNullable<OrbitRobloxGameSettings['crosshairShape']>;

const CROSSHAIR_SHAPES: { id: CrosshairShapeId; label: string }[] = [
  { id: 'cross-gap', label: 'Тактический (с зазором)' },
  { id: 'plus', label: 'Крестик (+)' },
  { id: 'dot', label: 'Точка' },
  { id: 'circle-dot', label: 'Кольцо с точкой' },
  { id: 'circle', label: 'Кольцо' },
  { id: 'circle-cross', label: 'Снайперский' },
  { id: 't-shape', label: 'Т-образный' },
  { id: 'x-shape', label: 'Хитмаркер (X)' },
  { id: 'diamond', label: 'Ромб' },
  { id: 'brackets', label: 'Скобки [ + ]' }
];

const CROSSHAIR_COLOR_PRESETS: { hex: string; label: string }[] = [
  { hex: '#00FF66', label: 'Зелёный' },
  { hex: '#00E5FF', label: 'Циан' },
  { hex: '#FFFFFF', label: 'Белый' },
  { hex: '#FF3B30', label: 'Красный' },
  { hex: '#FFCC00', label: 'Жёлтый' },
  { hex: '#FF2E93', label: 'Розовый' }
];

function CrosshairSvgGraphic({
  shape = 'cross-gap',
  color = '#00FF66',
  size = 22,
  thickness = 2,
  gap = 5,
  dot = true,
  dotSize = 3,
  outline = true,
  outlineThickness = 1,
  outlineColor = '#000000',
  opacity = 95,
  boxSize = 88
}: {
  shape?: CrosshairShapeId;
  color?: string;
  size?: number;
  thickness?: number;
  gap?: number;
  dot?: boolean;
  dotSize?: number;
  outline?: boolean;
  outlineThickness?: number;
  outlineColor?: string;
  opacity?: number;
  boxSize?: number;
}) {
  const cx = boxSize / 2;
  const cy = boxSize / 2;
  const clampedSize = Math.max(4, Math.min(64, Number(size || 22)));
  const half = clampedSize / 2;
  const th = Math.max(1, Math.min(10, Number(thickness || 2)));
  const g = Math.max(0, Math.min(24, Number(gap ?? 5)));
  const dSize = Math.max(1, Math.min(12, Number(dotSize || Math.max(2, th))));
  const outW = outline ? Math.max(0, Math.min(6, Number(outlineThickness ?? 1))) : 0;
  const alpha = Math.max(0.15, Math.min(1, Number(opacity ?? 95) / 100));

  const nodes: ReactNode[] = [];
  let keySeq = 0;

  const addRect = (x: number, y: number, w: number, h: number) => {
    if (outW > 0) {
      nodes.push(
        <rect
          key={`ro-${keySeq++}`}
          x={x - outW}
          y={y - outW}
          width={w + outW * 2}
          height={h + outW * 2}
          rx={0.5}
          fill={outlineColor}
        />
      );
    }
    nodes.push(<rect key={`rf-${keySeq++}`} x={x} y={y} width={w} height={h} rx={0.5} fill={color} />);
  };

  const addCircle = (r: number, filled: boolean) => {
    if (filled) {
      if (outW > 0) {
        nodes.push(<circle key={`co-${keySeq++}`} cx={cx} cy={cy} r={r + outW} fill={outlineColor} />);
      }
      nodes.push(<circle key={`cf-${keySeq++}`} cx={cx} cy={cy} r={r} fill={color} />);
    } else {
      if (outW > 0) {
        nodes.push(
          <circle
            key={`co-${keySeq++}`}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={outlineColor}
            strokeWidth={th + outW * 2}
          />
        );
      }
      nodes.push(
        <circle key={`cf-${keySeq++}`} cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={th} />
      );
    }
  };

  const addLine = (x1: number, y1: number, x2: number, y2: number) => {
    if (outW > 0) {
      nodes.push(
        <line
          key={`lo-${keySeq++}`}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={outlineColor}
          strokeWidth={th + outW * 2}
          strokeLinecap="round"
        />
      );
    }
    nodes.push(
      <line
        key={`lf-${keySeq++}`}
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={color}
        strokeWidth={th}
        strokeLinecap="round"
      />
    );
  };

  if (shape === 'dot') {
    addCircle(Math.max(2, clampedSize / 4), true);
  } else if (shape === 'plus') {
    addRect(cx - half, cy - th / 2, clampedSize, th);
    addRect(cx - th / 2, cy - half, th, clampedSize);
  } else if (shape === 'cross-gap') {
    const arm = Math.max(2, half);
    addRect(cx - g - arm, cy - th / 2, arm, th);
    addRect(cx + g, cy - th / 2, arm, th);
    addRect(cx - th / 2, cy - g - arm, th, arm);
    addRect(cx - th / 2, cy + g, th, arm);
  } else if (shape === 't-shape') {
    const arm = Math.max(2, half);
    addRect(cx - g - arm, cy - th / 2, arm, th);
    addRect(cx + g, cy - th / 2, arm, th);
    addRect(cx - th / 2, cy + g, th, arm);
  } else if (shape === 'circle') {
    addCircle(half, false);
  } else if (shape === 'circle-dot') {
    addCircle(half, false);
    addCircle(Math.max(1.5, dSize / 1.5), true);
  } else if (shape === 'circle-cross') {
    addCircle(half, false);
    const arm = Math.max(3, half * 0.65);
    addRect(cx - g - arm, cy - th / 2, arm, th);
    addRect(cx + g, cy - th / 2, arm, th);
    addRect(cx - th / 2, cy - g - arm, th, arm);
    addRect(cx - th / 2, cy + g, th, arm);
  } else if (shape === 'x-shape') {
    const xg = Math.max(1, g * 0.7);
    const d = Math.max(3, half * 0.85);
    addLine(cx - xg - d, cy - xg - d, cx - xg, cy - xg);
    addLine(cx + xg, cy - xg, cx + xg + d, cy - xg - d);
    addLine(cx - xg - d, cy + xg + d, cx - xg, cy + xg);
    addLine(cx + xg, cy + xg, cx + xg + d, cy + xg + d);
  } else if (shape === 'diamond') {
    const pts = `${cx},${cy - half} ${cx + half},${cy} ${cx},${cy + half} ${cx - half},${cy}`;
    if (outW > 0) {
      nodes.push(
        <polygon
          key={`po-${keySeq++}`}
          points={pts}
          fill="none"
          stroke={outlineColor}
          strokeWidth={th + outW * 2}
          strokeLinejoin="round"
        />
      );
    }
    nodes.push(
      <polygon
        key={`pf-${keySeq++}`}
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={th}
        strokeLinejoin="round"
      />
    );
  } else if (shape === 'brackets') {
    const w = Math.max(4, half);
    const h = Math.max(4, half * 0.85);
    const tip = Math.max(3, w * 0.45);
    const paths = [
      `M ${cx - w + tip} ${cy - h} L ${cx - w} ${cy - h} L ${cx - w} ${cy + h} L ${cx - w + tip} ${cy + h}`,
      `M ${cx + w - tip} ${cy - h} L ${cx + w} ${cy - h} L ${cx + w} ${cy + h} L ${cx + w - tip} ${cy + h}`
    ];
    for (const d of paths) {
      if (outW > 0) {
        nodes.push(
          <path
            key={`bo-${keySeq++}`}
            d={d}
            fill="none"
            stroke={outlineColor}
            strokeWidth={th + outW * 2}
            strokeLinecap="square"
          />
        );
      }
      nodes.push(
        <path key={`bf-${keySeq++}`} d={d} fill="none" stroke={color} strokeWidth={th} strokeLinecap="square" />
      );
    }
  }

  if (dot && shape !== 'dot' && shape !== 'circle-dot') {
    addCircle(Math.max(1.2, dSize / 2), true);
  }

  return (
    <svg width={boxSize} height={boxSize} viewBox={`0 0 ${boxSize} ${boxSize}`} style={{ opacity: alpha, overflow: 'visible' }}>
      {nodes}
    </svg>
  );
}

function CrosshairSettingsCard({
  robloxGame,
  onUpdateRobloxSetting,
  onSavePartialSettings,
  onNotify
}: {
  robloxGame: OrbitRobloxGameSettings;
  onUpdateRobloxSetting: <K extends keyof OrbitRobloxGameSettings>(
    key: K,
    value: OrbitRobloxGameSettings[K]
  ) => Promise<void>;
  onSavePartialSettings: (partial: Partial<OrbitSettings>, quiet?: boolean) => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [previewLightBg, setPreviewLightBg] = useState(false);
  const enabled = Boolean(robloxGame.crosshairEnabled);
  const shape: CrosshairShapeId = (robloxGame.crosshairShape as CrosshairShapeId) || 'cross-gap';
  const color = robloxGame.crosshairColor || '#00FF66';
  const size = Number(robloxGame.crosshairSize || 22);
  const thickness = Number(robloxGame.crosshairThickness || 2);
  const gap = Number(robloxGame.crosshairGap ?? 5);
  const dot = robloxGame.crosshairDot !== false;
  const outline = robloxGame.crosshairOutline !== false;
  const outlineColor = robloxGame.crosshairOutlineColor || '#000000';
  const opacity = Number(robloxGame.crosshairOpacity ?? 95);
  const alwaysOnTop = Boolean(robloxGame.crosshairAlwaysOnTop);

  const patchCrosshair = (partial: Partial<OrbitRobloxGameSettings>, quiet = true) => {
    void onSavePartialSettings(
      {
        robloxGame: {
          ...robloxGame,
          ...partial
        }
      },
      quiet
    );
  };

  return (
    <div className="settings-card compact-crosshair-card" style={{ gridColumn: '1 / -1' }}>
      <div className="compact-xhair-header">
        <div className="compact-xhair-title">
          <div className="section-icon">
            <Icon name="compass" size={15} />
          </div>
          <div>
            <h3>Прицел поверх окна Roblox (Crosshair Overlay)</h3>
            <span>По центру Roblox · Не блокирует мышь · Переключение в игре: Ctrl+Shift+F8</span>
          </div>
        </div>

        <div className="compact-xhair-actions">
          <button
            type="button"
            className="hero-secondary-btn compact-btn"
            onClick={() => {
              void window.orbit?.testCrosshairOverlay?.(5000);
              onNotify('Показываем тестовый прицел на 5 секунд.');
            }}
          >
            <Icon name="eye" size={13} />
            <span>Тест (5с)</span>
          </button>
          <button
            type="button"
            className="hero-secondary-btn compact-btn"
            onClick={() => {
              patchCrosshair(
                {
                  crosshairShape: 'cross-gap',
                  crosshairColor: '#00FF66',
                  crosshairSize: 22,
                  crosshairThickness: 2,
                  crosshairGap: 5,
                  crosshairDot: true,
                  crosshairOutline: true,
                  crosshairOutlineThickness: 1,
                  crosshairOutlineColor: '#000000',
                  crosshairOpacity: 95
                },
                false
              );
              onNotify('Стиль прицела сброшен.');
            }}
            title="Сбросить настройки прицела"
          >
            <Icon name="refresh" size={13} />
          </button>
          <button
            type="button"
            className={`toggle-switch${enabled ? ' on' : ''}`}
            onClick={() => void onUpdateRobloxSetting('crosshairEnabled', !enabled)}
            title="Включить или выключить прицел"
          >
            <span />
          </button>
        </div>
      </div>

      <div className="compact-xhair-body">
        <div className="compact-xhair-controls">
          <div className="compact-xhair-top-row">
            <div className="compact-xhair-field">
              <label>Форма</label>
              <select
                className="settings-select"
                value={shape}
                onChange={(e) =>
                  patchCrosshair({ crosshairShape: e.target.value as CrosshairShapeId, crosshairEnabled: true }, false)
                }
              >
                {CROSSHAIR_SHAPES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="compact-xhair-field">
              <label>Цвет</label>
              <div className="cursor-outline-color-controls">
                {CROSSHAIR_COLOR_PRESETS.map((p) => (
                  <button
                    key={p.hex}
                    type="button"
                    className={`cursor-color-dot mini${color.toUpperCase() === p.hex ? ' active' : ''}`}
                    style={{ backgroundColor: p.hex }}
                    title={p.label}
                    onClick={() => patchCrosshair({ crosshairColor: p.hex })}
                  />
                ))}
                <input
                  type="color"
                  className="color-picker-native mini"
                  value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#00FF66'}
                  onChange={(e) => patchCrosshair({ crosshairColor: e.target.value.toUpperCase() })}
                  title="Выбрать любой RGB цвет"
                />
              </div>
            </div>

            <div className="compact-xhair-toggles">
              <button
                type="button"
                className={`filter-toggle-btn${dot ? ' active' : ''}`}
                onClick={() => patchCrosshair({ crosshairDot: !dot })}
                title="Точка в центре прицела"
              >
                <span>Точка</span>
              </button>
              <button
                type="button"
                className={`filter-toggle-btn${outline ? ' active' : ''}`}
                onClick={() => patchCrosshair({ crosshairOutline: !outline })}
                title="Чёткая обводка вокруг прицела"
              >
                <span>Обводка</span>
              </button>
              <button
                type="button"
                className={`filter-toggle-btn${alwaysOnTop ? ' active' : ''}`}
                onClick={() => patchCrosshair({ crosshairAlwaysOnTop: !alwaysOnTop }, false)}
                title="Показывать даже когда окно Roblox не в фокусе"
              >
                <span>Всегда поверх</span>
              </button>
            </div>
          </div>

          <div className="compact-xhair-sliders-grid">
            <div className="compact-slider-cell">
              <div className="compact-slider-head">
                <span>Размер</span>
                <strong>{size} px</strong>
              </div>
              <input
                type="range"
                min={6}
                max={64}
                step={1}
                value={size}
                onChange={(e) => patchCrosshair({ crosshairSize: Number(e.target.value) })}
              />
            </div>

            <div className="compact-slider-cell">
              <div className="compact-slider-head">
                <span>Толщина</span>
                <strong>{thickness} px</strong>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={thickness}
                onChange={(e) => patchCrosshair({ crosshairThickness: Number(e.target.value) })}
              />
            </div>

            <div className="compact-slider-cell">
              <div className="compact-slider-head">
                <span>Зазор</span>
                <strong>{gap} px</strong>
              </div>
              <input
                type="range"
                min={0}
                max={20}
                step={1}
                value={gap}
                onChange={(e) => patchCrosshair({ crosshairGap: Number(e.target.value) })}
              />
            </div>

            <div className="compact-slider-cell">
              <div className="compact-slider-head">
                <span>Прозрачность</span>
                <strong>{opacity}%</strong>
              </div>
              <input
                type="range"
                min={20}
                max={100}
                step={5}
                value={opacity}
                onChange={(e) => patchCrosshair({ crosshairOpacity: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>

        <div
          className={`compact-xhair-preview${previewLightBg ? ' is-light-scene' : ''}`}
          onClick={() => setPreviewLightBg((v) => !v)}
          title="Нажми, чтобы переключить тёмный / светлый фон предпросмотра"
        >
          <div className="crosshair-scene-grid" />
          <CrosshairSvgGraphic
            shape={shape}
            color={color}
            size={size}
            thickness={thickness}
            gap={gap}
            dot={dot}
            dotSize={Math.max(2, thickness)}
            outline={outline}
            outlineThickness={1}
            outlineColor={outlineColor}
            opacity={opacity}
            boxSize={88}
          />
          <small className="compact-xhair-preview-hint">
            {previewLightBg ? 'Светлый фон' : 'Тёмный фон'}
          </small>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Custom Cursor Settings Card with Upper-Left (0, 0) Click Point Alignment (Requirement #4)
// ============================================================================
function detectTopLeftTipPixel(
  sourceImg: HTMLImageElement,
  drawW: number,
  drawH: number
): { x: number; y: number } {
  const c = document.createElement('canvas');
  c.width = drawW;
  c.height = drawH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { x: 0, y: 0 };
  ctx.drawImage(sourceImg, 0, 0, drawW, drawH);
  const data = ctx.getImageData(0, 0, drawW, drawH).data;

  let bestX = 0;
  let bestY = 0;
  let bestDist = Infinity;
  for (let y = 0; y < drawH; y += 1) {
    for (let x = 0; x < drawW; x += 1) {
      const a = data[(y * drawW + x) * 4 + 3];
      if (a > 35) {
        const dist = x + y * 1.05;
        if (dist < bestDist) {
          bestDist = dist;
          bestX = x;
          bestY = y;
        }
      }
    }
  }
  return Number.isFinite(bestDist) ? { x: bestX, y: bestY } : { x: 0, y: 0 };
}

function buildProcessedCursorDataUrl(
  sourceImg: HTMLImageElement,
  cursorSize: number,
  outlineSize: number,
  outlineColor: string,
  targetMode: 'roblox-arrow' | 'center' | 'css-preview' = 'roblox-arrow',
  hotspotMode: 'top-left' | 'auto-tip' | 'center' = 'top-left'
): { dataUrl: string; hotspotX: number; hotspotY: number } {
  const targetDim = Math.max(16, Math.min(64, Math.round(cursorSize)));
  const pad = Math.max(0, Math.round(outlineSize));
  const innerMax = Math.max(12, targetDim - pad * 2);

  const scale = Math.min(
    innerMax / Math.max(1, sourceImg.width),
    innerMax / Math.max(1, sourceImg.height)
  );
  const drawW = Math.max(1, Math.round(sourceImg.width * scale));
  const drawH = Math.max(1, Math.round(sourceImg.height * scale));

  const effectiveHotspot = targetMode === 'center' ? 'center' : hotspotMode;
  const tip =
    effectiveHotspot === 'auto-tip'
      ? detectTopLeftTipPixel(sourceImg, drawW, drawH)
      : { x: 0, y: 0 };

  let canvasSize = 64;
  let offsetX = 0;
  let offsetY = 0;
  let cssHotspotX = 0;
  let cssHotspotY = 0;

  if (targetMode === 'roblox-arrow' && effectiveHotspot !== 'center') {
    canvasSize = 128;
    const center = 64;
    offsetX = center - tip.x;
    offsetY = center - tip.y;
    cssHotspotX = center;
    cssHotspotY = center;
  } else if (targetMode === 'css-preview' && effectiveHotspot !== 'center') {
    canvasSize = 64;
    offsetX = pad;
    offsetY = pad;
    cssHotspotX = Math.max(0, Math.min(63, pad + tip.x));
    cssHotspotY = Math.max(0, Math.min(63, pad + tip.y));
  } else {
    canvasSize = 64;
    offsetX = Math.round((canvasSize - drawW) / 2);
    offsetY = Math.round((canvasSize - drawH) / 2);
    cssHotspotX = 32;
    cssHotspotY = 32;
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasSize;
  canvas.height = canvasSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: '', hotspotX: 0, hotspotY: 0 };

  if (pad > 0) {
    const silhouette = document.createElement('canvas');
    silhouette.width = drawW;
    silhouette.height = drawH;
    const sctx = silhouette.getContext('2d');
    if (sctx) {
      sctx.drawImage(sourceImg, 0, 0, drawW, drawH);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = outlineColor || '#FFFFFF';
      sctx.fillRect(0, 0, drawW, drawH);

      const steps = Math.max(16, pad * 6);
      for (let r = 1; r <= pad; r += 1) {
        for (let i = 0; i < steps; i += 1) {
          const angle = (i / steps) * Math.PI * 2;
          const dx = offsetX + Math.cos(angle) * r;
          const dy = offsetY + Math.sin(angle) * r;
          ctx.drawImage(silhouette, dx, dy);
        }
      }
    }
  }

  ctx.drawImage(sourceImg, offsetX, offsetY, drawW, drawH);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    hotspotX: cssHotspotX,
    hotspotY: cssHotspotY
  };
}

function CustomCursorSettingsCard({
  robloxGame,
  onUpdateSettings,
  onNotify
}: {
  robloxGame: OrbitRobloxGameSettings;
  onUpdateSettings: (s: OrbitSettings) => void;
  onNotify: (msg: string) => void;
}) {
  const [cursorSize, setCursorSize] = useState<number>(
    robloxGame.customCursorScalePx || robloxGame.customCursorSize || 40
  );
  const [outlineSize, setOutlineSize] = useState<number>(robloxGame.customCursorOutlineSize ?? 0);
  const [outlineColor, setOutlineColor] = useState<string>(
    robloxGame.customCursorOutlineColor || '#FFFFFF'
  );
  const [replaceShiftLock, setReplaceShiftLock] = useState<boolean>(
    Boolean(robloxGame.customCursorReplaceShiftLock)
  );
  const [hotspotMode, setHotspotMode] = useState<'top-left' | 'auto-tip' | 'center'>(
    robloxGame.customCursorHotspotMode || 'top-left'
  );
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const [previewHotspot, setPreviewHotspot] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [applying, setApplying] = useState(false);
  const migratedHotspotRef = useRef(false);

  const rawSourceUrl = robloxGame.customCursorRawDataUrl || robloxGame.customCursorDataUrl || '';

  useEffect(() => {
    setCursorSize(robloxGame.customCursorScalePx || robloxGame.customCursorSize || 40);
    setOutlineSize(robloxGame.customCursorOutlineSize ?? 0);
    setOutlineColor(robloxGame.customCursorOutlineColor || '#FFFFFF');
    setReplaceShiftLock(Boolean(robloxGame.customCursorReplaceShiftLock));
    setHotspotMode(robloxGame.customCursorHotspotMode || 'top-left');
  }, [
    robloxGame.customCursorScalePx,
    robloxGame.customCursorSize,
    robloxGame.customCursorOutlineSize,
    robloxGame.customCursorOutlineColor,
    robloxGame.customCursorReplaceShiftLock,
    robloxGame.customCursorHotspotMode
  ]);

  useEffect(() => {
    if (!rawSourceUrl) {
      setPreviewDataUrl('');
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const cssPrev = buildProcessedCursorDataUrl(
        img,
        cursorSize,
        outlineSize,
        outlineColor,
        'css-preview',
        hotspotMode
      );
      if (cssPrev.dataUrl) {
        setPreviewDataUrl(cssPrev.dataUrl);
        setPreviewHotspot({ x: cssPrev.hotspotX, y: cssPrev.hotspotY });
      }
    };
    img.src = rawSourceUrl;
    return () => {
      cancelled = true;
    };
  }, [rawSourceUrl, cursorSize, outlineSize, outlineColor, hotspotMode]);

  const handleApplyProcessedCursor = useCallback(
    async (
      nextRawUrl?: string,
      nextName?: string,
      nextSize = cursorSize,
      nextOutlineSize = outlineSize,
      nextOutlineColor = outlineColor,
      nextShiftLock = replaceShiftLock,
      nextHotspotMode = hotspotMode,
      silent = false
    ) => {
      const srcToUse = nextRawUrl || rawSourceUrl;
      if (!srcToUse) {
        if (!silent) onNotify('Сначала загрузите PNG-картинку курсора.');
        return;
      }
      setApplying(true);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Не удалось прочитать изображение курсора.'));
          el.src = srcToUse;
        });
        const arrowProcessed = buildProcessedCursorDataUrl(
          img,
          nextSize,
          nextOutlineSize,
          nextOutlineColor,
          'roblox-arrow',
          nextHotspotMode
        );
        const shiftLockProcessed = buildProcessedCursorDataUrl(
          img,
          nextSize,
          nextOutlineSize,
          nextOutlineColor,
          'center',
          'center'
        );
        await window.orbit.applyCustomCursor({
          dataUrl: arrowProcessed.dataUrl,
          processedDataUrl: arrowProcessed.dataUrl,
          shiftLockDataUrl: shiftLockProcessed.dataUrl,
          rawDataUrl: srcToUse,
          name: nextName || robloxGame.customCursorName || 'custom-cursor.png',
          size: nextSize,
          scalePx: nextSize,
          outlineSize: nextOutlineSize,
          outlineColor: nextOutlineColor,
          replaceShiftLock: nextShiftLock,
          hotspotMode: nextHotspotMode
        });
        const updated = await window.orbit.getSettings();
        onUpdateSettings(updated);
        if (!silent) {
          onNotify(
            `Курсор (${nextSize} px, точка клика: ${
              nextHotspotMode === 'center' ? 'по центру' : 'верхний левый угол (0, 0)'
            }) применён в Roblox Player`
          );
        }
      } catch (err) {
        if (!silent) {
          onNotify(err instanceof Error ? err.message : 'Не удалось применить настройки курсора.');
        }
      } finally {
        setApplying(false);
      }
    },
    [
      cursorSize,
      outlineSize,
      outlineColor,
      replaceShiftLock,
      hotspotMode,
      rawSourceUrl,
      robloxGame.customCursorName,
      onUpdateSettings,
      onNotify
    ]
  );

  useEffect(() => {
    if (
      !migratedHotspotRef.current &&
      robloxGame.customCursorEnabled &&
      rawSourceUrl &&
      !robloxGame.customCursorShiftLockDataUrl
    ) {
      migratedHotspotRef.current = true;
      void handleApplyProcessedCursor(
        rawSourceUrl,
        robloxGame.customCursorName || 'custom-cursor.png',
        cursorSize,
        outlineSize,
        outlineColor,
        replaceShiftLock,
        hotspotMode,
        true
      );
    }
  }, [
    robloxGame.customCursorEnabled,
    robloxGame.customCursorShiftLockDataUrl,
    robloxGame.customCursorName,
    rawSourceUrl,
    cursorSize,
    outlineSize,
    outlineColor,
    replaceShiftLock,
    hotspotMode,
    handleApplyProcessedCursor
  ]);

  return (
    <div className="settings-card custom-cursor-card" style={{ gridColumn: '1 / -1' }}>
      <div className="settings-card-header">
        <div className="section-icon">
          <Icon name="cursor" size={16} />
        </div>
        <div>
          <h3>Кастомная текстура курсора Roblox Player (Точка клика в левом верхнем углу)</h3>
          <span>
            Загрузи любую PNG-картинку: точка нажатия автоматически выравнивается в самой верхней левой точке (0, 0) текстуры курсора, а не посередине
          </span>
        </div>
      </div>

      <div className="custom-cursor-grid">
        <div className="custom-cursor-controls">
          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Статус курсора в Roblox Player</strong>
              <span>
                {robloxGame.customCursorEnabled && robloxGame.customCursorName
                  ? `Активен: ${robloxGame.customCursorName} · Размер: ${cursorSize} px · Клик: ${
                      hotspotMode === 'center' ? 'Центр' : 'Верхний левый угол (0, 0)'
                    }`
                  : 'Используется стандартный базовый курсор Roblox'}
              </span>
            </div>
            <span className={`status-tag${robloxGame.customCursorEnabled ? ' friend' : ''}`}>
              {robloxGame.customCursorEnabled ? 'Кастомный PNG активен' : 'Стандартный'}
            </span>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Точка нажатия (Hotspot) текстуры курсора</strong>
              <span>
                «Левый верх (0, 0)» размещает текстуру относительно центрального хотспота Roblox так, чтобы клик приходился строго на верхний левый угол текстуры.
              </span>
            </div>
            <div className="pill-tabs compact">
              <button
                type="button"
                className={hotspotMode === 'top-left' ? 'active' : ''}
                onClick={() => setHotspotMode('top-left')}
                title="Точка клика строго в самой левой верхней точке (0, 0) текстуры курсора"
              >
                Левый верх (0, 0)
              </button>
              <button
                type="button"
                className={hotspotMode === 'auto-tip' ? 'active' : ''}
                onClick={() => setHotspotMode('auto-tip')}
                title="Автоматически находит самый верхний левый непрозрачный пиксель стрелки"
              >
                Авто-кончик
              </button>
              <button
                type="button"
                className={hotspotMode === 'center' ? 'active' : ''}
                onClick={() => setHotspotMode('center')}
                title="Точка клика по центру картинки (для симметричных крестиков)"
              >
                По центру
              </button>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Размер курсора ({cursorSize} px)</strong>
              <span>
                Плавно уменьшай или увеличивай размер курсора на холсте (16 px — миниатюрный, 40 px — средний, 64 px — крупный).
              </span>
            </div>
            <div className="settings-slider-wrap">
              <input
                type="range"
                min={16}
                max={64}
                step={2}
                value={cursorSize}
                onChange={(e) => setCursorSize(Number(e.target.value))}
              />
              <span className="slider-val-badge">{cursorSize} px</span>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Толщина обводки курсора ({outlineSize} px)</strong>
              <span>Добавляет чёткий контур вокруг вашей PNG-иконки без смещения точки клика.</span>
            </div>
            <div className="settings-slider-wrap">
              <input
                type="range"
                min={0}
                max={8}
                step={1}
                value={outlineSize}
                onChange={(e) => setOutlineSize(Number(e.target.value))}
              />
              <span className="slider-val-badge">
                {outlineSize === 0 ? 'Без обводки' : `${outlineSize} px`}
              </span>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Цвет обводки курсора ({outlineColor})</strong>
              <span>Выбери любой цвет контура через палитру или быстрые пресеты.</span>
            </div>
            <div className="cursor-outline-color-controls">
              {[
                { hex: '#FFFFFF', label: 'Белый' },
                { hex: '#000000', label: 'Чёрный' },
                { hex: '#58A6FF', label: 'Голубой' },
                { hex: '#36C879', label: 'Зелёный' },
                { hex: '#F85149', label: 'Красный' },
                { hex: '#F4CB63', label: 'Золотой' }
              ].map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  className={`cursor-color-dot${
                    outlineColor.toUpperCase() === p.hex ? ' active' : ''
                  }`}
                  style={{ backgroundColor: p.hex }}
                  title={p.label}
                  onClick={() => {
                    setOutlineColor(p.hex);
                    if (outlineSize === 0) setOutlineSize(2);
                  }}
                />
              ))}
              <input
                type="color"
                className="color-picker-native"
                value={outlineColor}
                onChange={(e) => {
                  setOutlineColor(e.target.value.toUpperCase());
                  if (outlineSize === 0) setOutlineSize(2);
                }}
                title="Выбрать произвольный цвет обводки"
              />
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row-copy">
              <strong>Заменять также прицел фиксации Shift Lock</strong>
              <span>Если включено, заменяет также центральный курсор MouseLockedCursor.png (с центрированием).</span>
            </div>
            <button
              type="button"
              className={`toggle-switch${replaceShiftLock ? ' on' : ''}`}
              onClick={() => setReplaceShiftLock((v) => !v)}
            >
              <span />
            </button>
          </div>

          <div className="settings-button-bar">
            <button
              type="button"
              className="game-details-play"
              disabled={applying}
              onClick={async () => {
                try {
                  const res = await window.orbit.pickCustomCursor({
                    size: 64,
                    scalePx: cursorSize,
                    outlineSize,
                    outlineColor,
                    replaceShiftLock
                  });
                  if (!res.canceled && res.dataUrl) {
                    await handleApplyProcessedCursor(
                      res.rawDataUrl || res.dataUrl,
                      res.name || 'custom-cursor.png',
                      cursorSize,
                      outlineSize,
                      outlineColor,
                      replaceShiftLock,
                      hotspotMode,
                      false
                    );
                  }
                } catch (err) {
                  onNotify(
                    err instanceof Error ? err.message : 'Не удалось загрузить PNG-курсор.'
                  );
                }
              }}
            >
              <Icon name="image" size={14} />
              <span>Загрузить PNG курсор…</span>
            </button>

            {rawSourceUrl && (
              <button
                type="button"
                className="hero-secondary-btn"
                disabled={applying}
                onClick={() =>
                  void handleApplyProcessedCursor(
                    rawSourceUrl,
                    robloxGame.customCursorName || 'custom-cursor.png',
                    cursorSize,
                    outlineSize,
                    outlineColor,
                    replaceShiftLock,
                    hotspotMode,
                    false
                  )
                }
              >
                <Icon name="check" size={14} />
                <span>{applying ? 'Применяем…' : 'Применить точку клика, размер и обводку'}</span>
              </button>
            )}

            {robloxGame.customCursorEnabled && (
              <button
                type="button"
                className="hero-secondary-btn danger"
                disabled={applying}
                onClick={async () => {
                  try {
                    await window.orbit.resetCustomCursor();
                    const updated = await window.orbit.getSettings();
                    onUpdateSettings(updated);
                    setPreviewDataUrl('');
                    onNotify('Стандартный курсор Roblox Player восстановлен');
                  } catch (err) {
                    onNotify(
                      err instanceof Error ? err.message : 'Не удалось сбросить курсор.'
                    );
                  }
                }}
              >
                <Icon name="refresh" size={14} />
                <span>Сбросить на стандартный</span>
              </button>
            )}
          </div>
        </div>

        <div
          className="custom-cursor-preview-box"
          style={
            previewDataUrl
              ? {
                  cursor: `url("${previewDataUrl}") ${previewHotspot.x} ${previewHotspot.y}, auto`
                }
              : undefined
          }
        >
          <span className="cursor-preview-label">Предпросмотр курсора</span>
          {previewDataUrl ? (
            <div className="cursor-preview-stage">
              <div className="cursor-preview-checkerboard" style={{ position: 'relative' }}>
                <img
                  src={previewDataUrl}
                  alt="Custom Cursor Preview"
                  className="cursor-preview-img"
                  style={{ width: 64, height: 64 }}
                />
                <span
                  className="cursor-hotspot-pin"
                  style={{
                    left: `${Math.round((previewHotspot.x / 64) * 100)}%`,
                    top: `${Math.round((previewHotspot.y / 64) * 100)}%`
                  }}
                  title="Точка клика (Hotspot)"
                />
              </div>
              <strong>{robloxGame.customCursorName || 'Кастомный курсор'}</strong>
              <small>
                Точка клика: {hotspotMode === 'center' ? 'Центр' : 'Верхний левый угол (0, 0)'} · Размер: {cursorSize} px
              </small>
            </div>
          ) : (
            <div className="cursor-preview-stage">
              <Icon name="cursor" size={34} />
              <small>Загрузите свою PNG-картинку — точка клика будет в верхнем левом углу (0, 0)</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Static WebGL 3D Store Item Viewer (animations and emotes use 2D thumbnails)
// ============================================================================
/**
 * Renders a static WebGL preview for ordinary catalog items.
 * Animation packs and emotes are intentionally routed to their 2D thumbnail.
 */
function CatalogWebGL3DViewer({
  targetId,
  targetType,
  userIdForCharacter,
  tryOnMyCharacter = false,
  fallbackUrl
}: {
  targetId: string;
  targetType: 'Asset' | 'Bundle';
  userIdForCharacter?: string;
  tryOnMyCharacter?: boolean;
  fallbackUrl: string;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previewNotice, setPreviewNotice] = useState('');

  const yawRef = useRef(0.28);
  const pitchRef = useRef(0.08);
  const zoomRef = useRef(1.0);
  const draggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const handleWheelNative = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      zoomRef.current = Math.max(0.55, Math.min(2.2, zoomRef.current - e.deltaY * 0.0012));
    };
    stageEl.addEventListener('wheel', handleWheelNative, { passive: false });
    return () => {
      stageEl.removeEventListener('wheel', handleWheelNative);
    };
  }, []);


  useEffect(() => {
    let cancelled = false;
    let animId = 0;
    let releaseGl = () => {};
    setLoading(true);
    setError('');
    setPreviewNotice('');
    yawRef.current = 0.28;
    pitchRef.current = 0.08;
    zoomRef.current = 1.0;

    const loadPromise = (async () => {
      if (tryOnMyCharacter && userIdForCharacter) {
        try {
          return await window.orbit.getCatalogTryOn3D({
            id: targetId,
            userId: userIdForCharacter
          });
        } catch (tryOnError) {
          if (cancelled) throw tryOnError;
          // A Roblox avatar-render 429 should not make the entire 3D preview unusable.
          // Fall back to the item's own 3D model and clearly tell the user why.
          const fallbackData = await window.orbit.getCatalogItem3D({
            id: targetId,
            itemType: targetType
          });
          if (!cancelled) {
            const message = String(
              tryOnError instanceof Error ? tryOnError.message : tryOnError
            );
            setPreviewNotice(
              /429|частот|ограничил|rate.?limit/i.test(message)
                ? 'Roblox временно ограничил персональную примерку. Показана обычная 3D-модель предмета.'
                : 'Персональная примерка недоступна. Показана обычная 3D-модель предмета.'
            );
          }
          return fallbackData;
        }
      }
      return window.orbit.getCatalogItem3D({ id: targetId, itemType: targetType });
    })();

    loadPromise
      .then(async (data) => {
        if (cancelled) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const gl = canvas.getContext('webgl', {
          antialias: true,
          alpha: true,
          depth: true,
          premultipliedAlpha: false
        });
        if (!gl) {
          throw new Error('WebGL недоступен.');
        }

        const groups = parseObjAndMtlForWebGL(data.objText, data.mtlText);
        if (!groups.length) {
          throw new Error('Пустая геометрия 3D-модели.');
        }

        const loadedTextures: Record<string, { source: TexImageSource }> = {};
        const texEntries = Object.entries(data.texturesMap || {});
        if (texEntries.length === 0 && data.textureDataUrl) {
          texEntries.push(['default', data.textureDataUrl]);
        }

        for (let offset = 0; offset < texEntries.length; offset += 8) {
          await Promise.all(texEntries.slice(offset, offset + 8).map(async ([hash, url]) => {
            if (!url) return;
            const img = await new Promise<HTMLImageElement | null>((resolve) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => resolve(null);
              el.src = url;
            });
            if (!img) return;

            const offscreen = document.createElement('canvas');
            offscreen.width = img.width;
            offscreen.height = img.height;
            const octx = offscreen.getContext('2d', { willReadFrequently: true });
            if (octx) {
              octx.drawImage(img, 0, 0);
              const imgData = octx.getImageData(0, 0, offscreen.width, offscreen.height);
              const px = imgData.data;
              // Ensure all pixels with RGB color data have opaque alpha (fixes Roblox 3D item textures where alpha stores specular)
              for (let i = 0; i < px.length; i += 4) {
                if (px[i + 3] < 255 && (px[i] > 2 || px[i + 1] > 2 || px[i + 2] > 2)) {
                  px[i + 3] = 255;
                }
              }
              octx.putImageData(imgData, 0, 0);
              loadedTextures[hash] = { source: offscreen };
            }
          }));
        }
        if (cancelled) return;

        const vsSource = `
          attribute vec3 aPos;
          attribute vec3 aNorm;
          attribute vec2 aUV;
          uniform mat4 uProj;
          uniform mat4 uView;
          varying vec2 vUV;
          varying float vLight;

          void main() {
            vec4 viewPos = uView * vec4(aPos, 1.0);
            gl_Position = uProj * viewPos;
            vUV = aUV;
            vec3 worldNorm = normalize(mat3(uView) * aNorm);
            vec3 lightDir1 = normalize(vec3(0.42, 0.68, 0.85));
            vec3 lightDir2 = normalize(vec3(-0.55, -0.22, 0.55));
            float diff1 = max(0.0, dot(worldNorm, lightDir1));
            float diff2 = max(0.0, dot(worldNorm, lightDir2)) * 0.32;
            vLight = clamp(0.46 + diff1 * 0.54 + diff2, 0.38, 1.06);
          }
        `;

        const fsSource = `
          precision mediump float;
          varying vec2 vUV;
          varying float vLight;
          uniform sampler2D uSampler;
          uniform vec3 uKd;
          uniform float uHasTex;

          void main() {
            vec3 baseColor = uKd;
            if (uHasTex > 0.5) {
              vec4 texColor = texture2D(uSampler, vec2(vUV.x, 1.0 - vUV.y));
              baseColor = mix(uKd, texColor.rgb, texColor.a);
            }
            gl_FragColor = vec4(baseColor * vLight, 1.0);
          }
        `;

        const prog = createWebGLProgram(gl, vsSource, fsSource);
        if (!prog) throw new Error('Ошибка компиляции шейдера WebGL.');
        gl.useProgram(prog);

        const aPosLoc = gl.getAttribLocation(prog, 'aPos');
        const aNormLoc = gl.getAttribLocation(prog, 'aNorm');
        const aUVLoc = gl.getAttribLocation(prog, 'aUV');
        const uProjLoc = gl.getUniformLocation(prog, 'uProj');
        const uViewLoc = gl.getUniformLocation(prog, 'uView');
        const uKdLoc = gl.getUniformLocation(prog, 'uKd');
        const uHasTexLoc = gl.getUniformLocation(prog, 'uHasTex');

        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const glTextures: Record<string, WebGLTexture> = {};
        for (const [hash, texEntry] of Object.entries(loadedTextures)) {
          const tex = gl.createTexture();
          if (!tex) continue;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texEntry.source);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          glTextures[hash] = tex;
        }

        const defaultTex = Object.values(glTextures)[0] || null;
        const gpuBatches = groups.map((g) => {
          const buf = gl.createBuffer();
          if (!buf) {
            return {
              buf: null, vertexCount: 0, kd: g.kd, tex: null,
              partKind: g.partKind, pivot: g.pivot
            };
          }
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, g.interleaved, gl.STATIC_DRAW);
          const matchedTex =
            (g.mapKd && glTextures[g.mapKd]) ||
            (g.mapKd && glTextures[String(g.mapKd).split('/').pop() || '']) ||
            (groups.length === 1 ? defaultTex : null);
          return {
            buf,
            vertexCount: g.vertexCount,
            kd: g.kd,
            tex: matchedTex,
            partKind: g.partKind,
            pivot: g.pivot
          };
        });
        releaseGl = () => {
          for (const texture of Object.values(glTextures)) gl.deleteTexture(texture);
          for (const batch of gpuBatches) if (batch.buf) gl.deleteBuffer(batch.buf);
          gl.deleteProgram(prog);
        };

        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.disable(gl.BLEND);
        setLoading(false);

        let lastRenderAt = 0;
        const render = (now: number) => {
          if (cancelled) return;
          if (now - lastRenderAt < 33) {
            animId = window.requestAnimationFrame(render);
            return;
          }
          lastRenderAt = now;

          gl.viewport(0, 0, canvas.width, canvas.height);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

          const proj = makePerspectiveMatrix(
            (38 * Math.PI) / 180,
            canvas.width / canvas.height,
            0.1,
            25.0
          );
          const view = makeOrbitViewMatrix(yawRef.current, pitchRef.current, 3.05 / zoomRef.current);

          gl.uniformMatrix4fv(uProjLoc, false, proj);
          gl.uniformMatrix4fv(uViewLoc, false, view);

          const stride = 8 * 4;
          for (const batch of gpuBatches) {
            if (!batch.buf || batch.vertexCount === 0) continue;
            gl.bindBuffer(gl.ARRAY_BUFFER, batch.buf);
            gl.enableVertexAttribArray(aPosLoc);
            gl.vertexAttribPointer(aPosLoc, 3, gl.FLOAT, false, stride, 0);
            gl.enableVertexAttribArray(aNormLoc);
            gl.vertexAttribPointer(aNormLoc, 3, gl.FLOAT, false, stride, 3 * 4);
            gl.enableVertexAttribArray(aUVLoc);
            gl.vertexAttribPointer(aUVLoc, 2, gl.FLOAT, false, stride, 6 * 4);

            gl.uniform3fv(uKdLoc, batch.kd);
            if (batch.tex) {
              gl.activeTexture(gl.TEXTURE0);
              gl.bindTexture(gl.TEXTURE_2D, batch.tex);
              gl.uniform1f(uHasTexLoc, 1.0);
            } else {
              gl.uniform1f(uHasTexLoc, 0.0);
            }
            gl.drawArrays(gl.TRIANGLES, 0, batch.vertexCount);
          }

          animId = window.requestAnimationFrame(render);
        };
        animId = window.requestAnimationFrame(render);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoading(false);
          setError(err instanceof Error ? err.message : '3D-модель недоступна');
        }
      });

    return () => {
      cancelled = true;
      if (animId) window.cancelAnimationFrame(animId);
      releaseGl();
    };
  }, [targetId, targetType, tryOnMyCharacter, userIdForCharacter]);

  return (
    <div className="avatar-3d-stage" ref={stageRef}>
      {loading && (
        <div className="avatar-3d-status" role="status" aria-label="Загрузка 3D-модели">
          <div className="boot-spinner" />
        </div>
      )}
      {error && !loading && (
        <div className="avatar-3d-fallback">
          <SmartImage
            src={fallbackUrl}
            entityType={targetType === 'Bundle' ? 'bundle' : 'asset'}
            entityId={targetId}
            fallbackText="3D"
            className="catalog-modal-img"
          />
          <small>{error}</small>
        </div>
      )}
      <canvas
        ref={canvasRef}
        width={640}
        height={640}
        className={`avatar-3d-canvas${loading || error ? ' hidden' : ''}`}
        onMouseDown={(e) => {
          draggingRef.current = true;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
        }}
        onMouseMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastMouseRef.current.x;
          const dy = e.clientY - lastMouseRef.current.y;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
          yawRef.current += dx * 0.011;
          pitchRef.current = Math.max(-0.75, Math.min(0.75, pitchRef.current + dy * 0.009));
        }}
        onMouseUp={() => {
          draggingRef.current = false;
        }}
        onMouseLeave={() => {
          draggingRef.current = false;
        }}
        onWheel={(e) => {
          e.stopPropagation();
          zoomRef.current = Math.max(0.6, Math.min(2.0, zoomRef.current - e.deltaY * 0.001));
        }}
      />
      {!loading && !error && (
        <div className="avatar-3d-hint">
          {previewNotice && <span className="avatar-3d-notice">{previewNotice}</span>}
          <span>ЛКМ — вращение · Колёсико — масштаб</span>
          <button
            type="button"
            className="avatar-reset-view-btn"
            onClick={() => {
              yawRef.current = 0.28;
              pitchRef.current = 0.08;
              zoomRef.current = 1.0;
            }}
            title="Сбросить ракурс"
          >
            Сброс
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Global Item Details Modal: Pure 3D Model for Items + Sold Animation Preview
// ============================================================================
function GlobalItemDetailsModal({
  item,
  userId,
  robuxBalance,
  onClose,
  onNotify,
  onRobuxChanged,
  onAvatarChanged,
  onFavoritesChanged
}: {
  item: OrbitCatalogItem;
  userId?: string;
  robuxBalance: number | null;
  onClose: () => void;
  onNotify: (msg: string) => void;
  onRobuxChanged: (newRobux: number | null) => void;
  onAvatarChanged: () => void;
  onFavoritesChanged: () => void;
}) {
  const [details, setDetails] = useState<OrbitCatalogItem>(item);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [wearingBusy, setWearingBusy] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');

  useEffect(() => {
    let active = true;
    setDetails(item);
    setViewMode('3d');
    setLoading(true);
    window.orbit
      .getCatalogItemDetails({ id: item.id, itemType: item.itemType || 'Asset', seedItem: item })
      .then((res) => {
        if (active && res) {
          const merged = {
            ...item,
            ...res,
            isAnimation: Boolean(res.isAnimation || item.isAnimation),
            isEmote: Boolean(res.isEmote || item.isEmote)
          };
          setDetails(merged);
          if (
            merged.isAnimation ||
            merged.isEmote ||
            merged.assetType === 61 ||
            merged.bundleType === 2 ||
            /animation|emote|эмоци/i.test(`${merged.name} ${merged.typeName || ''}`)
          ) {
            setViewMode('2d');
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item]);

  const isSoldAnimOrEmote = Boolean(
    details.isAnimation ||
      details.isEmote ||
      details.assetType === 61 ||
      details.bundleType === 2 ||
      /animation|emote|эмоци/i.test(`${details.name} ${details.typeName || ''}`)
  );

  const handleToggleFavorite = async () => {
    if (favBusy) return;
    setFavBusy(true);
    try {
      const res = await window.orbit.toggleCatalogFavorite({ item: details });
      const favState = Boolean(res.isFavorited ?? res.favorited);
      setDetails((prev) => ({ ...prev, isFavorited: favState }));
      onFavoritesChanged();
      onNotify(
        favState
          ? `«${details.name}» добавлен в избранные товары`
          : `«${details.name}» убран из избранных товаров.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось изменить избранное.');
    } finally {
      setFavBusy(false);
    }
  };

  const handlePurchase = async () => {
    if (purchasing) return;
    const price = details.price ?? 0;
    if (
      price > 0 &&
      !window.confirm(`Купить «${details.name}» за ${price.toLocaleString(getClientLocale())} Robux?`)
    ) {
      return;
    }
    setPurchasing(true);
    try {
      const res = await window.orbit.purchaseCatalogItem({
        id: details.id,
        itemType: details.itemType,
        expectedPrice: price,
        productId: details.productId,
        collectibleItemId: details.collectibleItemId,
        collectibleProductId: details.collectibleProductId,
        sellerId: details.sellerId
      });
      if (res?.ok) {
        onNotify(res.message || `Предмет «${details.name}» получен`);
        if (res.robuxBalance !== undefined) {
          onRobuxChanged(res.robuxBalance);
        }
        setDetails((prev) => ({ ...prev, isOwned: true }));
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось приобрести предмет.');
    } finally {
      setPurchasing(false);
    }
  };

  const handleWearItem = async () => {
    if (wearingBusy) return;
    setWearingBusy(true);
    try {
      await window.orbit.toggleWearAsset({ assetId: details.id, wear: true });
      onAvatarChanged();
      onNotify(`Предмет «${details.name}» надет на персонажа`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось надеть предмет.');
    } finally {
      setWearingBusy(false);
    }
  };

  const isDefaultFree = isDefaultFallbackAssetClientCheck(details.name, details.id);
  const effPrice = isDefaultFree ? 0 : details.price;
  const isFree = isDefaultFree || Boolean(details.isFree && effPrice === 0);

  return (
    <div
      className="game-details-backdrop"
      style={{ zIndex: 260 }}
      onWheel={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="game-details-modal catalog-detail-modal" role="dialog" aria-modal="true">
        <button className="game-details-close" onClick={onClose} aria-label="Закрыть">
          <Icon name="x" />
        </button>

        <div className="catalog-modal-layout">
          <div className="catalog-modal-preview">
            <div className="catalog-preview-top-switch">
              {isSoldAnimOrEmote ? (
                <div className="catalog-preview-mode-label">
                  <Icon name="image" size={13} />
                  <span>Статическое 2D-превью</span>
                </div>
              ) : (
                <div className="pill-tabs compact">
                  <button
                    type="button"
                    className={viewMode === '3d' ? 'active' : ''}
                    onClick={() => setViewMode('3d')}
                  >
                    <Icon name="cube" size={12} />
                    <span>3D Примерка</span>
                  </button>
                  <button
                    type="button"
                    className={viewMode === '2d' ? 'active' : ''}
                    onClick={() => setViewMode('2d')}
                  >
                    2D
                  </button>
                </div>
              )}
            </div>

            <div className="catalog-3d-viewport">
              {isSoldAnimOrEmote || viewMode === '2d' ? (
                <SmartImage
                  src={details.imageUrl}
                  entityType={details.itemType === 'Bundle' ? 'bundle' : 'asset'}
                  entityId={details.id}
                  fallbackText={details.name}
                  className="catalog-modal-img"
                />
              ) : (
                <CatalogWebGL3DViewer
                  targetId={details.id}
                  targetType={details.itemType || 'Asset'}
                  userIdForCharacter={userId}
                  tryOnMyCharacter={Boolean(userId) && details.itemType === 'Asset'}
                  fallbackUrl={details.imageUrl}
                />
              )}
            </div>
          </div>

          <div className="catalog-modal-info">
            <div className="catalog-modal-badges">
              <span className="status-tag">
                {details.isEmote
                  ? 'Эмоция (Emote)'
                  : details.isAnimation
                  ? 'Анимация / Пак'
                  : details.itemType === 'Bundle'
                  ? 'Бандл / Пак'
                  : details.typeName || 'Предмет Roblox'}
              </span>
              {details.isLimited && <span className="status-tag friend">Limited Collectible</span>}
              {details.isOwned && <span className="status-tag friend">Есть в вашем инвентаре</span>}
              {typeof details.favoriteCount === 'number' && details.favoriteCount > 0 && (
                <span className="status-tag">
                  {details.favoriteCount.toLocaleString(getClientLocale())} в избранном Roblox
                </span>
              )}
            </div>

            <h2>{details.name}</h2>

            <span className="name-with-badge" style={{ color: 'var(--muted)', fontSize: 11 }}>
              <span>Автор: {details.creatorName || 'Roblox'}</span>
              {details.creatorHasVerifiedBadge && <VerifiedBadge size={14} />}
              <span>
                · {details.itemType === 'Bundle' ? 'Bundle ID' : 'Asset ID'}: {details.id}
              </span>
            </span>

            <div className="catalog-modal-price-box">
              <div>
                <span>Стоимость предмета:</span>
                {loading && effPrice === null && !isFree ? (
                  <strong>Проверяем цену…</strong>
                ) : isFree ? (
                  <strong className="vip-free-badge">Бесплатно (0 Robux)</strong>
                ) : typeof effPrice === 'number' && effPrice > 0 ? (
                  <strong className="price-with-robux">
                    <RobuxIcon size={16} /> {effPrice.toLocaleString(getClientLocale())}
                  </strong>
                ) : (
                  <strong>Не в продаже (Offsale)</strong>
                )}
              </div>

              {robuxBalance != null && (
                <div>
                  <span>Ваш баланс:</span>
                  <strong className="price-with-robux">
                    <RobuxIcon size={13} /> {robuxBalance.toLocaleString(getClientLocale())}
                  </strong>
                </div>
              )}
            </div>

            <div className="catalog-modal-desc-box">
              <strong>Описание предмета</strong>
              <p className="catalog-modal-desc">
                {loading && !details.description
                  ? 'Загружаем подробности предмета из каталога Roblox…'
                  : details.description || 'Описание для этого предмета не указано автором.'}
              </p>
            </div>

            {details.bundledItems && details.bundledItems.length > 0 && (
              <div className="catalog-bundled-list">
                <strong>Содержимое пака ({details.bundledItems.length}):</strong>
                <div className="private-allowed-chips">
                  {details.bundledItems.slice(0, 14).map((bi) => (
                    <span key={bi.id} className="active-filter-chip">
                      {bi.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="catalog-modal-actions">
              {details.isOwned && details.itemType === 'Asset' ? (
                <button
                  type="button"
                  className="game-details-play"
                  disabled={wearingBusy}
                  onClick={() => void handleWearItem()}
                >
                  <Icon name="shirt" size={14} />
                  <span>{wearingBusy ? 'Надеваем…' : 'Надеть на скин'}</span>
                </button>
              ) : details.isForSale && (isFree || (typeof effPrice === 'number' && effPrice >= 0)) ? (
                <button
                  type="button"
                  className="game-details-play"
                  disabled={purchasing}
                  onClick={() => void handlePurchase()}
                >
                  <Icon name="shopping-bag" size={14} />
                  <span>
                    {purchasing
                      ? 'Оформляем…'
                      : isFree
                      ? 'Получить бесплатно'
                      : `Купить за ${effPrice?.toLocaleString(getClientLocale())} R$`}
                  </span>
                </button>
              ) : null}

              <button
                type="button"
                className={`social-action-pill${details.isFavorited ? ' active-fav' : ''}`}
                disabled={favBusy}
                onClick={() => void handleToggleFavorite()}
                title="Сохранить предмет в Избранные товары Astra Roblox"
              >
                <Icon name={details.isFavorited ? 'star-filled' : 'star'} size={14} />
                <span>{details.isFavorited ? 'В избранном' : 'В избранное'}</span>
              </button>

              <button
                type="button"
                className="hero-secondary-btn"
                onClick={() =>
                  void window.orbit.openCatalogItem({ id: details.id, itemType: details.itemType })
                }
              >
                <Icon name="external" size={14} />
                <span>Открыть в браузере</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// Avatar Editor & Outfit Manager Page (Full 24-bit RGB Skin Colors + White #FFFFFF Support)
// ============================================================================
const SPECIAL_RGB_SKIN_PRESETS: { hex: string; label: string }[] = [
  { hex: '#FFFFFF', label: 'Чистый белый (#FFFFFF)' },
  { hex: '#000000', label: 'Чистый чёрный (#000000)' },
  { hex: '#FFF8F2', label: 'Фарфоровый' },
  { hex: '#FFE0C8', label: 'Светлый персик' },
  { hex: '#E8B490', label: 'Мягкий загар' },
  { hex: '#C6865A', label: 'Бронзовый загар' },
  { hex: '#8D5524', label: 'Тёмный шоколад' },
  { hex: '#F5CD30', label: 'Классический жёлтый (Noob)' },
  { hex: '#00F0FF', label: 'Кибер-циан' },
  { hex: '#FF4D94', label: 'Розовый неон' },
  { hex: '#39FF14', label: 'Лаймовый неон' },
  { hex: '#A855F7', label: 'Лавандовый неон' }
];

function AvatarEditorPage({
  userId,
  onNotify,
  avatarRefreshKey,
  onTriggerAvatarRefresh,
  onOpenCatalog,
  onInspectItem
}: {
  userId: string;
  onNotify: (msg: string) => void;
  avatarRefreshKey: number;
  onTriggerAvatarRefresh: () => void;
  onOpenCatalog: () => void;
  onInspectItem: (item: OrbitCatalogItem) => void;
}) {
  const [editorData, setEditorData] = useState<OrbitAvatarEditorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState(false);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [activeTab, setActiveTab] = useState<'outfits' | 'wardrobe' | 'colors' | 'scales'>('outfits');

  const [newOutfitName, setNewOutfitName] = useState('');
  const [editingOutfit, setEditingOutfit] = useState<OrbitOutfit | null>(null);
  const [editOutfitName, setEditOutfitName] = useState('');
  const [outfitFilter, setOutfitFilter] = useState('');

  const [wardrobeCategory, setWardrobeCategory] = useState('recent');
  const [inventoryItems, setInventoryItems] = useState<OrbitInventoryItem[]>([]);
  const [inventoryCursor, setInventoryCursor] = useState<string | null>(null);
  const [inventoryLoading, setInventoryLoading] = useState(false);
  const [inventoryLoadingMore, setInventoryLoadingMore] = useState(false);
  const [inventorySearch, setInventorySearch] = useState('');

  const [selectedBodyPart, setSelectedBodyPart] = useState<
    'all' | 'headColorId' | 'torsoColorId' | 'leftArmColorId' | 'rightArmColorId' | 'leftLegColorId' | 'rightLegColorId'
  >('all');
  const [customRgb, setCustomRgb] = useState<{ r: number; g: number; b: number }>({
    r: 255,
    g: 255,
    b: 255
  });
  const [hexInputText, setHexInputText] = useState<string>('#FFFFFF');

  const [draftScales, setDraftScales] = useState<OrbitAvatarScales>({
    height: 1,
    width: 1,
    head: 1,
    proportion: 0,
    bodyType: 0
  });

  const loadEditor = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const data = await window.orbit.getAvatarEditorData();
        setEditorData(data);
        if (data?.scales) {
          setDraftScales(data.scales);
        }
        if (data?.bodyColors?.headHex && !quiet) {
          const [r, g, b] = hexToRgbTuple(data.bodyColors.headHex);
          setCustomRgb({ r, g, b });
          setHexInputText(rgbToHex(r, g, b));
        }
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Не удалось загрузить редактор скина.');
      } finally {
        setLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadEditor(false);
  }, [loadEditor]);

  const loadInventory = useCallback(async (cat: string, cursorVal = '', append = false) => {
    if (append) setInventoryLoadingMore(true);
    else setInventoryLoading(true);
    try {
      const res = await window.orbit.getAvatarInventory({ category: cat, cursor: cursorVal });
      const items = Array.isArray(res?.items) ? res.items : [];
      setInventoryItems((prev) => (append ? [...prev, ...items] : items));
      setInventoryCursor(res?.nextPageCursor || null);
    } catch {
      if (!append) setInventoryItems([]);
    } finally {
      setInventoryLoading(false);
      setInventoryLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'wardrobe') {
      void loadInventory(wardrobeCategory, '', false);
    }
  }, [activeTab, wardrobeCategory, loadInventory]);

  const getPartHex = useCallback(
    (
      part:
        | 'all'
        | 'headColorId'
        | 'torsoColorId'
        | 'leftArmColorId'
        | 'rightArmColorId'
        | 'leftLegColorId'
        | 'rightLegColorId'
    ): string => {
      const bc = editorData?.bodyColors;
      if (!bc) return '#FFFFFF';
      if (part === 'torsoColorId') return bc.torsoHex || '#0D69AC';
      if (part === 'leftArmColorId') return bc.leftArmHex || '#F5CD30';
      if (part === 'rightArmColorId') return bc.rightArmHex || '#F5CD30';
      if (part === 'leftLegColorId') return bc.leftLegHex || '#A4BD47';
      if (part === 'rightLegColorId') return bc.rightLegHex || '#A4BD47';
      return bc.headHex || '#F5CD30';
    },
    [editorData?.bodyColors]
  );

  const handleSelectBodyPart = (
    part:
      | 'all'
      | 'headColorId'
      | 'torsoColorId'
      | 'leftArmColorId'
      | 'rightArmColorId'
      | 'leftLegColorId'
      | 'rightLegColorId'
  ) => {
    setSelectedBodyPart(part);
    const hex = getPartHex(part);
    const [r, g, b] = hexToRgbTuple(hex);
    setCustomRgb({ r, g, b });
    setHexInputText(rgbToHex(r, g, b));
  };

  const wearingIdsSet = useMemo(
    () => new Set((editorData?.wearingAssets || []).map((a) => String(a.id))),
    [editorData?.wearingAssets]
  );

  const handleToggleAsset = async (assetId: string, wear: boolean, itemHint?: OrbitInventoryItem) => {
    if (busyAction) return;
    setBusyAction(true);

    if (editorData) {
      if (!wear) {
        setEditorData({
          ...editorData,
          wearingAssets: editorData.wearingAssets.filter((a) => String(a.id) !== String(assetId))
        });
      } else if (itemHint && !wearingIdsSet.has(String(assetId))) {
        setEditorData({
          ...editorData,
          wearingAssets: [
            {
              id: String(itemHint.id),
              name: itemHint.name,
              typeName: itemHint.typeName || 'Accessory',
              imageUrl: itemHint.imageUrl || '',
              price: null
            },
            ...editorData.wearingAssets
          ]
        });
      }
    }

    try {
      const updated = await window.orbit.toggleWearAsset({ assetId, wear });
      setEditorData(updated);
      onTriggerAvatarRefresh();
      onNotify(wear ? 'Предмет надет на персонажа' : 'Предмет снят с персонажа');
    } catch (err) {
      void loadEditor(true);
      onNotify(err instanceof Error ? err.message : 'Не удалось изменить предмет скина.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCreateOutfit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = newOutfitName.trim();
    if (!clean || busyAction) return;
    setBusyAction(true);
    try {
      const res = await window.orbit.createOutfit({ name: clean });
      if (res?.outfits) {
        setEditorData((prev) => (prev ? { ...prev, outfits: res.outfits } : prev));
      }
      setNewOutfitName('');
      onNotify(`Наряд «${clean}» сохранён`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось сохранить наряд.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleWearOutfit = async (outfit: OrbitOutfit) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const updated = await window.orbit.wearOutfit({
        outfitId: outfit.id,
        isLocal: outfit.isLocal
      });
      setEditorData(updated);
      onTriggerAvatarRefresh();
      onNotify(`Наряд «${outfit.name}» надет`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось надеть наряд.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleUpdateOutfit = async (overwriteWithCurrent: boolean) => {
    if (!editingOutfit || busyAction) return;
    const clean = editOutfitName.trim() || editingOutfit.name;
    setBusyAction(true);
    try {
      const res = await window.orbit.updateOutfit({
        outfitId: editingOutfit.id,
        name: clean,
        overwriteWithCurrent,
        isLocal: editingOutfit.isLocal
      });
      if (res?.outfits) {
        setEditorData((prev) => (prev ? { ...prev, outfits: res.outfits } : prev));
      }
      setEditingOutfit(null);
      onNotify(
        overwriteWithCurrent
          ? `Наряд «${clean}» перезаписан текущим скином`
          : `Название наряда изменено на «${clean}»`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось обновить наряд.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteOutfit = async (outfit: OrbitOutfit) => {
    if (busyAction) return;
    if (!window.confirm(`Удалить сохранённый наряд «${outfit.name}»?`)) return;
    setBusyAction(true);
    try {
      const res = await window.orbit.deleteOutfit({
        outfitId: outfit.id,
        isLocal: outfit.isLocal
      });
      if (res?.outfits) {
        setEditorData((prev) => (prev ? { ...prev, outfits: res.outfits } : prev));
      }
      if (editingOutfit?.id === outfit.id) setEditingOutfit(null);
      onNotify(`Наряд «${outfit.name}» удалён.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось удалить наряд.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwitchRig = async (rig: 'R6' | 'R15') => {
    if (busyAction || editorData?.playerAvatarType === rig) return;
    setBusyAction(true);
    try {
      const updated = await window.orbit.setAvatarType(rig);
      setEditorData(updated);
      onTriggerAvatarRefresh();
      onNotify(`Тип персонажа переключён на ${rig}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось изменить тип тела.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplyRgbHexColor = async (hexToApply: string, brickColorIdHint?: number) => {
    const [r, g, b] = hexToRgbTuple(hexToApply);
    const cleanHex = rgbToHex(r, g, b);
    setCustomRgb({ r, g, b });
    setHexInputText(cleanHex);

    if (busyAction) return;
    setBusyAction(true);

    if (editorData) {
      const nextBc = { ...editorData.bodyColors };
      if (selectedBodyPart === 'all') {
        nextBc.headHex = cleanHex;
        nextBc.torsoHex = cleanHex;
        nextBc.leftArmHex = cleanHex;
        nextBc.rightArmHex = cleanHex;
        nextBc.leftLegHex = cleanHex;
        nextBc.rightLegHex = cleanHex;
      } else if (selectedBodyPart === 'headColorId') nextBc.headHex = cleanHex;
      else if (selectedBodyPart === 'torsoColorId') nextBc.torsoHex = cleanHex;
      else if (selectedBodyPart === 'leftArmColorId') nextBc.leftArmHex = cleanHex;
      else if (selectedBodyPart === 'rightArmColorId') nextBc.rightArmHex = cleanHex;
      else if (selectedBodyPart === 'leftLegColorId') nextBc.leftLegHex = cleanHex;
      else if (selectedBodyPart === 'rightLegColorId') nextBc.rightLegHex = cleanHex;
      setEditorData({ ...editorData, bodyColors: nextBc });
    }

    try {
      const payload: Parameters<typeof window.orbit.setBodyColors>[0] = {
        customHex: cleanHex,
        targetPart: selectedBodyPart,
        ...(brickColorIdHint
          ? selectedBodyPart === 'all'
            ? { allBrickColorId: brickColorIdHint }
            : { [selectedBodyPart]: brickColorIdHint }
          : {})
      };
      const updated = await window.orbit.setBodyColors(payload);
      setEditorData(updated);
      onTriggerAvatarRefresh();
      onNotify(`Цвет кожи (${cleanHex}) применён`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось применить цвет кожи.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveScales = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const updated = await window.orbit.setAvatarScales(draftScales);
      setEditorData(updated);
      onTriggerAvatarRefresh();
      onNotify('Пропорции персонажа R15 сохранены');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Не удалось сохранить пропорции.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRedraw = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const res = await window.orbit.redrawAvatar();
      setEditorData((prev) =>
        prev
          ? {
              ...prev,
              fullBodyUrl: res.fullBodyUrl || prev.fullBodyUrl,
              headshotUrl: res.headshotUrl || prev.headshotUrl
            }
          : prev
      );
      onTriggerAvatarRefresh();
      onNotify('Рендер персонажа обновлён');
    } catch {
      onNotify('Не удалось перерисовать аватар.');
    } finally {
      setBusyAction(false);
    }
  };

  const currentCustomHex = rgbToHex(customRgb.r, customRgb.g, customRgb.b);
  const activePartHex = getPartHex(selectedBodyPart).toUpperCase();

  return (
    <section className="avatar-editor-page page-view-animated">
      <div className="avatar-editor-layout">
        <aside className="avatar-editor-left">
          <div className="user-profile-skin-panel avatar-editor-stage-card">
            <div className="skin-mode-bar">
              <div className="pill-tabs compact">
                <button
                  type="button"
                  className={editorData?.playerAvatarType === 'R15' ? 'active' : ''}
                  disabled={busyAction}
                  onClick={() => void handleSwitchRig('R15')}
                >
                  R15
                </button>
                <button
                  type="button"
                  className={editorData?.playerAvatarType === 'R6' ? 'active' : ''}
                  disabled={busyAction}
                  onClick={() => void handleSwitchRig('R6')}
                >
                  R6
                </button>
              </div>

              <div className="pill-tabs compact">
                <button
                  type="button"
                  className={viewMode === '3d' ? 'active' : ''}
                  onClick={() => setViewMode('3d')}
                  title="3D-модель вашего текущего скина"
                >
                  <Icon name="cube" size={12} /> 3D
                </button>
                <button
                  type="button"
                  className={viewMode === '2d' ? 'active' : ''}
                  onClick={() => setViewMode('2d')}
                >
                  2D
                </button>
              </div>
            </div>

            <div className="skin-viewport">
              {viewMode === '2d' ? (
                <SmartImage
                  src={editorData?.fullBodyUrl || ''}
                  entityType="avatar-body"
                  entityId={userId}
                  fallbackText="A"
                  className="profile-skin-2d-img"
                />
              ) : (
                <Avatar3DViewer
                  userId={userId}
                  fallbackUrl={editorData?.fullBodyUrl || ''}
                  refreshKey={avatarRefreshKey}
                  bodyColors={editorData?.bodyColors}
                />
              )}
            </div>
          </div>

          <div className="skin-cost-under-frame">
            <span className="skin-cost-label">Оценка текущего скина</span>
            <strong className="skin-cost-amount">
              <RobuxIcon size={15} />
              <span>{(editorData?.totalSkinCost || 0).toLocaleString(getClientLocale())}</span>
            </strong>
          </div>

          <div className="avatar-left-actions">
            <button
              type="button"
              className="hero-secondary-btn"
              disabled={busyAction}
              onClick={() => void handleRedraw()}
            >
              <Icon name="refresh" size={14} />
              <span>Перерисовать 3D/2D скин</span>
            </button>
            <button type="button" className="hero-secondary-btn" onClick={onOpenCatalog}>
              <Icon name="shopping-bag" size={14} />
              <span>Открыть Магазин предметов</span>
            </button>
          </div>
        </aside>

        <div className="avatar-editor-right">
          <div className="friends-page-toolbar">
            <div className="pill-tabs">
              <button
                type="button"
                className={activeTab === 'outfits' ? 'active' : ''}
                onClick={() => setActiveTab('outfits')}
              >
                <Icon name="star" size={13} />
                <span>Наряды и Костюмы ({editorData?.outfits?.length || 0})</span>
              </button>
              <button
                type="button"
                className={activeTab === 'wardrobe' ? 'active' : ''}
                onClick={() => setActiveTab('wardrobe')}
              >
                <Icon name="shirt" size={13} />
                <span>Гардероб и Надетые ({editorData?.wearingAssets?.length || 0})</span>
              </button>
              <button
                type="button"
                className={activeTab === 'colors' ? 'active' : ''}
                onClick={() => setActiveTab('colors')}
              >
                <Icon name="palette" size={13} />
                <span>Цвет кожи (Любой RGB)</span>
              </button>
              <button
                type="button"
                className={activeTab === 'scales' ? 'active' : ''}
                onClick={() => setActiveTab('scales')}
              >
                <Icon name="sliders" size={13} />
                <span>Пропорции тела</span>
              </button>
            </div>

            <button
              type="button"
              className="hero-secondary-btn"
              disabled={loading || busyAction}
              onClick={() => void loadEditor(false)}
            >
              <Icon name="refresh" size={13} />
              <span>Обновить</span>
            </button>
          </div>

          {loading && !editorData ? (
            <FriendSkeletons />
          ) : (
            <div key={activeTab} className="tab-view-animated">
              {activeTab === 'outfits' && (
                <div className="avatar-outfits-section">
                  <form className="outfit-create-bar" onSubmit={(e) => void handleCreateOutfit(e)}>
                    <div className="outfit-create-copy">
                      <strong>Сохранить текущий скин как новый наряд</strong>
                      <span>
                        Сохраняет все надетые аксессуары, одежду, паки анимаций, RGB цвет кожи и пропорции
                      </span>
                    </div>
                    <div className="outfit-create-controls">
                      <input
                        type="text"
                        className="private-server-input"
                        value={newOutfitName}
                        onChange={(e) => setNewOutfitName(e.target.value)}
                        placeholder="Название наряда"
                        maxLength={40}
                      />
                      <button
                        type="submit"
                        className="game-details-play outfit-save-submit-btn"
                        disabled={busyAction || !newOutfitName.trim()}
                      >
                        <Icon name="plus" size={14} />
                        <span>Сохранить наряд</span>
                      </button>
                    </div>
                  </form>

                  {editingOutfit && (
                    <div className="private-server-panel edit-mode">
                      <div className="private-panel-head">
                        <div className="private-panel-head-title">
                          <span className="private-panel-eyebrow">Редактирование наряда</span>
                          <strong>Изменение наряда «{editingOutfit.name}»</strong>
                        </div>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => setEditingOutfit(null)}
                        >
                          <Icon name="x" size={14} />
                        </button>
                      </div>
                      <div className="private-panel-row">
                        <input
                          type="text"
                          className="private-server-input"
                          value={editOutfitName}
                          onChange={(e) => setEditOutfitName(e.target.value)}
                          placeholder="Новое название"
                          maxLength={40}
                        />
                        <button
                          type="button"
                          className="game-details-play"
                          disabled={busyAction || !editOutfitName.trim()}
                          onClick={() => void handleUpdateOutfit(false)}
                        >
                          <Icon name="check" size={13} />
                          <span>Переименовать</span>
                        </button>
                        <button
                          type="button"
                          className="hero-secondary-btn"
                          disabled={busyAction}
                          onClick={() => void handleUpdateOutfit(true)}
                          title="Заменить вещи в этом наряде на ваш текущий надетый скин"
                        >
                          <Icon name="refresh" size={13} />
                          <span>Перезаписать текущим скином</span>
                        </button>
                        <button
                          type="button"
                          className="hero-secondary-btn danger"
                          disabled={busyAction}
                          onClick={() => void handleDeleteOutfit(editingOutfit)}
                        >
                          <Icon name="trash" size={13} />
                          <span>Удалить</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="Wearing-filter-bar">
                    <div className="games-page-search friends-search-box">
                      <Icon name="search" size={15} />
                      <input
                        value={outfitFilter}
                        onChange={(e) => setOutfitFilter(e.target.value)}
                        placeholder="Поиск нарядов"
                      />
                    </div>
                  </div>

                  {(editorData?.outfits?.length || 0) > 0 ? (
                    <div className="outfits-grid">
                      {(editorData?.outfits || [])
                        .filter((o) =>
                          !outfitFilter.trim()
                            ? true
                            : o.name.toLowerCase().includes(outfitFilter.trim().toLowerCase())
                        )
                        .map((outfit) => (
                          <article key={outfit.id} className="outfit-card">
                            <div className="outfit-thumb-wrap">
                              <SmartImage
                                src={outfit.imageUrl}
                                entityType={outfit.isLocal ? 'avatar-body' : 'outfit'}
                                entityId={outfit.isLocal ? userId : outfit.id}
                                fallbackText={outfit.name}
                                className="outfit-thumb-img"
                              />
                              <span className="outfit-source-badge">
                                {outfit.isLocal ? 'Astra Пресет' : 'Roblox'}
                              </span>
                            </div>
                            <div className="outfit-card-body">
                              <strong title={outfit.name}>{outfit.name}</strong>
                              <div className="outfit-card-actions">
                                <button
                                  type="button"
                                  className="join-button outfit-wear-btn"
                                  disabled={busyAction}
                                  onClick={() => void handleWearOutfit(outfit)}
                                >
                                  <Icon name="check" size={12} />
                                  <span>Надеть</span>
                                </button>
                                <button
                                  type="button"
                                  className="icon-button"
                                  title="Изменить или пересохранить наряд"
                                  onClick={() => {
                                    setEditingOutfit(outfit);
                                    setEditOutfitName(outfit.name);
                                  }}
                                >
                                  <Icon name="edit" size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-button danger-hover"
                                  title="Удалить наряд"
                                  onClick={() => void handleDeleteOutfit(outfit)}
                                >
                                  <Icon name="trash" size={13} />
                                </button>
                              </div>
                            </div>
                          </article>
                        ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon="star"
                      title="У вас пока нет сохранённых нарядов"
                      text="Введите название в поле выше и нажмите «Сохранить наряд», чтобы сохранить текущий скин в коллекцию."
                    />
                  )}
                </div>
              )}

              {activeTab === 'wardrobe' && (
                <div className="avatar-wardrobe-section">
                  <div className="settings-card">
                    <div className="wearing-header-row">
                      <h3>Сейчас надето на персонаже ({editorData?.wearingAssets?.length || 0})</h3>
                      <span className="section-meta">
                        Нажми на предмет для 3D-превью или «Снять»
                      </span>
                    </div>
                    {(editorData?.wearingAssets?.length || 0) > 0 ? (
                      <div className="wardrobe-items-grid compact">
                        {(editorData?.wearingAssets || []).map((item) => {
                          const isDefFree = isDefaultFallbackAssetClientCheck(item.name, item.id);
                          const effPrice = isDefFree ? 0 : item.price;
                          return (
                            <div
                              key={item.id}
                              className="wardrobe-item-card is-wearing clickable"
                              onClick={() =>
                                onInspectItem({
                                  id: String(item.bundleId || item.id),
                                  itemType: item.bundleId ? 'Bundle' : 'Asset',
                                  name: item.bundleName || item.name,
                                  description: '',
                                  price: typeof effPrice === 'number' ? effPrice : null,
                                  lowestPrice: typeof effPrice === 'number' ? effPrice : null,
                                  isFree: effPrice === 0,
                                  isForSale: typeof effPrice === 'number' && effPrice >= 0,
                                  isLimited: false,
                                  isLimitedUnique: false,
                                  creatorName: 'Roblox Catalog',
                                  creatorHasVerifiedBadge: false,
                                  imageUrl: item.imageUrl || '',
                                  assetType: item.assetTypeId,
                                  typeName: item.typeName,
                                  isOwned: true
                                })
                              }
                            >
                              <SmartImage
                                src={item.imageUrl}
                                entityType="asset"
                                entityId={item.id}
                                fallbackText={item.name}
                                className="wardrobe-item-img"
                              />
                              <div className="wardrobe-item-info">
                                <strong title={item.name}>{item.name}</strong>
                                <span>
                                  {item.bundleName
                                    ? `Пак: ${item.bundleName}`
                                    : item.typeName || 'Предмет'}
                                </span>
                                <small className="price-with-robux">
                                  {item.isBundleDuplicate ? (
                                    'Входит в пак'
                                  ) : typeof effPrice === 'number' && effPrice > 0 ? (
                                    <>
                                      <RobuxIcon size={11} /> {effPrice.toLocaleString(getClientLocale())}
                                    </>
                                  ) : effPrice === 0 ? (
                                    'Бесплатно'
                                  ) : (
                                    'Надето'
                                  )}
                                </small>
                              </div>
                              <button
                                type="button"
                                className="hero-secondary-btn danger compact-btn"
                                disabled={busyAction}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleToggleAsset(item.id, false);
                                }}
                              >
                                <Icon name="x" size={12} />
                                <span>Снять</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="muted-note">На персонаже сейчас нет надетых аксессуаров.</p>
                    )}
                  </div>

                  <div className="settings-card">
                    <div className="catalog-filter-top">
                      <div className="pill-tabs">
                        {WARDROBE_CATEGORIES.map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            className={wardrobeCategory === cat.id ? 'active' : ''}
                            onClick={() => setWardrobeCategory(cat.id)}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                      <div className="games-page-search friends-search-box">
                        <Icon name="search" size={14} />
                        <input
                          value={inventorySearch}
                          onChange={(e) => setInventorySearch(e.target.value)}
                          placeholder="Фильтр предметов"
                        />
                      </div>
                    </div>

                    {inventoryLoading ? (
                      <FriendSkeletons />
                    ) : inventoryItems.length > 0 ? (
                      <>
                        <div className="outfits-grid">
                          {inventoryItems
                            .filter((it) =>
                              !inventorySearch.trim()
                                ? true
                                : it.name.toLowerCase().includes(inventorySearch.trim().toLowerCase())
                            )
                            .map((item) => {
                              const worn = wearingIdsSet.has(String(item.id));
                              return (
                                <article
                                  key={item.id}
                                  className={`outfit-card${worn ? ' active-worn-card' : ''}`}
                                >
                                  <div
                                    className="outfit-thumb-wrap clickable"
                                    title="Открыть 3D-превью и подробности предмета"
                                    onClick={() =>
                                      onInspectItem({
                                        id: String(item.id),
                                        itemType: 'Asset',
                                        name: item.name,
                                        description: '',
                                        price: null,
                                        lowestPrice: null,
                                        isFree: false,
                                        isForSale: false,
                                        isLimited: false,
                                        isLimitedUnique: false,
                                        creatorName: 'Roblox',
                                        creatorHasVerifiedBadge: false,
                                        imageUrl: item.imageUrl || '',
                                        assetType: item.assetTypeId,
                                        typeName: item.typeName,
                                        isOwned: true
                                      })
                                    }
                                  >
                                    <SmartImage
                                      src={item.imageUrl}
                                      entityType="asset"
                                      entityId={item.id}
                                      fallbackText={item.name}
                                      className="outfit-thumb-img"
                                    />
                                    {worn && <span className="outfit-source-badge worn">Надето</span>}
                                  </div>
                                  <div className="outfit-card-body">
                                    <strong title={item.name}>{item.name}</strong>
                                    <div className="outfit-card-actions">
                                      <button
                                        type="button"
                                        className={`join-button outfit-wear-btn${worn ? ' is-unequip' : ''}`}
                                        disabled={busyAction}
                                        onClick={() => void handleToggleAsset(item.id, !worn, item)}
                                      >
                                        <Icon name={worn ? 'x' : 'check'} size={12} />
                                        <span>{worn ? 'Снять' : 'Надеть'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        className="icon-button"
                                        title="3D-превью и подробности предмета"
                                        onClick={() =>
                                          onInspectItem({
                                            id: String(item.id),
                                            itemType: 'Asset',
                                            name: item.name,
                                            description: '',
                                            price: null,
                                            lowestPrice: null,
                                            isFree: false,
                                            isForSale: false,
                                            isLimited: false,
                                            isLimitedUnique: false,
                                            creatorName: 'Roblox',
                                            creatorHasVerifiedBadge: false,
                                            imageUrl: item.imageUrl || '',
                                            assetType: item.assetTypeId,
                                            typeName: item.typeName,
                                            isOwned: true
                                          })
                                        }
                                      >
                                        <Icon name="cube" size={13} />
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              );
                            })}
                        </div>
                        {inventoryCursor && (
                          <div className="infinite-scroll-sentinel">
                            <button
                              type="button"
                              className="load-more-servers"
                              disabled={inventoryLoadingMore}
                              onClick={() => void loadInventory(wardrobeCategory, inventoryCursor, true)}
                            >
                              {inventoryLoadingMore ? 'Загружаем…' : 'Показать ещё предметы из гардероба'}
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <EmptyState
                        icon="shirt"
                        title="В этой категории пока нет предметов"
                        text="Выбери другую категорию гардероба или перейди в «Магазин», чтобы получить новые предметы."
                      />
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'colors' && (
                <div className="settings-card">
                  <div className="settings-card-header">
                    <div className="section-icon">
                      <Icon name="palette" size={16} />
                    </div>
                    <div>
                      <h3>Цвет кожи персонажа (Полный 24-бит RGB + Чистый белый #FFFFFF)</h3>
                      <span>
                        Прямая синхронизация через Roblox Avatar v2 Color3 — поддерживает абсолютно любой RGB-цвет, включая чистый белый (#FFFFFF) и почастную покраску конечностей
                      </span>
                    </div>
                  </div>

                  <div className="pill-tabs body-part-color-tabs">
                    {(
                      [
                        { id: 'all', label: 'Всё тело сразу', hex: editorData?.bodyColors?.headHex || '#FFFFFF' },
                        { id: 'headColorId', label: 'Голова', hex: editorData?.bodyColors?.headHex || '#F5CD30' },
                        { id: 'torsoColorId', label: 'Торс', hex: editorData?.bodyColors?.torsoHex || '#0D69AC' },
                        { id: 'leftArmColorId', label: 'Левая рука', hex: editorData?.bodyColors?.leftArmHex || '#F5CD30' },
                        { id: 'rightArmColorId', label: 'Правая рука', hex: editorData?.bodyColors?.rightArmHex || '#F5CD30' },
                        { id: 'leftLegColorId', label: 'Левая нога', hex: editorData?.bodyColors?.leftLegHex || '#A4BD47' },
                        { id: 'rightLegColorId', label: 'Правая нога', hex: editorData?.bodyColors?.rightLegHex || '#A4BD47' }
                      ] as const
                    ).map((part) => (
                      <button
                        key={part.id}
                        type="button"
                        className={selectedBodyPart === part.id ? 'active' : ''}
                        onClick={() => handleSelectBodyPart(part.id)}
                      >
                        <span
                          className="limb-color-dot"
                          style={{ backgroundColor: part.hex }}
                        />
                        <span>{part.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="skin-presets-block">
                    <strong className="skin-section-subtitle">
                      1. Специальные RGB оттенки (Чистый белый #FFFFFF, Чёрный, Неон и Тона кожи)
                    </strong>
                    <div className="special-rgb-chips-row">
                      {SPECIAL_RGB_SKIN_PRESETS.map((sp) => {
                        const isMatch = activePartHex === sp.hex.toUpperCase();
                        return (
                          <button
                            key={sp.hex}
                            type="button"
                            className={`special-rgb-chip${isMatch ? ' active' : ''}`}
                            disabled={busyAction}
                            onClick={() => void handleApplyRgbHexColor(sp.hex)}
                          >
                            <span
                              className="special-rgb-swatch"
                              style={{ backgroundColor: sp.hex }}
                            />
                            <span>{sp.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="skin-rgb-palette-card">
                    <div className="skin-rgb-header">
                      <div>
                        <strong>2. Точная настройка любого RGB / HEX цвета кожи</strong>
                        <span>
                          Выбери любой оттенок (включая #FFFFFF белый) ползунками R/G/B, системной палитрой или введи HEX-код
                        </span>
                      </div>
                      <div className="skin-rgb-preview-chip">
                        <span
                          className="skin-rgb-swatch-circle"
                          style={{ backgroundColor: currentCustomHex }}
                        />
                        <div>
                          <input
                            type="text"
                            className="hex-text-input"
                            style={{ width: 92, fontWeight: 700 }}
                            value={hexInputText}
                            maxLength={7}
                            onChange={(e) => {
                              const v = e.target.value;
                              setHexInputText(v);
                              if (/^#?[0-9a-fA-F]{6}$/.test(v.trim())) {
                                const [r, g, b] = hexToRgbTuple(v.trim());
                                setCustomRgb({ r, g, b });
                              }
                            }}
                            placeholder="#FFFFFF"
                          />
                          <small>
                            RGB({customRgb.r}, {customRgb.g}, {customRgb.b})
                          </small>
                        </div>
                        <input
                          type="color"
                          className="color-picker-native"
                          value={currentCustomHex}
                          onChange={(e) => {
                            const [r, g, b] = hexToRgbTuple(e.target.value);
                            setCustomRgb({ r, g, b });
                            setHexInputText(rgbToHex(r, g, b));
                          }}
                          title="Открыть системную RGB палитру"
                        />
                      </div>
                    </div>

                    <div className="skin-rgb-sliders">
                      <div className="skin-rgb-slider-row">
                        <span className="rgb-channel-label r">R (Красный)</span>
                        <input
                          type="range"
                          min={0}
                          max={255}
                          value={customRgb.r}
                          onChange={(e) => {
                            const r = Number(e.target.value);
                            setCustomRgb((prev) => {
                              const next = { ...prev, r };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                        <input
                          type="number"
                          min={0}
                          max={255}
                          className="rgb-number-input"
                          value={customRgb.r}
                          onChange={(e) => {
                            const r = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                            setCustomRgb((prev) => {
                              const next = { ...prev, r };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                      </div>

                      <div className="skin-rgb-slider-row">
                        <span className="rgb-channel-label g">G (Зелёный)</span>
                        <input
                          type="range"
                          min={0}
                          max={255}
                          value={customRgb.g}
                          onChange={(e) => {
                            const g = Number(e.target.value);
                            setCustomRgb((prev) => {
                              const next = { ...prev, g };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                        <input
                          type="number"
                          min={0}
                          max={255}
                          className="rgb-number-input"
                          value={customRgb.g}
                          onChange={(e) => {
                            const g = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                            setCustomRgb((prev) => {
                              const next = { ...prev, g };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                      </div>

                      <div className="skin-rgb-slider-row">
                        <span className="rgb-channel-label b">B (Синий)</span>
                        <input
                          type="range"
                          min={0}
                          max={255}
                          value={customRgb.b}
                          onChange={(e) => {
                            const b = Number(e.target.value);
                            setCustomRgb((prev) => {
                              const next = { ...prev, b };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                        <input
                          type="number"
                          min={0}
                          max={255}
                          className="rgb-number-input"
                          value={customRgb.b}
                          onChange={(e) => {
                            const b = Math.max(0, Math.min(255, Number(e.target.value) || 0));
                            setCustomRgb((prev) => {
                              const next = { ...prev, b };
                              setHexInputText(rgbToHex(next.r, next.g, next.b));
                              return next;
                            });
                          }}
                        />
                      </div>
                    </div>

                    <div className="skin-rgb-footer">
                      <span className="muted-note">
                        Выбранный RGB цвет: <strong>{currentCustomHex}</strong> · Применяется напрямую через Roblox Avatar v2 Color3
                      </span>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="hero-secondary-btn"
                          disabled={busyAction}
                          onClick={() => void handleApplyRgbHexColor('#FFFFFF')}
                        >
                          <span>Чистый белый (#FFFFFF)</span>
                        </button>
                        <button
                          type="button"
                          className="game-details-play"
                          disabled={busyAction}
                          onClick={() => void handleApplyRgbHexColor(currentCustomHex)}
                        >
                          <Icon name="check" size={14} />
                          <span>
                            {busyAction
                              ? 'Сохраняем цвет…'
                              : `Применить RGB (${currentCustomHex})`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="skin-presets-block">
                    <strong className="skin-section-subtitle">3. Классическая палитра цветов Roblox</strong>
                    <div className="skin-color-swatches-grid">
                      {(editorData?.palette || []).map((swatch) => {
                        const isSel = activePartHex === swatch.hexColor.toUpperCase();
                        return (
                          <button
                            key={`${swatch.brickColorId}-${swatch.hexColor}`}
                            type="button"
                            className={`skin-color-swatch${isSel ? ' active' : ''}`}
                            style={{ backgroundColor: swatch.hexColor }}
                            title={`${swatch.name} (${swatch.hexColor})`}
                            disabled={busyAction}
                            onClick={() =>
                              void handleApplyRgbHexColor(swatch.hexColor, swatch.brickColorId)
                            }
                          >
                            {isSel && <Icon name="check" size={14} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'scales' && (
                <div className="settings-card">
                  <div className="settings-card-header">
                    <div className="section-icon">
                      <Icon name="sliders" size={16} />
                    </div>
                    <div>
                      <h3>Пропорции и габариты персонажа (R15)</h3>
                      <span>Настройка высоты, ширины, размера головы и телосложения в Roblox</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Высота персонажа ({Math.round(draftScales.height * 100)}%)</strong>
                      <span>Диапазон от 90% до 105%</span>
                    </div>
                    <div className="settings-slider-wrap">
                      <input
                        type="range"
                        min={0.9}
                        max={1.05}
                        step={0.01}
                        value={draftScales.height}
                        onChange={(e) =>
                          setDraftScales((s) => ({ ...s, height: Number(e.target.value) }))
                        }
                      />
                      <span className="slider-val-badge">{Math.round(draftScales.height * 100)}%</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Ширина плеч и торса ({Math.round(draftScales.width * 100)}%)</strong>
                      <span>Диапазон от 70% до 100%</span>
                    </div>
                    <div className="settings-slider-wrap">
                      <input
                        type="range"
                        min={0.7}
                        max={1.0}
                        step={0.01}
                        value={draftScales.width}
                        onChange={(e) =>
                          setDraftScales((s) => ({ ...s, width: Number(e.target.value) }))
                        }
                      />
                      <span className="slider-val-badge">{Math.round(draftScales.width * 100)}%</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Размер головы ({Math.round(draftScales.head * 100)}%)</strong>
                      <span>Диапазон от 95% до 100%</span>
                    </div>
                    <div className="settings-slider-wrap">
                      <input
                        type="range"
                        min={0.95}
                        max={1.0}
                        step={0.01}
                        value={draftScales.head}
                        onChange={(e) =>
                          setDraftScales((s) => ({ ...s, head: Number(e.target.value) }))
                        }
                      />
                      <span className="slider-val-badge">{Math.round(draftScales.head * 100)}%</span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Тип телосложения Rthro ({Math.round(draftScales.bodyType * 100)}%)</strong>
                      <span>0% — классический блочный стиль, 100% — высокий Rthro</span>
                    </div>
                    <div className="settings-slider-wrap">
                      <input
                        type="range"
                        min={0}
                        max={1.0}
                        step={0.05}
                        value={draftScales.bodyType}
                        onChange={(e) =>
                          setDraftScales((s) => ({ ...s, bodyType: Number(e.target.value) }))
                        }
                      />
                      <span className="slider-val-badge">
                        {Math.round(draftScales.bodyType * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="settings-row">
                    <div className="settings-row-copy">
                      <strong>Пропорции фигуры ({Math.round(draftScales.proportion * 100)}%)</strong>
                      <span>Соотношение пропорций тела от 0% до 100%</span>
                    </div>
                    <div className="settings-slider-wrap">
                      <input
                        type="range"
                        min={0}
                        max={1.0}
                        step={0.05}
                        value={draftScales.proportion}
                        onChange={(e) =>
                          setDraftScales((s) => ({ ...s, proportion: Number(e.target.value) }))
                        }
                      />
                      <span className="slider-val-badge">
                        {Math.round(draftScales.proportion * 100)}%
                      </span>
                    </div>
                  </div>

                  <div className="settings-button-bar">
                    <button
                      type="button"
                      className="game-details-play"
                      disabled={busyAction}
                      onClick={() => void handleSaveScales()}
                    >
                      <Icon name="check" size={14} />
                      <span>Применить пропорции к скину</span>
                    </button>
                    <button
                      type="button"
                      className="hero-secondary-btn"
                      onClick={() =>
                        setDraftScales({
                          height: 1.0,
                          width: 1.0,
                          head: 1.0,
                          proportion: 0,
                          bodyType: 0
                        })
                      }
                    >
                      <span>Классический 100% (Blocky)</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// Marketplace / Catalog Shop Page (Enhanced UI + 3D Mannequin/Avatar/Emote Preview)
// ============================================================================
const SHOP_CATEGORIES: { id: string; label: string }[] = [
  { id: 'featured', label: 'Рекомендации Roblox' },
  { id: 'accessories', label: 'Аксессуары' },
  { id: 'hats', label: 'Головные уборы' },
  { id: 'hair', label: 'Волосы и Причёски' },
  { id: 'face_accessories', label: 'Аксессуары лица' },
  { id: 'back_accessories', label: 'За спину / Крылья' },
  { id: 'clothing', label: '3D-одежда' },
  { id: 'classic_clothing', label: 'Классическая одежда' },
  { id: 'heads', label: 'Головы и Лица' },
  { id: 'animations', label: 'Паки анимаций' },
  { id: 'emotes', label: 'Эмоции и Танцы' },
  { id: 'bundles', label: 'Персонажи и Бандлы' },
  { id: 'collectibles', label: 'Лимитки (Limited)' },
  { id: 'free', label: 'Бесплатные' },
  { id: 'favorites', label: 'Избранные товары' }
];

function CatalogShopPage({
  onNotify,
  onOpenAvatarEditor,
  onInspectItem,
  favoritesVersion = 0
}: {
  onNotify: (msg: string) => void;
  onOpenAvatarEditor: () => void;
  onInspectItem: (item: OrbitCatalogItem) => void;
  favoritesVersion?: number;
}) {
  const [category, setCategory] = useState('featured');
  const [keywordInput, setKeywordInput] = useState('');
  const [activeKeyword, setActiveKeyword] = useState('');
  const [sortType, setSortType] = useState('0');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [hideOwned, setHideOwned] = useState(true);
  const [hideFreeInRecs, setHideFreeInRecs] = useState(true);
  const [items, setItems] = useState<OrbitCatalogItem[]>([]);
  const [favoritesCount, setFavoritesCount] = useState<number>(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const fetchRequestRef = useRef(0);

  useEffect(() => {
    return () => {
      fetchRequestRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!window.orbit?.getCatalogFavorites) return;
    window.orbit
      .getCatalogFavorites()
      .then((favs) => {
        if (Array.isArray(favs)) setFavoritesCount(favs.length);
      })
      .catch(() => {});
  }, [favoritesVersion, category]);

  const fetchCatalog = useCallback(
    async (reset = true, cursorVal = '', requestId?: number) => {
      const activeRequestId = requestId ?? ++fetchRequestRef.current;
      if (reset) setLoading(true);
      else setLoadingMore(true);
      try {
        const minP =
          minPriceInput.trim() !== '' && Number.isFinite(Number(minPriceInput))
            ? Number(minPriceInput)
            : category === 'featured' && hideFreeInRecs && !activeKeyword
            ? 1
            : null;
        const maxP =
          maxPriceInput.trim() !== '' && Number.isFinite(Number(maxPriceInput))
            ? Number(maxPriceInput)
            : null;
        const res = await window.orbit.searchCatalog({
          category,
          keyword: activeKeyword,
          sortType,
          minPrice: minP,
          maxPrice: maxP,
          hideOwned,
          cursor: cursorVal
        });
        if (activeRequestId !== fetchRequestRef.current) return;
        const list = Array.isArray(res?.items) ? res.items : [];
        setItems((prev) => (reset ? list : [...prev, ...list]));
        setNextCursor(res?.nextPageCursor || null);
      } catch (err) {
        if (activeRequestId === fetchRequestRef.current) {
          onNotify(err instanceof Error ? err.message : 'Не удалось загрузить каталог магазина.');
        }
      } finally {
        if (activeRequestId === fetchRequestRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [category, activeKeyword, sortType, minPriceInput, maxPriceInput, hideOwned, hideFreeInRecs, onNotify]
  );

  useEffect(() => {
    // Invalidate the previous category immediately, not after the debounce delay.
    const requestId = ++fetchRequestRef.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      void fetchCatalog(true, '', requestId);
    }, 100);
    return () => {
      window.clearTimeout(timer);
      if (fetchRequestRef.current === requestId) fetchRequestRef.current += 1;
    };
  }, [fetchCatalog, favoritesVersion]);

  const handleQuickToggleFav = async (item: OrbitCatalogItem, e: MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await window.orbit.toggleCatalogFavorite({ item });
      const favState = Boolean(res.isFavorited ?? res.favorited);
      const favList = res.favorites || res.items || [];
      setFavoritesCount(favList.length);
      if (category === 'favorites' && !favState) {
        setItems((prev) =>
          prev.filter((x) => !(String(x.id) === String(item.id) && x.itemType === item.itemType))
        );
      } else {
        setItems((prev) =>
          prev.map((x) =>
            String(x.id) === String(item.id) && x.itemType === item.itemType
              ? { ...x, isFavorited: favState }
              : x
          )
        );
      }
      onNotify(
        favState ? `«${item.name}» добавлен в избранные товары` : `«${item.name}» убран из избранного`
      );
    } catch {}
  };

  return (
    <section className="games-page catalog-shop-page page-view-animated">
      <div className="catalog-filter-panel">
        <div className="catalog-filter-top">
          <div className="pill-tabs">
            {SHOP_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={category === c.id ? 'active' : ''}
                onClick={() => setCategory(c.id)}
              >
                {c.id === 'favorites'
                  ? `Избранные (${favoritesCount})`
                  : c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="catalog-shop-subbar">
          <form
            className="user-search-form"
            onSubmit={(e) => {
              e.preventDefault();
              setActiveKeyword(keywordInput.trim());
            }}
          >
            <Icon name="search" size={15} />
            <input
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              placeholder="Поиск в каталоге"
            />
            {keywordInput && (
              <button
                type="button"
                className="search-clear"
                onClick={() => {
                  setKeywordInput('');
                  setActiveKeyword('');
                }}
              >
                <Icon name="x" size={13} />
              </button>
            )}
            <button type="submit">Найти в магазине</button>
          </form>

          <div className="catalog-controls-right">
            <select
              className="settings-select"
              value={sortType}
              onChange={(e) => setSortType(e.target.value)}
              title="Сортировка магазина"
            >
              <option value="0">По релевантности (Roblox)</option>
              <option value="2">Бестселлеры (Хиты продаж)</option>
              <option value="1">Самые избранные</option>
              <option value="3">Недавно обновлённые</option>
              <option value="4">Цена: по возрастанию</option>
              <option value="5">Цена: по убыванию</option>
            </select>

            <input
              type="number"
              min={0}
              className="settings-select price-cap-input"
              style={{ width: 112 }}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder="Мин. R$"
              title="Минимальная цена в Robux"
            />

            <input
              type="number"
              min={0}
              className="settings-select price-cap-input"
              style={{ width: 112 }}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder="Макс. R$"
              title="Максимальная цена в Robux"
            />

            <button
              type="button"
              className={`filter-toggle-btn${hideOwned ? ' active' : ''}`}
              onClick={() => setHideOwned((v) => !v)}
              title="Не отображать в магазине предметы, которые уже есть в вашем инвентаре"
            >
              <Icon name="check" size={12} />
              <span>Скрывать купленные</span>
            </button>

            {category === 'featured' && (
              <button
                type="button"
                className={`filter-toggle-btn${hideFreeInRecs ? ' active' : ''}`}
                onClick={() => setHideFreeInRecs((v) => !v)}
                title="Показывать в рекомендациях только платные предметы как в оригинальном магазине Roblox"
              >
                <span>Без бесплатных</span>
              </button>
            )}

            <button
              type="button"
              className="hero-secondary-btn"
              onClick={onOpenAvatarEditor}
            >
              <Icon name="shirt" size={13} />
              <span>К редактору скина</span>
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="catalog-loading-panel">
          <InlineLoadingIndicator label="Загружаем товары магазина…" />
          <FriendSkeletons />
        </div>
      ) : items.length > 0 ? (
        <>
          <div className="catalog-items-grid">
            {items.map((item) => {
              const hasRobuxPrice = typeof item.price === 'number' && item.price > 0;
              const isTrulyFree = Boolean(item.isFree && item.price === 0);
              const isAnim = Boolean(item.isAnimation || item.bundleType === 2);
              const isEmote = Boolean(item.isEmote || item.assetType === 61);
              return (
                <article
                  key={`${item.itemType}-${item.id}`}
                  className="catalog-item-card clickable"
                  onClick={() => onInspectItem(item)}
                >
                  <div className="catalog-item-thumb-wrap">
                    <SmartImage
                      src={item.imageUrl}
                      entityType={item.itemType === 'Bundle' ? 'bundle' : 'asset'}
                      entityId={item.id}
                      fallbackText={item.name}
                      className="catalog-item-thumb"
                    />
                    {isEmote ? (
                      <span className="catalog-badge emote">Эмоция</span>
                    ) : isAnim ? (
                      <span className="catalog-badge anim">Анимация</span>
                    ) : item.itemType === 'Bundle' ? (
                      <span className="catalog-badge bundle">Пак / Бандл</span>
                    ) : null}
                    {item.isLimited && <span className="catalog-badge limited">Limited</span>}
                    <button
                      type="button"
                      className={`catalog-card-fav-btn${item.isFavorited ? ' is-fav' : ''}`}
                      title={item.isFavorited ? 'Убрать из избранного' : 'Добавить в избранное'}
                      onClick={(e) => void handleQuickToggleFav(item, e)}
                    >
                      <Icon name={item.isFavorited ? 'star-filled' : 'star'} size={13} />
                    </button>
                    <span className="catalog-tryon-pill">
                      <Icon name={isEmote || isAnim ? 'image' : 'cube'} size={11} />
                      <span>{isEmote || isAnim ? '2D Превью' : '3D Модель'}</span>
                    </span>
                  </div>
                  <div className="catalog-item-body">
                    <strong title={item.name}>{item.name}</strong>
                    <span className="catalog-item-creator name-with-badge">
                      <span>От {item.creatorName}</span>
                      {item.creatorHasVerifiedBadge && <VerifiedBadge size={12} />}
                    </span>
                    <div className="catalog-item-price-row">
                      {hasRobuxPrice ? (
                        <span className="catalog-price-tag robux price-with-robux">
                          <RobuxIcon size={12} />
                          <strong>{item.price!.toLocaleString(getClientLocale())}</strong>
                        </span>
                      ) : isTrulyFree ? (
                        <span className="catalog-price-tag free">Бесплатно</span>
                      ) : (
                        <span className="catalog-price-tag offsale">Подробнее</span>
                      )}
                      <span className="catalog-card-type-hint">
                        {item.typeName || (item.itemType === 'Bundle' ? 'Бандл' : 'Предмет')}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {nextCursor && category !== 'favorites' && (
            <div className="infinite-scroll-sentinel">
              <button
                type="button"
                className="load-more-servers"
                disabled={loadingMore}
                onClick={() => void fetchCatalog(false, nextCursor)}
              >
                {loadingMore ? 'Загружаем ещё предметы…' : 'Показать ещё предметы магазина'}
              </button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon="shopping-bag"
          title={
            category === 'favorites'
              ? 'Список избранных товаров пуст'
              : 'Предметы по этим фильтрам не найдены'
          }
          text={
            category === 'favorites'
              ? 'Нажмите на значок избранного на любом предмете в магазине или профиле, чтобы сохранить его здесь'
              : 'Попробуй изменить ключевое слово, диапазон цен или выбрать другую категорию магазина.'
          }
        />
      )}
    </section>
  );
}

const FINANCE_TRANSACTION_TYPES: { id: string; label: string }[] = [
  { id: 'Sale', label: 'Продажи' },
  { id: 'Purchase', label: 'Покупки' },
  { id: 'AffiliateSale', label: 'Партнёрские продажи' },
  { id: 'AffiliatePayout', label: 'Партнёрские выплаты' },
  { id: 'DevEx', label: 'DevEx / обмен на валюту' },
  { id: 'GroupPayout', label: 'Выплаты групп' },
  { id: 'AdImpressionPayout', label: 'Выплаты за показы рекламы' },
  { id: 'CurrencyPurchase', label: 'Покупка Robux' },
  { id: 'TradeRobux', label: 'Обмены Robux' },
  { id: 'PremiumStipend', label: 'Начисления Premium' },
  { id: 'PendingRobux', label: 'Ожидающие Robux' },
  { id: 'EngagementPayout', label: 'Выплаты за вовлечённость' },
  { id: 'GroupEngagementPayout', label: 'Выплаты групп за вовлечённость' },
  { id: 'AdSpend', label: 'Расходы на рекламу' },
  { id: 'IndividualToGroup', label: 'Переводы в группу' },
  { id: 'CSAdjustment', label: 'Корректировки Roblox' },
  { id: 'AdsRevsharePayout', label: 'Доход от рекламы' },
  { id: 'GroupAdsRevsharePayout', label: 'Доход группы от рекламы' },
  { id: 'SubscriptionsRevsharePayout', label: 'Доход от подписок' },
  { id: 'GroupSubscriptionsRevsharePayout', label: 'Доход группы от подписок' },
  { id: 'SubscriptionsRevshareClawback', label: 'Возвраты по подпискам' },
  { id: 'GroupSubscriptionsRevshareClawback', label: 'Возвраты группы по подпискам' },
  { id: 'PublishingAdvanceRebates', label: 'Возмещение авансов за публикацию' },
  { id: 'LicensingPayment', label: 'Лицензионные выплаты' },
  { id: 'LicensingPaymentClawback', label: 'Возвраты лицензирования' },
  { id: 'CurrencyTransfer', label: 'Переводы Robux' },
  { id: 'RobloxSelectTransfer', label: 'Переводы Roblox Select' },
  { id: 'PrivateServerEngagementPayout', label: 'Доход от приватных серверов' },
  { id: 'CurrencySubscriptionStipend', label: 'Начисления подписки' },
  { id: 'SubscriptionReferralPayout', label: 'Реферальные выплаты подписок' },
  { id: 'CreatorRewardsPayout', label: 'Creator Rewards' },
  { id: 'Gifts', label: 'Подарки' }
];

// ============================================================================
// Account Statistics Page (Requirement #7 & #9 — Enhanced Analytics + RAP + Clickable Items)
// ============================================================================
function AccountStatsPage({
  user,
  onNotify,
  onSelectGame,
  onQuickPlayGame,
  onNavigate,
  onInspectItem
}: {
  user: OrbitUser;
  onNotify: (msg: string) => void;
  onSelectGame: (game: OrbitGame) => void;
  onQuickPlayGame: (game: OrbitGame) => void;
  onNavigate: (page: Page) => void;
  onInspectItem: (item: OrbitCatalogItem) => void;
}) {
  const [stats, setStats] = useState<OrbitAccountStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [timeFrame, setTimeFrame] = useState<'Day' | 'Week' | 'Month' | 'Year'>('Year');
  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'finances' | 'wardrobe'>('overview');
  const [financeFilter, setFinanceFilter] = useState<string>('all');
  const [financeTransactions, setFinanceTransactions] = useState<OrbitTransactionRecord[]>([]);
  const [financeUsedTypes, setFinanceUsedTypes] = useState<string[]>([]);
  const [financeCursorStack, setFinanceCursorStack] = useState<string[]>([]);
  const [financeNextCursor, setFinanceNextCursor] = useState<string | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeError, setFinanceError] = useState('');
  const financeCursor = financeCursorStack.length > 0 ? financeCursorStack[financeCursorStack.length - 1] : null;

  const loadStats = useCallback(
    async (tf: 'Day' | 'Week' | 'Month' | 'Year') => {
      setLoading(true);
      try {
        const data = await window.orbit.getAccountStats({ timeFrame: tf });
        const emptyFinances: OrbitTransactionSummary = {
          timeFrame: tf, incomingRobuxTotal: 0, outgoingRobuxTotal: 0, pendingRobuxTotal: 0,
          salesOfGoods: 0, groupPayouts: 0, currencyPurchases: 0, premiumStipends: 0,
          affiliatePayouts: 0, purchasesTotal: 0, affiliateSales: 0, tradeSystemEarnings: 0,
          tradeSystemCosts: 0, premiumPayouts: 0, groupPremiumPayouts: 0, adSpend: 0,
          developerExchange: 0, individualToGroup: 0, csAdjustments: 0, adsRevsharePayouts: 0,
          groupAdsRevsharePayouts: 0, subscriptionsRevshare: 0, groupSubscriptionsRevshare: 0,
          subscriptionsRevshareOutgoing: 0, groupSubscriptionsRevshareOutgoing: 0,
          publishingAdvanceRebates: 0, licensingPayments: 0, licensingClawbacks: 0,
          incomingRobuxTransfers: 0, outgoingRobuxTransfers: 0, robloxSelectIncoming: 0,
          robloxSelectOutgoing: 0, privateServerEngagementPayouts: 0, creatorRewardsPayouts: 0,
          subscriptionReferralPayouts: 0
        };
        setStats({
          ...data,
          finances: { ...emptyFinances, ...(data.finances || {}) },
          topPlayedGames: Array.isArray(data.topPlayedGames) ? data.topPlayedGames : [],
          genreDistribution: Array.isArray(data.genreDistribution) ? data.genreDistribution : [],
          recentTransactions: Array.isArray(data.recentTransactions) ? data.recentTransactions : [],
          collectibles: Array.isArray(data.collectibles) ? data.collectibles : [],
          wearingAssets: Array.isArray(data.wearingAssets) ? data.wearingAssets : [],
          createdGamesStats: {
            ...(data.createdGamesStats || {}),
            gamesCount: Number(data.createdGamesStats?.gamesCount || 0),
            totalVisits: Number(data.createdGamesStats?.totalVisits || 0),
            totalPlaying: Number(data.createdGamesStats?.totalPlaying || 0),
            games: Array.isArray(data.createdGamesStats?.games) ? data.createdGamesStats.games : []
          }
        });
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Не удалось загрузить статистику аккаунта.');
      } finally {
        setLoading(false);
      }
    },
    [onNotify]
  );

  useEffect(() => {
    void loadStats(timeFrame);
  }, [timeFrame, loadStats]);

  useEffect(() => {
    if (activeTab !== 'finances') return;
    let cancelled = false;
    setFinanceLoading(true);
    setFinanceError('');
    void window.orbit.getAccountTransactions({
      transactionType: financeFilter === 'all' ? undefined : financeFilter,
      cursor: financeCursor
    }).then((response) => {
      if (cancelled) return;
      setFinanceTransactions(Array.isArray(response.data) ? response.data : []);
      setFinanceNextCursor(response.nextPageCursor || null);
      setFinanceUsedTypes(Array.isArray(response.usedTransactionTypes) ? response.usedTransactionTypes : []);
    }).catch((err) => {
      if (cancelled) return;
      setFinanceTransactions([]);
      setFinanceNextCursor(null);
      setFinanceError(err instanceof Error ? err.message : 'Не удалось загрузить историю финансов Roblox.');
    }).finally(() => {
      if (!cancelled) setFinanceLoading(false);
    });
    return () => { cancelled = true; };
  }, [activeTab, financeFilter, financeCursor]);

  if (loading && !stats) {
    return (
      <section className="stats-page page-view-animated">
        <FriendSkeletons />
      </section>
    );
  }

  if (!stats) {
    return (
      <EmptyState
        icon="bar-chart"
        title="Статистика временно недоступна"
        text="Попробуй нажать кнопку обновления в верхнем правом углу."
      />
    );
  }

  const yearsOld = (stats.accountAgeDays / 365.25).toFixed(1);
  const netRobuxFlow = stats.finances.incomingRobuxTotal - stats.finances.outgoingRobuxTotal;
  const totalRap = stats.totalRapValue || 0;
  const netWorth =
    stats.estimatedNetWorth ||
    (stats.robuxBalance || 0) + (stats.totalSkinCost || 0) + totalRap;
  const wardrobeItems = Array.isArray(stats.wearingAssets) ? stats.wearingAssets : [];
  const wardrobeLimiteds = Array.isArray(stats.collectibles) ? stats.collectibles : [];
  const wardrobeValue = Number(stats.totalSkinCost || 0);

  const financeSummaryCards = [
    { label: 'Продажи', value: stats.finances.salesOfGoods },
    { label: 'Покупки', value: stats.finances.purchasesTotal },
    { label: 'Партнёрские продажи', value: stats.finances.affiliateSales },
    { label: 'Партнёрские выплаты', value: stats.finances.affiliatePayouts },
    { label: 'Выплаты групп', value: stats.finances.groupPayouts },
    { label: 'Покупка Robux', value: stats.finances.currencyPurchases },
    { label: 'Premium Stipend', value: stats.finances.premiumStipends },
    { label: 'Premium-выплаты', value: stats.finances.premiumPayouts },
    { label: 'Premium-выплаты групп', value: stats.finances.groupPremiumPayouts },
    { label: 'Обмены Robux: получено', value: stats.finances.tradeSystemEarnings },
    { label: 'Обмены Robux: потрачено', value: stats.finances.tradeSystemCosts },
    { label: 'Рекламные расходы', value: stats.finances.adSpend },
    { label: 'DevEx', value: stats.finances.developerExchange },
    { label: 'Переводы в группу', value: stats.finances.individualToGroup },
    { label: 'Корректировки Roblox', value: stats.finances.csAdjustments },
    { label: 'Доход от рекламы', value: stats.finances.adsRevsharePayouts },
    { label: 'Доход группы от рекламы', value: stats.finances.groupAdsRevsharePayouts },
    { label: 'Выплаты по подпискам', value: stats.finances.subscriptionsRevshare },
    { label: 'Выплаты группы по подпискам', value: stats.finances.groupSubscriptionsRevshare },
    { label: 'Списания подписок', value: stats.finances.subscriptionsRevshareOutgoing },
    { label: 'Списания подписок группы', value: stats.finances.groupSubscriptionsRevshareOutgoing },
    { label: 'Возмещение авансов', value: stats.finances.publishingAdvanceRebates },
    { label: 'Лицензионные выплаты', value: stats.finances.licensingPayments },
    { label: 'Возвраты лицензирования', value: stats.finances.licensingClawbacks },
    { label: 'Переводы Robux: входящие', value: stats.finances.incomingRobuxTransfers },
    { label: 'Переводы Robux: исходящие', value: stats.finances.outgoingRobuxTransfers },
    { label: 'Roblox Select: входящие', value: stats.finances.robloxSelectIncoming },
    { label: 'Roblox Select: исходящие', value: stats.finances.robloxSelectOutgoing },
    { label: 'Доход от приватных серверов', value: stats.finances.privateServerEngagementPayouts },
    { label: 'Creator Rewards', value: stats.finances.creatorRewardsPayouts },
    { label: 'Реферальные выплаты', value: stats.finances.subscriptionReferralPayouts }
  ];

  return (
    <section className="stats-page page-view-animated">
      {/* Hero Summary Header */}
      <div className="stats-hero-card">
        <div className="stats-hero-left">
          <SmartImage
            src={stats.avatarUrl || user.avatarUrl}
            entityType="avatar"
            entityId={stats.userId}
            fallbackText={stats.displayName}
            className="stats-hero-avatar"
          />
          <div>
            <span className="private-panel-eyebrow">Статистика аккаунта</span>
            <h2 className="name-with-badge">
              <span>{stats.displayName}</span>
              {stats.hasVerifiedBadge && <VerifiedBadge size={19} />}
            </h2>
            <span className="user-profile-handle">
              @{stats.username} · ID: {stats.userId} · Создан:{' '}
              {stats.createdDate ? new Date(stats.createdDate).toLocaleDateString(getClientLocale()) : '—'} (
              {stats.accountAgeDays.toLocaleString(getClientLocale())} дн. / {yearsOld} лет)
            </span>
          </div>
        </div>

        <div className="stats-hero-actions">
          <div className="pill-tabs compact">
            <button
              type="button"
              className={timeFrame === 'Day' ? 'active' : ''}
              onClick={() => setTimeFrame('Day')}
            >
              День
            </button>
            <button
              type="button"
              className={timeFrame === 'Week' ? 'active' : ''}
              onClick={() => setTimeFrame('Week')}
            >
              Неделя
            </button>
            <button
              type="button"
              className={timeFrame === 'Month' ? 'active' : ''}
              onClick={() => setTimeFrame('Month')}
            >
              Месяц
            </button>
            <button
              type="button"
              className={timeFrame === 'Year' ? 'active' : ''}
              onClick={() => setTimeFrame('Year')}
            >
              Год
            </button>
          </div>
          <button
            type="button"
            className="hero-secondary-btn"
            disabled={loading}
            onClick={() => void loadStats(timeFrame)}
          >
            <Icon name="refresh" size={13} />
            <span>{loading ? 'Считаем…' : 'Обновить'}</span>
          </button>
        </div>
      </div>

      {/* 8 KPI Metrics Grid */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <span>Общая ценность аккаунта (Net Worth)</span>
          <strong className="price-with-robux">
            <RobuxIcon size={18} />
            <span>{netWorth.toLocaleString(getClientLocale())}</span>
          </strong>
          <small>Баланс + Скин + RAP Лимиток{!stats.collectiblesComplete ? ' (RAP частичный)' : ''}</small>
        </div>

        <div className="stats-kpi-card">
          <span>Текущий баланс Robux</span>
          <strong className="price-with-robux">
            <RobuxIcon size={18} />
            <span>
              {stats.robuxBalance != null ? stats.robuxBalance.toLocaleString(getClientLocale()) : '—'}
            </span>
          </strong>
          <small>В ожидании (Pending): {stats.finances.pendingRobuxTotal.toLocaleString(getClientLocale())}</small>
        </div>

        <div className="stats-kpi-card">
          <span>Стоимость надетого скина</span>
          <strong className="price-with-robux">
            <RobuxIcon size={18} />
            <span>{stats.totalSkinCost.toLocaleString(getClientLocale())}</span>
          </strong>
          <small>
            Предметов: {stats.wearingAssetsCount} · Паков/бандлов: {stats.bundlesWornCount}
          </small>
        </div>

        <div className="stats-kpi-card">
          <span>RAP Лимиток (Limiteds)</span>
          <strong className="price-with-robux">
            <RobuxIcon size={18} />
            <span>{totalRap.toLocaleString(getClientLocale())}</span>
          </strong>
          <small>
            Лимитированных предметов: {stats.collectiblesCount || 0} ·{' '}
            {stats.collectiblesComplete ? 'список загружен полностью' : 'данные частичные или недоступны'}
          </small>
        </div>

        <div className="stats-kpi-card">
          <span>Наиграно через Astra Roblox</span>
          <strong>{formatPlaytime(stats.totalPlayedSeconds)}</strong>
          <small>
            Плейсов: {stats.uniqueGamesPlayed} · Сессий: {stats.totalSessionsCount}
          </small>
        </div>

        <div className="stats-kpi-card">
          <span>
            Оборот Robux (
            {timeFrame === 'Year'
              ? 'за год'
              : timeFrame === 'Month'
              ? 'за месяц'
              : timeFrame === 'Week'
              ? 'за неделю'
              : 'за день'}
            )
          </span>
          <strong className="price-with-robux">
            <RobuxIcon size={18} />
            <span>
              {(stats.finances.incomingRobuxTotal + stats.finances.outgoingRobuxTotal).toLocaleString(
                getClientLocale()
              )}
            </span>
          </strong>
          <small>
            Приход: +{stats.finances.incomingRobuxTotal.toLocaleString(getClientLocale())} · Расход: -
            {stats.finances.outgoingRobuxTotal.toLocaleString(getClientLocale())}
          </small>
        </div>

        <div className="stats-kpi-card">
          <span>Социальная аудитория</span>
          <strong>{stats.friendsCount.toLocaleString(getClientLocale())} друзей</strong>
          <small>
            В сети: {stats.onlineFriendsCount} · В игре: {stats.inGameFriendsCount} · Подписчиков:{' '}
            {formatCompact(stats.followersCount)}
          </small>
        </div>

        <div className="stats-kpi-card">
          <span>Сообщества и Бейджи</span>
          <strong>{stats.groupsCount} групп</strong>
          <small>
            Избранных плейсов: {stats.favoritesCount} · Бейджей: {stats.badgesCount === null ? 'недоступно' : stats.badgesCount.toLocaleString(getClientLocale()) + (stats.badgesCountComplete ? '' : ' (частично)')}
          </small>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="friends-page-toolbar">
        <div className="pill-tabs">
          <button
            type="button"
            className={activeTab === 'overview' ? 'active' : ''}
            onClick={() => setActiveTab('overview')}
          >
            <Icon name="bar-chart" size={13} />
            <span>Общая сводка</span>
          </button>
          <button
            type="button"
            className={activeTab === 'games' ? 'active' : ''}
            onClick={() => setActiveTab('games')}
          >
            <Icon name="gamepad" size={13} />
            <span>Игры и Активность ({stats.topPlayedGames.length})</span>
          </button>
          <button
            type="button"
            className={activeTab === 'finances' ? 'active' : ''}
            onClick={() => setActiveTab('finances')}
          >
            <Icon name="zap" size={13} />
            <span>Финансы и Транзакции</span>
          </button>
          <button
            type="button"
            className={activeTab === 'wardrobe' ? 'active' : ''}
            onClick={() => setActiveTab('wardrobe')}
          >
            <Icon name="shirt" size={13} />
            <span>Оценка скина и Лимитки ({stats.wearingAssets.length})</span>
          </button>
        </div>
      </div>

      <div key={activeTab} className="tab-view-animated">
        {activeTab === 'overview' && (
          <div className="settings-grid two-col">
            <div className="settings-card">
              <div className="settings-card-header">
                <div className="section-icon">
                  <Icon name="clock" size={16} />
                </div>
                <div>
                  <h3>Топ плейсов по проведённому времени</h3>
                  <span>Какие режимы вы запускаете чаще и дольше всего</span>
                </div>
              </div>
              {stats.topPlayedGames.length > 0 ? (
                <div className="stats-bars-list">
                  {stats.topPlayedGames.slice(0, 6).map((g) => (
                    <div
                      key={g.universeId}
                      className="stats-bar-item clickable"
                      onClick={() =>
                        onSelectGame({
                          universeId: g.universeId,
                          placeId: g.placeId,
                          name: g.name,
                          creator: '',
                          playing: null,
                          visits: null,
                          iconUrl: g.iconUrl
                        })
                      }
                    >
                      <div className="stats-bar-head">
                        <div className="stats-bar-game">
                          <SmartImage
                            src={g.iconUrl}
                            entityType="icon"
                            entityId={g.universeId}
                            fallbackText={g.name}
                            className="search-suggestion-img"
                          />
                          <div>
                            <strong>{g.name}</strong>
                            <small>{g.genre || 'Roblox Experience'}</small>
                          </div>
                        </div>
                        <div className="stats-bar-Right">
                          <strong>{formatPlaytime(g.playedSeconds)}</strong>
                          <small>{g.sharePercent}% времени</small>
                        </div>
                      </div>
                      <div className="stats-progress-track">
                        <div
                          className="stats-progress-fill"
                          style={{ width: `${Math.max(4, Math.min(100, g.sharePercent))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted-note">
                  Запустите любой плейс через Astra Roblox, чтобы здесь появилась детальная статистика времени по каждой игре.
                </p>
              )}
            </div>

            <div className="settings-card">
              <div className="settings-card-header">
                <div className="section-icon">
                  <Icon name="zap" size={16} />
                </div>
                <div>
                  <h3>Финансовый баланс и активы Robux</h3>
                  <span>Доходы, траты в магазине, выплаты сообществ и стоимость инвентаря</span>
                </div>
              </div>

              <div className="settings-status-box">
                <div>
                  <span>Поступления (Продажи / Выплаты групп / Premium):</span>
                  <strong className="price-with-robux" style={{ color: '#36c879' }}>
                    +<RobuxIcon size={13} />{' '}
                    {stats.finances.incomingRobuxTotal.toLocaleString(getClientLocale())}
                  </strong>
                </div>
                <div>
                  <span>Расходы (Покупки предметов, пассов и VIP-серверов):</span>
                  <strong className="price-with-robux" style={{ color: '#f85149' }}>
                    -<RobuxIcon size={13} />{' '}
                    {stats.finances.outgoingRobuxTotal.toLocaleString(getClientLocale())}
                  </strong>
                </div>
                <div>
                  <span>Чистое сальдо за выбранный период:</span>
                  <strong className="price-with-robux">
                    {netRobuxFlow >= 0 ? '+' : '-'}
                    <RobuxIcon size={13} /> {Math.abs(netRobuxFlow).toLocaleString(getClientLocale())}
                  </strong>
                </div>
                <div>
                  <span>Суммарная оценка активов (Баланс + Скин + RAP){!stats.collectiblesComplete ? ' · RAP частичный' : ''}:</span>
                  <strong className="price-with-robux">
                    <RobuxIcon size={13} /> {netWorth.toLocaleString(getClientLocale())}
                  </strong>
                </div>
              </div>

              {stats.genreDistribution.length > 0 && (
                <div className="stats-genres-box">
                  <strong>Предпочтения по жанрам плейсов:</strong>
                  <div className="private-allowed-chips">
                    {stats.genreDistribution.map((gd) => (
                      <span key={gd.genre} className="active-filter-chip">
                        {gd.genre} · {gd.percent}%
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'games' && (
          <div className="settings-card">
            <div className="settings-card-header">
              <div className="section-icon">
                <Icon name="gamepad" size={16} />
              </div>
              <div>
                <h3>Подробная игровая активность и созданные плейсы</h3>
                <span>Полный журнал времени по плейсам и статистика ваших разработок</span>
              </div>
            </div>

            {stats.topPlayedGames.length > 0 ? (
              <div className="game-servers-list">
                {stats.topPlayedGames.map((g, index) => (
                  <div key={g.universeId} className="game-server-row">
                    <div className="private-server-owner">
                      <span className="home-layer-rank">#{index + 1}</span>
                      <SmartImage
                        src={g.iconUrl}
                        entityType="icon"
                        entityId={g.universeId}
                        fallbackText={g.name}
                        className="private-owner-avatar"
                      />
                      <div className="private-server-titles">
                        <strong>{g.name}</strong>
                        <span className="private-owner-sub">
                          Жанр: {g.genre} · Доля времени: {g.sharePercent}%
                        </span>
                      </div>
                    </div>
                    <div className="server-meta">
                      <span>
                        Наиграно: <strong>{formatPlaytime(g.playedSeconds)}</strong>
                      </span>
                    </div>
                    <div className="private-server-actions">
                      <button
                        type="button"
                        className="hero-secondary-btn compact-btn"
                        onClick={() =>
                          onSelectGame({
                            universeId: g.universeId,
                            placeId: g.placeId,
                            name: g.name,
                            creator: '',
                            playing: null,
                            visits: null,
                            iconUrl: g.iconUrl
                          })
                        }
                      >
                        Подробнее
                      </button>
                      <button
                        type="button"
                        className="server-join-btn"
                        onClick={() =>
                          onQuickPlayGame({
                            universeId: g.universeId,
                            placeId: g.placeId,
                            name: g.name,
                            creator: '',
                            playing: null,
                            visits: null,
                            iconUrl: g.iconUrl
                          })
                        }
                      >
                        <Icon name="play" size={11} /> Играть
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="clock"
                title="История времени пока пуста"
                text="Запускайте плейсы через Astra Roblox, чтобы отслеживать точное время в каждом режиме."
              />
            )}

            {stats.createdGamesStats.gamesCount > 0 && (
              <div style={{ marginTop: 20 }}>
                <h3>
                  Ваши созданные плейсы ({stats.createdGamesStats.gamesCount}) · Всего посещений:{' '}
                  {stats.createdGamesStats.totalVisits.toLocaleString(getClientLocale())}
                </h3>
                <div className="games-grid" style={{ marginTop: 12 }}>
                  {stats.createdGamesStats.games.map((g) => (
                    <GameCard
                      key={g.universeId}
                      game={g}
                      onSelect={() => onSelectGame(g)}
                      onQuickPlay={() => onQuickPlayGame(g)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'finances' && (
          <div className="settings-card finance-account-panel">
            <div className="settings-card-header">
              <div className="section-icon">
                <Icon name="zap" size={16} />
              </div>
              <div>
                <h3>Финансы и история операций Roblox</h3>
                <span>Продажи, покупки, трейды, переводы, выплаты, подписки и другие операции из Economy API</span>
              </div>
            </div>

            <div className="finance-net-summary">
              <div>
                <span>Поступления за период</span>
                <strong className="finance-positive">+{stats.finances.incomingRobuxTotal.toLocaleString(getClientLocale())} R$</strong>
              </div>
              <div>
                <span>Расходы за период</span>
                <strong className="finance-negative">-{stats.finances.outgoingRobuxTotal.toLocaleString(getClientLocale())} R$</strong>
              </div>
              <div>
                <span>Чистое сальдо</span>
                <strong className={netRobuxFlow >= 0 ? 'finance-positive' : 'finance-negative'}>
                  {netRobuxFlow > 0 ? '+' : netRobuxFlow < 0 ? '-' : ''}{Math.abs(netRobuxFlow).toLocaleString(getClientLocale())} R$
                </strong>
              </div>
              <div>
                <span>Ожидает зачисления</span>
                <strong>{stats.finances.pendingRobuxTotal.toLocaleString(getClientLocale())} R$</strong>
              </div>
            </div>

            <div className="stats-kpi-grid finance-kpi-grid">
              {financeSummaryCards.map((card) => (
                <div className="stats-kpi-card" key={card.label}>
                  <span>{card.label}</span>
                  <strong className="price-with-robux">
                    <RobuxIcon size={14} /> {Number(card.value || 0).toLocaleString(getClientLocale())}
                  </strong>
                </div>
              ))}
            </div>

            <div className="finance-history-toolbar">
              <div>
                <h3>История транзакций</h3>
                <span>Фильтр по типу операции и постраничная загрузка по курсору Roblox API</span>
              </div>
              <select
                className="settings-select finance-type-select"
                value={financeFilter}
                onChange={(event) => {
                  setFinanceFilter(event.target.value);
                  setFinanceCursorStack([]);
                }}
                aria-label="Фильтр типов финансовых операций"
              >
                <option value="all">Все операции</option>
                {FINANCE_TRANSACTION_TYPES
                  .filter((type) => financeUsedTypes.length === 0 || financeUsedTypes.includes(type.id))
                  .map((type) => <option value={type.id} key={type.id}>{type.label}</option>)}
              </select>
            </div>

            {financeError ? (
              <EmptyState icon="alert" title="История транзакций недоступна" text={financeError} />
            ) : financeLoading ? (
              <div className="finance-loading" role="status" aria-label="Загрузка финансовой истории">
                <div className="boot-spinner" />
              </div>
            ) : financeTransactions.length > 0 ? (
              <div className="game-servers-list finance-transaction-list">
                {financeTransactions.map((tx) => {
                  const typeLabel = FINANCE_TRANSACTION_TYPES.find((type) => type.id === tx.transactionType)?.label || tx.transactionType;
                  const createdLabel = tx.created && !Number.isNaN(new Date(tx.created).getTime())
                    ? new Date(tx.created).toLocaleString(getClientLocale())
                    : 'Дата не указана';
                  const counterparty = tx.recipientName ? 'Получатель: ' + tx.recipientName : 'Контрагент: ' + tx.agentName;
                  return (
                    <div key={tx.id} className="game-server-row finance-transaction-row">
                      <div className="private-server-titles">
                        <strong>{tx.itemName || 'Операция Roblox'}</strong>
                        <span className="private-owner-sub">
                          {typeLabel}{tx.itemType ? ' · ' + tx.itemType : ''} · {counterparty} · {createdLabel}
                        </span>
                        {tx.transactionSubtype && <small className="finance-subtype">{tx.transactionSubtype}</small>}
                      </div>
                      <div className="server-meta finance-amount-meta">
                        {tx.isPending && <span className="private-tag">Ожидает</span>}
                        <strong className={tx.amount >= 0 ? 'finance-positive' : 'finance-negative'}>
                          {tx.amount > 0 ? '+' : tx.amount < 0 ? '-' : ''}
                          <RobuxIcon size={13} /> {Math.abs(tx.amount).toLocaleString(getClientLocale())}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon="bar-chart"
                title="Операций не найдено"
                text={financeFilter === 'all' ? 'Roblox не вернул записи для выбранного аккаунта.' : 'Для выбранного типа операций записей нет.'}
              />
            )}

            <div className="finance-pagination">
              <button
                type="button"
                className="hero-secondary-btn compact-btn"
                disabled={financeLoading || financeCursorStack.length === 0}
                onClick={() => setFinanceCursorStack((current) => current.slice(0, -1))}
              >
                <Icon name="chevron-left" size={13} /> Назад
              </button>
              <span>{financeCursorStack.length === 0 ? 'Первая страница' : 'Страница ' + (financeCursorStack.length + 1)}</span>
              <button
                type="button"
                className="hero-secondary-btn compact-btn"
                disabled={financeLoading || !financeNextCursor}
                onClick={() => {
                  if (financeNextCursor) setFinanceCursorStack((current) => [...current, financeNextCursor]);
                }}
              >
                Далее <Icon name="chevron-right" size={13} />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'wardrobe' && (
          <div className="settings-card wardrobe-stats-panel">
            <div className="wearing-header-row">
              <div>
                <h3>
                  Разбор стоимости текущего скина ({wardrobeValue.toLocaleString(getClientLocale())} Robux)
                </h3>
                <span className="muted-note">
                  Текущая экипировка, стоимость предметов и принадлежащие аккаунту Limited
                </span>
              </div>
              <button
                type="button"
                className="hero-secondary-btn"
                onClick={() => onNavigate('avatar')}
              >
                <Icon name="shirt" size={14} />
                <span>Открыть Редактор скина</span>
              </button>
            </div>

            <div className="stats-kpi-grid wardrobe-summary-grid">
              <div className="stats-kpi-card">
                <span>Предметов надето</span>
                <strong>{wardrobeItems.length.toLocaleString(getClientLocale())}</strong>
              </div>
              <div className="stats-kpi-card">
                <span>Стоимость экипировки</span>
                <strong className="price-with-robux"><RobuxIcon size={14} /> {wardrobeValue.toLocaleString(getClientLocale())}</strong>
              </div>
              <div className="stats-kpi-card">
                <span>Limited-предметов</span>
                <strong>{wardrobeLimiteds.length.toLocaleString(getClientLocale())}</strong>
              </div>
              <div className="stats-kpi-card">
                <span>Суммарный RAP</span>
                <strong className="price-with-robux"><RobuxIcon size={14} /> {totalRap.toLocaleString(getClientLocale())}</strong>
              </div>
            </div>

            {wardrobeItems.length > 0 ? (
              <div className="game-servers-list" style={{ marginTop: 12 }}>
                {wardrobeItems.map((item) => {
                  const isDefFree = isDefaultFallbackAssetClientCheck(item.name, item.id);
                  const effPrice = isDefFree ? 0 : item.price;
                  return (
                    <div
                      key={item.id}
                      className="game-server-row clickable"
                      onClick={() =>
                        onInspectItem({
                          id: String(item.bundleId || item.id),
                          itemType: item.bundleId ? 'Bundle' : 'Asset',
                          name: item.bundleName || item.name,
                          description: '',
                          price: typeof effPrice === 'number' ? effPrice : null,
                          lowestPrice: typeof effPrice === 'number' ? effPrice : null,
                          isFree: effPrice === 0,
                          isForSale: typeof effPrice === 'number' && effPrice >= 0,
                          isLimited: false,
                          isLimitedUnique: false,
                          creatorName: 'Roblox Catalog',
                          creatorHasVerifiedBadge: false,
                          imageUrl: item.imageUrl || '',
                          isOwned: true
                        })
                      }
                    >
                      <div className="private-server-owner">
                        <SmartImage
                          src={item.imageUrl}
                          entityType="asset"
                          entityId={item.id}
                          fallbackText={item.name}
                          className="private-owner-avatar"
                        />
                        <div className="private-server-titles">
                          <strong>{item.name}</strong>
                          <span className="private-owner-sub">
                            {item.bundleName
                              ? `Входит в пак/бандл: ${item.bundleName}`
                              : item.typeName || `ID: ${item.id}`}
                          </span>
                        </div>
                      </div>
                      <div className="server-meta">
                        {item.isBundleDuplicate ? (
                          <span className="private-tag friend">Учтено в паке</span>
                        ) : typeof effPrice === 'number' && effPrice > 0 ? (
                          <strong className="price-with-robux">
                            <RobuxIcon size={13} /> {effPrice.toLocaleString(getClientLocale())}
                          </strong>
                        ) : effPrice === 0 ? (
                          <span className="private-tag mine">Бесплатно</span>
                        ) : (
                          <span className="private-tag">Не в продаже</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted-note">На персонаже сейчас нет надетых предметов.</p>
            )}

            {wardrobeLimiteds.length > 0 ? (
              <div style={{ marginTop: 22 }}>
                <h3>
                  Ваши Limited-предметы ({stats.collectiblesCount}) · Общий RAP:{' '}
                  {totalRap.toLocaleString(getClientLocale())} R$
                  {!stats.collectiblesComplete ? ' · данные частичные' : ''}
                </h3>
                <div className="game-servers-list" style={{ marginTop: 10 }}>
                  {wardrobeLimiteds.map((col) => (
                    <div
                      key={col.id}
                      className="game-server-row clickable"
                      onClick={() =>
                        onInspectItem({
                          id: col.id,
                          itemType: 'Asset',
                          name: col.name,
                          description: '',
                          price: col.rap,
                          lowestPrice: col.rap,
                          isFree: false,
                          isForSale: true,
                          isLimited: true,
                          isLimitedUnique: Boolean(col.serialNumber),
                          creatorName: 'Roblox',
                          creatorHasVerifiedBadge: true,
                          imageUrl: '',
                          isOwned: true
                        })
                      }
                    >
                      <div className="private-server-owner">
                        <SmartImage
                          src=""
                          entityType="asset"
                          entityId={col.id}
                          fallbackText={col.name}
                          className="private-owner-avatar"
                        />
                        <div className="private-server-titles">
                          <strong>{col.name}</strong>
                          <span className="private-owner-sub">
                            Asset ID: {col.id}
                            {col.serialNumber ? ` · Серийный номер #${col.serialNumber}` : ''}
                          </span>
                        </div>
                      </div>
                      <div className="server-meta">
                        <strong className="price-with-robux">
                          RAP: <RobuxIcon size={13} /> {Number(col.rap || 0).toLocaleString(getClientLocale())}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="wardrobe-stats-empty">
                Roblox не вернул список Limited-предметов для этого аккаунта. Это может означать, что в инвентаре нет Limited или доступ к инвентарю ограничен настройками приватности.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default App;
