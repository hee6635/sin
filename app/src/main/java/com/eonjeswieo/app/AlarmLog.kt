package com.eonjeswieo.app

import android.content.Context
import android.os.Build
import android.os.SystemClock
import org.json.JSONArray
import org.json.JSONObject

/**
 * v0.258 지난 알람 기록 (이 폰에만 · 마지막 40건): 정한 시각과 실제로 울린 시각, 어떻게 끝났는지.
 * 앱의 "알람이 잘 울리게" 화면과 문의 메일에 보여서, 알람이 늦거나 안 울리는 폰을 찾는 데 쓴다.
 *
 * 한 건: at 정한 시각 · on 실제 시각(안 울렸으면 0) · sn 몇 번째 미룬 것인지 · mute 1 = 소리를 못 냄 · how:
 *   go 알람 신호는 왔는데 아직 화면 · 소리를 못 띄움 / note 알림으로만 울림 / ring 울리는 중(오래 지나도 이 값이면 중간에 끊긴 것)
 *   off 끔 / snooze 미룸 / auto 3분 동안 안 꺼서 저절로 미룸 / miss 끝까지 안 끔 / next 울리는 중에 다음 알람으로 이어짐
 *   skip 5분 전 알림에서 끔 / none 안 울림 / boot 안 울림(그 사이 폰이 꺼졌다 켜짐)
 */
object AlarmLog {
    private const val PREFS = "alarm_log"
    private const val KEY = "json"
    private const val MAX = 40

    private fun prefs(ctx: Context) =
        (if (Build.VERSION.SDK_INT >= 24) ctx.applicationContext.createDeviceProtectedStorageContext() else ctx.applicationContext)
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun read(ctx: Context): JSONArray =
        try { JSONArray(prefs(ctx).getString(KEY, null) ?: "[]") } catch (e: Exception) { JSONArray() }

    private fun write(ctx: Context, a: JSONArray) {
        while (a.length() > MAX) a.remove(0)
        prefs(ctx).edit().putString(KEY, a.toString()).commit()
    }

    /** 기록이 잘못돼도 알람은 그대로 울려야 하므로 모두 감싸 둠 */
    @Synchronized
    fun add(ctx: Context, at: Long, on: Long, sn: Int, how: String) {
        try {
            val a = read(ctx)
            a.put(JSONObject().put("at", at).put("on", on).put("sn", sn).put("how", how))
            write(ctx, a)
        } catch (e: Exception) {
        }
    }

    /** 가장 최근의 그 알람(정한 시각이 같은 것)이 아직 안 끝났으면 상태를 바꿈 */
    @Synchronized
    fun mark(ctx: Context, at: Long, how: String, mute: Boolean = false) {
        try {
            val a = read(ctx)
            for (i in a.length() - 1 downTo 0) {
                val o = a.optJSONObject(i) ?: continue
                if (o.optLong("at") != at) continue
                if (o.optString("how") != "go" && o.optString("how") != "ring") return
                o.put("how", how)
                if (mute) o.put("mute", 1)
                write(ctx, a)
                return
            }
        } catch (e: Exception) {
        }
    }

    /** 시각이 지났는데 목록에 그대로 남아 있던 알람 = 안 울린 것 */
    fun missed(ctx: Context, r: Ring) {
        val boot = System.currentTimeMillis() - SystemClock.elapsedRealtime()
        add(ctx, r.at, 0L, r.snCount, if (r.at < boot) "boot" else "none")
    }

    fun json(ctx: Context): String = read(ctx).toString()

    @Synchronized
    fun clear(ctx: Context) {
        try { prefs(ctx).edit().clear().apply() } catch (e: Exception) {}
    }
}
