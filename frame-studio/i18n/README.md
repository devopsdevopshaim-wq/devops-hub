# Languages (i18n)

The screens' texts live in this folder, one JSON file per language:

| File | Language | Direction |
|---|---|---|
| `he.json` | עברית (source language) | RTL |
| `en.json` | English (fallback) | LTR |
| `es.json` | Español | LTR |
| `pt.json` | Português (Brasil) | LTR |
| `fr.json` | Français | LTR |
| `de.json` | Deutsch | LTR |
| `ar.json` | العربية | RTL (Western digits: locale `ar-u-nu-latn`) |
| `zh.json` | 简体中文 | LTR (locale `zh-CN`) |
| `ru.json` | Русский | LTR (locale `ru-RU`) |
| `it.json` | Italiano | LTR (locale `it-IT`) |
| `tr.json` | Türkçe | LTR (locale `tr-TR`) |

`dist/*.js` is generated from the JSON. Never edit it by hand.

## Which screens are translated

- Translated with keys: the guest app (`live.html`), including the lead form, the install help and the error messages.
- Translated in auto mode: the studio (`studio.html`, `<html data-i18n-auto="studio">`). See below.
- Translated in auto mode, set "screen": the hall's screens, `tv.html` (the TV's pairing code) and `wall.html` (the event
  screen, the hosts' screen and the mosaic), `<html data-i18n-auto="screen">`. Their texts are in `screen/<lang>.json`.
  The set is small (about 5 KB a language), so a weak TV does not load the studio's. The language is the TV's own
  (its browser's language), or `?lang=` in the address.
- Translated in auto mode, sets "site" and "download": the business site (`index.html`) and the download page
  (`download.html`), `<html data-i18n-auto="site" data-i18n-local="he">`. Their texts are in `site/<lang>.json` and
  `download/<lang>.json`. `data-i18n-local="he"` picks the language for a local business: a browser language we
  support (other than English) wins; otherwise a browser in Hebrew, or the Israel time zone, stays in Hebrew;
  otherwise English. `?lang=` in the address (the flyers' QR codes use it) and the page's language menu override it.
  Sentences with the owner's name or a date inside them are keys `site_chat_*` (js/chat.js, `L()`); messages sent
  to the owner on WhatsApp stay in Hebrew on purpose, and the AI chat answers in the customer's language.
- Hebrew only for now: every other page (admin, album, mirror, the agreements and more). They are marked `<html data-i18n-fixed="he">`.
  To translate a page, move its texts to keys, then remove that attribute.

## The studio (and the screens): auto mode

The studio has about 4,600 texts spread over 100 scripts. Moving each one to a key would touch almost every line,
so the studio code stays in Hebrew and a dictionary translates what reaches the screen:

- `studio/<lang>.json`: key → text. `studio/he.json` holds the Hebrew text of each key, exactly as it is in the code.
- In Hebrew nothing loads and nothing changes. In any other language the page loads `dist/studio-he.js`,
  `dist/studio-en.js` and its own language, and translates text nodes and the attributes
  `placeholder`, `title`, `aria-label`, `alt` and `label`, also when scripts add them later.
  `alert`, `confirm` and `prompt` are translated too. `dir="rtl"` becomes `ltr`; `css/i18n-ltr.css` fixes the places that set `direction` in CSS.
- A text the scripts build from pieces (`'איפוס ' + name`, a size with numbers) is translated piece by piece.
  A piece it cannot translate stays Hebrew, so half-translated sentences never appear.
- A language without a text shows English. `FS.i18n.missing()` lists the texts still in Hebrew on screen,
  and each one is written once to the console as `[i18n] missing text`.
- Texts the program draws on a photo or a page (sample names, wishes, booklet titles) pass through `FS_T('...')`.
  They follow the language the studio opened in. What the user types is never translated.
- Not translated: anything inside `translate="no"` or `.notranslate`, text areas, and editable text.

The build lists every Hebrew text in the studio's code that has no key in `i18n/studio/todo.txt`.
After changing a studio text in the code, run the build and add the new text to `studio/he.json` and the other files.

## Keys and values

- Every key is fixed English snake_case with a screen prefix, e.g. `guest_send_btn`, `install_copy`, `common_close`.
- Variables are written `{name}`. Keep them exactly in every language. The build fails if they differ.
- Plural: add `<key>_one` for the singular form. It is used when `count` is 1 (by `Intl.PluralRules`). A language without `_one` uses the base key.
- Values may hold simple HTML (`<b>`, `<br>`). Tags must stay balanced.

## In the code

```js
FS.t('guest_up_album', { count: 3 })   // text in the current language
FS.i18n.set('de')                       // switch now, no reload; saved in localStorage 'fs-lang'
FS.i18n.onChange(fn)                    // redraw what JS built
FS.i18n.date(d) / time(d) / num(n)      // in the language's locale
FS.i18n.picker()                        // <select> with the native names
```

In HTML: `data-i18n="key"` (text), `data-i18n-html="key"` (HTML), `data-i18n-attr="placeholder:key;title:key2"`.

Language choice order: `?lang=xx` in the URL, then the saved choice, then the phone or computer language, then English.

A missing key shows English (then Hebrew), and writes `[i18n] missing xx:key` to the console once.

## Add a language

1. Copy `en.json` to `xx.json` and translate every value. Keep the keys and `{variables}`.
2. Add `{ id: 'xx', name: 'native name', dir: 'ltr', locale: 'xx-XX' }` to `LANGS` in `js/i18n.js`.
3. Add `'xx'` to `LANGS` in `tools/i18n-build.py`.
4. Add `'i18n/dist/xx.js'` and `'i18n/dist/studio-xx.js'` to `FILES` in `sw.js`.
   Add `studio/xx.json` too (it may start empty: the studio then shows English).
5. Run `python3 tools/i18n-build.py`. It must say `0 errors`.

## Add or change a text

1. Add the key to `he.json` and to every other language file.
2. Use `FS.t('key')` in the code, or `data-i18n` in HTML.
3. Run `python3 tools/i18n-build.py` (`--check` only checks, used before shipping).

The build also checks that the files listed in `TRANSLATED` have no Hebrew left in their code.
When you finish translating a JS file, add it to that list.
