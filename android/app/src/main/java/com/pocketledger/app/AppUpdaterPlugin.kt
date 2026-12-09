package com.pocketledger.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.Executors

@CapacitorPlugin(name = "AppUpdater")
class AppUpdaterPlugin : Plugin() {

    private val executor = Executors.newSingleThreadExecutor()

    override fun load() {
        executor.execute {
            runCatching {
                File(context.cacheDir, "updates").listFiles()?.forEach { it.delete() }
            }
        }
    }

    @PluginMethod
    fun getAppVersion(call: PluginCall) {
        try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            call.resolve(
                JSObject().apply {
                    put("versionName", info.versionName ?: "1.0.0")
                    put("versionCode", PackageInfoCompat.getLongVersionCode(info))
                },
            )
        } catch (e: Exception) {
            call.reject("Failed to read version: ${e.message}", e)
        }
    }

    @PluginMethod
    fun checkForUpdate(call: PluginCall) {
        val repo = call.getString("repo")?.trim()?.takeIf { it.isNotEmpty() } ?: DEFAULT_REPO
        executor.execute {
            try {
                val installedInfo = context.packageManager.getPackageInfo(context.packageName, 0)
                val currentVersion = (installedInfo.versionName ?: "0.0.0").removePrefix("v")

                val apiUrl = URL("https://api.github.com/repos/$repo/releases/latest")
                val conn = (apiUrl.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 10_000
                    readTimeout = 15_000
                    setRequestProperty("Accept", "application/vnd.github+json")
                    setRequestProperty("User-Agent", "TheWatcher-Android/$currentVersion")
                }

                val status = conn.responseCode
                if (status != 200) {
                    val errText = runCatching { conn.errorStream?.bufferedReader()?.readText() }.getOrNull().orEmpty()
                    conn.disconnect()
                    call.reject("GitHub release check returned HTTP $status ${errText.take(120)}")
                    return@execute
                }

                val json = JSONObject(conn.inputStream.bufferedReader().use { it.readText() })
                conn.disconnect()

                val tagName = json.optString("tag_name")
                val latestVersion = tagName.removePrefix("v")
                val releaseNotes = json.optString("body")
                val htmlUrl = json.optString("html_url")
                val assets = json.optJSONArray("assets")

                var downloadUrl = ""
                var assetSize = 0L
                var assetName = ""
                var expectedSha256 = ""
                var shaAssetUrl = ""

                if (assets != null) {
                    for (i in 0 until assets.length()) {
                        val asset = assets.optJSONObject(i) ?: continue
                        val name = asset.optString("name")
                        if (name.endsWith(".apk", ignoreCase = true)) {
                            downloadUrl = asset.optString("browser_download_url")
                            assetSize = asset.optLong("size", 0L)
                            assetName = name
                            val digest = asset.optString("digest")
                            if (digest.startsWith("sha256:", ignoreCase = true)) {
                                expectedSha256 = digest.substringAfter(':').trim().lowercase(Locale.ROOT)
                            }
                            break
                        }
                    }
                    if (expectedSha256.isEmpty() && assetName.isNotEmpty()) {
                        for (i in 0 until assets.length()) {
                            val asset = assets.optJSONObject(i) ?: continue
                            val name = asset.optString("name")
                            if (name.equals("$assetName.sha256", ignoreCase = true) || name.equals("SHA256SUMS", ignoreCase = true)) {
                                shaAssetUrl = asset.optString("browser_download_url")
                                break
                            }
                        }
                    }
                }

                if (expectedSha256.isEmpty() && shaAssetUrl.isNotEmpty()) {
                    expectedSha256 = fetchExpectedSha256(shaAssetUrl, assetName)
                }

                val updateAvailable = downloadUrl.isNotEmpty() && isNewerVersion(latestVersion, currentVersion)
                call.resolve(
                    JSObject().apply {
                        put("updateAvailable", updateAvailable)
                        put("currentVersion", currentVersion)
                        put("latestVersion", latestVersion)
                        put("tagName", tagName)
                        put("releaseNotes", releaseNotes)
                        put("downloadUrl", downloadUrl)
                        put("assetSize", assetSize)
                        put("assetName", assetName)
                        put("expectedSha256", expectedSha256)
                        put("htmlUrl", htmlUrl)
                    },
                )
            } catch (e: Exception) {
                call.reject("Update check failed: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun downloadAndInstall(call: PluginCall) {
        val url = call.getString("url")?.trim().orEmpty()
        val expectedSha256 = call.getString("expectedSha256")?.trim()?.lowercase(Locale.ROOT).orEmpty()
        val filename = (call.getString("filename") ?: "the-watcher-update.apk")
            .replace(Regex("[^A-Za-z0-9._-]"), "_")

        if (!url.startsWith("https://")) {
            call.reject("Update download URL must use HTTPS")
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            val permIntent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}"),
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(permIntent)
            call.resolve(JSObject().put("status", "permission_required"))
            return
        }

        executor.execute {
            val updatesDir = File(context.cacheDir, "updates").apply { mkdirs() }
            updatesDir.listFiles()?.forEach { old -> old.delete() }
            val outFile = File(updatesDir, filename)

            try {
                val conn = (URL(url).openConnection() as HttpURLConnection).apply {
                    instanceFollowRedirects = true
                    connectTimeout = 15_000
                    readTimeout = 60_000
                    setRequestProperty("User-Agent", "TheWatcher-Android")
                }
                if (conn.responseCode !in 200..299) {
                    val code = conn.responseCode
                    conn.disconnect()
                    call.reject("Download failed with HTTP $code")
                    return@execute
                }

                val totalBytes = conn.contentLengthLong
                val digest = MessageDigest.getInstance("SHA-256")
                val buffer = ByteArray(16 * 1024)
                var downloadedBytes = 0L
                var lastEmitTime = 0L
                var lastPct = -1
                conn.inputStream.use { input ->
                    FileOutputStream(outFile).use { output ->
                        while (true) {
                            val read = input.read(buffer)
                            if (read <= 0) break
                            output.write(buffer, 0, read)
                            digest.update(buffer, 0, read)
                            downloadedBytes += read
                            val now = System.currentTimeMillis()
                            val pct = if (totalBytes > 0) {
                                ((downloadedBytes * 100L) / totalBytes).toInt().coerceIn(0, 100)
                            } else {
                                -1
                            }
                            if ((pct != lastPct && now - lastEmitTime >= 150) || pct == 100) {
                                lastPct = pct
                                lastEmitTime = now
                                notifyListeners(
                                    "updateProgress",
                                    JSObject().apply {
                                        put("percent", pct)
                                        put("downloaded", downloadedBytes)
                                        put("total", totalBytes)
                                    },
                                )
                            }
                        }
                    }
                }
                conn.disconnect()

                val actualSha256 = digest.digest().joinToString("") { "%02x".format(it) }
                if (expectedSha256.isNotEmpty() && actualSha256 != expectedSha256) {
                    outFile.delete()
                    call.reject("Downloaded APK checksum mismatch ($actualSha256 != $expectedSha256)")
                    return@execute
                }

                val apkUri = FileProvider.getUriForFile(
                    context,
                    "${context.packageName}.fileprovider",
                    outFile,
                )
                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(installIntent)
                call.resolve(
                    JSObject().apply {
                        put("status", "installing")
                        put("sha256", actualSha256)
                    },
                )
            } catch (e: Exception) {
                outFile.delete()
                call.reject("Download/install failed: ${e.message}", e)
            }
        }
    }

    private fun fetchExpectedSha256(url: String, assetName: String): String = runCatching {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            instanceFollowRedirects = true
            connectTimeout = 8_000
            readTimeout = 10_000
            setRequestProperty("User-Agent", "TheWatcher-Android")
        }
        if (conn.responseCode !in 200..299) {
            conn.disconnect()
            return ""
        }
        val text = conn.inputStream.bufferedReader().use { it.readText() }
        conn.disconnect()
        val lines = text.lines()
        val matchingLine = lines.firstOrNull { it.contains(assetName) } ?: lines.firstOrNull().orEmpty()
        val hexMatch = Regex("""\b([a-fA-F0-9]{64})\b""").find(matchingLine)
        hexMatch?.groupValues?.get(1)?.lowercase(Locale.ROOT).orEmpty()
    }.getOrDefault("")

    private fun isNewerVersion(latest: String, current: String): Boolean {
        val a = latest.split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.map { it.toIntOrNull() ?: 0 }
        val b = current.split(Regex("[^0-9]+")).filter { it.isNotEmpty() }.map { it.toIntOrNull() ?: 0 }
        val len = maxOf(a.size, b.size)
        for (i in 0 until len) {
            val av = a.getOrElse(i) { 0 }
            val bv = b.getOrElse(i) { 0 }
            if (av != bv) return av > bv
        }
        return false
    }

    companion object {
        private const val DEFAULT_REPO = "mohammedmukhlis-cell/mukhlis-money-ledger-app"
    }
}
