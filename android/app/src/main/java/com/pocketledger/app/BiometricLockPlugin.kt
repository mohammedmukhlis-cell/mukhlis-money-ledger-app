package com.pocketledger.app

import android.content.Context
import android.view.WindowManager
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "BiometricLock")
class BiometricLockPlugin : Plugin() {

    private val allowedAuthenticators =
        BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.BIOMETRIC_WEAK or
            BiometricManager.Authenticators.DEVICE_CREDENTIAL

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val manager = BiometricManager.from(context)
        val status = manager.canAuthenticate(allowedAuthenticators)
        call.resolve(
            JSObject().apply {
                put("available", status == BiometricManager.BIOMETRIC_SUCCESS)
                put("status", status)
            },
        )
    }

    @PluginMethod
    fun authenticate(call: PluginCall) {
        val fragmentActivity = bridge.activity as? FragmentActivity
        if (fragmentActivity == null) {
            call.reject("Host activity unavailable for biometric prompt")
            return
        }

        val manager = BiometricManager.from(context)
        if (manager.canAuthenticate(allowedAuthenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            call.resolve(
                JSObject().apply {
                    put("authenticated", false)
                    put("error", "Biometric or device credential unlock is not configured on this device.")
                },
            )
            return
        }

        val title = call.getString("title") ?: "Unlock The Watcher"
        val subtitle = call.getString("subtitle") ?: "Confirm identity to view your ledger"

        fragmentActivity.runOnUiThread {
            val executor = ContextCompat.getMainExecutor(fragmentActivity)
            val prompt = BiometricPrompt(
                fragmentActivity,
                executor,
                object : BiometricPrompt.AuthenticationCallback() {
                    override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                        call.resolve(JSObject().put("authenticated", true))
                    }

                    override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                        call.resolve(
                            JSObject().apply {
                                put("authenticated", false)
                                put("error", errString.toString())
                            },
                        )
                    }

                    override fun onAuthenticationFailed() {
                        // BiometricPrompt handles retry feedback cleanly in the system sheet
                    }
                },
            )

            val promptInfo = BiometricPrompt.PromptInfo.Builder()
                .setTitle(title)
                .setSubtitle(subtitle)
                .setAllowedAuthenticators(allowedAuthenticators)
                .build()

            prompt.authenticate(promptInfo)
        }
    }

    @PluginMethod
    fun setSecureScreen(call: PluginCall) {
        val enabled = call.getBoolean("enabled") ?: false
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_SECURE_SCREEN, enabled)
            .apply()

        bridge.activity?.runOnUiThread {
            if (enabled) {
                bridge.activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
            } else {
                bridge.activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
            }
            call.resolve(JSObject().put("enabled", enabled))
        } ?: call.resolve(JSObject().put("enabled", enabled))
    }

    @PluginMethod
    fun getSecureScreen(call: PluginCall) {
        val enabled = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getBoolean(KEY_SECURE_SCREEN, false)
        call.resolve(JSObject().put("enabled", enabled))
    }

    companion object {
        private const val PREFS_NAME = "watcher_prefs"
        private const val KEY_SECURE_SCREEN = "secure_screen"
    }
}
