package com.eonjeswieo.app

import android.content.Context
import android.media.AudioManager
import android.os.Build

/**
 * v0.245 폰의 알람 볼륨이 0(또는 거의 안 들릴 만큼 작게)이어도 알람 소리가 나게:
 * 울리는 동안만 70%로 올리고, 멈추면 원래 값으로 되돌린다.
 * 도중에 앱이 죽어도 되돌릴 수 있게 원래 값을 적어 둔다. 울리는 중에 사용자가 볼륨을 바꿨으면 그대로 둔다.
 */
object AlarmVolume {
    private const val PREFS = "alarm_volume"
    private const val KEY_ORIG = "orig"
    private const val KEY_SET = "set"

    private fun prefs(ctx: Context) =
        (if (Build.VERSION.SDK_INT >= 24) ctx.applicationContext.createDeviceProtectedStorageContext() else ctx.applicationContext)
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** 올려야 하는지와 올릴 값: 최대의 15%보다 작으면 70% · 아니면 -1 (그대로) */
    fun raised(cur: Int, max: Int): Int = if (max > 0 && cur < max * 0.15f) Math.max(1, Math.round(max * 0.7f)) else -1

    fun raise(ctx: Context) {
        try {
            restore(ctx)   // 지난번에 못 되돌린 값이 있으면 먼저
            val am = ctx.getSystemService(AudioManager::class.java) ?: return
            val cur = am.getStreamVolume(AudioManager.STREAM_ALARM)
            val to = raised(cur, am.getStreamMaxVolume(AudioManager.STREAM_ALARM))
            if (to < 0) return
            prefs(ctx).edit().putInt(KEY_ORIG, cur).putInt(KEY_SET, to).commit()
            am.setStreamVolume(AudioManager.STREAM_ALARM, to, 0)
        } catch (e: Exception) {
            // 방해 금지 등으로 못 바꾸면 그대로 울림
        }
    }

    fun restore(ctx: Context) {
        try {
            val p = prefs(ctx)
            val orig = p.getInt(KEY_ORIG, -1)
            if (orig < 0) return
            val set = p.getInt(KEY_SET, -1)
            p.edit().clear().commit()
            val am = ctx.getSystemService(AudioManager::class.java) ?: return
            if (am.getStreamVolume(AudioManager.STREAM_ALARM) == set) am.setStreamVolume(AudioManager.STREAM_ALARM, orig, 0)
        } catch (e: Exception) {
        }
    }
}
