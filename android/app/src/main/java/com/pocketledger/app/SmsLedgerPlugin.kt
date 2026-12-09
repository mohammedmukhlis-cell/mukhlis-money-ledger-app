package com.pocketledger.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Telephony
import android.telephony.SubscriptionManager
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.util.concurrent.Executors

@CapacitorPlugin(
    name = "SmsLedger",
    permissions = [
        Permission(
            strings = [Manifest.permission.READ_SMS, Manifest.permission.RECEIVE_SMS],
            alias = "sms",
        ),
        Permission(
            strings = [Manifest.permission.READ_PHONE_STATE],
            alias = "phone",
        ),
    ],
)
class SmsLedgerPlugin : Plugin() {

    private val executor = Executors.newSingleThreadExecutor()

    override fun load() {
        super.load()
        activeInstance = WeakReference(this)
    }

    @PluginMethod
    fun checkSmsPermissions(call: PluginCall) {
        val smsGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_SMS,
        ) == PackageManager.PERMISSION_GRANTED
        val phoneGranted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_PHONE_STATE,
        ) == PackageManager.PERMISSION_GRANTED
        call.resolve(
            JSObject().apply {
                put("sms", smsGranted)
                put("phone", phoneGranted)
            },
        )
    }

    @PluginMethod
    fun requestSmsPermissions(call: PluginCall) {
        requestPermissionForAliases(arrayOf("sms", "phone"), call, "permissionsCallback")
    }

    @PermissionCallback
    private fun permissionsCallback(call: PluginCall) {
        checkSmsPermissions(call)
    }

    @PluginMethod
    fun syncSms(call: PluginCall) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("READ_SMS permission not granted")
            return
        }

        val sinceDate = call.getLong("sinceDate") ?: 0L
        val limit = (call.getInt("limit") ?: 3000).coerceIn(1, 10000)

        executor.execute {
            try {
                val collected = ArrayList<JSONObject>()
                val dedupeKeys = HashSet<String>()

                // 1. Drain buffered messages caught by SmsBroadcastReceiver while app was closed
                val prefs = context.getSharedPreferences(SmsBroadcastReceiver.PREFS_NAME, Context.MODE_PRIVATE)
                val queuedRaw = prefs.getString(SmsBroadcastReceiver.KEY_PENDING, null)
                if (!queuedRaw.isNullOrBlank()) {
                    prefs.edit().remove(SmsBroadcastReceiver.KEY_PENDING).apply()
                    val queued = runCatching { JSONArray(queuedRaw) }.getOrElse { JSONArray() }
                    for (i in 0 until queued.length()) {
                        val item = queued.optJSONObject(i) ?: continue
                        val address = item.optString("address")
                        val body = item.optString("body")
                        val date = item.optLong("date", 0L)
                        if (date <= sinceDate || !SmsBroadcastReceiver.isFinancialSender(address) || body.isBlank()) continue
                        val key = "$address|$date|${body.hashCode()}"
                        if (dedupeKeys.add(key)) {
                            collected.add(item)
                        }
                    }
                }

                // 2. Query Telephony Inbox incrementally after sinceDate, keeping strictly financial senders
                val projection = arrayOf(
                    Telephony.Sms._ID,
                    Telephony.Sms.ADDRESS,
                    Telephony.Sms.BODY,
                    Telephony.Sms.DATE,
                )
                val selection = if (sinceDate > 0L) "${Telephony.Sms.DATE} > ?" else null
                val selectionArgs = if (sinceDate > 0L) arrayOf(sinceDate.toString()) else null
                val sortOrder = "${Telephony.Sms.DATE} DESC"

                context.contentResolver.query(
                    Telephony.Sms.Inbox.CONTENT_URI,
                    projection,
                    selection,
                    selectionArgs,
                    sortOrder,
                )?.use { cursor ->
                    val idIdx = cursor.getColumnIndexOrThrow(Telephony.Sms._ID)
                    val addrIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
                    val bodyIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY)
                    val dateIdx = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE)
                    val subIdx = cursor.getColumnIndex("sub_id")

                    while (cursor.moveToNext() && collected.size < limit) {
                        val address = cursor.getString(addrIdx)?.trim().orEmpty()
                        if (!SmsBroadcastReceiver.isFinancialSender(address)) continue
                        val body = cursor.getString(bodyIdx)?.trim().orEmpty()
                        if (body.isEmpty()) continue
                        val date = cursor.getLong(dateIdx)
                        if (date <= sinceDate) continue

                        val key = "$address|$date|${body.hashCode()}"
                        if (!dedupeKeys.add(key)) continue

                        val obj = JSONObject().apply {
                            put("id", cursor.getLong(idIdx).toString())
                            put("address", address)
                            put("body", body)
                            put("date", date)
                            if (subIdx >= 0 && !cursor.isNull(subIdx)) {
                                put("subId", cursor.getInt(subIdx))
                            }
                        }
                        collected.add(obj)
                    }
                }

                // Return chronologically oldest -> newest so balance snapshots resolve cleanly
                collected.sortBy { it.optLong("date", 0L) }

                val jsArray = JSArray()
                var maxDate = sinceDate
                for (item in collected) {
                    val d = item.optLong("date", 0L)
                    if (d > maxDate) maxDate = d
                    jsArray.put(
                        JSObject().apply {
                            put("id", item.optString("id"))
                            put("address", item.optString("address"))
                            put("body", item.optString("body"))
                            put("date", d)
                            if (item.has("subId")) put("subId", item.optInt("subId"))
                        },
                    )
                }

                call.resolve(
                    JSObject().apply {
                        put("messages", jsArray)
                        put("maxDate", maxDate)
                    },
                )
            } catch (e: Exception) {
                call.reject("SMS sync failed: ${e.message}", e)
            }
        }
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    fun getActiveSims(call: PluginCall) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_PHONE_STATE) != PackageManager.PERMISSION_GRANTED) {
            call.resolve(JSObject().put("sims", JSArray()))
            return
        }

        val subscriptionManager = context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
        val activeList = runCatching { subscriptionManager?.activeSubscriptionInfoList }.getOrNull().orEmpty()

        val sims = JSArray()
        for (info in activeList) {
            sims.put(
                JSObject().apply {
                    put("slot", info.simSlotIndex)
                    put("carrier", info.carrierName?.toString().orEmpty())
                    put("subId", info.subscriptionId)
                },
            )
        }
        call.resolve(JSObject().put("sims", sims))
    }

    companion object {
        @Volatile
        private var activeInstance: WeakReference<SmsLedgerPlugin>? = null

        fun emitLiveSms(entry: JSObject) {
            activeInstance?.get()?.notifyListeners("smsReceived", entry)
        }
    }
}
