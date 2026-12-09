package com.pocketledger.app

import android.content.Context
import android.os.Bundle
import android.view.WindowManager
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(SmsLedgerPlugin::class.java)
        registerPlugin(BiometricLockPlugin::class.java)
        registerPlugin(ShareExportPlugin::class.java)
        registerPlugin(AppUpdaterPlugin::class.java)

        super.onCreate(savedInstanceState)

        val prefs = getSharedPreferences("watcher_prefs", Context.MODE_PRIVATE)
        if (prefs.getBoolean("secure_screen", false)) {
            window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
    }
}
