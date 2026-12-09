package com.pocketledger.app

import android.content.Intent
import androidx.core.content.FileProvider
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.nio.charset.StandardCharsets

@CapacitorPlugin(name = "ShareExport")
class ShareExportPlugin : Plugin() {

    @PluginMethod
    fun shareFile(call: PluginCall) {
        val rawName = call.getString("filename") ?: "export.txt"
        val content = call.getString("content")
        val mimeType = call.getString("mimeType") ?: "text/plain"
        val title = call.getString("title") ?: "Export Ledger"

        if (content == null) {
            call.reject("Missing export content")
            return
        }

        try {
            val safeName = rawName.replace(Regex("[^A-Za-z0-9._-]"), "_")
            val exportDir = File(context.cacheDir, "exports").apply { mkdirs() }
            val outFile = File(exportDir, safeName)
            outFile.writeText(content, StandardCharsets.UTF_8)

            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                outFile,
            )

            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = mimeType
                putExtra(Intent.EXTRA_STREAM, uri)
                putExtra(Intent.EXTRA_SUBJECT, safeName)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            val chooser = Intent.createChooser(sendIntent, title).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            bridge.activity?.startActivity(chooser) ?: context.startActivity(chooser)
            call.resolve(JSObject().put("shared", true))
        } catch (e: Exception) {
            call.reject("Export failed: ${e.message}", e)
        }
    }
}
