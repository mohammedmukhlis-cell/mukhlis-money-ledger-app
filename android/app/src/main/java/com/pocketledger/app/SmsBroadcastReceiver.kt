package com.pocketledger.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.getcapacitor.JSObject
import org.json.JSONArray
import org.json.JSONObject

class SmsBroadcastReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (Telephony.Sms.Intents.SMS_RECEIVED_ACTION != intent.action) return
        val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
        if (parts.isEmpty()) return

        val grouped = LinkedHashMap<String, StringBuilder>()
        val timestamps = LinkedHashMap<String, Long>()
        for (msg in parts) {
            val sender = msg.displayOriginatingAddress?.trim().orEmpty()
            if (sender.isEmpty()) continue
            grouped.getOrPut(sender) { StringBuilder() }.append(msg.displayMessageBody.orEmpty())
            timestamps.putIfAbsent(sender, msg.timestampMillis)
        }

        val subId = intent.getIntExtra("android.telephony.extra.SUBSCRIPTION_INDEX", -1)
            .let { if (it >= 0) it else intent.getIntExtra("subscription", -1) }

        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existing = runCatching { JSONArray(prefs.getString(KEY_PENDING, "[]")) }.getOrElse { JSONArray() }

        for ((sender, bodyBuilder) in grouped) {
            if (!isFinancialSender(sender)) continue
            val body = bodyBuilder.toString().trim()
            if (body.isEmpty()) continue
            val ts = timestamps[sender] ?: System.currentTimeMillis()
            val entry = JSONObject().apply {
                put("id", "rx_${ts}_${body.hashCode()}")
                put("address", sender)
                put("body", body)
                put("date", ts)
                if (subId >= 0) put("subId", subId)
            }
            existing.put(entry)

            val jsEntry = JSObject().apply {
                put("id", entry.getString("id"))
                put("address", sender)
                put("body", body)
                put("date", ts)
                if (subId >= 0) put("subId", subId)
            }
            SmsLedgerPlugin.emitLiveSms(jsEntry)
        }

        val capped = JSONArray()
        val start = (existing.length() - MAX_QUEUE_SIZE).coerceAtLeast(0)
        for (i in start until existing.length()) {
            capped.put(existing.getJSONObject(i))
        }
        prefs.edit().putString(KEY_PENDING, capped.toString()).apply()
    }

    companion object {
        const val PREFS_NAME = "watcher_sms_queue"
        const val KEY_PENDING = "pending"
        private const val MAX_QUEUE_SIZE = 200

        private val FINANCIAL_SENDER_REGEX = Regex(
            """(M-?PESA|MPESA|AIRTEL|SAFARICOM|FULIZA|EQUITY|KCB|CO-?OP|NCBA|LOOP|ABSA|I&M|STANBIC|PESALINK|PAYPAL|GOOGLE)""",
            RegexOption.IGNORE_CASE,
        )

        fun isFinancialSender(sender: String?): Boolean {
            if (sender.isNullOrBlank()) return false
            return FINANCIAL_SENDER_REGEX.containsMatchIn(sender)
        }
    }
}
