const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const sourcePath = path.join(__dirname, '..', 'src', 'ui', 'i18n.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS
  }
}).outputText;
const moduleShim = { exports: {} };
vm.runInNewContext(compiled, {
  exports: moduleShim.exports,
  module: moduleShim
});
const { translateClientText, getClientLocale, setActiveClientLanguage } = moduleShim.exports;

test('Russian remains unchanged when Russian is selected', () => {
  assert.equal(translateClientText('Главная', 'ru'), 'Главная');
});

test('static interface labels are professionally translated', () => {
  assert.equal(translateClientText('Главная', 'en'), 'Home');
  assert.equal(translateClientText('Настройки игры Roblox', 'en'), 'Roblox Game Settings');
  assert.equal(translateClientText('Язык клиента', 'en'), 'Client Language');
  assert.equal(translateClientText('Русский', 'en'), 'Russian');
  assert.equal(translateClientText('Английский', 'en'), 'English');
});

test('dynamic favorite notifications keep the item name', () => {
  assert.equal(
    translateClientText('«Sky Block» добавлен в избранное', 'en'),
    '“Sky Block” added to favorites'
  );
});

test('dynamic group and server messages preserve names', () => {
  assert.equal(
    translateClientText('Вы вступили в группу «Builders»', 'en'),
    'You joined “Builders”'
  );
  assert.equal(
    translateClientText('Входим на приватный сервер «VIP Server»…', 'en'),
    'Joining private server “VIP Server”…'
  );
});

test('dynamic session and bundle tooltips use standard English terminology', () => {
  assert.equal(translateClientText('Blade (3 окна)', 'en'), 'Blade (3 windows)');
  assert.equal(
    translateClientText('Sword (Пак / Бандл: Animation Pack) Нажми, чтобы открыть подробности предмета', 'en'),
    'Sword (Bundle: Animation Pack)\nClick to view item details'
  );
});

test('unknown content is preserved rather than mistranslated', () => {
  assert.equal(translateClientText('player_custom_display_name', 'en'), 'player_custom_display_name');
});

test('date and number formatting locale follows the selected client language', () => {
  setActiveClientLanguage('en');
  assert.equal(getClientLocale(), 'en-US');
  setActiveClientLanguage('ru');
  assert.equal(getClientLocale(), 'ru-RU');
});

test('Electron-style dynamic API errors are translated', () => {
  assert.equal(
    translateClientText('Игрок с ником @SonLove не найден.', 'en'),
    'Player with username @SonLove was not found.'
  );
  assert.equal(
    translateClientText('Плейс #12345', 'en'),
    'Experience #12345'
  );
});
