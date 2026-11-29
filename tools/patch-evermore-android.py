#!/usr/bin/env python3
"""Create a dedicated native Secret of Evermore Android app from PhoenixEmu.
The actual copyrighted ROM is NEVER uploaded to GitHub; placeholder only.
"""
from pathlib import Path
import shutil,sys

root=Path(sys.argv[1] if len(sys.argv)>1 else "phoenix")
src=root/"app/src/main"
manifest=src/"AndroidManifest.xml"
m=manifest.read_text(encoding="utf-8")
assert 'android:name=".MainActivity"' in m
assert 'android:process=":emu"' in m

# Make our private launch screen the launcher, and keep Phoenix's regular library
# internal (its settings implementation remains compiled for the in-game pause menu).
m=m.replace(
'''            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>''', "", 1)
m=m.replace('android:name=".MainActivity"\n            android:exported="true"',
            'android:name=".MainActivity"\n            android:exported="false"',1)
new_activity = '''        <activity
            android:name=".SecretLauncherActivity"
            android:exported="true"
            android:screenOrientation="landscape"
            android:label="Secret of Evermore">
            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>
        </activity>

'''
m=m.replace('        <activity\n            android:name=".MainActivity"',new_activity+'        <activity\n            android:name=".MainActivity"',1)
m=m.replace('android:screenOrientation="fullUser"', 'android:screenOrientation="landscape"',1)
m=m.replace('    <uses-permission android:name="android.permission.INTERNET" />', '')
manifest.write_text(m,encoding="utf-8")

# API 37 is unavailable in this runner; use SDK 36.
for module in ("app", "emulator"):
    gf = root/module/"build.gradle.kts"
    data = gf.read_text(encoding="utf-8")
    data = data.replace("version = release(37)", "version = release(36)")
    data = data.replace("targetSdk = 37", "targetSdk = 36")
    gf.write_text(data, encoding="utf-8")

gradle=root/"app/build.gradle.kts"
g=gradle.read_text(encoding="utf-8")
assert 'applicationId = "com.dfdx047.phoenixemu"' in g
g=g.replace('applicationId = "com.dfdx047.phoenixemu"',
            'applicationId = "com.battosensei.secretofevermore"')
# The tested build is a debug configuration, but it is signed again after the
# original ROM has been inserted locally.
g=g.replace('applicationIdSuffix = ".debug"', '// dedicated release ID: no .debug suffix')
# Store the padded ROM raw to make final offline replacement straightforward.
g=g.replace('android {\n', '''android {
    androidResources {
        noCompress.add("sfc")
    }
''',1)
gradle.write_text(g,encoding="utf-8")

loader=src/"java/com/dfdx047/phoenixemu/emulator/CarregadorDeJogo.kt"
k=loader.read_text(encoding="utf-8")
anchor='''                    if (romUri != null) {
                        val uri = Uri.parse(romUri)'''
replacement='''                    if (romUri == "asset://secret.sfc") {
                        // Built-in offline game, no SAF picker or network required.
                        val bytes = context.assets.open("secret.sfc").use { it.readBytes() }
                        romBytes = bytes
                        val cachedRom = File(context.cacheDir, "Secret-of-Evermore.sfc")
                        romPath = cachedRom.absolutePath
                        if (nucleo.precisaDeFullPath()) {
                            cachedRom.writeBytes(bytes)
                        }
                    } else if (romUri != null) {
                        val uri = Uri.parse(romUri)'''
if anchor not in k: raise SystemExit("Cannot locate game loader hook")
k=k.replace(anchor,replacement,1)
loader.write_text(k,encoding="utf-8")

launcher=Path("tools/SecretLauncherActivity.kt").read_text(encoding="utf-8")
destination=src/"java/com/dfdx047/phoenixemu/SecretLauncherActivity.kt"
destination.write_text(launcher,encoding="utf-8")

strings=src/"res/values/strings.xml"
s=strings.read_text(encoding="utf-8")
s=s.replace('<string name="app_name">Phoenix Emu</string>',
            '<string name="app_name">Secret of Evermore</string>',1)
strings.write_text(s,encoding="utf-8")

assets=src/"assets"
assets.mkdir(exist_ok=True)
(assets/"secret.sfc").write_bytes(bytes(3*1024*1024))
print("SNES package, native Snes9x core, button settings and Bluetooth mapping prepared")
