// v279: the program's own Windows dialogs (dialogs-i18n.js) in every studio language, and no Hebrew text left in main.js's dialogs
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../dialogs-i18n');

test('every dialog text exists in all 11 languages, with no Hebrew outside Hebrew', () => {
  assert.strictEqual(L.LANGS.length, 11);
  for (const [key, row] of Object.entries(L.STR)) {
    for (const l of L.LANGS) {
      assert.ok(row[l] && row[l].trim(), key + ' is missing in ' + l);
      if (l !== 'he') assert.ok(!/[\u0590-\u05FF]/.test(row[l]), key + ' has Hebrew in ' + l);
    }
  }
});

test('the studio language picks the dialog language; others fall back to English', () => {
  assert.strictEqual(L.setLang('he-IL'), 'he');
  assert.strictEqual(L.t('closeQ'), 'לסגור את התוכנה?');
  assert.strictEqual(L.setLang('pt-BR'), 'pt');
  assert.strictEqual(L.setLang('zh-Hans-CN'), 'zh');
  assert.strictEqual(L.setLang('ar-u-nu-latn'), 'ar');
  assert.strictEqual(L.setLang('it'), 'it');
  assert.strictEqual(L.t('exit'), 'Esci');
  assert.strictEqual(L.setLang('ja-JP'), 'en');
  assert.strictEqual(L.t('removeQ'), 'Uninstall Optimus from this computer?');
  assert.strictEqual(L.setLang(''), 'en');
  assert.throws(() => L.t('no-such-key'));
});

test('main.js dialogs read their text from dialogs-i18n.js', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const code = src.split('\n').map((x) => x.replace(/\/\/.*$/, ''));
  const heb = code.filter((x) => /[\u0590-\u05FF]/.test(x));
  // only the folder and file names the program writes stay Hebrew (existing photos are there)
  for (const x of heb) assert.ok(/'ערוכות'|'תמונה'/.test(x) && !/title:|message:|detail:|buttons:/.test(x), 'Hebrew left: ' + x.trim().slice(0, 100));
  assert.ok(/ipcMain\.on\('ui:lang'/.test(src));
  assert.ok(fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf8').includes("ipcRenderer.send('ui:lang'"));
});
