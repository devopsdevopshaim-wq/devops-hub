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

`dist/*.js` is generated from the JSON. Never edit it by hand.

## Which screens are translated

- Translated: the guest app (`live.html`), including the lead form, the install help and the error messages.
- Hebrew only for now: every other page. They are marked `<html data-i18n-fixed="he">`.
  To translate a page, move its texts to keys, then remove that attribute.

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
4. Add `'i18n/dist/xx.js'` to `FILES` in `sw.js`.
5. Run `python3 tools/i18n-build.py`. It must say `0 errors`.

## Add or change a text

1. Add the key to `he.json` and to every other language file.
2. Use `FS.t('key')` in the code, or `data-i18n` in HTML.
3. Run `python3 tools/i18n-build.py` (`--check` only checks, used before shipping).

The build also checks that the files listed in `TRANSLATED` have no Hebrew left in their code.
When you finish translating a JS file, add it to that list.
