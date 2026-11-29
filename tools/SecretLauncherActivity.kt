package com.dfdx047.phoenixemu

import android.app.Activity
import android.content.Intent
import android.content.pm.ActivityInfo
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.BitmapFactory
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.InputDevice
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.ImageView
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.Switch
import android.widget.TextView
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
            assets.open("evermore-cover.jpg").use { BitmapFactory.decodeStream(it) }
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
                LinearLayout.LayoutParams.MATCH_PARENT, 124.dp()
            ).apply { bottomMargin = 4.dp() })
        }
        outer.addView(heading("SECRET OF EVERMORE", 25f, true))
        outer.addView(heading("Super Nintendo · Édition Android", 13f).apply {
            setTextColor(0xFFB8C5D4.toInt())
        })

        // Authentic cover art is bundled in the APK; no runtime network needed.
        runCatching {
            assets.open("evermore_cover.jpg").use { input ->
                BitmapFactory.decodeStream(input)
            }
        }.getOrNull()?.let { coverBitmap ->
            val cover = ImageView(this).apply {
                setImageBitmap(coverBitmap)
                scaleType = ImageView.ScaleType.FIT_CENTER
                adjustViewBounds = true
                contentDescription = "Jaquette de Secret of Evermore"
            }
            outer.addView(cover, LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, 220.dp()
            ).apply { topMargin = 10.dp(); bottomMargin = 7.dp() })
        }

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
        slider("Taille des touches", "touch_size", 105, 75, 145)
        slider("Opacité des touches", "touch_opacity", 70, 30, 100)

        val autoHide = Switch(this).apply {
            text = "Masquer les touches avec une manette Bluetooth / USB"
            textSize = 13f
            setTextColor(Color.WHITE)
            isChecked = preferences.getBoolean("hide_on_gamepad", true)
            setOnCheckedChangeListener { _, on ->
                preferences.edit().putBoolean("hide_on_gamepad", on).apply()
            }
        }
        settingsPanel.addView(autoHide)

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
            setOnClickListener { launchGame() }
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
        val op = preferences.getInt("touch_opacity", 70).coerceIn(30, 100) / 100f
        val scale = preferences.getInt("touch_size", 105).coerceIn(75, 145) / 100f
        val hideGamepad = preferences.getBoolean("hide_on_gamepad", true)
        val overlay = OverlayConfigNova(
            visivelModo = if (hideGamepad) ModoVisibilidadeOverlay.AUTO_ESCONDER_COM_CONTROLE
                else ModoVisibilidadeOverlay.SEMPRE,
            opacidadeOciosa = op,
            opacidadePressionado = (op + 0.15f).coerceAtMost(1f),
            escalaGlobal = scale,
            zonaMortaDpad = 0.18f,
            dpadDiagonal = true,
            dpadDeslizar = true,
            controles = OverlayConfigNova.layoutSnes()
        )
        startActivity(Intent(this, EmulatorActivity::class.java).apply {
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
