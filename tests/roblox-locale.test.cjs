const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'electron', 'main.cjs'), 'utf8');
const app = fs.readFileSync(path.join(root, 'src', 'ui', 'App.tsx'), 'utf8');

function loadLocaleHelpers() {
  const start = main.indexOf('function normalizeRobloxLocale(value) {');
  const end = main.indexOf('function getRobloxPreferredLocale(', start);
  assert.ok(start >= 0 && end > start, 'Roblox locale helpers are missing');

  const context = {};
  vm.createContext(context);
  vm.runInContext(
    main.slice(start, end) +
      '\nglobalThis.helpers = { normalizeRobloxLocale, buildRobloxAcceptLanguage };',
    context
  );
  return context.helpers;
}

test('English Roblox locale sends English as the preferred API language', () => {
  const { buildRobloxAcceptLanguage } = loadLocaleHelpers();
  assert.equal(buildRobloxAcceptLanguage('en_us'), 'en-US,en;q=0.9');
  assert.equal(buildRobloxAcceptLanguage('en-US'), 'en-US,en;q=0.9');
});

test('Russian Roblox locale keeps Russian as the preferred API language', () => {
  const { buildRobloxAcceptLanguage } = loadLocaleHelpers();
  assert.equal(
    buildRobloxAcceptLanguage('ru_ru'),
    'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7'
  );
});

test('other supported Roblox locales are normalized to standard language tags', () => {
  const { buildRobloxAcceptLanguage } = loadLocaleHelpers();
  assert.equal(
    buildRobloxAcceptLanguage('de_de'),
    'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7'
  );
  assert.equal(
    buildRobloxAcceptLanguage('pt_br'),
    'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7'
  );
});

test('invalid Roblox locale falls back safely to Russian', () => {
  const { normalizeRobloxLocale, buildRobloxAcceptLanguage } = loadLocaleHelpers();
  assert.equal(normalizeRobloxLocale('not-a-locale'), '');
  assert.equal(
    buildRobloxAcceptLanguage('not-a-locale'),
    'ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7'
  );
});

test('Roblox API requests use the current setting instead of a hard-coded Russian header', () => {
  const start = main.indexOf('async function requestJson(url, options = {}) {');
  const end = main.indexOf('\nasync function ', start + 1);
  assert.ok(start >= 0 && end > start, 'requestJson function not found');
  const requestJson = main.slice(start, end);
  assert.match(requestJson, /'Accept-Language': buildRobloxAcceptLanguage\(getRobloxPreferredLocale\(part\)\)/);
  assert.doesNotMatch(requestJson, /'Accept-Language':\s*'ru-RU/);
});

test('recommendation and recent-game caches are locale-aware', () => {
  assert.match(main, /discoveryCache\.preferredLocale === preferredLocale/);
  assert.match(main, /cached\.preferredLocale === preferredLocale/);
  assert.match(main, /recentCache\.clear\(\)/);
  assert.match(main, /preferredLocale: getRobloxPreferredLocale\(\)/);
  assert.match(main, /snapshotLocaleMatches && Array\.isArray\(cachedHome\?\.recommendations\)/);
  assert.match(main, /snapshotLocaleMatches && Array\.isArray\(cachedHome\?\.friends\)/);
  assert.match(main, /snapshotLocaleMatches && Array\.isArray\(cachedHome\?\.incomingRequests\)/);
});

test('changing Roblox in-game language refreshes Home data immediately', () => {
  assert.match(app, /key === 'preferredLocale' && authenticated/);
  assert.match(app, /void refreshHome\(\)/);
});
