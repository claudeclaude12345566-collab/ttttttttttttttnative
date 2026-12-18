# Neon Breach

Original 3v3 twin-stick tactical shooter in pure React Native (Expo). No WebView or HTML.

## Run locally
```
npm install
npx expo start
```
Open in Expo Go on your phone.

## Build APK on GitHub
1. Create a repository and push this project to the `main` branch.
2. Open the **Actions** tab, then **Build Android APK** (it also runs on every push).
3. When it finishes, download `neon-breach-apk` from the run's **Artifacts**.

The APK is signed with the default debug key, which is fine for testing. For Google Play, add your own keystore.
