// Dijalankan di CI setelah "npx cap add android" dan sebelum "npx cap sync android".
// Tugas: izin lokasi, plugin DeviceSettings (agar tombol "Nyalakan GPS" benar-benar membuka
// pengaturan), orientasi, ikon, splash, warna status bar, versi aplikasi.
// Bagian inti (manifest + plugin + MainActivity) harus berhasil; bagian kosmetik hanya memberi peringatan.
import { readFileSync, writeFileSync, existsSync, readdirSync, copyFileSync, rmSync, statSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'android', 'app');
const main = join(app, 'src', 'main');
const res = join(main, 'res');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const appId = JSON.parse(readFileSync(join(root, 'capacitor.config.json'), 'utf8')).appId;
const pkgPath = appId.split('.');

function fail(msg) { console.error('GAGAL: ' + msg); process.exit(1); }
function warn(msg) { console.warn('peringatan: ' + msg); }
function read(p) { return readFileSync(p, 'utf8'); }

if (!existsSync(app)) fail('folder android/app tidak ada. Jalankan "npx cap add android" dulu.');

// ---------- 1. AndroidManifest ----------
const manifestPath = join(main, 'AndroidManifest.xml');
let manifest = read(manifestPath);
const perms = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
  '<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />',
  '<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />',
  '<uses-feature android:name="android.hardware.location.gps" android:required="false" />',
];
const missing = perms.filter((p) => !manifest.includes(p.match(/android:name="([^"]+)"/)[1]));
if (missing.length) {
  if (!manifest.includes('</manifest>')) fail('AndroidManifest.xml tidak punya </manifest>');
  manifest = manifest.replace('</manifest>', '    ' + missing.join('\n    ') + '\n</manifest>');
}
if (!/android:screenOrientation=/.test(manifest)) {
  if (!/<activity\b/.test(manifest)) fail('AndroidManifest.xml tidak punya <activity>');
  manifest = manifest.replace(/<activity\b/, '<activity android:screenOrientation="portrait"');
}
writeFileSync(manifestPath, manifest);
console.log('manifest: izin lokasi & orientasi potret terpasang');

// ---------- 2. Plugin DeviceSettings + MainActivity ----------
const javaDir = join(main, 'java', ...pkgPath);
mkdirSync(javaDir, { recursive: true });

writeFileSync(join(javaDir, 'DeviceSettingsPlugin.java'), `package ${appId};

import android.content.Context;
import android.content.Intent;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Membantu alur GPS: cek apakah lokasi perangkat menyala, dan buka layar pengaturan yang tepat. */
@CapacitorPlugin(name = "DeviceSettings")
public class DeviceSettingsPlugin extends Plugin {

    @PluginMethod
    public void isLocationEnabled(PluginCall call) {
        boolean on = false;
        LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                on = lm.isLocationEnabled();
            } else {
                on = lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
            }
        }
        JSObject r = new JSObject();
        r.put("enabled", on);
        call.resolve(r);
    }

    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Tidak bisa membuka pengaturan lokasi");
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Tidak bisa membuka pengaturan aplikasi");
        }
    }
}
`);

writeFileSync(join(javaDir, 'MainActivity.java'), `package ${appId};

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DeviceSettingsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`);
console.log('java: DeviceSettingsPlugin + MainActivity ditulis di ' + javaDir);

// ---------- 3. Kosmetik (tidak menggagalkan build) ----------
function tryStep(name, fn) { try { fn(); } catch (e) { warn(`${name}: ${e.message}`); } }

// warna status bar & bilah navigasi
tryStep('styles.xml', () => {
  const p = join(res, 'values', 'styles.xml');
  let s = read(p);
  if (s.includes('statusBarColor')) return;
  const items = '        <item name="android:statusBarColor">#eaf3ff</item>\n        <item name="android:windowLightStatusBar">true</item>\n        <item name="android:navigationBarColor">#f3f8ff</item>\n';
  const re = /(<style name="AppTheme\.NoActionBar"[^>]*>\n)/;
  if (!re.test(s)) throw new Error('style AppTheme.NoActionBar tidak ditemukan');
  s = s.replace(re, '$1' + items);
  writeFileSync(p, s);
  console.log('styles: status bar terang');
});

// ikon peluncur (timpa berkas yang sudah ada, jangan menambah struktur baru)
tryStep('ikon', () => {
  const src = join(root, 'resources', 'android');
  let n = 0;
  for (const dir of readdirSync(src)) {
    const target = join(res, dir);
    if (!existsSync(target)) continue;
    for (const f of readdirSync(join(src, dir))) {
      const webp = join(target, f.replace(/\.png$/, '.webp'));
      if (existsSync(webp)) rmSync(webp);
      copyFileSync(join(src, dir, f), join(target, f));
      n++;
    }
  }
  const bg = join(res, 'values', 'ic_launcher_background.xml');
  if (existsSync(bg)) writeFileSync(bg, '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0A84FF</color>\n</resources>\n');
  console.log(`ikon: ${n} berkas diganti`);
});

// splash bawaan Capacitor (logo Capacitor) -> warna polos senada aplikasi
function pngSolid(w, h, [r, g, b]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const x of buf) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const t = Buffer.from(type), len = Buffer.alloc(4), cr = Buffer.alloc(4);
    len.writeUInt32BE(data.length); cr.writeUInt32BE(crc(Buffer.concat([t, data])));
    return Buffer.concat([len, t, data, cr]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { row[1 + x * 3] = r; row[2 + x * 3] = g; row[3 + x * 3] = b; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
tryStep('splash', () => {
  let n = 0;
  for (const dir of readdirSync(res)) {
    if (!dir.startsWith('drawable')) continue;
    const f = join(res, dir, 'splash.png');
    if (!existsSync(f) || !statSync(f).isFile()) continue;
    const b = readFileSync(f);
    if (b.toString('ascii', 12, 16) !== 'IHDR') continue;
    writeFileSync(f, pngSolid(b.readUInt32BE(16), b.readUInt32BE(20), [0xea, 0xf3, 0xff]));
    n++;
  }
  console.log(`splash: ${n} berkas diganti warna polos`);
});

// versi aplikasi dari package.json
tryStep('versi', () => {
  const p = join(app, 'build.gradle');
  let s = read(p);
  const [ma, mi, pa] = pkg.version.split('.').map((x) => parseInt(x, 10) || 0);
  const code = ma * 10000 + mi * 100 + pa;
  s = s.replace(/versionCode\s+\d+/, `versionCode ${code}`).replace(/versionName\s+"[^"]*"/, `versionName "${pkg.version}"`);
  writeFileSync(p, s);
  console.log(`versi: ${pkg.version} (code ${code})`);
});

console.log('android-patch selesai');
