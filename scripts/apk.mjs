// Build the Android debug APK and copy it to moss-files. Signed with ~/.android/debug.keystore (Gradle's default for debug).
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { homedir } from 'node:os';

const SDK = process.env.ANDROID_SDK_ROOT || process.env.ANDROID_HOME || 'C:\\Android\\sdk';
const OUT = 'C:\\Users\\hp\\.openclaw\\moss-files\\our-year-2027.apk';
const run = (cmd, opts = {}) => { console.log('>', cmd); execSync(cmd, { stdio: 'inherit', ...opts }); };

run('npx vite build');
if (!existsSync('android')) run('npx cap add android');
run('npx @capacitor/assets generate --android --iconBackgroundColor "#1F4D3A" --splashBackgroundColor "#F6F1E7" --splashBackgroundColorDark "#F6F1E7"');
run('npx cap sync android');

writeFileSync('android/local.properties', `sdk.dir=${SDK.replace(/\\/g, '\\\\')}\n`);

// white notification icon (status bar) as a vector drawable: the 4x3 month grid
mkdirSync('android/app/src/main/res/drawable', { recursive: true });
let rects = '';
for (let i = 0; i < 12; i++) {
  const c = i % 4, r = Math.floor(i / 4);
  const x = 2 + c * 5.25, y = 5 + r * 5;
  rects += `  <path android:fillColor="#FFFFFFFF" android:fillAlpha="${i < 3 ? 1 : 0.45}" android:pathData="M${x + 0.8},${y} h2.6 a0.8,0.8 0 0 1 0.8,0.8 v2.6 a0.8,0.8 0 0 1 -0.8,0.8 h-2.6 a0.8,0.8 0 0 1 -0.8,-0.8 v-2.6 a0.8,0.8 0 0 1 0.8,-0.8 z"/>\n`;
}
writeFileSync('android/app/src/main/res/drawable/ic_stat_ouryear.xml',
  `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">\n${rects}</vector>\n`);

// portrait only + no backups of app data to Google Drive by default config
const mf = 'android/app/src/main/AndroidManifest.xml';
let m = readFileSync(mf, 'utf8');
if (!m.includes('android:screenOrientation')) m = m.replace('<activity', '<activity\n            android:screenOrientation="portrait"');
writeFileSync(mf, m);

console.log('debug keystore:', existsSync(`${homedir()}\\.android\\debug.keystore`) ? 'found' : 'MISSING');
run('.\\gradlew.bat assembleDebug', { cwd: 'android' });
const apk = 'android/app/build/outputs/apk/debug/app-debug.apk';
copyFileSync(apk, OUT);
console.log('APK ->', OUT);
const bt = ['36.0.0', '35.0.0', '34.0.0'].map((v) => `${SDK}\\build-tools\\${v}\\apksigner.bat`).find(existsSync);
if (bt) run(`"${bt}" verify --print-certs "${OUT}"`);
