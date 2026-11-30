package com.dfdx047.phoenixemu

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.InputDevice
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
import android.widget.EditText
import com.dfdx047.phoenixemu.data.BotaoVirtual
import com.dfdx047.phoenixemu.data.ConfigDeAtalhos
import com.dfdx047.phoenixemu.data.ModoVisibilidadeOverlay
import com.dfdx047.phoenixemu.data.OverlayConfigNova
import com.dfdx047.phoenixemu.emulator.EmulatorActivity
import com.google.gson.Gson

/**
 * Single-game SNES front-end. No storage permission, ROM browser or network is required.
 * Gamepads connected through Android Bluetooth/USB are forwarded to EmulatorActivity.
 */
class SecretLauncherActivity : Activity() {
    private val preferences by lazy { getSharedPreferences("evermore_controls", MODE_PRIVATE) }
    private val gson = Gson()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY

        val scroll = ScrollView(this).apply { setBackgroundColor(Color.rgb(17, 23, 32)) }
        val outer = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(28.dp(), 16.dp(), 28.dp(), 22.dp())
        }
        scroll.addView(outer)

        fun heading(value: String, size: Float, strong: Boolean = false): TextView =
            TextView(this).apply {
                text = value
                textSize = size
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER
                if (strong) setTypeface(null, Typeface.BOLD)
            }

        // Optional offline cover art injected at APK packaging time.
        val coverArt = try {
            assets.open("evermore_cover.jpg").use { BitmapFactory.decodeStream(it) }
        } catch (_: Exception) {
            null
        }
        if (coverArt != null) {
            val coverView = ImageView(this).apply {
                setImageBitmap(coverArt)
                scaleType = ImageView.ScaleType.FIT_CENTER
                adjustViewBounds = true
                contentDescription = "Jaquette Secret of Evermore"
            }
            outer.addView(coverView, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 150.dp()
            ).apply { bottomMargin = 4.dp() })
        }
        outer.addView(heading("SECRET OF EVERMORE", 25f, true))
        outer.addView(heading("Super Nintendo · Édition Android", 13f).apply {
            setTextColor(0xFFB8C5D4.toInt())
        })

        val status = heading("", 13f).apply { setPadding(0, 10.dp(), 0, 10.dp()) }
        outer.addView(status)
        val settingsPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(16.dp(), 12.dp(), 16.dp(), 12.dp())
            background = GradientDrawable().apply {
                setColor(0xFF273343.toInt())
                cornerRadius = 20.dp().toFloat()
            }
        }
        outer.addView(settingsPanel, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT
        ).apply { topMargin = 12.dp() })

        fun slider(label: String, pref: String, initial: Int, min: Int, max: Int) {
            val value = preferences.getInt(pref, initial).coerceIn(min, max)
            val title = heading("$label : $value %", 14f)
            settingsPanel.addView(title)
            settingsPanel.addView(SeekBar(this).apply {
                this.max = max - min
                progress = value - min
                setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                    override fun onProgressChanged(bar: SeekBar, progress: Int, fromUser: Boolean) {
                        val v = min + progress
                        title.text = "$label : $v %"
                        if (fromUser) preferences.edit().putInt(pref, v).apply()
                    }
                    override fun onStartTrackingTouch(bar: SeekBar) {}
                    override fun onStopTrackingTouch(bar: SeekBar) {}
                })
            })
        }
        slider("Taille des touches", "touch_size", 125, 90, 165)
        slider("Opacité des touches", "touch_opacity", 100, 70, 100)

        val autoHide = Switch(this).apply {
            text = "Masquer les touches avec une manette Bluetooth / USB"
            textSize = 13f
            setTextColor(Color.WHITE)
            isChecked = preferences.getBoolean("hide_on_gamepad", false)
            setOnCheckedChangeListener { _, on ->
                preferences.edit().putBoolean("hide_on_gamepad", on).apply()
            }
        }
        settingsPanel.addView(autoHide)

        val hdStyle = Switch(this).apply {
            text = "Image nette améliorée (filtre haute définition)"
            textSize = 14f
            setTextColor(Color.WHITE)
            isChecked = preferences.getBoolean("hd_style", true)
            setOnCheckedChangeListener { _, on ->
                preferences.edit().putBoolean("hd_style", on).apply()
            }
        }
        settingsPanel.addView(hdStyle)

        settingsPanel.addView(heading("Codes de triche (facultatifs)", 16f, true))
        val healthCheat = Switch(this).apply {
            text = "PV du héros — code Action Replay (à tester sur ROM européenne)"
            textSize = 13f
            setTextColor(Color.WHITE)
            isChecked = preferences.getBoolean("cheat_health", false)
            setOnCheckedChangeListener { _, on ->
                preferences.edit().putBoolean("cheat_health", on).apply()
            }
        }
        settingsPanel.addView(healthCheat)

        val freeInnCheat = Switch(this).apply {
            text = "Auberges gratuites — Game Genie (compatibilité PAL non garantie)"
            textSize = 13f
            setTextColor(Color.WHITE)
            isChecked = preferences.getBoolean("cheat_inns", false)
            setOnCheckedChangeListener { _, on ->
                preferences.edit().putBoolean("cheat_inns", on).apply()
            }
        }
        settingsPanel.addView(freeInnCheat)

        val customCheat = EditText(this).apply {
            hint = "Code personnel (Game Genie / Action Replay)"
            setHintTextColor(0xFFB0BCCB.toInt())
            setTextColor(Color.WHITE)
            setSingleLine(true)
            setText(preferences.getString("cheat_custom", "") ?: "")
            setOnFocusChangeListener { _, focused ->
                if (!focused) preferences.edit().putString("cheat_custom", text.toString()).apply()
            }
        }
        settingsPanel.addView(customCheat)

        settingsPanel.addView(heading(
            "Les codes sont désactivés par défaut. Fais une sauvegarde avant de les activer.",
            11f
        ))

        outer.addView(heading(
            "Commandes SNES : croix • A/B/X/Y • L/R • Start/Select.\n" +
                "Dans le jeu, Retour ouvre le menu Pause pour modifier les touches et la manette.",
            12f
        ).apply { setPadding(0, 10.dp(), 0, 8.dp()) })

        val play = Button(this).apply {
            text = "▶  JOUER"
            textSize = 17f
            setTextColor(Color.WHITE)
            background = GradientDrawable().apply {
                setColor(0xFF2E8B67.toInt())
                cornerRadius = 18.dp().toFloat()
            }
            setOnClickListener {
                preferences.edit().putString("cheat_custom", customCheat.text.toString()).apply()
                launchGame()
            }
        }
        outer.addView(play, LinearLayout.LayoutParams(
            LinearLayout.LayoutParams.MATCH_PARENT, 56.dp()
        ))
        setContentView(scroll)
        status.text = controllerStatus()
    }

    override fun onResume() {
        super.onResume()
        // The screen can be revisited to adjust touch and Bluetooth gamepad settings.
    }

    private fun controllerStatus(): String {
        val controllerNames = mutableListOf<String>()
        for (deviceId in InputDevice.getDeviceIds()) {
            val device: InputDevice = InputDevice.getDevice(deviceId) ?: continue
            val sourceMask: Int = device.sources
            if ((sourceMask and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
                (sourceMask and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
            ) {
                controllerNames.add(device.name)
            }
        }
        return if (controllerNames.isEmpty()) {
            "🎮 Aucune manette détectée — connecte-la dans les réglages Bluetooth d’Android."
        } else {
            "🎮 Manette détectée : " + controllerNames.joinToString()
        }
    }

    private fun launchGame() {
        val op = preferences.getInt("touch_opacity", 100).coerceIn(70, 100) / 100f
        val scale = preferences.getInt("touch_size", 125).coerceIn(90, 165) / 100f
        val hideGamepad = preferences.getBoolean("hide_on_gamepad", false)
        val overlay = OverlayConfigNova(
            visivelModo = if (hideGamepad) ModoVisibilidadeOverlay.AUTO_ESCONDER_COM_CONTROLE
                else ModoVisibilidadeOverlay.SEMPRE,
            opacidadeOciosa = op,
            opacidadePressionado = (op + 0.15f).coerceAtMost(1f),
            escalaGlobal = scale,
            zonaMortaDpad = 0.18f,
            dpadDiagonal = true,
            dpadDeslizar = true,
            skinId = "moderno",
            mostrarRotulos = true,
            controles = OverlayConfigNova.layoutSnes()
        )
        val cheats = mutableListOf<String>()
        if (preferences.getBoolean("cheat_health", false)) cheats.add("7E4EB3E7")
        if (preferences.getBoolean("cheat_inns", false)) cheats.add("8E2F-178F")
        val custom = preferences.getString("cheat_custom", "")?.trim().orEmpty()
        if (custom.matches(Regex("[A-Za-z0-9-]{8,16}"))) cheats.add(custom)
        startActivity(Intent(this, EmulatorActivity::class.java).apply {
            putExtra("evermore.cheats", cheats.toTypedArray())
            putExtra("evermore.video_hd", preferences.getBoolean("hd_style", true))

            putExtra(EmulatorActivity.EXTRA_NUCLEO, "libsnes9x.so")
            putExtra(EmulatorActivity.EXTRA_ROM, "asset://secret.sfc")
            putExtra(EmulatorActivity.EXTRA_NOME_SAVE, "secret_of_evermore")
            putExtra(EmulatorActivity.EXTRA_TITULO, "Secret of Evermore")
            putExtra(EmulatorActivity.EXTRA_PLATAFORMA, "SNES")
            putExtra(EmulatorActivity.EXTRA_OVERLAY, gson.toJson(overlay))
            putExtra(EmulatorActivity.EXTRA_MAPEAMENTO,
                BotaoVirtual.entries.map { it.padrao }.toIntArray())
            putExtra(EmulatorActivity.EXTRA_ATALHOS_CFG, gson.toJson(ConfigDeAtalhos.padrao()))
            putExtra(EmulatorActivity.EXTRA_IDIOMA, "fr-FR")
            putExtra(EmulatorActivity.EXTRA_AUTOCARREGAR, true)
            putExtra("phoenix.menu_voltar", true)
        })
    }

    private fun Int.dp(): Int = (this * resources.displayMetrics.density + 0.5f).toInt()
}
