const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('orbit', {
  getFastBootData: () => ipcRenderer.invoke('orbit:fast-boot'),
  getAuthState: () => ipcRenderer.invoke('orbit:auth-state'),
  openLogin: (options) => ipcRenderer.invoke('orbit:open-login', options),
  loginWithCookie: (cookie) => ipcRenderer.invoke('orbit:login-cookie', cookie),
  createQuickLogin: () => ipcRenderer.invoke('orbit:quick-login-create'),
  pollQuickLogin: (payload) => ipcRenderer.invoke('orbit:quick-login-poll', payload),
  getAccounts: () => ipcRenderer.invoke('orbit:get-accounts'),
  getRobloxAccountLocale: () => ipcRenderer.invoke('orbit:get-roblox-account-locale'),
  setRobloxAccountLocale: (locale) =>
    ipcRenderer.invoke('orbit:set-roblox-account-locale', { locale }),
  setRobloxAutoTranslations: (enabled) =>
    ipcRenderer.invoke('orbit:set-roblox-auto-translations', { enabled }),
  switchAccount: (userId) => ipcRenderer.invoke('orbit:switch-account', userId),
  addAccount: () => ipcRenderer.invoke('orbit:add-account'),
  removeAccount: (userId) => ipcRenderer.invoke('orbit:remove-account', userId),
  logout: () => ipcRenderer.invoke('orbit:logout'),
  getHomeData: (options) => ipcRenderer.invoke('orbit:home-data', options),
  getMoreRecommendations: (payload) => ipcRenderer.invoke('orbit:more-recommendations', payload),
  discoverGames: (payload) => ipcRenderer.invoke('orbit:discover-games', payload),
  getPlayerStatus: () => ipcRenderer.invoke('orbit:player-status'),
  autoFindPlayer: () => ipcRenderer.invoke('orbit:auto-find-player'),
  updatePlayer: () => ipcRenderer.invoke('orbit:player-update'),
  getGameDetails: (game) => ipcRenderer.invoke('orbit:game-details', game),
  getGameServers: (payload) => ipcRenderer.invoke('orbit:game-servers', payload),
  getPrivateServers: (payload) => ipcRenderer.invoke('orbit:private-servers', payload),
  getPrivateServerDetails: (vipServerId) =>
    ipcRenderer.invoke('orbit:private-server-details', vipServerId),
  createPrivateServer: (payload) => ipcRenderer.invoke('orbit:create-private-server', payload),
  updatePrivateServer: (payload) => ipcRenderer.invoke('orbit:update-private-server', payload),
  deletePrivateServer: (payload) => ipcRenderer.invoke('orbit:delete-private-server', payload),
  toggleFavorite: (payload) => ipcRenderer.invoke('orbit:toggle-favorite', payload),
  removeRecentGame: (payload) => ipcRenderer.invoke('orbit:remove-recent-game', payload),
  voteGame: (payload) => ipcRenderer.invoke('orbit:vote-game', payload),
  searchGames: (query) => ipcRenderer.invoke('orbit:search-games', query),
  searchUsers: (query) => ipcRenderer.invoke('orbit:search-users', query),
  getUserProfile: (userId) => ipcRenderer.invoke('orbit:user-profile', userId),
  getUserProfilePrices: (assetIds) => ipcRenderer.invoke('orbit:user-profile-prices', assetIds),
  getUserProfileExtras: (userId) => ipcRenderer.invoke('orbit:user-profile-extras', userId),
  getUser3DAvatar: (userId) => ipcRenderer.invoke('orbit:user-3d-avatar', userId),
  getMyGroups: (userId) => ipcRenderer.invoke('orbit:my-groups', userId),
  searchGroups: (query) => ipcRenderer.invoke('orbit:search-groups', query),
  getGroupDetails: (groupId) => ipcRenderer.invoke('orbit:group-details', groupId),
  joinGroup: (groupId) => ipcRenderer.invoke('orbit:join-group', groupId),
  leaveGroup: (groupId) => ipcRenderer.invoke('orbit:leave-group', groupId),
  openExternalGroup: (groupId) => ipcRenderer.invoke('orbit:open-external-group', groupId),
  getFriendRequests: () => ipcRenderer.invoke('orbit:friend-requests'),
  sendFriendRequest: (targetUser) => ipcRenderer.invoke('orbit:send-friend-request', targetUser),
  acceptFriendRequest: (userId) => ipcRenderer.invoke('orbit:accept-friend-request', userId),
  declineFriendRequest: (userId) => ipcRenderer.invoke('orbit:decline-friend-request', userId),
  unfriend: (userId) => ipcRenderer.invoke('orbit:unfriend', userId),
  removeOutgoingRequest: (userId) => ipcRenderer.invoke('orbit:remove-outgoing-request', userId),
  resolveThumbnail: (payload) => ipcRenderer.invoke('orbit:resolve-thumbnail', payload),
  // Avatar / Skin Editor & Outfits
  getAvatarEditorData: () => ipcRenderer.invoke('orbit:avatar-editor-data'),
  getAvatarInventory: (payload) => ipcRenderer.invoke('orbit:avatar-inventory', payload),
  setWearingAssets: (assetIds) => ipcRenderer.invoke('orbit:avatar-set-wearing', assetIds),
  toggleWearAsset: (payload) => ipcRenderer.invoke('orbit:avatar-toggle-asset', payload),
  setAvatarType: (avatarType) => ipcRenderer.invoke('orbit:avatar-set-type', avatarType),
  setBodyColors: (colors) => ipcRenderer.invoke('orbit:avatar-set-colors', colors),
  setAvatarScales: (scales) => ipcRenderer.invoke('orbit:avatar-set-scales', scales),
  redrawAvatar: () => ipcRenderer.invoke('orbit:avatar-redraw'),
  wearOutfit: (payload) => ipcRenderer.invoke('orbit:outfit-wear', payload),
  createOutfit: (payload) => ipcRenderer.invoke('orbit:outfit-create', payload),
  updateOutfit: (payload) => ipcRenderer.invoke('orbit:outfit-update', payload),
  deleteOutfit: (payload) => ipcRenderer.invoke('orbit:outfit-delete', payload),
  // Marketplace / Catalog Shop, 3D Item Models & Favorites
  getRobuxBalance: () => ipcRenderer.invoke('orbit:robux-balance'),
  searchCatalog: (payload) => ipcRenderer.invoke('orbit:catalog-search', payload),
  getCatalogItemDetails: (payload) => ipcRenderer.invoke('orbit:catalog-item-details', payload),
  getCatalogItem3D: (payload) => ipcRenderer.invoke('orbit:catalog-item-3d', payload),
  getCatalogTryOn3D: (payload) => ipcRenderer.invoke('orbit:catalog-tryon-3d', payload),
  purchaseCatalogItem: (payload) => ipcRenderer.invoke('orbit:catalog-purchase', payload),
  getCatalogFavorites: () => ipcRenderer.invoke('orbit:get-catalog-favorites'),
  toggleCatalogFavorite: (item) => ipcRenderer.invoke('orbit:toggle-catalog-favorite', item),
  // Account Statistics (Astra Analytics)
  getAccountStats: (payload) => ipcRenderer.invoke('orbit:account-stats', payload),
  getAccountTransactions: (payload) => ipcRenderer.invoke('orbit:account-transactions', payload),
  // Settings, Custom Cursor & Crosshair Overlay
  getSettings: () => ipcRenderer.invoke('orbit:get-settings'),
  saveSettings: (partial) => ipcRenderer.invoke('orbit:save-settings', partial),
  resetSettings: () => ipcRenderer.invoke('orbit:reset-settings'),
  pickPlayerPath: () => ipcRenderer.invoke('orbit:pick-player-path'),
  pickBackgroundImage: () => ipcRenderer.invoke('orbit:pick-bg-image'),
  pickCustomCursor: (payload) => ipcRenderer.invoke('orbit:pick-custom-cursor', payload),
  applyCustomCursor: (payload) => ipcRenderer.invoke('orbit:apply-custom-cursor', payload),
  resetCustomCursor: () => ipcRenderer.invoke('orbit:reset-custom-cursor'),
  testCrosshairOverlay: (durationMs) => ipcRenderer.invoke('orbit:test-crosshair-overlay', durationMs),
  getRobloxGameSettings: () => ipcRenderer.invoke('orbit:get-roblox-settings'),
  saveRobloxGameSettings: (partial) => ipcRenderer.invoke('orbit:save-roblox-settings', partial),
  getRobloxSettings: () => ipcRenderer.invoke('orbit:get-roblox-settings'),
  saveRobloxSettings: (partial) => ipcRenderer.invoke('orbit:save-roblox-settings', partial),
  clearCache: () => ipcRenderer.invoke('orbit:clear-cache'),
  stopGame: (instanceId) => ipcRenderer.invoke('orbit:stop-game', instanceId),
  launchPlayerApp: () => ipcRenderer.invoke('orbit:launch-player-app'),
  launchGame: (payload) => ipcRenderer.invoke('orbit:launch-game', payload),
  openProfile: (userId) => ipcRenderer.invoke('orbit:open-profile', userId),
  openExternalGame: (placeId) => ipcRenderer.invoke('orbit:open-external-game', placeId),
  openCatalogItem: (assetId, itemType) =>
    ipcRenderer.invoke('orbit:open-catalog-item', { id: assetId, itemType }),
  onAuthUpdated: (callback) => {
    const handler = () => callback();
    ipcRenderer.on('orbit:auth-updated', handler);
    return () => ipcRenderer.removeListener('orbit:auth-updated', handler);
  },
  onSessionState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('orbit:session-state', handler);
    return () => ipcRenderer.removeListener('orbit:session-state', handler);
  },
  onHomePartial: (callback) => {
    const handler = (_event, chunk) => callback(chunk);
    ipcRenderer.on('orbit:home-partial', handler);
    return () => ipcRenderer.removeListener('orbit:home-partial', handler);
  },
  onNavigate: (callback) => {
    const handler = (_event, targetPage) => callback(targetPage);
    ipcRenderer.on('orbit:navigate', handler);
    return () => ipcRenderer.removeListener('orbit:navigate', handler);
  },
  onEcoState: (callback) => {
    const handler = (_event, ecoState) => callback(ecoState);
    ipcRenderer.on('orbit:eco-state', handler);
    return () => ipcRenderer.removeListener('orbit:eco-state', handler);
  },
  onCrosshairToggled: (callback) => {
    const handler = (_event, enabled) => callback(Boolean(enabled));
    ipcRenderer.on('orbit:crosshair-toggled', handler);
    return () => ipcRenderer.removeListener('orbit:crosshair-toggled', handler);
  }
});
