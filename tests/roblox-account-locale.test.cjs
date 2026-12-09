const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
const preload = fs.readFileSync(path.join(root, 'electron', 'preload.cjs'), 'utf8');
const app = fs.readFileSync(path.join(root, 'src', 'ui', 'App.tsx'), 'utf8');
const types = fs.readFileSync(path.join(root, 'src', 'vite-env.d.ts'), 'utf8');

function sourceBetween(startMarker, endMarker) {
  const start = main.indexOf(startMarker);
  const end = main.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, 'missing source block: ' + startMarker);
  return main.slice(start, end);
}

function localeHelpers() {
  const source = sourceBetween(
    'function normalizeRobloxLocale(value) {',
    'function buildRobloxAcceptLanguage(locale) {'
  );
  const context = {};
  vm.createContext(context);
  vm.runInContext(source + '\nglobalThis.normalizeRobloxLocale = normalizeRobloxLocale;', context);
  return context.normalizeRobloxLocale;
}

test('Roblox locale normalizer supports common regions, scripts and numeric regions', () => {
  const normalize = localeHelpers();
  assert.equal(normalize('en-US'), 'en_us');
  assert.equal(normalize('pt_br'), 'pt_br');
  assert.equal(normalize('zh-Hans'), 'zh_hans');
  assert.equal(normalize('ar-001'), 'ar_001');
  assert.equal(normalize('invalid'), '');
});

test('public supported-locale list is cached and fetched without account authentication', async () => {
  const source = sourceBetween(
    'async function getRobloxSupportedLocales(',
    'async function getRobloxAccountLocaleSettings() {'
  );
  const calls = [];
  const context = {
    robloxSupportedLocalesCache: { at: 0, data: [] },
    getActivePartition: () => 'account-partition-42',
    normalizeRobloxLocale: localeHelpers(),
    requestJson: async (...args) => {
      calls.push(args);
      return {
        supportedLocales: [
          { locale: 'en-us', name: 'English', nativeName: 'English' },
          { locale: 'de-de', name: 'German', nativeName: 'Deutsch' }
        ]
      };
    }
  };
  vm.createContext(context);
  vm.runInContext(
    source + '\nglobalThis.loadSupportedLocales = getRobloxSupportedLocales;',
    context
  );

  const first = await context.loadSupportedLocales();
  const second = await context.loadSupportedLocales('another-partition');
  assert.equal(first.length, 2);
  assert.equal(second.length, 2);
  assert.equal(calls.length, 1, 'cached list should avoid repeat requests');
  assert.equal(calls[0][0], 'https://locale.roblox.com/v1/locales/supported-locales');
  assert.equal(calls[0][1].authenticated, false);
  assert.equal(calls[0][1].timeoutMs, 8000);
  assert.equal(calls[0][1].retries, 1);
});

test('Roblox account locale is read through the selected account session', async () => {
  const source = sourceBetween(
    'async function getRobloxAccountLocaleSettings() {',
    'async function setRobloxAccountLocale(payload = {}) {'
  );
  const calls = [];
  const context = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    authenticatedApiRequest: async (...args) => {
      calls.push(args);
      return { supportedLocale: { locale: 'en-us' } };
    },
    getRobloxSupportedLocales: async () => [
      { locale: 'en-us', name: 'English', nativeName: 'English' }
    ],
    normalizeRobloxLocale: localeHelpers(),
    ADDITIONAL_ROBLOX_ACCOUNT_LOCALES: [
      { locale: 'ru-ru', name: 'Russian', nativeName: 'Русский' }
    ],
    robloxAccountLocaleCache: new Map()
  };
  vm.createContext(context);
  vm.runInContext(
    source + '\nglobalThis.readSettings = getRobloxAccountLocaleSettings;',
    context
  );

  const result = await context.readSettings();
  assert.equal(result.currentLocale, 'en-us');
  assert.equal(result.showRobloxTranslations, null);
  assert.equal(result.translationsSettingAvailable, false);
  assert.equal(result.supportedLocales[0].nativeName, 'English');
  assert.equal(result.supportedLocales[1].nativeName, 'Русский');
  assert.equal(result.supportedLocales[1].locale, 'ru-ru');
  assert.equal(result.supportedLocales[1].experimental, undefined);
  assert.equal(context.robloxAccountLocaleCache.get('account-partition-42'), 'en_us');
  assert.equal(calls.length, 1, 'only the active account locale needs authentication');
  assert.equal(calls[0][1], '/v1/locales/user-locale');
  assert.equal(calls[0][4], 'account-partition-42');
});

test('changing Roblox account language validates support and sends the official setting payload', async () => {
  const source = sourceBetween(
    'async function setRobloxAccountLocale(payload = {}) {',
    'async function setRobloxAutomaticTranslations(payload = {}) {'
  );
  const calls = [];
  let invalidations = 0;
  let followupReads = 0;
  const context = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    normalizeRobloxLocale: localeHelpers(),
    ADDITIONAL_ROBLOX_ACCOUNT_LOCALES: [
      { locale: 'ru-ru', name: 'Russian', nativeName: 'Русский' }
    ],
    getRobloxSupportedLocales: async () => [
      { locale: 'en-us', name: 'English', nativeName: 'English' }
    ],
    authenticatedApiRequest: async (...args) => {
      calls.push(args);
      if (args[1] === '/v1/locales/set-user-supported-locale') return { success: true };
      throw new Error('unexpected endpoint ' + args[1]);
    },
    robloxAccountLocaleCache: new Map(),
    invalidateLocalizedGameCaches: () => { invalidations += 1; },
    getRobloxAccountLocaleSettings: async () => {
      followupReads += 1;
      return { currentLocale: 'en_us' };
    }
  };
  vm.createContext(context);
  vm.runInContext(
    source + '\nglobalThis.updateLocale = setRobloxAccountLocale;',
    context
  );

  const result = await context.updateLocale({ locale: 'en-US' });
  assert.equal(result.currentLocale, 'en-us');
  const post = calls.find((call) => call[1] === '/v1/locales/set-user-supported-locale');
  assert.ok(post);
  assert.equal(post[0], 'locale.roblox.com');
  assert.equal(post[2], 'POST');
  assert.deepEqual(JSON.parse(JSON.stringify(post[3])), { supportedLocaleCode: 'en-us' });
  assert.equal(post[4], 'account-partition-42');
  assert.equal(context.robloxAccountLocaleCache.get('account-partition-42'), 'en_us');
  assert.ok(result.supportedLocales.some((locale) => locale.locale === 'ru-ru'));
  assert.equal(invalidations, 1);
  assert.equal(followupReads, 0, 'successful POST should not wait for a second account GET');
});

test('unsupported Roblox account language is rejected before changing the account', async () => {
  const source = sourceBetween(
    'async function setRobloxAccountLocale(payload = {}) {',
    'async function setRobloxAutomaticTranslations(payload = {}) {'
  );
  const calls = [];
  const context = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    normalizeRobloxLocale: localeHelpers(),
    ADDITIONAL_ROBLOX_ACCOUNT_LOCALES: [
      { locale: 'ru-ru', name: 'Russian', nativeName: 'Русский' }
    ],
    getRobloxSupportedLocales: async () => [
      { locale: 'ru-ru', nativeName: 'Русский' }
    ],
    authenticatedApiRequest: async (...args) => {
      calls.push(args);
      return { success: true };
    },
    robloxAccountLocaleCache: new Map(),
    invalidateLocalizedGameCaches: () => {},
    getRobloxAccountLocaleSettings: async () => ({ currentLocale: 'ru_ru' })
  };
  vm.createContext(context);
  vm.runInContext(
    source + '\nglobalThis.updateLocale = setRobloxAccountLocale;',
    context
  );

  await assert.rejects(
    context.updateLocale({ locale: 'fr-fr' }),
    /не вернул выбранный язык/i
  );
  assert.equal(calls.filter((call) => call[2] === 'POST').length, 0);
});

test('automatic Roblox translations use the dedicated account preference endpoint', async () => {
  const source = sourceBetween(
    'async function setRobloxAutomaticTranslations(payload = {}) {',
    'function saveSettings(partial) {'
  );
  const calls = [];
  let invalidations = 0;
  const context = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    authenticatedApiRequest: async (...args) => {
      calls.push(args);
      return { success: true };
    },
    invalidateLocalizedGameCaches: () => { invalidations += 1; },
    getRobloxAccountLocaleSettings: async () => ({
      currentLocale: 'en_us',
      showRobloxTranslations: null,
      translationsSettingAvailable: false
    })
  };
  vm.createContext(context);
  vm.runInContext(
    source + '\nglobalThis.setTranslations = setRobloxAutomaticTranslations;',
    context
  );

  const result = await context.setTranslations({ enabled: false });
  assert.equal(result.translationsSettingAvailable, false);
  assert.equal(calls[0][0], 'locale.roblox.com');
  assert.equal(calls[0][1], '/v1/locales/set-show-roblox-translations');
  assert.equal(calls[0][2], 'POST');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][3])), { showRobloxTranslations: false });
  assert.equal(calls[0][4], 'account-partition-42');
  assert.equal(invalidations, 1);
});

test('account locale controls are wired through preload, IPC, types and Settings UI', () => {
  assert.match(main, /ipcMain\.handle\('orbit:get-roblox-account-locale'/);
  assert.match(main, /ipcMain\.handle\('orbit:set-roblox-account-locale'/);
  assert.match(main, /ipcMain\.handle\('orbit:set-roblox-auto-translations'/);
  assert.match(preload, /getRobloxAccountLocale: \(\) => ipcRenderer\.invoke/);
  assert.match(preload, /setRobloxAccountLocale: \(locale\)/);
  assert.match(preload, /setRobloxAutoTranslations: \(enabled\)/);
  assert.match(types, /getRobloxAccountLocale: \(\) => Promise<OrbitRobloxAccountLocaleSettings>/);
  assert.match(app, /Язык Roblox-аккаунта/);
  assert.match(app, /supportedLocales\.map\(\(locale\) =>/);
  assert.doesNotMatch(app, /Экспериментальные \(Roblox может отклонить\)/);
  assert.match(app, /void refreshHome\(\)/);
  assert.match(app, /window\.orbit\.setRobloxAccountLocale/);
  assert.match(app, /window\.orbit\.setRobloxAutoTranslations/);
  assert.match(app, /Активный аккаунт:/);
});

test('Russian is included in the regular account locale list even when Roblox omits it from its public list', async () => {
  const readSource = sourceBetween(
    'async function getRobloxAccountLocaleSettings() {',
    'async function setRobloxAccountLocale(payload = {}) {'
  );
  const readContext = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    authenticatedApiRequest: async () => ({ supportedLocale: { locale: 'en-us' } }),
    getRobloxSupportedLocales: async () => [
      { locale: 'en-us', name: 'English', nativeName: 'English' }
    ],
    normalizeRobloxLocale: localeHelpers(),
    ADDITIONAL_ROBLOX_ACCOUNT_LOCALES: [
      { locale: 'ru-ru', name: 'Russian', nativeName: 'Русский' }
    ],
    robloxAccountLocaleCache: new Map()
  };
  vm.createContext(readContext);
  vm.runInContext(
    readSource + '\nglobalThis.readSettings = getRobloxAccountLocaleSettings;',
    readContext
  );
  const settings = await readContext.readSettings();
  assert.ok(settings.supportedLocales.some(
    (locale) => locale.locale === 'ru-ru' && !locale.experimental
  ));

  const setSource = sourceBetween(
    'async function setRobloxAccountLocale(payload = {}) {',
    'async function setRobloxAutomaticTranslations(payload = {}) {'
  );
  const calls = [];
  let invalidations = 0;
  const setContext = {
    getAuthState: async () => ({ isAuthenticated: true, user: { id: '42' } }),
    getActivePartition: () => 'account-partition-42',
    normalizeRobloxLocale: localeHelpers(),
    ADDITIONAL_ROBLOX_ACCOUNT_LOCALES: [
      { locale: 'ru-ru', name: 'Russian', nativeName: 'Русский' }
    ],
    getRobloxSupportedLocales: async () => [
      { locale: 'en-us', name: 'English', nativeName: 'English' }
    ],
    authenticatedApiRequest: async (...args) => {
      calls.push(args);
      if (args[1] === '/v1/locales/set-user-supported-locale') return { success: true };
      throw new Error('unexpected endpoint ' + args[1]);
    },
    robloxAccountLocaleCache: new Map(),
    invalidateLocalizedGameCaches: () => { invalidations += 1; },
    getRobloxAccountLocaleSettings: async () => ({ currentLocale: 'ru_ru' })
  };
  vm.createContext(setContext);
  vm.runInContext(
    setSource + '\nglobalThis.updateLocale = setRobloxAccountLocale;',
    setContext
  );
  let followupReads = 0;
  setContext.getRobloxAccountLocaleSettings = async () => {
    followupReads += 1;
    return { currentLocale: 'ru_ru' };
  };
  const result = await setContext.updateLocale({ locale: 'ru-ru' });
  assert.equal(result.currentLocale, 'ru-ru');
  assert.equal(followupReads, 0);
  const post = calls.find((call) => call[1] === '/v1/locales/set-user-supported-locale');
  assert.ok(post);
  assert.deepEqual(JSON.parse(JSON.stringify(post[3])), { supportedLocaleCode: 'ru-ru' });
  assert.equal(post[4], 'account-partition-42');
  assert.equal(invalidations, 1);
});

test('account locale loading no longer waits for the page-specific locale endpoint', () => {
  assert.match(main, /async function getRobloxSupportedLocales/);
  const readSettings = sourceBetween(
    'async function getRobloxAccountLocaleSettings() {',
    'async function setRobloxAccountLocale(payload = {}) {'
  );
  assert.doesNotMatch(readSettings, /user-localization-locus-supported-locales/);
  assert.match(readSettings, /getRobloxSupportedLocales\(partition\)/);
  assert.match(readSettings, /translationsSettingAvailable: false/);
});
