package com.eonjeswieo.app

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.view.View
import android.os.Bundle
import android.text.TextPaint
import android.text.TextUtils
import android.util.Base64
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/** 앱이 보내 준 위젯 데이터(JSON)를 폰에 저장 */
object WidgetStore {
    private const val PREFS = "widget_data"
    private const val KEY = "json"

    fun save(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
    }

    private const val KEY_ACT = "actions"

    /** 위젯 창에서 체크한 것(최종 상태)을 대기 목록에 적음 — 같은 항목은 마지막 것만 남김 */
    fun addAction(ctx: Context, a: JSONObject) {
        val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val old = try {
            JSONArray(sp.getString(KEY_ACT, "[]"))
        } catch (e: Exception) {
            JSONArray()
        }
        val out = JSONArray()
        val sig = actionSig(a)
        for (i in 0 until old.length()) {
            val o = old.optJSONObject(i) ?: continue
            if (actionSig(o) != sig) out.put(o)
        }
        out.put(a)
        sp.edit().putString(KEY_ACT, out.toString()).apply()
    }

    private fun actionSig(a: JSONObject): String =
        a.optString("t") + "|" + a.optString("k") + "|" + a.optString("id") + "|" + a.optString("pid") + "|" + a.optString("lid")

    /** 앱이 열릴 때 가져가는 대기 목록 (가져가면 비움) */
    fun takeActions(ctx: Context): String {
        val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val s = sp.getString(KEY_ACT, "[]") ?: "[]"
        sp.edit().remove(KEY_ACT).apply()
        return s
    }

    /** 앱이 새 데이터를 보내도, 아직 앱에 반영 안 된 위젯 체크는 그 위에 다시 입혀서 되돌아가 보이지 않게 */
    /** 앱이 보낸 위젯 자료를 저장 · 전과 똑같으면 false (v0.127: 그러면 위젯을 다시 그리지 않음 — 날씨 받기 같은 저장마다 위젯이 버벅이던 것) */
    fun saveFromApp(ctx: Context, json: String): Boolean {
        var out = json
        try {
            val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            val acts = JSONArray(sp.getString(KEY_ACT, "[]"))
            if (acts.length() > 0) {
                val d = JSONObject(json)
                val days = d.optJSONArray("days")
                if (days != null) {
                    for (i in 0 until acts.length()) {
                        val a = acts.optJSONObject(i) ?: continue
                        for (j in 0 until days.length()) {
                            val day = days.optJSONObject(j) ?: continue
                            if (day.optString("k") != a.optString("k")) continue
                            when (a.optString("t")) {
                                "stk" -> for (ln in arrayOf("sa", "stk")) {
                                    val arr = day.optJSONArray(ln) ?: continue
                                    for (q in 0 until arr.length()) {
                                        val s = arr.optJSONObject(q) ?: continue
                                        if (s.optString("id") == a.optString("id")) s.put("n", a.optInt("n", 0))
                                    }
                                }
                                "memo", "line" -> {
                                    val arr = day.optJSONArray("mi") ?: continue
                                    for (q in 0 until arr.length()) {
                                        val m = arr.optJSONObject(q) ?: continue
                                        val hit = if (a.optString("t") == "memo") m.optString("r") == "m" && m.optString("id") == a.optString("id")
                                        else m.optString("r") == "l" && m.optString("pid") == a.optString("pid") && m.optString("lid") == a.optString("lid")
                                        if (hit) m.put("d", a.optBoolean("d", false))
                                    }
                                }
                            }
                        }
                    }
                    out = d.toString()
                }
            }
        } catch (e: Exception) {
            out = json
        }
        val old = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null)
        if (old == out) return false
        save(ctx, out)
        return true
    }

    /** 위젯을 마지막에 그린 상태(크기 · 어떤 값을 썼는지)를 적어 둠 — 앱 "모양 조정" 화면에서 볼 수 있게 (그림이 예상과 다를 때 원인 찾기용) */
    fun note(ctx: Context, key: String, value: String) {
        val sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val o = try { JSONObject(sp.getString("dbg", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
        o.put(key, value)
        sp.edit().putString("dbg", o.toString()).apply()
    }

    fun notes(ctx: Context): String {
        val o = try { JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("dbg", "{}") ?: "{}") } catch (e: Exception) { JSONObject() }
        val sb = StringBuilder()
        for (k in o.keys()) sb.append(k).append(": ").append(o.optString(k)).append("\n")
        return sb.toString().trim()
    }

    // v0.127 한 번 읽은 자료(약 100KB)는 기억해 두고, 저장된 글이 바뀔 때만 다시 읽음 (한 달 위젯을 누를 때마다 3~4번씩 새로 읽던 것)
    private var cacheStr: String? = null
    private var cacheObj: JSONObject? = null

    @Synchronized
    fun load(ctx: Context): JSONObject? {
        val s = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
        if (s == cacheStr) return cacheObj
        val o = try { JSONObject(s) } catch (e: Exception) { null }
        cacheStr = s
        cacheObj = o
        return o
    }

    /** 고쳐 쓸 사본 (날짜 창에서 체크를 바로 보여 줄 때 — 기억해 둔 자료를 건드리지 않게) */
    fun loadFresh(ctx: Context): JSONObject? {
        val s = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
        return try { JSONObject(s) } catch (e: Exception) { null }
    }
}

/** 놓인 위젯을 모두 다시 그리고, 자정에 한 번 더 그리도록 예약 */
object WidgetRefresher {
    private const val REQ_TICK = 4343

    fun refreshAll(ctx: Context) {
        val mgr = AppWidgetManager.getInstance(ctx)
        for (id in mgr.getAppWidgetIds(ComponentName(ctx, TodayWidget1Provider::class.java))) {
            WidgetRenderer.update(ctx, mgr, id, 1)
        }
        for (id in mgr.getAppWidgetIds(ComponentName(ctx, TodayWidget2Provider::class.java))) {
            WidgetRenderer.update(ctx, mgr, id, 2)
        }
        for (id in mgr.getAppWidgetIds(ComponentName(ctx, WeekWidgetProvider::class.java))) {
            WidgetRenderer.update(ctx, mgr, id, 7)
        }
        for (id in mgr.getAppWidgetIds(ComponentName(ctx, MonthWidgetProvider::class.java))) {
            MonthRenderer.update(ctx, mgr, id)
        }
    }

    /** 놓인 위젯 종류(사용 통계용 · 예: "1+7+m") — 개수가 아니라 종류만 */
    fun kinds(ctx: Context): String {
        val mgr = AppWidgetManager.getInstance(ctx)
        val names = listOf(TodayWidget1Provider::class.java to "1", TodayWidget2Provider::class.java to "2", WeekWidgetProvider::class.java to "7", MonthWidgetProvider::class.java to "m")
        val on = names.filter { mgr.getAppWidgetIds(ComponentName(ctx, it.first)).isNotEmpty() }.map { it.second }
        return if (on.isEmpty()) "none" else on.joinToString("+")
    }

    /** 놓인 위젯이 하나라도 있는지 */
    fun hasAny(ctx: Context): Boolean {
        val mgr = AppWidgetManager.getInstance(ctx)
        return arrayOf(TodayWidget1Provider::class.java, TodayWidget2Provider::class.java, WeekWidgetProvider::class.java, MonthWidgetProvider::class.java)
            .any { mgr.getAppWidgetIds(ComponentName(ctx, it)).isNotEmpty() }
    }

    private fun tickIntent(ctx: Context): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, REQ_TICK, Intent(ctx, WidgetTickReceiver::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

    /** 마지막 위젯을 지웠으면 자정 예약도 끔 (위젯이 없는데 매일 깨우지 않게) */
    fun cancelTickIfNone(ctx: Context) {
        if (hasAny(ctx)) return
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.cancel(tickIntent(ctx))
    }

    fun scheduleTick(ctx: Context) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val cal = Calendar.getInstance()
        cal.add(Calendar.DAY_OF_YEAR, 1)
        cal.set(Calendar.HOUR_OF_DAY, 0)
        cal.set(Calendar.MINUTE, 0)
        cal.set(Calendar.SECOND, 5)
        cal.set(Calendar.MILLISECOND, 0)
        am.set(AlarmManager.RTC, cal.timeInMillis, tickIntent(ctx))
    }
}

/** 자정(또는 예약 시각)에 위젯 날짜를 넘김 */
class WidgetTickReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (!WidgetRefresher.hasAny(context)) return   // 위젯을 다 지웠으면 더 예약하지 않음
        WidgetRefresher.refreshAll(context)
        WidgetRefresher.scheduleTick(context)
    }
}

class TodayWidget1Provider : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) WidgetRenderer.update(context, mgr, id, 1)
        WidgetRefresher.scheduleTick(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        WidgetRenderer.update(context, mgr, id, 1)
    }

    override fun onEnabled(context: Context) {
        WidgetRefresher.scheduleTick(context)
    }

    override fun onDisabled(context: Context) {
        WidgetRefresher.cancelTickIfNone(context)
    }
}

class TodayWidget2Provider : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) WidgetRenderer.update(context, mgr, id, 2)
        WidgetRefresher.scheduleTick(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        WidgetRenderer.update(context, mgr, id, 2)
    }

    override fun onEnabled(context: Context) {
        WidgetRefresher.scheduleTick(context)
    }

    override fun onDisabled(context: Context) {
        WidgetRefresher.cancelTickIfNone(context)
    }
}

/** 7일 위젯: 이번 주(주 시작 요일부터 7일) */
class WeekWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) WidgetRenderer.update(context, mgr, id, 7)
        WidgetRefresher.scheduleTick(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        WidgetRenderer.update(context, mgr, id, 7)
    }

    override fun onEnabled(context: Context) {
        WidgetRefresher.scheduleTick(context)
    }

    override fun onDisabled(context: Context) {
        WidgetRefresher.cancelTickIfNone(context)
    }
}

/**
 * 위젯 그림을 직접 그려서(비트맵) 붙인다. 달력 칸과 같은 짜임:
 * 날짜(+공휴일 이름) → 근무 동그라미 → 스티커 → 메모 한 줄.
 */
object WidgetRenderer {
    internal class Pal(val bg: Int, val fg: Int, val sub: Int, val pill: Int, val sun: Int, val sat: Int, val line: Int, val link: Int, val chip: Int = 0xFF6B7380.toInt(), val chipFg: Int = 0xFFFFFFFF.toInt(), val divider: Int = 0xFFC9CED6.toInt())

    internal val LIGHT = Pal(
        0xFFFFFFFF.toInt(), 0xFF1F2328.toInt(), 0xFF8A919A.toInt(), 0xFFEAECEF.toInt(),
        0xFFD6334A.toInt(), 0xFF3B6FD6.toInt(), 0xFFE3E5E8.toInt(), 0xFF2F6FDE.toInt()
    )
    internal val DARK = Pal(
        0xFF23282E.toInt(), 0xFFF2F4F7.toInt(), 0xFF9AA3AD.toInt(), 0xFF39414A.toInt(),
        0xFFFF6B7F.toInt(), 0xFF7BA2FF.toInt(), 0xFF3A424B.toInt(), 0xFF7BA2FF.toInt(),
        0xFFB4BCC6.toInt(), 0xFF23282E.toInt(), 0xFF4B545E.toInt()
    )
    private val iconCache = HashMap<String, Bitmap?>()
    internal var dens = 3f   // 화면 밀도 (dp 계산용)

    /** 사진 스티커: 앱이 data URL(base64)로 보내 준 작은 그림을 비트맵으로 (한 번 풀어서 기억) */
    @Synchronized
    fun iconBitmap(icons: JSONObject?, id: String): Bitmap? {
        val src = icons?.optString(id, "") ?: ""
        if (src.isEmpty()) return null
        val key = id + ":" + src.length
        if (iconCache.containsKey(key)) return iconCache[key]
        var bmp: Bitmap? = null
        try {
            val b64 = src.substringAfter(",", "")
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (e: Exception) {
            bmp = null
        }
        if (iconCache.size > 40) iconCache.clear()
        iconCache[key] = bmp
        return bmp
    }

    private val DOW = arrayOf("일", "월", "화", "수", "목", "금", "토")

    internal fun dateKey(cal: Calendar): String =
        String.format("%04d-%02d-%02d", cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH))

    /** v0.233 기간 띠 (앱 달력 .pl.pvl 과 같은 모양): 칸 양옆 끝까지 이어지는 색 띠 · 높이는 메모 줄의 3/4 · 진짜 시작 · 끝 날엔 진한 세로 막대. 이름(nm)은 띠 전체에 이어 쓴 글을 칸마다 자기 폭만큼만 잘라 그림 */
    internal fun mixColor(a: Int, b: Int, t: Float): Int {
        val r = (Color.red(a) * t + Color.red(b) * (1 - t)).toInt()
        val g = (Color.green(a) * t + Color.green(b) * (1 - t)).toInt()
        val bl = (Color.blue(a) * t + Color.blue(b) * (1 - t)).toInt()
        return Color.rgb(r, g, bl)
    }
    internal fun drawPeriod(cv: Canvas, pv: JSONObject, nm: BandName?, cx0: Float, cx1: Float, pad: Float, py: Float, h: Float, night: Boolean, bg: Int, textSize: Float, u: Float) {
        val pc = parseColor(pv.optString("c", ""), 0xFFF08A3C.toInt())
        val s = pv.optInt("s", 0) == 1
        val e = pv.optInt("e", 0) == 1
        val top = py + h * 0.11f
        val bot = py + h * 0.89f
        val l = if (s) cx0 + pad else cx0
        val r = if (e) cx1 - pad else cx1
        val rad = Math.min(4f * u, (bot - top) * 0.35f)
        val bp = Paint(Paint.ANTI_ALIAS_FLAG)
        bp.color = mixColor(pc, bg, if (night) 0.45f else 0.55f)
        val path = Path()
        path.addRoundRect(RectF(l, top, r, bot), floatArrayOf(if (s) rad else 0f, if (s) rad else 0f, if (e) rad else 0f, if (e) rad else 0f, if (e) rad else 0f, if (e) rad else 0f, if (s) rad else 0f, if (s) rad else 0f), Path.Direction.CW)
        cv.save()
        cv.clipPath(path)
        cv.drawRect(RectF(l, top, r, bot), bp)
        val cap = Math.max(2f, 3f * u * 0.75f)
        bp.color = pc
        if (pv.optInt("b", 0) == 1) cv.drawRect(RectF(l, top, l + cap, bot), bp)
        if (pv.optInt("x", 0) == 1) cv.drawRect(RectF(r - cap, top, r, bot), bp)
        cv.restore()
        if (nm != null && nm.right - nm.x > textSize * 0.92f) {
            val tp = bandPaint(textSize, h)
            tp.color = if (night) Color.WHITE else mixColor(pc, 0xFF1C1712.toInt(), 0.25f)
            cv.save()
            cv.clipRect(l, py, r, py + h)
            cv.drawText(TextUtils.ellipsize(nm.text, tp, nm.right - nm.x, TextUtils.TruncateAt.END).toString(), nm.x, (top + bot) / 2f + tp.textSize * 0.36f, tp)
            cv.restore()
        }
    }

    private fun bandPaint(textSize: Float, h: Float): TextPaint {
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.typeface = WFont.bold
        tp.textAlign = Paint.Align.LEFT
        tp.textSize = Math.min(textSize * 0.92f, h * 0.78f * 0.92f)
        return tp
    }

    /** v0.253 기간 띠 이름 한 줄: 글 · 시작 x · 넘으면 안 되는 오른쪽 끝 */
    internal class BandName(val text: String, val x: Float, val right: Float)

    /** 이 칸(c)의 띠(mi 번째 줄)에 그릴 이름 — 앱 달력 perFit 과 같은 규칙: 시작한 날부터 그 주 띠 끝까지,
     *  주의 마지막 칸(mv)에서 시작했는데 한 칸에 안 들어가면 다음 줄 첫 칸(nx)부터 (next: 다음 줄도 이 그림에 있는지) */
    internal fun bandName(n: Int, day: (Int) -> JSONObject?, memos: (Int) -> List<String>, c: Int, mi: Int, cap: Int, cx: Float, cw: Float, pad: Float, h: Float, textSize: Float, u: Float, next: Boolean): BandName? {
        val lane = (day(c)?.optString("mk", "") ?: "").take(mi).count { it == 'p' || it == 'e' }
        fun at(i: Int): JSONObject? = if (i in 0 until n) day(i)?.optJSONArray("pl")?.optJSONObject(lane) else null
        fun line(i: Int): Int {
            var k = 0
            (day(i)?.optString("mk", "") ?: "").forEachIndexed { q, ch -> if (ch == 'p' || ch == 'e') { if (k == lane) return q; k++ } }
            return -1
        }
        var a = c
        while ((at(a) ?: return null).optInt("s", 0) != 1) a--
        val pv = at(a) ?: return null
        val b = pv.optInt("b", 0) == 1
        val text = if (b) memos(a).getOrNull(line(a)) ?: "" else pv.optString("nx", "")
        if (text.isBlank()) return null
        val x = cx + (a - c) * cw + pad + Math.max(2f, 3f * u * 0.75f) + 3f * u
        val fits = bandPaint(textSize, h).measureText(text) <= cw - 2f * pad - Math.max(2f, 3f * u * 0.75f) - 5f * u
        if (!b && fits) return null
        if (b && !fits && next && pv.optInt("mv", 0) == 1) return if (text.startsWith("♥")) BandName("♥", x, x + cw) else null
        var z = a
        while (true) {
            val x1 = cx + (z - c + 1) * cw
            val lo = lineOrder(day(z), memos(z).size, cap)
            if (lo != null && lo.idx.size > cap && lo.idx.getOrNull(cap - 1) == line(z)) return BandName(text, x, x1 - pad - WidgetLayout.moreBadge(h)[0] - 2f * u)   // "+n" 앞까지
            if (at(z)?.optInt("e", 0) == 1) return BandName(text, x, x1 - pad - 2f * u)
            val nz = at(z + 1)
            if (nz == null || nz.optInt("s", 0) == 1) return BandName(text, x, x1 - 2f * u)
            z++
        }
    }

    /** v0.236 기간 띠 줄 순서: mk(줄 종류 w p e f m o) · pl(띠 자리) → 보여 줄 순서(-1 = 빈자리). 메모는 띠 아래가 기본, 줄 수(cap)가 모자랄 때만 위쪽 빈자리로 (앱 달력 laneArrange 와 같음) */
    internal class LineOrder(val idx: IntArray, val kind: String, val pv: Array<JSONObject?>)
    internal fun lineOrder(d: JSONObject?, n: Int, cap: Int): LineOrder? {
        if (d == null) return null
        val mk = d.optString("mk", "")
        val pl = d.optJSONArray("pl")
        if (mk.isEmpty() || pl == null) return null
        val pvAt = arrayOfNulls<JSONObject>(n)
        var j = 0
        for (i in 0 until Math.min(n, mk.length)) {
            val c = mk[i]
            if (c == 'p' || c == 'e') {
                if (c == 'p') pvAt[i] = pl.optJSONObject(j)
                j++
            }
        }
        val others = ArrayList<Int>()
        for (i in 0 until n) {
            val c = if (i < mk.length) mk[i] else 'm'
            if (c != 'w' && c != 'p' && c != 'e') others.add(i)
        }
        var need = n - cap
        val disp = ArrayList<Int>()
        for (i in 0 until n) {
            val c = if (i < mk.length) mk[i] else 'm'
            if (c == 'w' || c == 'p') {
                disp.add(i)
            } else if (c == 'e') {
                if (need > 0 && others.isNotEmpty()) {
                    disp.add(others.removeAt(0))
                    need--
                } else {
                    disp.add(-1)
                }
            }
        }
        disp.addAll(others)
        return LineOrder(disp.toIntArray(), mk, pvAt)
    }

    internal fun parseColor(s: String, fallback: Int): Int =
        try {
            if (s.isEmpty()) fallback else Color.parseColor(s)
        } catch (e: Exception) {
            fallback
        }

    /** 위젯 그림 크기(px): 놓인 크기(dp)에 화면 밀도를 곱함. 너무 크면 줄이고 dp 계산(dens)도 같이 줄임. 결과 [폭, 높이] */
    internal fun bitmapSize(ctx: Context, mgr: AppWidgetManager, id: Int, defW: Int, defH: Int): IntArray {
        val opts = mgr.getAppWidgetOptions(id)
        val density = ctx.resources.displayMetrics.density
        dens = density
        WFont.init(ctx)
        // 가로로 돌린 화면은 (최대 폭 · 최소 높이), 세로는 (최소 폭 · 최대 높이)가 실제 크기라서 방향에 맞게 골라야 그림이 늘어나지 않음
        val land = ctx.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        val optW = opts.getInt(if (land) AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH else AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
        val optH = opts.getInt(if (land) AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT else AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0)
        val wDp = if (optW > 0) optW else defW
        val hDp = if (optH > 0) optH else defH
        var w = (wDp * density).toInt().coerceAtLeast(120)
        var h = (hDp * density).toInt().coerceAtLeast(120)
        val maxPx = 700_000
        if (w * h > maxPx) {
            val f = Math.sqrt(maxPx.toDouble() / (w * h))
            w = (w * f).toInt()
            h = (h * f).toInt()
            dens = density * f.toFloat()   // 그림을 줄인 만큼 dp 계산도 같이 줄임
        }
        return intArrayOf(w, h)
    }

    /** 놓인 위젯이 기억하는 사람 (나이거나 그 사람이 없어졌으면 null) */
    private fun personOf(ctx: Context, id: Int, data: JSONObject?): JSONObject? {
        val want = MonthState.who(ctx, id)
        return if (want.isEmpty()) null else MonthRenderer.people(data).firstOrNull { MonthRenderer.personKey(it) == want }
    }

    /** 작은 위젯 그림 한 장 (part: 0 전부 · 1 바탕만 · 2 내용만) */
    @Synchronized
    internal fun layer(ctx: Context, mgr: AppWidgetManager, id: Int, count: Int, part: Int): Bitmap {
        val size = bitmapSize(ctx, mgr, id, if (count == 1) 70 else if (count == 7) 250 else 140, if (count == 1) 70 else 110)
        val bmp = Bitmap.createBitmap(size[0], size[1], Bitmap.Config.ARGB_8888)
        val data = WidgetStore.load(ctx)
        drawWith(Canvas(bmp), data, personOf(ctx, id, data), palette(ctx, data), size[0].toFloat(), size[1].toFloat(), count, part)
        return bmp
    }

    fun update(ctx: Context, mgr: AppWidgetManager, id: Int, count: Int) {
        try {
            val person = personOf(ctx, id, WidgetStore.load(ctx))
            val who = if (person != null) MonthRenderer.personKey(person) else ""
            val rv = RemoteViews(ctx.packageName, R.layout.widget_view)
            rv.setImageViewBitmap(R.id.widget_img, layer(ctx, mgr, id, count, 0))
            // 누르면 그 날짜의 큰 창: 1칸은 오늘, 2칸은 왼쪽 = 오늘 · 오른쪽 = 내일
            val tomCal = Calendar.getInstance()
            tomCal.add(Calendar.DAY_OF_YEAR, 1)
            fun dayPi(k: String, half: Int): PendingIntent {
                val it = Intent(ctx, WidgetDayActivity::class.java).putExtra("k", k).putExtra("who", who).putExtra("wid", id).putExtra("cnt", count)
                it.data = Uri.parse("eonjeswieo://widget/" + id + "/" + half)
                return PendingIntent.getActivity(
                    ctx, id * 10 + half, it,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            }
            if (count == 7) {
                rv.setViewVisibility(R.id.zones12, View.GONE)
                rv.setViewVisibility(R.id.zones7, View.VISIBLE)
                val ids7 = intArrayOf(R.id.zw0, R.id.zw1, R.id.zw2, R.id.zw3, R.id.zw4, R.id.zw5, R.id.zw6)
                val wk = weekKeys(WidgetStore.load(ctx))
                for (i in 0 until 7) rv.setOnClickPendingIntent(ids7[i], dayPi(wk[i], i))
            } else {
                rv.setViewVisibility(R.id.zones7, View.GONE)
                rv.setViewVisibility(R.id.zones12, View.VISIBLE)
                rv.setOnClickPendingIntent(R.id.zone_a, dayPi(dateKey(Calendar.getInstance()), 0))
                if (count == 2) {
                    rv.setViewVisibility(R.id.zone_b, View.VISIBLE)
                    rv.setOnClickPendingIntent(R.id.zone_b, dayPi(dateKey(tomCal), 1))
                } else {
                    rv.setViewVisibility(R.id.zone_b, View.GONE)
                }
            }
            mgr.updateAppWidget(id, rv)
        } catch (e: Exception) {
            // 그리기에 실패해도 앱이 죽지 않게
        }
    }

    /** v0.250 날짜 창의 이름 버튼으로 사람을 바꿈: 그 위젯이 다음 사람을 기억하고, 옛 내용은 밀려 나가고 새 내용이 미끄러져 들어옴 (한 달 위젯의 달 넘김과 같은 층 겹치기 · 뒤 스레드에서) */
    fun swapWho(ctx: Context, id: Int, count: Int, key: String) {
        val mgr = AppWidgetManager.getInstance(ctx)
        try {
            val old = layer(ctx, mgr, id, count, 2)
            MonthState.setWho(ctx, id, key)
            val nw = layer(ctx, mgr, id, count, 2)
            val chrome = layer(ctx, mgr, id, count, 1)
            val u = ctx.resources.displayMetrics.density
            MonthRenderer.playSlide(ctx, mgr, id, R.layout.widget_view, R.id.widget_img, chrome, old, nw, 0f, Math.min(Math.min(nw.width, nw.height) * 0.12f, 22f * u), u)
        } catch (e: Throwable) { MonthState.setWho(ctx, id, key) }
        update(ctx, mgr, id, count)
    }

    /** 이번 주 7일의 날짜 키 (앱의 주 시작 요일: 0=일요일 · 1=월요일) */
    private fun weekKeys(data: JSONObject?): Array<String> {
        val ws = (data?.optInt("ws", 0) ?: 0).coerceIn(0, 1)
        val cal = Calendar.getInstance()
        val dow = cal.get(Calendar.DAY_OF_WEEK) - 1
        cal.add(Calendar.DAY_OF_YEAR, -((dow - ws + 7) % 7))
        return Array(7) {
            val s = dateKey(cal)
            cal.add(Calendar.DAY_OF_YEAR, 1)
            s
        }
    }

    internal fun palette(ctx: Context, data: JSONObject?): Pal {
        val theme = data?.optString("theme", "system") ?: "system"
        val night = (ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        return if (theme == "dark" || (theme != "light" && night)) DARK else LIGHT
    }

    internal fun findDay(data: JSONObject?, key: String): JSONObject? {
        val arr: JSONArray = data?.optJSONArray("days") ?: return null
        for (i in 0 until arr.length()) {
            val d = arr.optJSONObject(i) ?: continue
            if (d.optString("k") == key) return d
        }
        return null
    }

    /** v0.238 가족 근무표로 바꿔 볼 때: 날마다 그 사람 근무(s · t) · 그 사람이 공유한 스티커(k) · 가족 메모(fm)만 (내 메모 · 업무 일지 · 기간 띠는 안 보임) — 한 달 위젯과 같은 규칙 */
    internal fun personData(data: JSONObject, p: JSONObject): JSONObject {
        val out = JSONObject(data.toString())
        val days = data.optJSONArray("days") ?: return out
        val sArr = p.optJSONArray("s")
        val tMap = p.optJSONObject("t")
        val kMap = p.optJSONObject("k")
        val nd = JSONArray()
        for (i in 0 until days.length()) {
            val d = days.optJSONObject(i) ?: continue
            val k = d.optString("k", "")
            val o = JSONObject()
            for (f in arrayOf("k", "w", "m", "d", "hol", "h1", "h2", "far")) if (d.has(f)) o.put(f, d.get(f))
            val t = sArr?.optString(i, "") ?: ""
            if (t.isNotEmpty()) {
                o.put("t", t)
                val pc = p.optJSONObject("pm")?.optString(t, "") ?: ""
                if (pc.isNotEmpty()) o.put("pc", pc)
                val nm = p.optJSONObject("tn")?.optString(t, "") ?: ""
                if (nm.isNotEmpty()) o.put("tn", nm)
                p.optJSONObject("tm")?.optJSONArray(t)?.let { o.put("tm", it) }
                val leg = tMap?.optJSONArray(t)
                if (leg != null && leg.length() >= 2) { o.put("bg", leg.optString(0, "")); o.put("fg", leg.optString(1, "")) }
            }
            val st = kMap?.optJSONArray(k)
            if (st != null) o.put("stk", st)
            val fm = d.optJSONArray("fm")
            if (fm != null && fm.length() > 0) { o.put("ms", fm); o.put("nf", fm.length()) }
            nd.put(o)
        }
        out.put("days", nd)
        return out
    }

    /**
     * 그리기 본체 (Context 없이 — 컴퓨터 그림 확인에서도 씀)
     * person: 가족 근무표를 볼 때 그 사람 · part: 0 전부 · 1 바탕(+가족 색 테두리)만 · 2 내용만
     */
    internal fun drawWith(cv: Canvas, data: JSONObject?, person: JSONObject?, pal: Pal, w: Float, h: Float, count: Int, part: Int = 0) {
        val r = Math.min(Math.min(w, h) * 0.12f, 22f * dens)
        val whoCol = if (person == null) 0 else parseColor(person.optString("c", ""), 0xFF8A919A.toInt())
        if (part != 2) {
            val alpha = ((data?.optInt("alpha", 100) ?: 100).coerceIn(0, 100) * 255 / 100)
            val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
            bgPaint.color = (pal.bg and 0x00FFFFFF) or (alpha shl 24)
            cv.drawRoundRect(RectF(0f, 0f, w, h), r, r, bgPaint)
            if (person != null) {   // v0.238 가족 근무표를 볼 때: 위젯 테두리를 그 사람 색으로
                val rp = Paint(Paint.ANTI_ALIAS_FLAG)
                rp.style = Paint.Style.STROKE
                rp.strokeWidth = 2.5f * dens
                rp.color = whoCol
                val hs = rp.strokeWidth / 2
                cv.drawRoundRect(RectF(hs, hs, w - hs, h - hs), r, r, rp)
            }
        }
        if (part == 1) return
        MonthRenderer.readToday(data)
        val today = Calendar.getInstance()
        val tom = Calendar.getInstance()
        tom.add(Calendar.DAY_OF_YEAR, 1)
        if (findDay(data, dateKey(today)) == null) {
            val p = TextPaint(Paint.ANTI_ALIAS_FLAG)
            p.color = pal.sub
            p.textSize = Math.min(w, h) * 0.09f
            p.textAlign = Paint.Align.CENTER
            cv.drawText("앱을 열어 주세요", w / 2, h / 2, p)
            return
        }
        // 둥근 모서리 · 가족 색 테두리에 글이 닿지 않게 안쪽 여백
        val inset = Math.max((if (person != null) 5f else 2f) * dens + (if (count == 7) Math.max(0f, Math.min(2.5f * dens, (r - 12f * dens) * 0.3f)) else 0f), Math.min(6f * dens, Math.min(w, h) * 0.02f))
        cv.save()
        cv.translate(inset, inset)
        val name = person?.optString("n", "가족") ?: ""
        if (count == 7) drawWeek(cv, data, person, name, whoCol, w - 2 * inset, h - 2 * inset, pal)
        else {
            val dd = if (person != null && data != null) personData(data, person) else data
            val list = if (count == 1) listOf(findDay(dd, dateKey(today))) else listOf(findDay(dd, dateKey(today)), findDay(dd, dateKey(tom)))
            drawDays(cv, dd, list, if (count == 1) findDay(dd, dateKey(tom)) else null, name, whoCol, w - 2 * inset, h - 2 * inset, r - inset, pal)
        }
        cv.restore()
    }

    /** 7일 위젯: 위에 요일 줄, 아래에 7칸(한 달 위젯의 칸 그대로) */
    private fun drawWeek(cv: Canvas, data: JSONObject?, person: JSONObject?, name: String, whoCol: Int, w: Float, h: Float, pal: Pal) {
        val ws = (data?.optInt("ws", 0) ?: 0).coerceIn(0, 1)
        val start = Calendar.getInstance()
        start.add(Calendar.DAY_OF_YEAR, -((start.get(Calendar.DAY_OF_WEEK) - 1 - ws + 7) % 7))
        val keys = weekKeys(data)
        val cw = w / 7
        val head = WidgetLayout.weekHead(cw, h, dens)   // 요일 이름 줄 (칸 폭 · 위젯 높이로만 정함)
        val hh = head.height
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
        paint.typeface = WFont.bold
        paint.textSize = head.text
        var first = cw / 2
        if (name.isNotEmpty()) {   // 가족 근무표: 요일 줄 왼쪽에 그 사람 색 이름 · 첫 요일은 옆으로 비킴
            val lw = paint.measureText(DOW[ws])
            val x = 3f * dens
            val end = drawName(cv, name, x, hh * 0.78f, cw - x - lw - 5f * dens, head.text, whoCol, pal)
            first = Math.max(first, end + 3f * dens + lw / 2)
        }
        paint.textAlign = Paint.Align.CENTER
        for (i in 0 until 7) {
            val wd = (i + ws) % 7
            val hol = (findDay(data, keys[i])?.optString("hol", "") ?: "").isNotEmpty()
            paint.color = if (wd == 0 || hol) pal.sun else if (wd == 6) pal.sat else pal.sub
            cv.drawText(DOW[wd], if (i == 0) first else cw * i + cw / 2, hh * 0.78f, paint)
        }
        MonthRenderer.drawWeekCells(cv, data, person, start, 0f, hh, w, h - hh, pal, dens)
    }

    /** 가족 이름 (그 사람 색 · 폭에 맞춰 조금 줄이고, 그래도 넘치면 … ) — 글자 오른쪽 끝을 돌려줌 */
    private fun drawName(cv: Canvas, name: String, x: Float, base: Float, maxW: Float, size: Float, col: Int, pal: Pal): Float {
        val p = TextPaint(Paint.ANTI_ALIAS_FLAG)
        p.typeface = WFont.bold
        p.textSize = size
        p.color = if (pal === DARK) MonthRenderer.mixRgb(col, 0xFFFFFFFF.toInt(), 0.75f) else MonthRenderer.mixRgb(col, 0xFF000000.toInt(), 0.8f)   // 흰 바탕에서도 읽히게 한 단계 진하게
        while (p.measureText(name) > maxW && p.textSize > size * 0.78f) p.textSize *= 0.95f
        val t = TextUtils.ellipsize(name, p, Math.max(0f, maxW), TextUtils.TruncateAt.END).toString()
        if (t.isEmpty()) return x
        cv.drawText(t, x, base, p)
        return x + p.measureText(t)
    }

    internal fun memoList(d: JSONObject): ArrayList<String> {
        val memos = ArrayList<String>()
        val msArr = d.optJSONArray("ms")
        if (msArr != null) {
            for (i in 0 until msArr.length()) {
                val t = msArr.optString(i, "")
                if (t.isNotEmpty()) memos.add(t)
            }
        } else {
            val one = d.optString("memo", "")
            if (one.isNotEmpty()) memos.add(one)
        }
        return memos
    }

    /** "07:00" → "오전 7시" · "15:30" → "오후 3:30" */
    private fun ap(t: String): String {
        val h = t.substringBefore(':').toIntOrNull() ?: return t
        val m = t.substringAfter(':', "00")
        return (if (h < 12) "오전 " else "오후 ") + (if (h % 12 == 0) 12 else h % 12) + (if (m == "00") "시" else ":$m")
    }
    private fun hm(t: String): String = t.removePrefix("0").let { if (it.startsWith(":")) "0$it" else it }

    /** 근무 이름 글자 색 (칸 채우기 · 요청 링 안 · "내일 ○○"): 일하는 날 = 근무 색을 진하게 · 쉬는 날 = 장미색 — 한 달 위젯과 같음 */
    private fun inkOf(bg: String, pal: Pal, fill: Boolean): Int {
        val night = pal === DARK
        if (bg.isEmpty()) return MonthRenderer.restInk(fill, night)
        val ink = MonthRenderer.inkOf(parseColor(bg, pal.pill), night)
        return if (MonthRenderer.vivid || night) MonthRenderer.vividInk(ink, night) else MonthRenderer.mixRgb(ink, 0xFF000000.toInt(), 0.8f)
    }

    /** v0.250 1칸 · 2칸: 오늘(· 내일) 칸을 같은 자리 규칙(WidgetLayout.solveDay)으로 그림. tom = 1칸 맨 아래 "내일 ○○" */
    private fun drawDays(cv: Canvas, data: JSONObject?, days: List<JSONObject?>, tom: JSONObject?, name: String, whoCol: Int, w: Float, h: Float, rr: Float, pal: Pal) {
        val fill = data?.optString("look", "fill") != "circle"   // 칸 채우기(기본) · 동그라미
        val cw = w / days.size
        val tomName = tom?.optString("tn", "")?.ifEmpty { tom.optString("t", "") } ?: ""
        val p = WidgetLayout.solveDay(cw, h, dens, days.any { (it?.optJSONArray("tm")?.length() ?: 0) >= 2 }, tomName.isNotEmpty())
        if (days.size > 1 && !fill) {   // 날짜 사이 연한 세로선 (칸 채우기는 칸 사이 틈으로 구분)
            val lp = Paint(Paint.ANTI_ALIAS_FLAG)
            lp.color = pal.divider
            lp.strokeWidth = 1f * dens
            cv.drawLine(cw, 4f * dens, cw, h - 4f * dens, lp)
        }
        val rad = Math.max(7f * dens, rr - 1.2f * dens)   // 칸 둥글기 = 위젯 둥글기 − 여백 (오늘 테두리가 위젯 모서리 밖으로 안 나가게)
        for (i in days.indices) drawDay(cv, days[i] ?: continue, days, i, data?.optJSONObject("ic"), cw * i, cw, h, p, rad, fill, days.size > 1 && i == 0, if (i == 0) name else "", whoCol, tomName, tom?.optString("bg", "") ?: "", pal)
    }

    private fun drawDay(cv: Canvas, d: JSONObject, row: List<JSONObject?>, ci: Int, icons: JSONObject?, x0: Float, cw: Float, ch: Float, p: WidgetLayout.DayPlan, rad: Float, fill: Boolean, isToday: Boolean, name: String, whoCol: Int, tomName: String, tomBg: String, pal: Pal) {
        val night = pal === DARK
        val u = dens
        val t = d.optString("t", "")
        val bg = d.optString("bg", "")
        val work = t.isNotEmpty() && bg.isNotEmpty()
        val gap = 1.2f * u
        val hol = d.optString("hol", "")
        val dow = d.optInt("w", 0).coerceIn(0, 6)
        val l = x0 + p.pad
        val rt = x0 + cw - p.pad

        // 날짜 줄의 자리: "23 수" · 가족 이름 · 스티커 · 공휴일 이름 (스티커가 없으면 옆 · 있으면 아래 — 앱 달력과 같은 규칙)
        val dp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        dp.typeface = WFont.bold
        dp.textSize = p.dateSize
        val num = d.optInt("d").toString()
        val nw = dp.measureText(num)
        dp.textSize = p.dateSize * 0.74f
        val dw = nw + p.dateSize * 0.28f + dp.measureText(DOW[dow])
        val stk = d.optJSONArray("stk")
        val n = Math.min(stk?.length() ?: 0, 4)
        fun wid(k: Int): Float = if (k <= 0) 0f else k * p.stkSize + (k - 1) * p.stkGap
        val nameMin = if (name.isEmpty()) 0f else p.dateSize * 1.6f
        var n1 = if (p.twoRows) Math.min(n, 2) else n
        while (n1 > 0 && l + dw + nameMin + 4f * u + wid(n1) > rt) n1--
        val n2 = if (p.twoRows) Math.min(n - n1, 2) else 0
        val holBelow = hol.isNotEmpty() && p.twoRows && (n > 0 || name.isNotEmpty())

        if (fill && work) {   // 칸 채우기: 일하는 날은 근무 색을 연하게 칸 전체에 · 쉬는 날은 비움 (한 달 위젯과 같음)
            val tp = Paint(Paint.ANTI_ALIAS_FLAG)
            tp.color = MonthRenderer.mixRgb(parseColor(bg, pal.pill), pal.bg, if (MonthRenderer.vivid) (if (night) 0.62f else 0.58f) else if (night) 0.30f else 0.40f)
            cv.drawRoundRect(RectF(x0 + gap, gap, x0 + cw - gap, ch - gap), rad, rad, tp)
        }
        if (fill && hol.isNotEmpty()) {   // 명절: 날짜 줄(이름까지)에 연분홍 띠
            val bh = if (holBelow) p.dateBase + p.holSize * 1.5f else p.dateBase + p.dateSize * 0.4f
            val path = Path()
            path.addRoundRect(RectF(x0 + gap, gap, x0 + cw - gap, bh), floatArrayOf(rad, rad, rad, rad, 0f, 0f, 0f, 0f), Path.Direction.CW)
            val hp = Paint(Paint.ANTI_ALIAS_FLAG)
            hp.color = if (night) 0xFF3A2429.toInt() else 0xFFFCEBEE.toInt()
            cv.drawPath(path, hp)
        }
        if (fill && (night || work)) MonthRenderer.vividBorder(cv, x0, 0f, cw, ch, u, night, if (night) 0 else parseColor(bg, 0))
        if (isToday) {   // 오늘 테두리: 두 모양 모두 근무 색 (한 달 위젯과 같음)
            if (MonthRenderer.todayShift) MonthRenderer.todayColor = MonthRenderer.shiftToday(work, parseColor(bg, 0), t.isNotEmpty() && bg.isEmpty(), night)
            MonthRenderer.drawTodayBand(cv, x0, 0f, cw, ch, u, rad + 0.5f * u)
        }

        // 메모 자리 (근무 이름이 남는 자리 한가운데에 오게 먼저 셈)
        val memos = memoList(d)
        val lo = lineOrder(d, memos.size, p.lines)   // 기간 띠 줄 · 빈자리
        val total = lo?.idx?.size ?: memos.size
        val shown = Math.min(total, p.lines)
        val more = total - shown

        if (t.isNotEmpty()) drawShift(cv, d, t, bg, x0, cw, p, fill, pal)

        val ip = TextPaint(Paint.ANTI_ALIAS_FLAG)
        for (i in 0 until n1 + n2) {
            val s = stk!!.optJSONObject(i) ?: continue
            val a = i < n1
            val sx = rt - wid(if (a) n1 else n2) + (if (a) i else i - n1) * (p.stkSize + p.stkGap)
            drawSticker(cv, s, sx, p.stkTop + (if (a) 0f else p.stkSize + p.stkGap), p.stkSize, ip, icons)
        }

        dp.color = if (hol.isNotEmpty() || dow == 0) pal.sun else if (dow == 6) pal.sat else pal.fg
        dp.textSize = p.dateSize
        cv.drawText(num, l, p.dateBase, dp)
        dp.textSize = p.dateSize * 0.74f
        cv.drawText(DOW[dow], l + nw + p.dateSize * 0.28f, p.dateBase, dp)
        var x = l + dw
        val end = rt - (if (n1 > 0) wid(n1) + 3f * u else 0f)
        if (name.isNotEmpty()) x = drawName(cv, name, x + 5f * u, p.dateBase, end - x - 5f * u, p.dateSize * 0.8f, whoCol, pal)
        if (hol.isNotEmpty()) {
            dp.typeface = if (fill) WFont.bold else WFont.reg
            if (fill) dp.color = if (night) 0xFFE49AAA.toInt() else 0xFFC8627A.toInt()
            dp.textSize = p.holSize
            val room = if (holBelow) rt - l - (if (n2 > 0) wid(n2) + 2f * u else 0f) else end - x - 4f * u
            val lab = listOf(hol.split('·')[0], d.optString("h2", "").ifEmpty { hol.take(2) }, d.optString("h1", "").ifEmpty { hol.take(1) }).firstOrNull { dp.measureText(it) <= room }
            if (lab != null) cv.drawText(lab, if (holBelow) l else x + 4f * u, if (holBelow) p.dateBase + p.holSize * 1.15f else p.dateBase, dp)
        }

        // 메모 (맨 아래부터 쌓음)
        val top = p.memoTop(if (lo != null) Math.max(shown, p.lines) else shown)   // 기간 띠 칸은 맨 위 자리부터 (옆 칸 띠와 같은 높이)
        val wlOff = if (d.optInt("wl", 0) == 1 && memos.isNotEmpty()) 1 else 0   // 업무 일지 줄(맨 위 · 표시만)
        val dn = doneLines(d)
        val mp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        val ts = p.pillH * 0.72f
        for (i0 in 0 until shown) {
            val i = if (lo != null) lo.idx[i0] else i0
            if (i < 0) continue   // 빈자리 (다른 줄의 띠 자리)
            val py = top + i0 * (p.pillH + p.pillGap)
            val chip = if (more > 0 && i0 == shown - 1) WidgetLayout.moreBadge(p.pillH)[0] + p.pillH * 0.15f else 0f
            val pv = lo?.pv?.getOrNull(i)
            if (pv != null) drawPeriod(cv, pv, bandName(row.size, { row[it] }, { q -> row[q]?.let { memoList(it) } ?: emptyList() }, ci, i, p.lines, x0, cw, p.pad, p.pillH, ts, u, false), x0, x0 + cw, p.pad, py, p.pillH, night, pal.bg, ts, u)
            else {
                val kd = lo?.kind?.getOrNull(i)
                val isWl = if (kd != null) kd == 'w' else i < wlOff
                val isFam = if (kd != null) kd == 'f' else i - wlOff in 0 until d.optInt("nf", 0)
                val pp = Paint(Paint.ANTI_ALIAS_FLAG)
                pp.color = if (isWl) (if (night) 0xFF2C2A48.toInt() else 0xFFEFECFB.toInt()) else if (isFam) (if (night) 0xFF3A3360.toInt() else 0xFFEDE8FF.toInt()) else pal.pill
                cv.drawRoundRect(RectF(l, py, rt, py + p.pillH), 4f * u, 4f * u, pp)
                val lx = l + 4f * u
                val hw = if (isFam && !isWl) drawHeart(cv, lx, py + p.pillH / 2f, p.pillH * 0.58f, night) + 1f * u else 0f
                mp.typeface = WFont.med
                mp.textSize = ts
                mp.isStrikeThruText = i in dn   // 완료한 할 일: 줄 긋고 흐리게
                drawRich(cv, memos[i], lx + hw, py + p.pillH * 0.755f, rt - 3f * u - lx - hw - chip, mp, if (i in dn) doneInk(pal.fg) else pal.fg, pal.link)
                mp.isStrikeThruText = false
            }
            if (chip > 0f) drawMoreChip(cv, more, rt - 3f * u, py, p.pillH, pal, ts)
        }

        if (p.tomSize > 0f && tomName.isNotEmpty()) {   // 1칸 맨 아래: 내일 ○○
            val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
            tp.textSize = p.tomSize
            tp.typeface = WFont.med
            tp.color = if (night) pal.sub else MonthRenderer.mixRgb(pal.fg, pal.bg, 0.72f)
            cv.drawText("내일", l, p.tomBase, tp)
            val a = l + tp.measureText("내일") + 4f * u
            tp.typeface = WFont.bold
            tp.textAlign = Paint.Align.RIGHT
            tp.color = inkOf(tomBg, pal, fill)
            cv.drawText(TextUtils.ellipsize(tomName, tp, rt - a, TextUtils.TruncateAt.END).toString(), rt, p.tomBase, tp)
        }
    }

    /** 근무 이름(또는 그림) + 근무 시간 + 요청 링 + 바꾼 날 빨간 점 — 날짜 줄과 메모 자리 사이 한가운데 */
    private fun drawShift(cv: Canvas, d: JSONObject, t: String, bg: String, x0: Float, cw: Float, p: WidgetLayout.DayPlan, fill: Boolean, pal: Pal) {
        val night = pal === DARK
        val u = dens
        val label = d.optString("tn", "").ifEmpty { t }
        val rq = d.optString("rq", "")
        val ov = d.optBoolean("ov", false)
        val pic = ShiftPic.bmp(d.optString("pc", "")) != null
        val solid = !fill && bg.isNotEmpty() && !pic   // 동그라미 모양: 근무 색 알약 안에 이름
        val tm = d.optJSONArray("tm")
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.typeface = WFont.med
        tp.textSize = p.timeSize
        val inner = cw - 2f * p.pad
        var time = ""
        if (tm != null && tm.length() >= 2 && p.timeAt > 0) {
            val a = tm.optString(0, "")
            val b = tm.optString(1, "")
            val short = hm(a) + "~" + hm(b)
            time = ap(a) + " ~ " + ap(b)
            if (p.timeAt == 2 || tp.measureText(time) > inner) time = short
            if (tp.measureText(time) > inner) time = ""
        }
        val side = p.timeAt == 2 && time.isNotEmpty()
        if (side) tp.textSize = p.timeSize * 0.95f
        val np = TextPaint(Paint.ANTI_ALIAS_FLAG)
        np.typeface = WFont.bold
        np.textSize = p.nameSize
        val dot = if (ov) 8f * u else 0f
        fun padX(): Float = if (solid || rq.isNotEmpty()) np.textSize * 0.5f else 0f
        val sideW = if (side) tp.measureText(time) + 7f * u else 0f
        while (np.measureText(label) + 2f * padX() + dot * (if (side) 1f else 2f) + sideW > inner - (if (side) 4f * u else 0f) && np.textSize > p.nameSize * 0.5f) np.textSize *= 0.95f
        val boxH = np.textSize * WidgetLayout.NAME_H
        val picD = if (pic) boxH * (if (rq.isNotEmpty()) 0.92f else 1.05f) else 0f
        val half = if (pic) picD / 2f else np.measureText(label) / 2f + padX()
        val under = time.isNotEmpty() && !side
        val timeH = if (under) p.timeSize * WidgetLayout.TIME_H else 0f
        val cy = (p.nameTop + p.nameBottom - timeH) / 2f
        val cx = if (side) x0 + p.pad + (inner - (half * 2f + sideW + dot)) / 2f + dot + half else x0 + cw / 2f

        if (solid) {
            val cp = Paint(Paint.ANTI_ALIAS_FLAG)
            cp.color = if (MonthRenderer.vivid) MonthRenderer.deepen(parseColor(bg, pal.pill)) else parseColor(bg, pal.pill)
            val hh = boxH * 0.47f
            cv.drawRoundRect(RectF(cx - half, cy - hh, cx + half, cy + hh), hh, hh, cp)
        }
        if (pic) ShiftPic.draw(cv, d.optString("pc", ""), cx, cy, picD, bg.isEmpty(), night)
        else {
            np.textAlign = Paint.Align.CENTER
            np.color = if (solid) (if (MonthRenderer.vivid) 0xFFFFFFFF.toInt() else parseColor(d.optString("fg", ""), pal.fg)) else inkOf(bg, pal, fill)
            cv.drawText(label, cx, cy + np.textSize * 0.36f, np)
        }
        var out = half
        if (rq.isNotEmpty()) {   // 근무 요청 링: 이름을 감싸는 알약
            val rp = Paint(Paint.ANTI_ALIAS_FLAG)
            rp.style = Paint.Style.STROKE
            rp.strokeWidth = 2f * u
            rp.color = MonthRenderer.rqColor(rq)
            val g = if (solid || pic) 1f * u else 0f
            val hh = if (pic) picD / 2f + g else boxH * 0.47f + g
            out = half + g + 1f * u
            cv.drawRoundRect(RectF(cx - half - g, cy - hh, cx + half + g, cy + hh), hh, hh, rp)
        }
        if (ov) {   // 근무를 바꾼 날: 왼쪽에 붉은 점
            val op = Paint(Paint.ANTI_ALIAS_FLAG)
            op.color = 0xFFE5322D.toInt()
            cv.drawCircle(Math.max(x0 + 3.5f * u, cx - out - 5f * u), cy, 2.4f * u, op)
        }
        if (time.isNotEmpty()) {
            tp.color = if (bg.isEmpty() || !fill) pal.sub else if (night) MonthRenderer.mixRgb(inkOf(bg, pal, fill), pal.bg, 0.85f) else MonthRenderer.mixRgb(inkOf(bg, pal, fill), 0xFFFFFFFF.toInt(), 0.8f)
            if (side) cv.drawText(time, cx + out + 7f * u, cy + p.timeSize * 0.36f, tp)
            else { tp.textAlign = Paint.Align.CENTER; cv.drawText(time, x0 + cw / 2f, cy + boxH / 2f + p.timeSize * 1.12f, tp) }
        }
    }

    /** 가족 메모 표시: 보라 하트 (앱과 같은 모양) · 차지한 폭을 돌려줌 */
    internal fun drawHeart(cv: Canvas, x: Float, cy: Float, size: Float, night: Boolean): Float {
        val s = size / 18f
        val l = x - 3f * s
        val t = cy - 12f * s
        val path = Path()
        path.moveTo(l + 12f * s, t + 21f * s)
        path.cubicTo(l + 12f * s, t + 21f * s, l + 3f * s, t + 15.6f * s, l + 3f * s, t + 9f * s)
        path.cubicTo(l + 3f * s, t + 4.2f * s, l + 9.4f * s, t + 2.4f * s, l + 12f * s, t + 6f * s)
        path.cubicTo(l + 14.6f * s, t + 2.4f * s, l + 21f * s, t + 4.2f * s, l + 21f * s, t + 9f * s)
        path.cubicTo(l + 21f * s, t + 15.6f * s, l + 12f * s, t + 21f * s, l + 12f * s, t + 21f * s)
        path.close()
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.color = if (night) 0xFFA58BFF.toInt() else 0xFF7B5CF0.toInt()
        cv.drawPath(path, p)
        return size + size * 0.2f
    }

    /** 메모가 더 있다는 작은 칩 ("+1"): 메모 글자가 아니라 표시라는 걸 알 수 있게 색을 칠한 작은 알약 모양 (오른쪽 끝 기준) */
    internal fun drawMoreChip(cv: Canvas, more: Int, right: Float, py: Float, pillH: Float, pal: Pal, memoSize: Float = 0f) {
        val g = WidgetLayout.moreBadge(pillH)
        val rect = RectF(right - g[0], py + (pillH - g[1]) / 2f, right, py + (pillH + g[1]) / 2f)
        // 알약 없이 작은 회색 글자 (앱 달력과 같은 표시 · 메모 글자를 덜 가림)
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.typeface = WFont.bold
        tp.textAlign = Paint.Align.RIGHT
        tp.color = (pal.fg and 0x00FFFFFF) or (0xD9 shl 24)   // 메모 글자 계열 85% (또렷하게)
        tp.textSize = if (memoSize > 0f) memoSize * 0.9f else g[1] * 0.85f   // 메모 글자의 90%
        cv.drawText(WidgetLayout.moreLabel(more), rect.right, rect.centerY() + tp.textSize * 0.36f, tp)
    }

    /** 메모 한 줄: \u0001 주소 \u0003 글자 \u0002 (앱의 "링크")는 글자만 파랗게 + 밑줄, 폭을 넘으면 끝에 작은 점 세 개(한 글자 폭 안쪽 — 글꼴의 "…"은 한 글자만큼 넓어서) */
    /** 완료한 할 일 줄 번호 (위젯 데이터 msd) → 줄 긋고 흐리게 (앱 달력과 같음) */
    internal fun doneLines(d: JSONObject?): Set<Int> {
        val a = d?.optJSONArray("msd") ?: return emptySet()
        val out = HashSet<Int>()
        for (i in 0 until a.length()) out.add(a.optInt(i, -1))
        return out
    }
    internal fun doneInk(c: Int): Int = (c and 0x00FFFFFF) or 0xA6000000.toInt()

    internal fun drawRich(cv: Canvas, text: String, x: Float, y: Float, maxW: Float, paint: TextPaint, fg: Int, link: Int) {
        val parts = ArrayList<Pair<String, Boolean>>()
        var cur = StringBuilder()
        var mode = 0   // 0 보통 · 1 주소(건너뜀) · 2 링크 글자
        for (ch in text) {
            if (ch == '\u0001') {
                if (cur.isNotEmpty()) parts.add(Pair(cur.toString(), false))
                cur = StringBuilder()
                mode = 1
            } else if (ch == '\u0003' && mode == 1) {
                cur = StringBuilder()
                mode = 2
            } else if (ch == '\u0002') {
                if (mode == 2 && cur.isNotEmpty()) parts.add(Pair(cur.toString(), true))
                cur = StringBuilder()
                mode = 0
            } else if (mode != 1) {
                cur.append(ch)
            }
        }
        if (cur.isNotEmpty() && mode == 0) parts.add(Pair(cur.toString(), false))
        var cx = x
        val limit = x + maxW
        for (part in parts) {
            paint.color = if (part.second) link else fg
            paint.isUnderlineText = part.second
            val room = limit - cx
            if (room <= 0f) break
            val w = paint.measureText(part.first)
            if (w <= room) {
                cv.drawText(part.first, cx, y, paint)
                cx += w
            } else {
                val dotsW = paint.textSize * 0.62f
                val n = paint.breakText(part.first, true, Math.max(0f, room - dotsW), null)
                val head = part.first.substring(0, n).trimEnd()
                cv.drawText(head, cx, y, paint)
                drawDots(cv, cx + paint.measureText(head) + paint.textSize * 0.08f, y, paint)
                break
            }
        }
        paint.isUnderlineText = false
        paint.color = fg
    }

    /** 두 줄 메모의 첫 줄이 몇 글자까지인지: 나머지가 둘째 줄에 다 들어가면 띄어쓰기에서 · 아니면 들어가는 만큼 */
    internal fun cutAt(t: String, paint: TextPaint, w: Float): Int {
        val n = paint.breakText(t, true, w, null)
        if (n >= t.length) return t.length
        val sp = t.lastIndexOf(' ', n)
        return if (sp > 0 && paint.measureText(t.substring(sp + 1)) <= w) sp else Math.max(1, n)
    }

    /** 잘린 글자 끝의 작은 점 세 개 (글자 크기의 약 반 폭) */
    internal fun drawDots(cv: Canvas, x: Float, baseline: Float, paint: TextPaint) {
        val r = paint.textSize * 0.07f
        val step = paint.textSize * 0.2f
        val dp = Paint(Paint.ANTI_ALIAS_FLAG)
        dp.color = (paint.color and 0x00FFFFFF) or ((Math.round(((paint.color ushr 24) and 0xFF) * 0.75f)) shl 24)
        for (i in 0 until 3) cv.drawCircle(x + r + i * step, baseline - r, r, dp)
    }

    /** 스티커 하나 (사진 · 이모티콘 · 알약). 안 한 것은 연하게, 덜 한 것(1/2 · 1/3 · 2/3)은 작은 숫자 배지 */
    internal fun drawSticker(cv: Canvas, s: JSONObject, sx: Float, sy: Float, sz: Float, paint: TextPaint, icons: JSONObject?) {
        val n = s.optInt("n", 0)
        val total = Math.max(1, s.optInt("N", 1))
        val done = n > 0
        val photoId = s.optString("i", "")
        val photo = if (photoId.isNotEmpty()) iconBitmap(icons, photoId) else null
        if (photo != null) {
            val ip = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
            ip.alpha = if (done) 255 else 100
            cv.drawBitmap(photo, null, RectF(sx, sy, sx + sz, sy + sz), ip)
        } else if (s.optInt("p", 0) == 1) {
            // 알약: 앱과 같은 모양 · 횟수만큼 조각 · 한 만큼 채움
            val col = parseColor(s.optString("c", ""), 0xFF7E57C2.toInt())
            PillDraw.draw(cv, sx + sz / 2, sy + sz / 2, sz * 1.05f, col, s.optString("h", "caps"), s.optInt("N", 1), s.optInt("n", 0))
        } else {
            paint.typeface = WFont.reg
            paint.textAlign = Paint.Align.CENTER
            paint.textSize = sz * 0.9f
            paint.color = Color.BLACK
            paint.alpha = if (done) 255 else 100
            cv.drawText(s.optString("e", "⭐"), sx + sz / 2, sy + sz * 0.82f, paint)
            paint.alpha = 255
        }
        if (s.optInt("p", 0) != 1 && total > 1 && n > 0 && n < total) drawBadge(cv, sx, sy, sz, n.toString() + "/" + total, paint)
    }

    /** 스티커 오른쪽 아래의 작은 숫자 배지 (앱 달력의 주황색 "1/2" 와 같은 모양) */
    private fun drawBadge(cv: Canvas, sx: Float, sy: Float, sz: Float, text: String, paint: TextPaint) {
        paint.typeface = WFont.bold
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = Math.max(sz * 0.40f, 4.5f * dens)
        val bh = paint.textSize * 1.15f
        val bw = paint.measureText(text) + paint.textSize * 0.55f
        val right = sx + sz + sz * 0.12f
        val bottom = sy + sz + sz * 0.12f
        val rect = RectF(right - bw, bottom - bh, right, bottom)
        val bp = Paint(Paint.ANTI_ALIAS_FLAG)
        bp.color = 0xFFF08A00.toInt()
        cv.drawRoundRect(rect, bh / 2f, bh / 2f, bp)
        paint.color = Color.WHITE
        cv.drawText(text, rect.centerX(), rect.bottom - bh * 0.27f, paint)
    }
}


/** 알약 스티커 그리기 (앱의 알약 4가지 모양 · 하루 횟수만큼 조각, 한 만큼 채움) — 앱 pillSvg 와 같은 22×22 도면을 옮김 */
object PillDraw {
    fun draw(cv: Canvas, cx: Float, cy: Float, size: Float, color: Int, shape: String, nIn: Int, kIn: Int) {
        val n = nIn.coerceIn(1, 3)
        val k = kIn.coerceIn(0, n)
        val s = size / 22f
        cv.save()
        cv.translate(cx - size / 2, cy - size / 2)
        cv.scale(s, s)
        val fill = Paint(Paint.ANTI_ALIAS_FLAG)
        fill.color = color
        val line = Paint(Paint.ANTI_ALIAS_FLAG)
        line.style = Paint.Style.STROKE
        line.color = color
        line.strokeWidth = 1.1f
        line.alpha = 160
        val rim = Paint(Paint.ANTI_ALIAS_FLAG)
        rim.style = Paint.Style.STROKE
        rim.color = color
        rim.strokeWidth = 1.7f
        rim.alpha = if (k > 0) 255 else 150
        when (shape) {
            "round" -> {
                val r = 8.4f
                val oval = RectF(11 - r, 11 - r, 11 + r, 11 + r)
                if (k >= n) cv.drawCircle(11f, 11f, r, fill)
                else for (i in 0 until k) cv.drawArc(oval, -90f + i * 360f / n, 360f / n, true, fill)
                if (n > 1) for (i in 0 until n) {
                    val a = Math.toRadians((-90.0 + i * 360.0 / n))
                    cv.drawLine(11f, 11f, 11f + r * Math.cos(a).toFloat(), 11f + r * Math.sin(a).toFloat(), line)
                }
                cv.drawCircle(11f, 11f, r, rim)
            }
            "tab" -> {
                val sg = 17f / n
                val oval = RectF(2f, 4.8f, 20f, 17.2f)
                val clip = Path()
                clip.addOval(oval, Path.Direction.CW)
                cv.save()
                cv.clipPath(clip)
                for (i in 0 until k) cv.drawRect(2.5f + i * sg, 3f, 2.5f + (i + 1) * sg, 19f, fill)
                cv.restore()
                for (i in 1 until n) cv.drawLine(2.5f + i * sg, 5f, 2.5f + i * sg, 17f, line)
                cv.drawOval(oval, rim)
                if (n == 1) {   // 가운데 홈 줄은 1번짜리만 (2 · 3번은 칸 나눔 줄과 겹쳐 세로줄이 많아 보임 — 앱과 같음)
                    val mid = Paint(rim)
                    mid.color = if (k >= n) Color.WHITE else color
                    cv.drawLine(11f, 6.5f, 11f, 15.5f, mid)
                }
            }
            "drop" -> {
                val d = Path()
                d.moveTo(11f, 2.5f)
                d.cubicTo(11f, 2.5f, 4.2f, 10f, 4.2f, 14.2f)
                d.arcTo(RectF(4.2f, 7.4f, 17.8f, 21f), 180f, -180f, false)
                d.cubicTo(17.8f, 10f, 11f, 2.5f, 11f, 2.5f)
                d.close()
                cv.save()
                cv.clipPath(d)
                cv.drawRect(0f, 21f - (k.toFloat() / n) * 19f, 22f, 22f, fill)
                cv.restore()
                for (i in 1 until n) {
                    val y = 21f - (i.toFloat() / n) * 19f
                    cv.drawLine(5f, y, 17f, y, line)
                }
                cv.drawPath(d, rim)
            }
            else -> {
                val w = 20f
                val sg = w / n
                val rect = RectF(1f, 6f, 1f + w, 16f)
                val clip = Path()
                clip.addRoundRect(rect, 5f, 5f, Path.Direction.CW)
                cv.save()
                cv.rotate(-40f, 11f, 11f)
                cv.save()
                cv.clipPath(clip)
                for (i in 0 until k) cv.drawRect(1f + i * sg, 6f, 1f + (i + 1) * sg, 16f, fill)
                cv.restore()
                for (i in 1 until n) cv.drawLine(1f + i * sg, 6f, 1f + i * sg, 16f, line)
                cv.drawRoundRect(rect, 5f, 5f, rim)
                cv.restore()
            }
        }
        cv.restore()
    }
}
