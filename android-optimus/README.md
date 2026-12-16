# אופטימוס לאנדרואיד (Google Play)

A Trusted Web Activity: the Android app opens the studio of frame-studio (studio.html?app=play) in Chrome, full screen,
with everything the site has (printing, camera, offline copy). Updates to the site reach the app by themselves; a new
app build is needed only for the app itself (icon, name, Android version).

- Package: `com.framemagnets.optimus` (permanent: Google Play knows the app by it).
- Built by `.github/workflows/android-optimus.yml`. With the secrets `ANDROID_KEYSTORE_B64` (the upload key, PKCS12 in base64,
  alias `upload`) and `ANDROID_KEY_PASS`, it builds the signed `Optimus.aab` (for Google Play) and `Optimus.apk` (direct download)
  and puts them on the release `android-latest`. Without them it builds a debug APK for testing only.
- Full screen needs `https://devopsdevopshaim-wq.github.io/.well-known/assetlinks.json` with the SHA-256 of the upload key and of
  Google Play's app signing key; without it the app works with a thin address bar on top.
- In the app the site hides prices and plan requests (Google Play's rule on payments for digital goods): `FS_PLAY` in studio.html.
- `store/`: the store listing texts and pictures.
- `store/assetlinks.json`: the file for `https://devopsdevopshaim-wq.github.io/.well-known/assetlinks.json` (the root site, the repo
  `devopsdevopshaim-wq.github.io`, with a `.nojekyll`). It holds the upload key's SHA-256; add Google Play's app signing key SHA-256
  (Play Console → Test and release → App integrity) beside it.
