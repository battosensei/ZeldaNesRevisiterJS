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
            'applicationId = "com.battosensei.secretofevermorev2"')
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


# V2: visibly outlined touch buttons regardless of screen background.
skinfile=src/"java/com/dfdx047/phoenixemu/emulator/Skins.kt"
sk=skinfile.read_text(encoding="utf-8")
modern=sk.index("object SkinModerna : SkinDeControles")
modern_end=sk.index("\nobject Skins {",modern)
portion=sk[modern:modern_end]
old='val corFundo = Color.Black.copy(alpha = (alpha * 0.58f).coerceIn(0f, 1f))'
new='val corFundo = Color(0xFF1D385A).copy(alpha = (0.78f + alpha * 0.20f).coerceIn(0f, 1f))'
assert old in portion
portion=portion.replace(old,new)
old='val contorno = corBase.copy(alpha = (alpha + 0.30f).coerceIn(0f, 1f))'
assert old in portion
portion=portion.replace(old,'val contorno = Color.White.copy(alpha = (0.86f + alpha * 0.14f).coerceIn(0f, 1f))')
portion=portion.replace('Stroke(1.5.dp.toPx())','Stroke(3.dp.toPx())')
portion=portion.replace('corSeta = Color.White.copy(alpha = (alpha * 0.70f).coerceIn(0f, 1f))','corSeta = Color.White.copy(alpha = 1f)')
sk=sk[:modern]+portion+sk[modern_end:]
skinfile.write_text(sk,encoding="utf-8")

# The Snes9x core natively accepts Game Genie and Action Replay codes via
# libretro retro_cheat_set. Apply selected codes after game load, before frames.
core_h=root/"emulator/src/main/cpp/libretro_core.h"
h=core_h.read_text(encoding="utf-8")
assert '#include <string>' in h
h=h.replace('#include <string>','#include <string>\n#include <vector>',1)
h=h.replace('    void reiniciar();','    void reiniciar();\n    void definirCheats(const std::vector<std::string>& codes);',1)
core_h.write_text(h,encoding="utf-8")

core_cpp=root/"emulator/src/main/cpp/libretro_core.cpp"
cp=core_cpp.read_text(encoding="utf-8")
anchor='void LibretroCore::reiniciar() {'
assert anchor in cp
cp=cp.replace(anchor,'''void LibretroCore::definirCheats(const std::vector<std::string>& codes) {
    if (!cheat_reset_ || !cheat_set_ || !jogo_carregado_) return;
    cheat_reset_();
    unsigned index = 0;
    for (const auto& code : codes) {
        if (!code.empty() && code.size() <= 32) {
            cheat_set_(index++, true, code.c_str());
        }
    }
}

'''+anchor,1)
core_cpp.write_text(cp,encoding="utf-8")

bridge=root/"emulator/src/main/cpp/jni_bridge.cpp"
bj=bridge.read_text(encoding="utf-8")
anchor='std::atomic<uint32_t> g_botoes[2] = {};'
assert anchor in bj
bj=bj.replace(anchor,anchor+'''
std::mutex g_cheats_mutex;
std::vector<std::string> g_cheats;
''',1)
anchor='JNIEXPORT jboolean JNICALL\nJava_com_dfdx047_phoenixemu_emulator_NucleoLibretro_nativeCarregarJogo('
assert anchor in bj
bj=bj.replace(anchor,'''JNIEXPORT void JNICALL
Java_com_dfdx047_phoenixemu_emulator_NucleoLibretro_nativeConfigurarCheats(
    JNIEnv *env, jobject /*thiz*/, jobjectArray codes) {
    std::vector<std::string> incoming;
    if (codes != nullptr) {
        jsize n = env->GetArrayLength(codes);
        for (jsize i=0; i<n && i<24; ++i) {
            jstring raw = static_cast<jstring>(env->GetObjectArrayElement(codes, i));
            if (raw != nullptr) {
                auto code = paraStdString(env, raw);
                if (!code.empty() && code.size() <= 32) incoming.push_back(code);
                env->DeleteLocalRef(raw);
            }
        }
    }
    std::lock_guard<std::mutex> lock(g_cheats_mutex);
    g_cheats = std::move(incoming);
}

'''+anchor,1)
anchor='''    if (ok) {
        inicializarRewind();
    } else {'''
assert anchor in bj
bj=bj.replace(anchor,'''    if (ok) {
        std::vector<std::string> codes;
        {
            std::lock_guard<std::mutex> lock(g_cheats_mutex);
            codes = g_cheats;
        }
        g_nucleo.definirCheats(codes);
        inicializarRewind();
    } else {''',1)
bridge.write_text(bj,encoding="utf-8")

nuc=root/"emulator/src/main/java/com/dfdx047/phoenixemu/emulator/NucleoLibretro.kt"
kn=nuc.read_text(encoding="utf-8")
anchor='    private external fun nativeDefinirFiltroVideo(modo: Int)'
assert anchor in kn
kn=kn.replace(anchor,anchor+'\n    private external fun nativeConfigurarCheats(codes: Array<String>)',1)
anchor='    fun definirFiltroVideo(modo: Int) = nativeDefinirFiltroVideo(modo)'
assert anchor in kn
kn=kn.replace(anchor,anchor+'\n    fun configurarCheats(codes: Array<String>) = nativeConfigurarCheats(codes)',1)
nuc.write_text(kn,encoding="utf-8")

activity=src/"java/com/dfdx047/phoenixemu/emulator/EmulatorActivity.kt"
act=activity.read_text(encoding="utf-8")
anchor='        val nomeSave = intent.getStringExtra(EXTRA_NOME_SAVE) ?: "save"'
assert anchor in act
act=act.replace(anchor,anchor+'''
        if (romUriString == "asset://secret.sfc") {
            nucleo.configurarCheats(intent.getStringArrayExtra("evermore.cheats") ?: emptyArray())
            ajustes = ajustes.copy(
                filtro = if (intent.getBooleanExtra("evermore.video_hd", true))
                    FiltroImagem.NITIDO else FiltroImagem.LINEAR,
                mostrarFps = false
            )
        }
''',1)
activity.write_text(act,encoding="utf-8")
print("V2 high contrast, filter, Snes9x cheats hooked")
