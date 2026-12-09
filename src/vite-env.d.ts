/// <reference types="vite/client" />

type OrbitUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  profileUrl?: string;
  robux?: number | null;
};

type OrbitSavedAccount = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  partition: string;
  lastActiveAt?: number;
};

type OrbitGame = {
  universeId: string;
  placeId: string;
  name: string;
  creator: string;
  creatorId?: string;
  creatorType?: 'User' | 'Group' | string;
  creatorVerified?: boolean;
  playing: number | null;
  visits: number | null;
  genre?: string;
  upVotes?: number | null;
  downVotes?: number | null;
  iconUrl: string;
  bannerUrl?: string;
  description?: string;
  openedAt?: string;
};

type OrbitFriend = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  presenceType: number;
  isOnline: boolean;
  inGame: boolean;
  inStudio?: boolean;
  gameName: string;
  gameIcon: string;
  gameBanner?: string;
  placeId: string;
  gameId: string;
  universeId: string;
};

type OrbitOutgoingRequest = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  sentAt?: string;
};

type OrbitIncomingRequest = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  sentAt?: string | null;
  sourceUniverseId?: string;
  sourceGameName?: string;
};

type OrbitSearchedUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  previousUsernames?: string[];
  isOnline?: boolean;
  inGame?: boolean;
  gameName?: string;
  requestSent?: boolean;
};

type OrbitWearingAsset = {
  id: string;
  name: string;
  typeName: string;
  assetTypeId?: number;
  imageUrl: string;
  price?: number | null;
  priceText?: string;
  isForSale?: boolean;
  bundleId?: string;
  bundleName?: string;
  isBundleDuplicate?: boolean;
};

type OrbitProfileGroup = {
  id: string;
  name: string;
  description?: string;
  memberCount: number;
  roleName: string;
  rank?: number;
  hasVerifiedBadge?: boolean;
  publicEntryAllowed?: boolean;
  owner?: {
    id: string;
    username: string;
    displayName: string;
    hasVerifiedBadge?: boolean;
  } | null;
  iconUrl: string;
};

type OrbitUserGroup = OrbitProfileGroup;

type OrbitGroupRole = {
  id: string;
  name: string;
  rank: number;
  memberCount: number;
};

type OrbitGroupWallPost = {
  id: string;
  body: string;
  created: string;
  posterId?: string;
  posterUsername?: string;
  posterDisplayName?: string;
  posterVerified?: boolean;
  poster?: {
    id: string;
    username: string;
    displayName: string;
    hasVerifiedBadge?: boolean;
  } | null;
};

type OrbitGroupDetails = {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  hasVerifiedBadge: boolean;
  publicEntryAllowed: boolean;
  iconUrl: string;
  owner?: {
    id: string;
    username: string;
    displayName: string;
    hasVerifiedBadge?: boolean;
  } | null;
  shout?: {
    body: string;
    created: string;
    updated?: string;
    posterName: string;
  } | null;
  isMember: boolean;
  myRole?: string;
  myRoleName?: string;
  myRank?: number;
  roles: OrbitGroupRole[];
  games: OrbitGame[];
  wallPosts: OrbitGroupWallPost[];
  hiddenSections?: {
    games?: boolean;
    wall?: boolean;
  };
};

type OrbitProfileBadge = {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
};

type OrbitProfileFriend = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  hasVerifiedBadge?: boolean;
  isOnline: boolean;
  inGame: boolean;
  gameName?: string;
};

type OrbitProfileHiddenSections = {
  createdGames?: boolean;
  favoriteGames?: boolean;
  friends?: boolean;
  groups?: boolean;
  badges?: boolean;
  inventory?: boolean;
};

type OrbitUserProfileExtras = {
  createdGames: OrbitGame[];
  favoriteGames: OrbitGame[];
  friends: OrbitProfileFriend[];
  groups: OrbitProfileGroup[];
  badges: OrbitProfileBadge[];
  hiddenSections?: OrbitProfileHiddenSections;
};

type OrbitUserProfile = {
  id: string;
  username: string;
  displayName: string;
  description: string;
  created: string | null;
  isBanned: boolean;
  hasVerifiedBadge: boolean;
  avatarUrl: string;
  fullBodyUrl: string;
  playerAvatarType: string;
  wearingAssets: OrbitWearingAsset[];
  totalSkinCost?: number;
  pricesLoaded?: boolean;
  extrasLoaded?: boolean;
  createdGames?: OrbitGame[];
  favoriteGames?: OrbitGame[];
  friends?: OrbitProfileFriend[];
  groups?: OrbitProfileGroup[];
  badges?: OrbitProfileBadge[];
  hiddenSections?: OrbitProfileHiddenSections;
  friendsCount: number;
  followersCount: number;
  followingsCount: number;
  presenceType: number;
  isOnline: boolean;
  inGame: boolean;
  inStudio: boolean;
  gameName: string;
  placeId: string;
  gameId: string;
  universeId: string;
  profileUrl?: string;
};

type OrbitUser3DAvatar = {
  objText: string;
  mtlText: string;
  textureDataUrl: string;
  texturesMap?: Record<string, string>;
  aabb?: { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } } | null;
  camera?: { position: { x: number; y: number; z: number }; direction: { x: number; y: number; z: number }; fov: number } | null;
};

type OrbitPlayerStatus = {
  installed: boolean | null;
  platform: string;
  path?: string;
  build?: string;
  version?: string;
  latestBuild?: string;
  updateAvailable?: boolean;
  updateUrl?: string;
  multiInstance?: boolean;
  launchMethod?: 'auto' | 'direct' | 'protocol';
};

type OrbitGameDetails = OrbitGame & {
  maxPlayers?: number | null;
  genre?: string;
  created?: string | null;
  updated?: string | null;
  favoritedCount?: number | null;
  upVotes?: number | null;
  downVotes?: number | null;
  isFavorited?: boolean;
  userVote?: boolean | null;
  bannerUrl?: string;
  gallery?: string[];
  playedSeconds?: number;
  playedSource?: 'astra';
  lastServerId?: string;
  lastServerJoinedAt?: string | null;
  createVipServersAllowed?: boolean;
  vipServerPrice?: number | null;
};

type OrbitServer = {
  id: string;
  playing: number;
  maxPlayers: number;
  ping?: number;
  playerTokens?: string[];
};

type OrbitServerPage = {
  data: OrbitServer[];
  nextPageCursor?: string | null;
  lastServerId?: string;
  lastServerJoinedAt?: string | null;
};

type OrbitPrivateServerOwner = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  hasVerifiedBadge?: boolean;
};

type OrbitPrivateServer = {
  id: string;
  vipServerId: string;
  name: string;
  accessCode: string;
  joinCode?: string;
  linkUrl?: string;
  playing: number;
  maxPlayers: number;
  ping?: number | null;
  fps?: number | null;
  active: boolean;
  isOwned: boolean;
  owner: OrbitPrivateServerOwner;
  subscription?: {
    active: boolean;
    expired: boolean;
    canRenew: boolean;
    price: number | null;
    expirationDate?: string | null;
  } | null;
  permissions?: {
    friendsAllowed: boolean;
    clanAllowed: boolean;
    users: { id: string; username: string; displayName: string }[];
  } | null;
};

type OrbitPrivateServersResponse = {
  data: OrbitPrivateServer[];
  createVipServersAllowed: boolean | null;
  vipServerPrice: number | null;
};

type OrbitRunningGame = {
  instanceId?: string;
  pid?: number;
  accountUserId?: string;
  universeId: string;
  placeId: string;
  jobId?: string;
  name: string;
  iconUrl?: string;
  status: 'launching' | 'joining' | 'in-game';
  startedAt: number;
  runningCount?: number;
  instances?: {
    instanceId: string;
    pid: number;
    accountUserId: string;
    name: string;
    placeId: string;
    status: 'launching' | 'joining' | 'in-game';
    startedAt: number;
  }[];
};

type OrbitHomeData = {
  isAuthenticated: boolean;
  user: OrbitUser | null;
  accounts?: OrbitSavedAccount[];
  friends: OrbitFriend[];
  outgoingRequests?: OrbitOutgoingRequest[];
  incomingRequests?: OrbitIncomingRequest[];
  favorites: OrbitGame[];
  recent: OrbitGame[];
  recentSource?: 'roblox' | 'orbit';
  recommendations: OrbitGame[];
  totalPlayedSeconds?: number;
  activeGame?: OrbitRunningGame | null;
  robuxBalance?: number | null;
  groupsCount?: number;
  warnings?: string[];
};

type OrbitHomeSectionId = 'welcome' | 'friends' | 'recent' | 'favorites' | 'recommendations';

type OrbitHomeSectionItem = {
  id: OrbitHomeSectionId;
  enabled: boolean;
};

type OrbitRobloxRenderApi = 'auto' | 'vulkan' | 'd3d11' | 'd3d10' | 'opengl' | 'metal';

type OrbitRobloxGameSettings = {
  fullscreen: boolean;
  renderingApi?: OrbitRobloxRenderApi;
  graphicsQualityLevel: number;
  framerateCap: number;
  masterVolume: number;
  mouseSensitivity: number;
  cameraMode: number;
  movementMode: number;
  shiftLockEnabled: boolean;
  cameraYInverted: boolean;
  reducedMotion: boolean;
  preferredTransparency: number;
  preferredTextSize: number;
  vignetteEnabled: boolean;
  uiNavigationKeyBindEnabled: boolean;
  chatVisible: boolean;
  playerNamesEnabled: boolean;
  hapticStrength: number;
  performanceStatsVisible: boolean;
  microProfilerEnabled: boolean;
  microProfilerWebServerEnabled: boolean;
  // Custom Roblox Cursor Settings
  customCursorEnabled?: boolean;
  customCursorRawDataUrl?: string;
  customCursorDataUrl?: string;
  customCursorShiftLockDataUrl?: string;
  customCursorName?: string;
  customCursorSize?: number;
  customCursorScalePx?: number;
  customCursorOutlineSize?: number;
  customCursorOutlineColor?: string;
  customCursorReplaceShiftLock?: boolean;
  customCursorHotspotMode?: 'top-left' | 'auto-tip' | 'center';
  // Crosshair Overlay Settings (Attached to Roblox Window, non-intrusive)
  crosshairEnabled?: boolean;
  crosshairShape?:
    | 'plus'
    | 'cross-gap'
    | 'dot'
    | 'circle'
    | 'circle-dot'
    | 'circle-cross'
    | 't-shape'
    | 'x-shape'
    | 'diamond'
    | 'brackets';
  crosshairColor?: string;
  crosshairSize?: number;
  crosshairThickness?: number;
  crosshairGap?: number;
  crosshairDot?: boolean;
  crosshairDotSize?: number;
  crosshairOutline?: boolean;
  crosshairOutlineThickness?: number;
  crosshairOutlineColor?: string;
  crosshairOpacity?: number;
  crosshairAlwaysOnTop?: boolean;
};

type OrbitSupportedLocale = {
  locale: string;
  name: string;
  nativeName: string;
};

type OrbitRobloxAccountLocaleSettings = {
  currentLocale: string;
  supportedLocales: OrbitSupportedLocale[];
  showRobloxTranslations: boolean | null;
  translationsSettingAvailable: boolean;
  supportedLocalesAvailable: boolean;
};

type OrbitSettings = {
  launchMethod: 'auto' | 'direct' | 'protocol';
  multiInstance: boolean;
  customPlayerPath: string;
  preferredLocale: string;
  language?: 'ru' | 'en';
  closePlayerOnLeave: boolean;
  focusAstraOnLeave: boolean;
  launchFullscreen: boolean;
  minimizeToTray: boolean;
  autoRetryThumbnails: boolean;
  confirmBeforeUnfriend: boolean;
  hideEmptyHomeSections: boolean;
  hideFriendUsernamesOnHome?: boolean;
  compactSidebar: boolean;
  sidebarPosition?: 'left' | 'right' | 'top' | 'bottom';
  sidebarWidth?: number;
  sidebarHeight?: number;
  uiAnimations: boolean;
  backgroundOptimization?: boolean;
  themeAccent: 'custom';
  accentHue: number;
  accentLightness: number;
  customAccentColor: string;
  themeBg:
    | 'obsidian'
    | 'oled'
    | 'graphite'
    | 'midnight'
    | 'cosmos'
    | 'forest'
    | 'crimson-dark'
    | 'cyberpunk'
    | 'pearl'
    | 'ivory'
    | 'custom';
  bgMode: 'solid' | 'gradient' | 'image';
  customBgColor: string;
  customBgColor2: string;
  bgGradientAngle: number;
  customBgImage: string;
  bgImageBlur: number;
  bgImageDim: number;
  surfaceOpacity: number;
  cardDensity: 'compact' | 'normal' | 'large';
  uiRadius: 'sharp' | 'normal' | 'round';
  uiFont?: 'inter' | 'manrope' | 'montserrat' | 'rubik' | 'nunito' | 'comfortaa' | 'unbounded' | 'jetbrains';
  homeSections: OrbitHomeSectionItem[];
  robloxGame: OrbitRobloxGameSettings;
};

// Avatar / Skin Editor Types
type OrbitAvatarScales = {
  height: number;
  width: number;
  head: number;
  depth?: number;
  proportion: number;
  bodyType: number;
};

type OrbitBodyColors = {
  headColorId: number;
  torsoColorId: number;
  rightArmColorId: number;
  leftArmColorId: number;
  rightLegColorId: number;
  leftLegColorId: number;
  headHex?: string;
  torsoHex?: string;
  rightArmHex?: string;
  leftArmHex?: string;
  rightLegHex?: string;
  leftLegHex?: string;
};

type OrbitColorPaletteItem = {
  brickColorId: number;
  hexColor: string;
  name: string;
};

type OrbitBrickColorSwatch = OrbitColorPaletteItem;

type OrbitOutfit = {
  id: string;
  name: string;
  imageUrl: string;
  isEditable: boolean;
  isLocal?: boolean;
  assetIds?: string[];
  bodyColors?: OrbitBodyColors;
  scales?: OrbitAvatarScales;
  playerAvatarType?: 'R6' | 'R15' | string;
  createdAt?: string;
};

type OrbitAvatarEditorData = {
  userId: string;
  playerAvatarType: 'R6' | 'R15' | string;
  scales: OrbitAvatarScales;
  bodyColors: OrbitBodyColors;
  palette: OrbitColorPaletteItem[];
  wearingAssets: OrbitWearingAsset[];
  totalSkinCost: number;
  outfits: OrbitOutfit[];
  fullBodyUrl: string;
  headshotUrl: string;
};

type OrbitInventoryItem = {
  id: string;
  name: string;
  assetTypeId: number;
  typeName: string;
  imageUrl: string;
  isWearing?: boolean;
};

// Catalog / Marketplace Shop Types
type OrbitCatalogItem = {
  id: string;
  itemType: 'Asset' | 'Bundle';
  name: string;
  description?: string;
  creatorName: string;
  creatorTargetId?: string;
  creatorType?: string;
  creatorHasVerifiedBadge?: boolean;
  price: number | null;
  lowestPrice?: number | null;
  priceStatus?: string;
  favoriteCount?: number | null;
  isForSale: boolean;
  isFree: boolean;
  isLimited: boolean;
  isLimitedUnique: boolean;
  remaining?: number | null;
  assetType?: number;
  bundleType?: number;
  typeName?: string;
  imageUrl: string;
  productId?: string;
  collectibleItemId?: string;
  collectibleProductId?: string;
  sellerId?: string;
  isOwned?: boolean;
  isFavorited?: boolean;
  isAnimation?: boolean;
  isEmote?: boolean;
  bundledItems?: { id: string; name: string; type: string; assetType?: number }[];
};

type OrbitCatalogSearchResponse = {
  items: OrbitCatalogItem[];
  nextPageCursor: string | null;
  ownedIds?: string[];
};

// Account Statistics Types (Astra Analytics)
type OrbitTransactionSummary = {
  timeFrame: 'Day' | 'Week' | 'Month' | 'Year';
  incomingRobuxTotal: number;
  outgoingRobuxTotal: number;
  pendingRobuxTotal: number;
  salesOfGoods: number;
  groupPayouts: number;
  currencyPurchases: number;
  premiumStipends: number;
  affiliatePayouts: number;
  purchasesTotal: number;
  affiliateSales: number;
  tradeSystemEarnings: number;
  tradeSystemCosts: number;
  premiumPayouts: number;
  groupPremiumPayouts: number;
  adSpend: number;
  developerExchange: number;
  individualToGroup: number;
  csAdjustments: number;
  adsRevsharePayouts: number;
  groupAdsRevsharePayouts: number;
  subscriptionsRevshare: number;
  groupSubscriptionsRevshare: number;
  subscriptionsRevshareOutgoing: number;
  groupSubscriptionsRevshareOutgoing: number;
  publishingAdvanceRebates: number;
  licensingPayments: number;
  licensingClawbacks: number;
  incomingRobuxTransfers: number;
  outgoingRobuxTransfers: number;
  robloxSelectIncoming: number;
  robloxSelectOutgoing: number;
  privateServerEngagementPayouts: number;
  creatorRewardsPayouts: number;
  subscriptionReferralPayouts: number;
};

type OrbitTransactionRecord = {
  id: string;
  assetId?: string;
  created: string;
  transactionType: string;
  itemName: string;
  itemType: string;
  amount: number;
  isPending?: boolean;
  agentName: string;
  agentId: string;
  recipientName?: string;
  recipientId?: string;
  transactionSubtype?: string;
};

type OrbitAccountTransactionsResponse = {
  data: OrbitTransactionRecord[];
  nextPageCursor: string | null;
  previousPageCursor: string | null;
  usedTransactionTypes: string[];
};

type OrbitPlaytimeGameStat = {
  universeId: string;
  placeId: string;
  name: string;
  iconUrl: string;
  genre: string;
  playedSeconds: number;
  sharePercent: number;
  lastPlayedAt: string | null;
  sessionsCount: number;
};

type OrbitCollectibleItem = {
  id: string;
  name: string;
  rap: number;
  recentAveragePrice?: number;
  serialNumber?: number | null;
  assetTypeId?: number;
  originalPrice?: number | null;
  imageUrl?: string;
};

type OrbitAccountStats = {
  userId: string;
  username: string;
  displayName: string;
  description?: string;
  avatarUrl: string;
  fullBodyUrl: string;
  hasVerifiedBadge: boolean;
  createdDate: string | null;
  accountAgeDays: number;
  robuxBalance: number | null;
  friendsCount: number;
  onlineFriendsCount: number;
  inGameFriendsCount: number;
  followersCount: number;
  followingsCount: number;
  groupsCount: number;
  badgesCount: number | null;
  badgesCountComplete: boolean;
  collectiblesComplete: boolean;
  favoritesCount: number;
  totalSkinCost: number;
  totalRapValue: number;
  collectiblesCount: number;
  collectibles: OrbitCollectibleItem[];
  estimatedNetWorth: number;
  wearingAssetsCount: number;
  bundlesWornCount: number;
  wearingAssets: OrbitWearingAsset[];
  totalPlayedSeconds: number;
  avgDailyMinutes: number;
  totalSessionsCount: number;
  uniqueGamesPlayed: number;
  topPlayedGames: OrbitPlaytimeGameStat[];
  genreDistribution: { genre: string; count: number; percent: number }[];
  createdGamesStats: {
    gamesCount: number;
    totalVisits: number;
    totalPlaying: number;
    games: OrbitGame[];
  };
  finances: OrbitTransactionSummary;
  recentTransactions: OrbitTransactionRecord[];
};

type OrbitQuickLoginState = {
  code: string;
  privateKey: string;
  status: string;
  expirationTime?: string;
};

interface Window {
  orbit: {
    getFastBootData: () => Promise<OrbitHomeData | null>;
    getAuthState: () => Promise<{
      isAuthenticated: boolean;
      user: OrbitUser | null;
      accounts?: OrbitSavedAccount[];
      error?: string;
    }>;
    openLogin: (options?: { allowPasskey?: boolean }) => Promise<{ opened: boolean }>;
    loginWithCookie: (cookie: string) => Promise<{
      isAuthenticated: boolean;
      user: OrbitUser | null;
      accounts?: OrbitSavedAccount[];
    }>;
    createQuickLogin: () => Promise<OrbitQuickLoginState>;
    pollQuickLogin: (payload: { code: string; privateKey: string }) => Promise<{
      status: 'CodeInvalid' | 'UserLinked' | 'Validated' | 'Confirmed' | 'Pending' | string;
      accountName?: string;
      isAuthenticated?: boolean;
      user?: OrbitUser | null;
    }>;
    getAccounts: () => Promise<OrbitSavedAccount[]>;
    getRobloxAccountLocale: () => Promise<OrbitRobloxAccountLocaleSettings>;
    setRobloxAccountLocale: (locale: string) => Promise<OrbitRobloxAccountLocaleSettings>;
    setRobloxAutoTranslations: (enabled: boolean) => Promise<OrbitRobloxAccountLocaleSettings>;
    switchAccount: (userId: string) => Promise<{
      isAuthenticated: boolean;
      user: OrbitUser | null;
      accounts?: OrbitSavedAccount[];
    }>;
    addAccount: () => Promise<{ opened: boolean }>;
    removeAccount: (userId: string) => Promise<{ ok: boolean; accounts: OrbitSavedAccount[] }>;
    logout: () => Promise<{ ok: boolean; accounts?: OrbitSavedAccount[] }>;
    getHomeData: (options?: { stream?: boolean }) => Promise<OrbitHomeData>;
    getMoreRecommendations: (payload: {
      seenIds: string[];
      page?: number;
      genres?: string[];
      category?: string;
    }) => Promise<OrbitGame[]>;
    discoverGames: (payload: {
      query?: string;
      genres?: string[];
      category?: string;
    }) => Promise<OrbitGame[]>;
    getPlayerStatus: () => Promise<OrbitPlayerStatus>;
    autoFindPlayer: () => Promise<{
      found: boolean;
      executablePath?: string;
      path?: string;
      versionFolder?: string;
      build?: string;
      latestBuild?: string;
      isLatest?: boolean;
      message?: string;
      settings?: OrbitSettings;
      playerStatus?: OrbitPlayerStatus;
      status?: OrbitPlayerStatus;
    }>;
    updatePlayer: () => Promise<{ ok: boolean; mode?: 'download-page' | 'roblox-self-update' }>;
    getGameDetails: (game: OrbitGame) => Promise<OrbitGameDetails>;
    getGameServers: (payload: {
      placeId: string;
      cursor?: string;
      sortOrder?: 'Asc' | 'Desc';
      excludeFullGames?: boolean;
    }) => Promise<OrbitServerPage>;
    getPrivateServers: (payload: {
      placeId: string;
      universeId?: string;
    }) => Promise<OrbitPrivateServersResponse>;
    getPrivateServerDetails: (vipServerId: string) => Promise<OrbitPrivateServer>;
    createPrivateServer: (payload: {
      universeId: string;
      placeId?: string;
      name: string;
      expectedPrice?: number | null;
    }) => Promise<{ ok: boolean; server?: OrbitPrivateServer }>;
    updatePrivateServer: (payload: {
      vipServerId: string;
      placeId?: string;
      universeId?: string;
      name?: string;
      active?: boolean;
      newJoinCode?: boolean;
      friendsAllowed?: boolean;
      clanAllowed?: boolean;
      usersToAdd?: (string | number)[];
      usersToRemove?: (string | number)[];
      inviteUsername?: string;
    }) => Promise<{ ok: boolean; server?: OrbitPrivateServer }>;
    deletePrivateServer: (payload: {
      vipServerId: string;
      placeId?: string;
      universeId?: string;
      name?: string;
      price?: number | null;
    }) => Promise<{ ok: boolean }>;
    toggleFavorite: (payload: {
      universeId: string;
      isFavorited: boolean;
    }) => Promise<{ ok: boolean; isFavorited: boolean }>;
    removeRecentGame: (payload: {
      universeId?: string;
      placeId?: string;
    }) => Promise<{ ok: boolean; recent?: OrbitGame[] }>;
    voteGame: (payload: {
      universeId: string;
      vote: boolean | null;
    }) => Promise<{
      ok: boolean;
      userVote: boolean | null;
      upVotes: number | null;
      downVotes: number | null;
    }>;
    searchGames: (query: string) => Promise<OrbitGame[]>;
    searchUsers: (query: string) => Promise<OrbitSearchedUser[]>;
    getUserProfile: (userId: string) => Promise<OrbitUserProfile>;
    getUserProfilePrices: (
      assets:
        | { id: string; name?: string; typeName?: string; assetTypeId?: number }[]
        | { userId?: string; assets: OrbitWearingAsset[] }
    ) => Promise<{
      prices: Record<
        string,
        {
          price: number | null;
          priceText: string;
          isForSale: boolean;
          bundleId?: string;
          bundleName?: string;
          isBundleDuplicate?: boolean;
        }
      >;
      wearingAssets?: OrbitWearingAsset[];
      totalSkinCost: number;
    }>;
    getUserProfileExtras: (userId: string) => Promise<OrbitUserProfileExtras>;
    getUser3DAvatar: (userId: string) => Promise<OrbitUser3DAvatar>;
    getMyGroups: (userId?: string) => Promise<OrbitProfileGroup[]>;
    searchGroups: (query: string) => Promise<OrbitProfileGroup[]>;
    getGroupDetails: (groupId: string) => Promise<OrbitGroupDetails>;
    joinGroup: (groupId: string) => Promise<{ ok: boolean; isMember: boolean; pending?: boolean }>;
    leaveGroup: (groupId: string) => Promise<{ ok: boolean; isMember: boolean }>;
    openExternalGroup: (groupId: string) => Promise<{ ok: boolean }>;
    getFriendRequests: () => Promise<{
      friends?: OrbitFriend[];
      outgoing: OrbitOutgoingRequest[];
      incoming: OrbitIncomingRequest[];
    }>;
    sendFriendRequest: (targetUser: Partial<OrbitSearchedUser> | string) => Promise<{
      ok: boolean;
      outgoing?: OrbitOutgoingRequest[];
      incoming?: OrbitIncomingRequest[];
      autoAccepted?: boolean;
    }>;
    acceptFriendRequest: (userId: string) => Promise<{
      ok: boolean;
      outgoing?: OrbitOutgoingRequest[];
      incoming?: OrbitIncomingRequest[];
    }>;
    declineFriendRequest: (userId: string) => Promise<{
      ok: boolean;
      outgoing?: OrbitOutgoingRequest[];
      incoming?: OrbitIncomingRequest[];
    }>;
    unfriend: (userId: string) => Promise<{
      ok: boolean;
      outgoing?: OrbitOutgoingRequest[];
    }>;
    removeOutgoingRequest: (userId: string) => Promise<{
      ok: boolean;
      outgoing: OrbitOutgoingRequest[];
    }>;
    resolveThumbnail: (payload: {
      type: 'avatar' | 'avatar-body' | 'icon' | 'banner' | 'badge' | 'group' | 'asset' | 'bundle' | 'outfit';
      id: string;
      force?: boolean;
      asDataUrl?: boolean;
    }) => Promise<{ url: string; remoteUrl?: string }>;
    // Avatar / Skin Editor & Outfits
    getAvatarEditorData: () => Promise<OrbitAvatarEditorData>;
    getAvatarInventory: (payload: {
      category?: string;
      assetTypeId?: number;
      cursor?: string;
    }) => Promise<{ items: OrbitInventoryItem[]; nextPageCursor: string | null }>;
    setWearingAssets: (assetIds: (string | number)[]) => Promise<OrbitAvatarEditorData>;
    toggleWearAsset: (payload: {
      assetId: string;
      wear: boolean;
    }) => Promise<OrbitAvatarEditorData>;
    setAvatarType: (avatarType: 'R6' | 'R15') => Promise<OrbitAvatarEditorData>;
    setBodyColors: (
      colors: Partial<OrbitBodyColors> & {
        allBrickColorId?: number;
        customHex?: string;
        targetPart?: string;
      }
    ) => Promise<OrbitAvatarEditorData>;
    setAvatarScales: (scales: Partial<OrbitAvatarScales>) => Promise<OrbitAvatarEditorData>;
    redrawAvatar: () => Promise<{ ok: boolean; fullBodyUrl: string; headshotUrl: string }>;
    wearOutfit: (payload: { outfitId: string; isLocal?: boolean }) => Promise<OrbitAvatarEditorData>;
    createOutfit: (payload: { name: string }) => Promise<{ ok: boolean; outfitId?: string; outfits: OrbitOutfit[] }>;
    updateOutfit: (payload: {
      outfitId: string;
      name: string;
      overwriteWithCurrent?: boolean;
      isLocal?: boolean;
    }) => Promise<{ ok: boolean; outfits: OrbitOutfit[] }>;
    deleteOutfit: (payload: {
      outfitId: string;
      isLocal?: boolean;
    }) => Promise<{ ok: boolean; outfits: OrbitOutfit[] }>;
    // Marketplace / Catalog Shop & Favorites
    getRobuxBalance: () => Promise<{ robux: number | null }>;
    searchCatalog: (payload: {
      category?: string;
      keyword?: string;
      sortType?: string;
      minPrice?: number | null;
      maxPrice?: number | null;
      creatorName?: string;
      cursor?: string;
      salesTypeFilter?: string;
      hideOwned?: boolean;
    }) => Promise<OrbitCatalogSearchResponse>;
    getCatalogItemDetails: (payload: {
      id: string;
      itemType?: 'Asset' | 'Bundle';
      seedItem?: Partial<OrbitCatalogItem>;
    }) => Promise<OrbitCatalogItem>;
    getCatalogItem3D: (payload: {
      id: string;
      itemType?: 'Asset' | 'Bundle';
    }) => Promise<OrbitUser3DAvatar>;
    getCatalogTryOn3D: (payload: {
      id: string;
      userId: string;
    }) => Promise<OrbitUser3DAvatar>;
    purchaseCatalogItem: (payload: {
      id: string;
      itemType: 'Asset' | 'Bundle';
      expectedPrice: number;
      productId?: string;
      collectibleItemId?: string;
      collectibleProductId?: string;
      sellerId?: string;
    }) => Promise<{ ok: boolean; robuxBalance?: number | null; message?: string }>;
    getCatalogFavorites: () => Promise<OrbitCatalogItem[]>;
    toggleCatalogFavorite: (
      payload: OrbitCatalogItem | { item: OrbitCatalogItem }
    ) => Promise<{
      ok?: boolean;
      favorited: boolean;
      isFavorited?: boolean;
      items: OrbitCatalogItem[];
      favorites?: OrbitCatalogItem[];
    }>;
    // Account Statistics
    getAccountStats: (payload?: {
      timeFrame?: 'Day' | 'Week' | 'Month' | 'Year';
    }) => Promise<OrbitAccountStats>;
    getAccountTransactions: (payload?: {
      transactionType?: string;
      cursor?: string | null;
    }) => Promise<OrbitAccountTransactionsResponse>;
    // Settings & Custom Cursor
    getSettings: () => Promise<OrbitSettings>;
    saveSettings: (partial: Partial<OrbitSettings>) => Promise<OrbitSettings>;
    resetSettings: () => Promise<OrbitSettings>;
    getRobloxSettings: () => Promise<OrbitRobloxGameSettings>;
    saveRobloxSettings: (
      partial: Partial<OrbitRobloxGameSettings>
    ) => Promise<OrbitRobloxGameSettings>;
    getRobloxGameSettings: () => Promise<OrbitRobloxGameSettings>;
    saveRobloxGameSettings: (
      partial: Partial<OrbitRobloxGameSettings>
    ) => Promise<OrbitRobloxGameSettings>;
    pickPlayerPath: () => Promise<{ canceled: boolean; path?: string }>;
    pickBackgroundImage: () => Promise<{ canceled: boolean; dataUrl?: string; path?: string; error?: string }>;
    pickCustomCursor: (payload?: {
      size?: number;
      scalePx?: number;
      outlineSize?: number;
      outlineColor?: string;
      replaceShiftLock?: boolean;
    }) => Promise<{
      canceled: boolean;
      rawDataUrl?: string;
      dataUrl?: string;
      name?: string;
      size?: number;
      appliedFoldersCount?: number;
    }>;
    applyCustomCursor: (payload: {
      dataUrl?: string;
      processedDataUrl?: string;
      shiftLockDataUrl?: string;
      rawDataUrl?: string;
      name?: string;
      size?: number;
      scalePx?: number;
      outlineSize?: number;
      outlineColor?: string;
      replaceShiftLock?: boolean;
      hotspotMode?: 'top-left' | 'auto-tip' | 'center';
    }) => Promise<{
      ok: boolean;
      dataUrl: string;
      rawDataUrl?: string;
      name?: string;
      size?: number;
      outlineSize?: number;
      outlineColor?: string;
      appliedFoldersCount?: number;
    }>;
    resetCustomCursor: () => Promise<{ ok: boolean; restoredFoldersCount?: number }>;
    testCrosshairOverlay: (durationMs?: number) => Promise<{ ok: boolean }>;
    clearCache: () => Promise<{ ok: boolean }>;
    launchGame: (payload: {
      placeId?: string;
      gameId?: string;
      followUserId?: string;
      privateServerLinkCode?: string;
      accessCode?: string;
      vipServerId?: string;
      avoidFriends?: boolean;
      launchAccountUserId?: string;
      universeId?: string;
      game?: Partial<OrbitGame>;
    }) => Promise<{
      ok: boolean;
      mode: 'player' | 'protocol';
      playerPath?: string;
      activeGame?: OrbitRunningGame | null;
    }>;
    launchPlayerApp: () => Promise<{ ok: boolean; mode: 'player' | 'protocol' }>;
    stopGame: (instanceId?: string) => Promise<{ ok: boolean; stopped: boolean }>;
    openProfile: (userId?: string) => Promise<{ ok: boolean }>;
    openExternalGame: (placeId: string) => Promise<{ ok: boolean }>;
    openCatalogItem: (
      assetId: string | { id: string; itemType?: 'Asset' | 'Bundle' },
      itemType?: 'Asset' | 'Bundle'
    ) => Promise<{ ok: boolean }>;
    onAuthUpdated: (callback: () => void) => () => void;
    onSessionState: (callback: (session: OrbitRunningGame | null) => void) => () => void;
    onHomePartial: (callback: (chunk: Partial<OrbitHomeData> & { stage?: string; userId?: string }) => void) => () => void;
    onNavigate: (
      callback: (
        page: 'home' | 'games' | 'friends' | 'groups' | 'avatar' | 'catalog' | 'stats' | 'settings'
      ) => void
    ) => () => void;
    onEcoState: (
      callback: (state: { mode: 'active' | 'unfocused' | 'minimized'; enabled: boolean }) => void
    ) => () => void;
    onCrosshairToggled: (callback: (enabled: boolean) => void) => () => void;
  };
}
