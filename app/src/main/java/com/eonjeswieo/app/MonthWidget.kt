package com.eonjeswieo.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.text.TextPaint
import android.text.TextUtils
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/** 한 달 위젯이 위젯마다 기억하는 것: 몇 번째 달(이번 달 = 0 · 앞뒤 한 달씩) · 누구의 달력인지(비어 있으면 나) */
object MonthState {
    private const val PREFS = "widget_month"

    private fun sp(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    private fun today(): String {
        val c = Calendar.getInstance()
        return String.format("%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
    }

    /** 이번 달 기준으로 넘긴 달 수 (지난 2달 ~ 다음 12달 · 안전하게 ±36 안). 날이 바뀌면 이번 달로 돌아옴 (넘겨 놓고 잊어도 다음 날엔 이번 달) */
    fun offset(ctx: Context, id: Int): Int {
        val p = sp(ctx)
        if (p.getString("offd_$id", "") != today()) return 0
        return p.getInt("off_$id", 0).coerceIn(-36, 36)
    }

    fun setOffset(ctx: Context, id: Int, v: Int) {
        sp(ctx).edit().putInt("off_$id", v.coerceIn(-36, 36)).putString("offd_$id", today()).apply()
    }

    fun who(ctx: Context, id: Int): String = sp(ctx).getString("who_$id", "") ?: ""

    /** 달 넘김 효과: 방향(r · l)마다 지금 보이는 그림 번호(0 · 1) — 다음 넘김 때 옛 달을 보이는 쪽에, 새 달을 다른 쪽에 넣고 넘김 */
    fun flip(ctx: Context, id: Int, right: Boolean): Int = sp(ctx).getInt("flip_${id}_" + (if (right) "r" else "l"), 0).coerceIn(0, 1)

    fun setFlip(ctx: Context, id: Int, right: Boolean, v: Int) {
        sp(ctx).edit().putInt("flip_${id}_" + (if (right) "r" else "l"), v).apply()
    }

    fun setWho(ctx: Context, id: Int, key: String) {
        sp(ctx).edit().putString("who_$id", key).apply()
    }

    fun clear(ctx: Context, ids: IntArray) {
        val e = sp(ctx).edit()
        for (id in ids) e.remove("off_$id").remove("offd_$id").remove("who_$id").remove("flip_${id}_r").remove("flip_${id}_l")
        e.apply()
    }
}

/** 한 달 위젯: 이번 달 달력 (앞뒤 한 달 넘겨 보기 · 가족이 있으면 이름 칩으로 가족 달력 보기) */
class MonthWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, mgr: AppWidgetManager, ids: IntArray) {
        for (id in ids) MonthRenderer.update(context, mgr, id)
        WidgetRefresher.scheduleTick(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, mgr: AppWidgetManager, id: Int, newOptions: Bundle) {
        MonthRenderer.update(context, mgr, id)
    }

    override fun onEnabled(context: Context) {
        WidgetRefresher.scheduleTick(context)
    }

    override fun onDisabled(context: Context) {
        WidgetRefresher.cancelTickIfNone(context)
    }

    override fun onDeleted(context: Context, ids: IntArray) {
        MonthState.clear(context, ids)
    }
}

/** 한 달 위젯의 ‹ › · 제목 · 이름 칩을 눌렀을 때 (앱 밖에서는 못 보냄: 매니페스트에서 exported=false) */
class MonthNavReceiver : BroadcastReceiver() {
    /** 월 넘김 · 오늘 효과는 시간이 걸리는 일이라 따로 스레드에서 (goAsync 로 끝날 때까지 프로세스 유지) — 실패하면 그냥 새로 그리기 */
    private fun animate(ctx: Context, mgr: AppWidgetManager, id: Int, from: Int, dir: Int, glow: Boolean) {
        val app = ctx.applicationContext
        val pr = goAsync()
        Thread {
            try {
                MonthRenderer.animate(app, mgr, id, from, dir, glow)
            } catch (e: Throwable) {
                try { MonthRenderer.update(app, mgr, id) } catch (e2: Throwable) { }
            } finally {
                try { pr.finish() } catch (e: Exception) { }
            }
        }.start()
    }

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return
        var fromOffset = 0
        try {
            val before = MonthState.offset(context, id)
            when (intent.action) {
                MonthRenderer.ACT_PREV, MonthRenderer.ACT_NEXT -> {
                    val to = MonthState.offset(context, id) + (if (intent.action == MonthRenderer.ACT_PREV) -1 else 1)
                    if (MonthRenderer.canShow(WidgetStore.load(context), to)) MonthState.setOffset(context, id, to)   // 위젯 데이터가 있는 달까지만 (끝에서는 가만히)
                }
                MonthRenderer.ACT_TODAY -> { fromOffset = MonthState.offset(context, id); MonthState.setOffset(context, id, 0) }
                MonthRenderer.ACT_WHO -> {   // v0.250 이름 칩: 달 넘김과 같은 움직임으로 다음 사람
                    val app = context.applicationContext
                    val pr = goAsync()
                    Thread {
                        try { MonthRenderer.swapWho(app, id, MonthRenderer.nextKey(app, id)) } catch (e: Throwable) { } finally { try { pr.finish() } catch (e: Exception) { } }
                    }.start()
                    return
                }
                else -> return
            }
            val mgr = AppWidgetManager.getInstance(context)
            val dir = if (intent.action == MonthRenderer.ACT_PREV) -1 else if (intent.action == MonthRenderer.ACT_NEXT) 1 else 0
            if (intent.action == MonthRenderer.ACT_TODAY) {
                // "오늘": 이번 달로 쓱 미끄러져 오고 → 오늘 칸 테두리를 따라 은은한 빛이 한 바퀴 지나가고 사라짐
                val from = fromOffset
                val sd = if (from > 0) -1 else if (from < 0) 1 else 0
                animate(context, mgr, id, from, sd, true)
            } else if (dir == 0) {
                MonthRenderer.update(context, mgr, id)
            } else {
                // 월 넘김 효과: 새 달이 넘긴 쪽에서 미끄러져 들어오고 옛 달은 반대쪽으로 밀려 사라짐 · 다른 달에서 이번 달로 돌아오면 오늘 칸에 빛도
                val back = before != 0 && MonthState.offset(context, id) == 0
                animate(context, mgr, id, before, dir, back)
            }
        } catch (e: Exception) {
            // 눌러도 그림이 안 바뀔 뿐 앱이 죽지 않게
        }
    }
}

/**
 * 한 달 위젯 그림. 맨 윗줄(이름 칩 · ‹ 제목 ›) · 요일 줄 · 날짜 칸 4~6줄.
 * 칸 안의 짜임은 앱 달력과 같음: 날짜(+공휴일 두 글자) · 스티커(하루 최대 4개: 숫자 옆 2 + 둘째 줄 2) → 근무(동그라미 · 쉬는 날은 글자만) → 메모(+n 칩). 자리는 WidgetLayout.solveMonth · monthTop 이 정함.
 * 누르는 자리는 widget_month_view.xml 의 투명한 칸들 (크기 · 위치가 이 그림과 같은 비율이어야 함).
 */
object MonthRenderer {
    const val ACT_PREV = "com.eonjeswieo.app.MONTH_PREV"
    const val ACT_NEXT = "com.eonjeswieo.app.MONTH_NEXT"
    const val ACT_TODAY = "com.eonjeswieo.app.MONTH_TODAY"
    const val ACT_WHO = "com.eonjeswieo.app.MONTH_WHO"

    // widget_month_view.xml 과 같은 값 (dp)
    private const val HEAD_DP = 48f   // 맨 윗줄 높이(누르기 쉽게 36 → 48dp)
    private const val WEEKDAY_DP = 18f
    private const val SIDE_DP = 4f
    private const val BOTTOM_DP = 6f

    private val REST_COL = 0xFFE5484D.toInt()   // 쉬는 날 글자 (1칸 · 2칸 · 7일 위젯과 같은 붉은색)
    private val DOW = arrayOf("일", "월", "화", "수", "목", "금", "토")

    private val ROW_IDS = intArrayOf(R.id.mz_row0, R.id.mz_row1, R.id.mz_row2, R.id.mz_row3, R.id.mz_row4, R.id.mz_row5)
    private val CELL_IDS = arrayOf(
        intArrayOf(R.id.mz_c00, R.id.mz_c01, R.id.mz_c02, R.id.mz_c03, R.id.mz_c04, R.id.mz_c05, R.id.mz_c06),
        intArrayOf(R.id.mz_c10, R.id.mz_c11, R.id.mz_c12, R.id.mz_c13, R.id.mz_c14, R.id.mz_c15, R.id.mz_c16),
        intArrayOf(R.id.mz_c20, R.id.mz_c21, R.id.mz_c22, R.id.mz_c23, R.id.mz_c24, R.id.mz_c25, R.id.mz_c26),
        intArrayOf(R.id.mz_c30, R.id.mz_c31, R.id.mz_c32, R.id.mz_c33, R.id.mz_c34, R.id.mz_c35, R.id.mz_c36),
        intArrayOf(R.id.mz_c40, R.id.mz_c41, R.id.mz_c42, R.id.mz_c43, R.id.mz_c44, R.id.mz_c45, R.id.mz_c46),
        intArrayOf(R.id.mz_c50, R.id.mz_c51, R.id.mz_c52, R.id.mz_c53, R.id.mz_c54, R.id.mz_c55, R.id.mz_c56)
    )

    /** 앱이 보낸 사람 목록 (이름 칩으로 바꿔 볼 수 있는 가족 · 없으면 빈 목록) */
    fun people(data: JSONObject?): List<JSONObject> {
        val arr = data?.optJSONArray("people") ?: return emptyList()
        val out = ArrayList<JSONObject>()
        for (i in 0 until arr.length()) {
            val p = arr.optJSONObject(i) ?: continue
            out.add(p)
        }
        return out
    }

    /** 위젯이 기억해 두는 사람 표시 (앱이 준 id · 없으면 이름) */
    fun personKey(p: JSONObject): String {
        val id = p.optString("id", "")
        return if (id.isNotEmpty()) id else "n:" + p.optString("n", "")
    }

    /** 이름 칩 · 날짜 창의 이름 버튼을 누르면 다음 사람: 나 → 첫째 가족 → … → 마지막 가족 → 나 */
    fun nextKey(data: JSONObject?, cur: String): String {
        val keys = arrayListOf("")
        for (p in people(data)) keys.add(personKey(p))
        return keys[(Math.max(0, keys.indexOf(cur)) + 1) % keys.size]
    }
    fun nextKey(ctx: Context, id: Int): String = nextKey(WidgetStore.load(ctx), MonthState.who(ctx, id))

    /** 사람 바꾸기: 옛 사람 칸은 밀려 나가고 새 사람 칸이 미끄러져 들어옴 */
    fun swapWho(ctx: Context, id: Int, key: String) {
        val mgr = AppWidgetManager.getInstance(ctx)
        val gen = synchronized(animGen) { val g = (animGen[id] ?: 0) + 1; animGen[id] = g; g }   // 하고 있던 달 넘김 · 빛은 멈춤
        try {
            val data = WidgetStore.load(ctx)
            val off = MonthState.offset(ctx, id)
            val old = layer(ctx, mgr, id, data, off, 2, false)
            MonthState.setWho(ctx, id, key)
            val nw = layer(ctx, mgr, id, data, off, 2, false)
            val chrome = layer(ctx, mgr, id, data, off, 1, false)
            playSlide(ctx, mgr, id, R.layout.widget_month_view, R.id.month_img, chrome.bmp, old.bmp, nw.bmp, nw.top, nw.rr, nw.u) { synchronized(animGen) { animGen[id] == gen } }
        } catch (e: Throwable) { MonthState.setWho(ctx, id, key) }
        if (synchronized(animGen) { animGen[id] == gen }) update(ctx, mgr, id)
    }

    /** 층 겹치기 한 번(0.26초 · 시간 기준): 바깥 틀 위에서 옛 그림 → 새 그림 */
    internal fun playSlide(ctx: Context, mgr: AppWidgetManager, id: Int, layout: Int, view: Int, chrome: Bitmap, old: Bitmap, nw: Bitmap, top: Float, rr: Float, u: Float, alive: () -> Boolean = { true }) {
        val bufs = Array(2) { Bitmap.createBitmap(nw.width, nw.height, Bitmap.Config.ARGB_8888) }
        var bi = 0
        val t0 = android.os.SystemClock.uptimeMillis()
        while (alive()) {
            val f0 = android.os.SystemClock.uptimeMillis()
            val t = Math.min(1f, (f0 - t0).toFloat() / SLIDE_MS)
            val e = 1f - (1f - t) * (1f - t) * (1f - t)
            val rv = RemoteViews(ctx.packageName, layout)
            rv.setImageViewBitmap(view, composeSlide(bufs[bi], chrome, old, nw, 1, e, top, rr, u))
            bi = 1 - bi
            mgr.partiallyUpdateAppWidget(id, rv)
            if (t >= 1f) return
            val spent = android.os.SystemClock.uptimeMillis() - f0
            if (spent < FRAME_MS) Thread.sleep(FRAME_MS - spent)
        }
    }

    internal class MGrid(val year: Int, val month0: Int, val rows: Int, val start: Calendar, val week: Boolean = false)   // week: 7일 위젯 (달이 바뀌어도 흐리게 안 함)

    /** 보여 줄 달의 달력: 몇 줄인지 · 맨 첫 칸의 날짜 (offset: 이번 달에서 넘긴 달 수) */
    internal fun gridOf(ws: Int, offset: Int): MGrid {
        val c = Calendar.getInstance()
        c.set(Calendar.HOUR_OF_DAY, 12)
        c.set(Calendar.DAY_OF_MONTH, 1)
        c.add(Calendar.MONTH, offset)
        val year = c.get(Calendar.YEAR)
        val m0 = c.get(Calendar.MONTH)
        val lead = ((c.get(Calendar.DAY_OF_WEEK) - 1) - ws + 7) % 7
        c.add(Calendar.DAY_OF_MONTH, -lead)
        return MGrid(year, m0, WidgetLayout.monthWeeks(year, m0, ws), c)
    }

    /** 그 달(offset) 달력 전체가 위젯 데이터에 들어 있는지 — ‹ › 가 넘어갈 수 있는 달 (앱을 오래 안 열어 데이터가 줄어도 저절로 맞음) */
    internal fun covers(data: JSONObject?, ws: Int, off: Int): Boolean {
        val days = data?.optJSONArray("days") ?: return false
        if (days.length() == 0) return false
        val first = days.optJSONObject(0)?.optString("k", "") ?: ""
        val last = days.optJSONObject(days.length() - 1)?.optString("k", "") ?: ""
        if (first.isEmpty() || last.isEmpty()) return false
        val g = gridOf(ws, off)
        val e = g.start.clone() as Calendar
        e.add(Calendar.DAY_OF_MONTH, g.rows * 7 - 1)
        return WidgetRenderer.dateKey(g.start) >= first && WidgetRenderer.dateKey(e) <= last
    }

    fun canShow(data: JSONObject?, off: Int): Boolean = covers(data, (data?.optInt("ws", 0) ?: 0).coerceIn(0, 1), off)

    /** 칸 하나에 그릴 내용 (나의 달력 · 가족 달력 어느 쪽이든 같은 모양으로 모아 둠) */
    private class Info(
        val key: String,
        val num: Int,
        val dow: Int,
        val inMonth: Boolean,
        val day: JSONObject?,
        val shift: String,
        val circle: Boolean,
        val rest: Boolean,
        val bg: Int,
        val fg: Int,
        val ov: Boolean,
        val stk: List<JSONObject>,
        val memos: List<String>,
        /** 근무 요청 링: "" · ask(답할 요청) · hold(보류) · ok(승인) · no(거절) */
        val rq: String,
        /** 메모 줄 맨 앞 nf 개가 가족 메모 (가족 달력 보기에서는 전부) */
        val nf: Int,
        /** 근무 그림 이름 (글자로 볼 때는 빈 글자) */
        val pic: String = ""
    )

    /** 모양 조정(앱 숨은 화면)에서 정한 배율 · 위치: 위젯 가로 폭이 440dp 보다 좁으면 "커버" 값 · 넓으면 "안쪽" 값. 없으면 전부 기본(1 · 0) */
    internal class Tune(val stk: Float, val stkX: Float, val stkY: Float, val ink: Float, val inkY: Float, val memo: Float, val pill: Float, val stkGX: Float = 0f, val stkGY: Float = 0f, val memoY: Float = 0f, val memoG: Float = 0f, val cover: Boolean = true) {
        companion object {
            val NONE = Tune(1f, 0f, 0f, 1f, 0f, 1f, 1f)
            fun from(data: JSONObject?, wDp: Float): Tune {
                val cv = wDp < 440f   // 커버 크기 위젯: 스티커 2개 이상인 명절은 이름을 숫자 아래로 (앱 커버 화면과 같음)
                val o = data?.optJSONObject("tune")?.optJSONObject(if (cv) "cover" else "inner") ?: return Tune(1f, 0f, 0f, 1f, 0f, 1f, 1f, cover = cv)
                fun g(k: String, d: Float, lo: Float, hi: Float): Float = o.optDouble(k, d.toDouble()).toFloat().coerceIn(lo, hi)
                return Tune(g("stk", 1f, 0.6f, 1.6f), g("stkX", 0f, -1f, 1f), g("stkY", 0f, -1f, 1f), g("ink", 1f, 0.6f, 1.5f), g("inkY", 0f, -1f, 1f), g("memo", 1f, 0.7f, 1.6f), g("pill", 1f, 0.7f, 1.6f), g("stkGX", 0f, -1f, 1f), g("stkGY", 0f, -1f, 1f), g("memoY", 0f, -1f, 3f), g("memoG", 0f, -1f, 1f), cv)
            }
        }
    }

    private fun firstN(arr: JSONArray?, n: Int): List<JSONObject> {
        val out = ArrayList<JSONObject>()
        if (arr == null) return out
        for (q in 0 until Math.min(arr.length(), n)) {
            val s = arr.optJSONObject(q) ?: continue
            out.add(s)
        }
        return out
    }

    private fun infos(data: JSONObject?, grid: MGrid, person: JSONObject?, pal: WidgetRenderer.Pal): List<Info> {
        val daysArr = data?.optJSONArray("days")
        val index = HashMap<String, Int>()
        if (daysArr != null) {
            for (i in 0 until daysArr.length()) {
                val k = daysArr.optJSONObject(i)?.optString("k", "") ?: ""
                if (k.isNotEmpty()) index[k] = i
            }
        }
        val two = data?.optInt("tx", 1) == 2   // v0.250 근무 글자: 한 글자(기본) · 두 글자
        val sArr = person?.optJSONArray("s")
        val tMap = person?.optJSONObject("t")
        val kMap = person?.optJSONObject("k")
        val out = ArrayList<Info>()
        val cal = grid.start.clone() as Calendar
        for (i in 0 until grid.rows * 7) {
            val key = WidgetRenderer.dateKey(cal)
            val idx = index[key] ?: -1
            val d = if (idx >= 0) daysArr?.optJSONObject(idx) else null
            var shift = ""
            var circle = false
            var rest = false
            var bg = 0
            var fg = 0
            var ov = false
            var stk: List<JSONObject> = emptyList()
            var memos: List<String> = emptyList()
            var rq = ""
            var nf = 0
            var pic = ""
            var name = ""   // 두 글자로 볼 때의 근무 이름
            if (d != null) {
                if (person == null) {
                    shift = d.optString("t", "")
                    if (two && shift.isNotEmpty()) name = d.optString("tn", "")
                    pic = d.optString("pc", "")
                    val bgs = d.optString("bg", "")
                    if (shift.isNotEmpty()) {
                        if (bgs.isNotEmpty()) {
                            circle = true
                            bg = WidgetRenderer.parseColor(bgs, pal.pill)
                            fg = WidgetRenderer.parseColor(d.optString("fg", ""), pal.fg)
                        } else {
                            rest = true   // 휴무: 색 없이 붉은 글자
                        }
                    }
                    ov = d.optBoolean("ov", false)
                    stk = firstN(d.optJSONArray("stk"), 4)
                    memos = WidgetRenderer.memoList(d)
                    rq = d.optString("rq", "")
                    nf = Math.min(d.optInt("nf", 0), memos.size)
                } else {
                    // 가족 달력: 그 사람의 근무 · 그 사람이 공유한 스티커 · 가족 메모(♥)만 (내 개인 메모는 안 보임)
                    val k2 = sArr?.optString(idx, "") ?: ""
                    val leg = if (k2.isNotEmpty()) tMap?.optJSONArray(k2) else null
                    if (leg != null) {
                        shift = k2
                        if (two) name = person.optJSONObject("tn")?.optString(k2, "") ?: ""
                        pic = person.optJSONObject("pm")?.optString(k2, "") ?: ""
                        if (leg.length() >= 2) {
                            circle = true
                            bg = WidgetRenderer.parseColor(leg.optString(0, ""), pal.pill)
                            fg = WidgetRenderer.parseColor(leg.optString(1, ""), pal.fg)
                        } else {
                            rest = true
                        }
                    }
                    stk = firstN(kMap?.optJSONArray(key), 4)
                    val fm = d.optJSONArray("fm")
                    val ml = ArrayList<String>()
                    if (fm != null) {
                        for (q in 0 until fm.length()) {
                            val t = fm.optString(q, "")
                            if (t.isNotEmpty()) ml.add(t)
                        }
                    }
                    memos = ml
                    nf = ml.size
                }
            }
            if (name.length >= 2) shift = if (name.startsWith("쉬는 날")) "휴무" else name.take(2)
            out.add(Info(key, cal.get(Calendar.DAY_OF_MONTH), cal.get(Calendar.DAY_OF_WEEK) - 1, grid.week || cal.get(Calendar.MONTH) == grid.month0, d, shift, circle, rest, bg, fg, ov, stk, memos, rq, nf, pic))
            cal.add(Calendar.DAY_OF_MONTH, 1)
        }
        return out
    }

    private fun navPi(ctx: Context, id: Int, action: String, k: Int): PendingIntent {
        val it = Intent(ctx, MonthNavReceiver::class.java).setAction(action).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
        it.data = Uri.parse("eonjeswieo://month/" + id + "/" + k)
        return PendingIntent.getBroadcast(ctx, id * 10 + k, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun dayPi(ctx: Context, id: Int, idx: Int, key: String, who: String): PendingIntent {
        val it = Intent(ctx, WidgetDayActivity::class.java).putExtra("k", key).putExtra("who", who).putExtra("wid", id).putExtra("cnt", 0)
        it.data = Uri.parse("eonjeswieo://widget/" + id + "/m" + idx)
        return PendingIntent.getActivity(ctx, id * 100 + idx, it, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    /** 그림 한 장 + 그때의 자리 정보 (오늘 칸 · 칸들이 시작하는 높이 · 바탕 모서리 · dp 배율) */
    internal class Layer(val bmp: Bitmap, val today: RectF?, val top: Float, val rr: Float, val u: Float, val color: Int = 0xFF3182F6.toInt())   // color: 그 그림을 그릴 때의 오늘 색 (빛도 이 색)

    /** part: 0 = 전부 · 1 = 바깥 틀(바탕 · 맨 윗줄 · 요일 줄) · 2 = 날짜 칸들만 / moving: 제목을 강조색으로 */
    internal fun layer(ctx: Context, mgr: AppWidgetManager, id: Int, data: JSONObject?, offset: Int, part: Int, moving: Boolean): Layer {
        val ppl = people(data)
        val want = MonthState.who(ctx, id)
        val person = if (want.isEmpty()) null else ppl.firstOrNull { personKey(it) == want }   // 그 사람이 없어졌으면 내 달력
        val ws = (data?.optInt("ws", 0) ?: 0).coerceIn(0, 1)
        val grid = gridOf(ws, offset)
        return synchronized(WidgetRenderer) {   // (WidgetRenderer.dens 를 같이 쓰므로 다른 위젯 그리기와 차례로)
            val size = WidgetRenderer.bitmapSize(ctx, mgr, id, 300, 300)
            val b = Bitmap.createBitmap(size[0], size[1], Bitmap.Config.ARGB_8888)
            // 모양 조정의 "커버 / 안쪽" 구분은 그림 폭이 아니라 위젯의 (세로 화면 기준) 최소 폭으로 — 가로 · 세로나 화면에 따라 그림 폭이 달라져도 같은 값을 씀
            val opts = mgr.getAppWidgetOptions(id)
            val minW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0).toFloat()
            val maxW = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0).toFloat()
            val pw = if (minW > 0f) minW else size[0] / WidgetRenderer.dens

            draw(Canvas(b), size[0].toFloat(), size[1].toFloat(), data, grid, ws, offset, ppl, person, WidgetRenderer.palette(ctx, data), pw, part, moving)
            if (part != 1) {
                val statTxt = " · 가려진 것: 메모 " + statMemoHid + "개 · 스티커 " + statStkHid + "개"
                WidgetStore.note(ctx, "한 달 위젯 #" + id, "그림 "+ size[0] + "x" + size[1] + "px · 밀도 " + WidgetRenderer.dens + " · 최소폭 " + minW.toInt() + "dp · 최대폭 " + maxW.toInt() + "dp → " + (if (pw < 440f) "커버" else "안쪽") + " 값" + statTxt)
            }
            Layer(b, lastToday, lastTop, lastRr, WidgetRenderer.dens, todayColor)
        }
    }

    /** v0.171 앱 위젯 설정 화면 미리보기: 위젯과 같은 그리기로 한 장 그려 PNG(base64) 로 돌려줌 (위젯에는 안 보냄) */
    internal fun preview(ctx: Context, json: String, wDp: Int, hDp: Int): String {
        return try {
            val b = previewBitmap(ctx, JSONObject(json), wDp, hDp, 2f) ?: return ""
            val out = java.io.ByteArrayOutputStream()
            b.compress(Bitmap.CompressFormat.PNG, 100, out)
            b.recycle()
            android.util.Base64.encodeToString(out.toByteArray(), android.util.Base64.NO_WRAP)
        } catch (e: Exception) { "" }
    }

    /** v0.191 미리보기 그림 한 장 (위젯 설정 화면 · 배경화면 위) · maxD = 밀도 상한 */
    internal fun previewBitmap(ctx: Context, data: JSONObject, wDp: Int, hDp: Int, maxD: Float): Bitmap? {
        return try {
            synchronized(WidgetRenderer) {
                val density = ctx.resources.displayMetrics.density
                WidgetRenderer.dens = density
                WFont.init(ctx)
                val pd = Math.min(density, maxD)   // v0.189 미리보기는 2배까지만 (그림이 작아져 빨리 그려짐)
                WidgetRenderer.dens = pd
                var w = (wDp.coerceIn(200, 600) * pd).toInt()
                var h = (hDp.coerceIn(200, 700) * pd).toInt()
                val maxPx = 700_000
                if (w * h > maxPx) { val f = Math.sqrt(maxPx.toDouble() / (w * h)); w = (w * f).toInt(); h = (h * f).toInt(); WidgetRenderer.dens = pd * f.toFloat() }
                val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                val ws = data.optInt("ws", 0).coerceIn(0, 1)
                draw(Canvas(b), w.toFloat(), h.toFloat(), data, gridOf(ws, 0), ws, 0, people(data), null, WidgetRenderer.palette(ctx, data), wDp.toFloat(), 0, false)
                b
            }
        } catch (e: Exception) { null }
    }

    /** 위젯에 보냄: 그림 + 맨 윗줄 · 날짜 칸을 누르는 자리 (모두 새로 지정) */
    private fun send(ctx: Context, mgr: AppWidgetManager, id: Int, data: JSONObject?, offset: Int, bmp: Bitmap) {
        val ppl = people(data)
        val want = MonthState.who(ctx, id)
        val person = if (want.isEmpty()) null else ppl.firstOrNull { personKey(it) == want }
        val who = if (person != null) personKey(person) else ""
        val ws = (data?.optInt("ws", 0) ?: 0).coerceIn(0, 1)
        val grid = gridOf(ws, offset)
        val rv = RemoteViews(ctx.packageName, R.layout.widget_month_view)
        rv.setImageViewBitmap(R.id.month_img, bmp)
        // 효과용 그림은 숨기고 비움 (홈 화면이 이전 그림을 붙잡고 있지 않게)
        rv.setViewVisibility(R.id.mz_slide, View.GONE)
        rv.setViewVisibility(R.id.mz_glow, View.GONE)
        for (v in FX_IMGS) rv.setImageViewBitmap(v, tiny)
        // 맨 윗줄: 이름 칩(가족이 있을 때만) · 앞 달 · 제목(이번 달로) · 다음 달
        val sym = WidgetLayout.monthSym(bmp.width.toFloat(), WidgetRenderer.dens)   // 넓으면 양쪽 같은 폭 → 제목 정중앙
        rv.setViewVisibility(R.id.mz_chip, if (ppl.isNotEmpty() || sym) View.VISIBLE else View.GONE)
        rv.setViewVisibility(R.id.mz_rnext, if (sym) View.VISIBLE else View.GONE)
        if (ppl.isNotEmpty()) rv.setOnClickPendingIntent(R.id.mz_chip, navPi(ctx, id, ACT_WHO, 1))
        else rv.setOnClickPendingIntent(R.id.mz_chip, navPi(ctx, id, ACT_PREV, 2))   // 칩이 없을 때 그 자리 = 앞 달
        rv.setOnClickPendingIntent(R.id.mz_rnext, navPi(ctx, id, ACT_NEXT, 3))
        run {   // 오른쪽 위 달력 버튼 → 앱 달력 화면 (위젯에 보이던 그 달)
            val go = Intent(ctx, MainActivity::class.java)
            go.putExtra("openDate", String.format(java.util.Locale.US, "%04d-%02d-01#m", grid.year, grid.month0 + 1) + (if (who.isNotEmpty()) "@$who" else ""))   // 이름 칩으로 고른 사람 달력으로
            go.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            go.data = Uri.parse("eonjeswieo://month/" + id + "/open")
            rv.setOnClickPendingIntent(R.id.mz_open, PendingIntent.getActivity(ctx, id * 10 + 7, go, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
        }
        rv.setOnClickPendingIntent(R.id.mz_prev, navPi(ctx, id, ACT_PREV, 2))
        rv.setOnClickPendingIntent(R.id.mz_next, navPi(ctx, id, ACT_NEXT, 3))
        rv.setOnClickPendingIntent(R.id.mz_title, navPi(ctx, id, ACT_TODAY, 4))
        // 날짜 칸: 누르면 그 날짜의 큰 창 · 흐린 앞뒤 달 날짜는 그 달로 넘어감(앱 달력과 같음 · ‹ › 와 같은 효과) (안 쓰는 줄은 숨김)
        val cal = grid.start.clone() as Calendar
        val prevPi = navPi(ctx, id, ACT_PREV, 2)
        val nextPi = navPi(ctx, id, ACT_NEXT, 3)
        for (r in 0 until 6) {
            rv.setViewVisibility(ROW_IDS[r], if (r < grid.rows) View.VISIBLE else View.GONE)
            if (r >= grid.rows) continue
            for (c in 0 until 7) {
                val m = cal.get(Calendar.MONTH)
                val pi = if (m == grid.month0) dayPi(ctx, id, r * 7 + c, WidgetRenderer.dateKey(cal), who)
                    else if ((cal.get(Calendar.YEAR) * 12 + m) < (grid.year * 12 + grid.month0)) prevPi else nextPi
                rv.setOnClickPendingIntent(CELL_IDS[r][c], pi)
                cal.add(Calendar.DAY_OF_MONTH, 1)
            }
        }
        mgr.updateAppWidget(id, rv)
    }

    fun update(ctx: Context, mgr: AppWidgetManager, id: Int) {
        try {
            val data = WidgetStore.load(ctx)
            val offset = MonthState.offset(ctx, id)
            send(ctx, mgr, id, data, offset, layer(ctx, mgr, id, data, offset, 0, false).bmp)
        } catch (e: Exception) {
            // 그리기에 실패해도 앱이 죽지 않게
        }
    }

    // ── 월 넘김 · 오늘 효과 ──────────────────────────────────────────────
    // 위젯은 그림을 통째로 바꿔 끼우는 방식이라 "프레임"이 곧 그림 한 장. 부드럽게 보이도록
    //  · 그림은 미리 몇 장만 그려 두고(바깥 틀 · 떠나는 달 칸들 · 들어오는 달 칸들) 프레임마다 위치 · 투명도만 바꿔 겹침 (한 프레임 = 몇 ms)
    //  · 시간 기준으로 진행: 프레임이 늦으면 건너뛰어도 움직임 속도는 그대로 (느린 화면이 슬로모션이 되지 않게)
    //  · 중간 프레임은 그림만 가볍게 바꿔 끼우고(partiallyUpdateAppWidget), 누르는 자리는 맨 끝에 한 번만 다시 지정
    private const val SLIDE_MS = 260L
    private const val GLOW_MS = 1800L   // v0.166 오늘 빛 = 숨 쉬듯 두 번 (0.9초씩 · 두 번째는 조금 약하게 · 앱과 같음)
    private const val PULSE_FRAME_MS = 80L   // 숨 쉬듯은 움직임이 적어서 그림 13장 정도면 충분 (홈 화면이 받아 주는 만큼만 보내서 끊김 줄임)
    private const val FRAME_MS = 28L   // 프레임 사이 최소 간격
    private const val SLIDE_DP = 36f
    private const val GLOW_SCALE = 0.5f   // 빛 그림은 반 크기로 (프레임마다 보내는 양이 1/4 · 빛은 부드러워서 티가 거의 안 남)
    private val FX_IMGS = intArrayOf(R.id.mz_r0, R.id.mz_r1, R.id.mz_l0, R.id.mz_l1, R.id.mz_glow)
    private val tiny: Bitmap by lazy { Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888) }
    private val animGen = HashMap<Int, Int>()   // 위젯마다 가장 최근 효과 번호: 새로 누르면 이전 효과는 멈춤

    /** dir: 새 달이 들어오는 쪽(-1 왼쪽 · +1 오른쪽 · 0 없음) · glow: 끝나고 오늘 칸 테두리에 빛 */
    fun animate(ctx: Context, mgr: AppWidgetManager, id: Int, from: Int, dir: Int, glow: Boolean) {
        val gen = synchronized(animGen) { val g = (animGen[id] ?: 0) + 1; animGen[id] = g; g }
        fun alive() = synchronized(animGen) { animGen[id] == gen }
        val data = WidgetStore.load(ctx)
        val to = MonthState.offset(ctx, id)
        val sliding = dir != 0 && from != to
        if (!sliding && !glow) { update(ctx, mgr, id); return }

        val chrome: Layer?             // 미끄러지는 동안의 바깥 틀 (제목 강조색)
        val old: Layer?
        val nw: Layer
        val base: Bitmap               // 효과가 끝났을 때의 모양 = 마지막에 보내는 그림
        if (sliding) {
            old = layer(ctx, mgr, id, data, from, 2, false)
            nw = layer(ctx, mgr, id, data, to, 2, false)
            chrome = layer(ctx, mgr, id, data, to, 1, true)
            base = composeSlide(Bitmap.createBitmap(nw.bmp.width, nw.bmp.height, Bitmap.Config.ARGB_8888), layer(ctx, mgr, id, data, to, 1, false).bmp, null, nw.bmp, 0, 1f, nw.top, nw.rr, nw.u)
        } else {
            old = null
            chrome = null
            nw = layer(ctx, mgr, id, data, to, 0, false)
            base = nw.bmp
        }
        fun play(ms: Long, bw: Int, bh: Int, view: Int, step: Long = FRAME_MS, frame: (Float, Bitmap) -> Unit) {
            val bufs = arrayOf(Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888), Bitmap.createBitmap(bw, bh, Bitmap.Config.ARGB_8888))
            var bi = 0
            val start = android.os.SystemClock.uptimeMillis()
            while (alive()) {
                val f0 = android.os.SystemClock.uptimeMillis()
                val t = Math.min(1f, (f0 - start).toFloat() / ms)
                val out = bufs[bi]; bi = 1 - bi
                frame(t, out)
                partial(ctx, mgr, id, view, out)
                if (t >= 1f) return
                val spent = android.os.SystemClock.uptimeMillis() - f0
                if (spent < step) try { Thread.sleep(step - spent) } catch (e: InterruptedException) { return }
            }
        }

        if (sliding && chrome != null && old != null) {
            // 홈 화면이 직접 미끄러뜨림(앱은 그림 두 장만 보냄) → 폰 화면처럼 매끄러움. 안 되는 홈 화면이면 예전처럼 프레임을 하나씩 보냄
            if (flipSlide(ctx, mgr, id, chrome.bmp, old.bmp, nw.bmp, dir)) {
                try { Thread.sleep(SLIDE_MS + 40L) } catch (e: InterruptedException) { }
            } else {
                play(SLIDE_MS, base.width, base.height, R.id.month_img) { t, out ->
                    val e = 1f - (1f - t) * (1f - t) * (1f - t)   // 처음엔 빠르게 · 끝에서 부드럽게 멈춤
                    composeSlide(out, chrome.bmp, old.bmp, nw.bmp, dir, e, nw.top, nw.rr, nw.u)
                }
            }
            if (!alive()) return
            send(ctx, mgr, id, data, to, base)   // 넘김 끝: 정상 그림 (효과 그림은 숨김)
        }
        val box = nw.today
        if (glow && box != null && alive()) {
            // 빛만 그린 반 크기 투명 그림을 위젯 위에 겹쳐 바꿈 (바탕 그림은 그대로)
            val gw = Math.max(1, Math.round(base.width * GLOW_SCALE))
            val gh = Math.max(1, Math.round(base.height * GLOW_SCALE))
            play(GLOW_MS, gw, gh, R.id.mz_glow, PULSE_FRAME_MS) { t, out ->
                out.eraseColor(0)
                val cv = Canvas(out)
                cv.scale(gw.toFloat() / base.width, gh.toFloat() / base.height)
                drawPulse(cv, box, nw.u, t, nw.color)   // v0.165 (달을 넘기면 맨 윗줄을 마지막에 그려서 todayColor 가 기본색으로 돌아가 있음 → 오늘 칸을 그린 그림의 색으로)
            }
            if (alive()) send(ctx, mgr, id, data, to, base)   // 마무리: 정상 그림 + 누르는 자리
        } else if (!sliding && alive()) send(ctx, mgr, id, data, to, base)
    }

    /** 달 넘김을 홈 화면에 맡김: 지금 보이는 쪽에 옛 달 칸, 다른 쪽에 새 달 칸을 넣고 넘기라고 함(ViewFlipper 의 들어오기 · 나가기 움직임). 실패하면 false */
    private fun flipSlide(ctx: Context, mgr: AppWidgetManager, id: Int, chrome: Bitmap, old: Bitmap, nw: Bitmap, dir: Int): Boolean {
        return try {
            val right = dir > 0
            val cur = MonthState.flip(ctx, id, right)
            val imgs = if (right) intArrayOf(R.id.mz_r0, R.id.mz_r1) else intArrayOf(R.id.mz_l0, R.id.mz_l1)
            val flip = if (right) R.id.mz_flip_r else R.id.mz_flip_l
            val rv = RemoteViews(ctx.packageName, R.layout.widget_month_view)
            rv.setImageViewBitmap(R.id.month_img, chrome)
            rv.setViewVisibility(R.id.mz_glow, View.GONE)
            rv.setViewVisibility(R.id.mz_slide, View.VISIBLE)
            rv.setViewVisibility(R.id.mz_flip_r, if (right) View.VISIBLE else View.GONE)
            rv.setViewVisibility(R.id.mz_flip_l, if (right) View.GONE else View.VISIBLE)
            rv.setImageViewBitmap(imgs[cur], old)
            rv.setImageViewBitmap(imgs[1 - cur], nw)
            rv.setDisplayedChild(flip, 1 - cur)
            mgr.partiallyUpdateAppWidget(id, rv)
            MonthState.setFlip(ctx, id, right, 1 - cur)
            true
        } catch (e: Exception) {
            false
        }
    }

    /** 효과 중간 프레임: 그림만 바꿔 끼움 (실패하면 건너뜀 — 마무리에서 어차피 전체를 다시 보냄) */
    private fun partial(ctx: Context, mgr: AppWidgetManager, id: Int, view: Int, bmp: Bitmap) {
        try {
            val rv = RemoteViews(ctx.packageName, R.layout.widget_month_view)
            if (view != R.id.month_img) rv.setViewVisibility(view, View.VISIBLE)
            rv.setImageViewBitmap(view, bmp)
            mgr.partiallyUpdateAppWidget(id, rv)
        } catch (e: Exception) { }
    }

    /** 넘김 한 프레임 (e: 0 → 1): 바깥 틀 위에 옛 달 칸들은 반대쪽으로 밀리며 흐려지고, 새 달 칸들은 dir 쪽에서 미끄러져 와 선명해짐 */
    internal fun composeSlide(out: Bitmap, chrome: Bitmap, old: Bitmap?, nw: Bitmap, dir: Int, e: Float, top: Float, rr: Float, u: Float): Bitmap {
        out.eraseColor(0)
        val cv = Canvas(out)
        cv.drawBitmap(chrome, 0f, 0f, null)
        val clip = Path()
        clip.addRoundRect(RectF(0f, top - 2f * rr, out.width.toFloat(), out.height.toFloat()), rr, rr, Path.Direction.CW)   // 칸들이 바탕 모서리 밖으로 안 삐져나오게
        val sv = cv.save()
        cv.clipPath(clip)
        val d = SLIDE_DP * u * dir
        val p = Paint(Paint.FILTER_BITMAP_FLAG)   // (소수점 위치로 움직여도 부드럽게)
        if (old != null && e < 1f) { p.alpha = Math.round((1f - e) * 255f); cv.drawBitmap(old, -d * e, 0f, p) }
        p.alpha = Math.round(e * 255f)
        cv.drawBitmap(nw, d * (1f - e), 0f, p)
        cv.restoreToCount(sv)
        return out
    }

    // 둥근 네모 테두리 위의 한 점: s = 윗변 왼쪽 끝에서 시계 방향으로 간 길이
    private fun edgePoint(b: RectF, r: Float, s: Float, out: FloatArray) {
        val wS = Math.max(0f, b.width() - 2f * r)
        val hS = Math.max(0f, b.height() - 2f * r)
        val arc = (Math.PI.toFloat() / 2f) * r
        var d = s
        if (d <= wS) { out[0] = b.left + r + d; out[1] = b.top; return }
        d -= wS
        if (d <= arc) { val a = d / r; out[0] = b.right - r + r * Math.sin(a.toDouble()).toFloat(); out[1] = b.top + r - r * Math.cos(a.toDouble()).toFloat(); return }
        d -= arc
        if (d <= hS) { out[0] = b.right; out[1] = b.top + r + d; return }
        d -= hS
        if (d <= arc) { val a = d / r; out[0] = b.right - r + r * Math.cos(a.toDouble()).toFloat(); out[1] = b.bottom - r + r * Math.sin(a.toDouble()).toFloat(); return }
        d -= arc
        if (d <= wS) { out[0] = b.right - r - d; out[1] = b.bottom; return }
        d -= wS
        if (d <= arc) { val a = d / r; out[0] = b.left + r - r * Math.sin(a.toDouble()).toFloat(); out[1] = b.bottom - r + r * Math.cos(a.toDouble()).toFloat(); return }
        d -= arc
        if (d <= hS) { out[0] = b.left; out[1] = b.bottom - r - d; return }
        d -= hS
        val a = d / r
        out[0] = b.left + r - r * Math.cos(a.toDouble()).toFloat(); out[1] = b.top + r - r * Math.sin(a.toDouble()).toFloat()
    }

    /**
     * 오늘 칸 테두리를 따라 지나가는 은은한 빛 (t: 0 → 1). 꼬리를 끄는 빛 한 줄이 윗변 왼쪽에서 시계 방향으로 한 바퀴 돌고 사라지는 동안
     * 테두리 전체가 살짝 빛났다 옅어짐. 너무 강하지 않게 (가장 진할 때도 반쯤 투명)
     */
    /** v0.165 오늘 빛(위젯): 숨 쉬듯 한 번 — 오늘 테두리가 은은하게 밝아졌다가(안쪽 하얀 빛 + 바깥 근무 색 번짐) 스르르 돌아옴 (t: 0 → 1) */
    internal fun drawPulse(cv: Canvas, cell: RectF, u: Float, t: Float, color: Int = todayColor) {
        val h = if (t < 0.5f) t / 0.5f else (t - 0.5f) / 0.5f   // 두 번 숨 쉬기
        val amp = if (t < 0.5f) 1f else 0.7f
        val k = (if (h < 0.36f) h / 0.36f else (1f - h) / 0.64f).coerceIn(0f, 1f)
        val e = amp * k * k * (3f - 2f * k)   // 부드럽게 (smoothstep)
        if (e <= 0.01f) return
        val sw = 3f * u
        val gap = TD_GAP * u
        val box = RectF(cell.left + gap, cell.top + gap, cell.right - gap, cell.bottom - gap)
        val r = TD_R * u
        val rgb = (if (glowNight) 0xFFFFFF else (deepen(color or 0xFF000000.toInt()) and 0x00FFFFFF))
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        p.style = Paint.Style.STROKE
        // 바깥 번짐 (두 겹)
        p.strokeWidth = sw + 7f * u; p.color = rgb or (Math.round(0x1C * e) shl 24); cv.drawRoundRect(box, r, r, p)
        p.strokeWidth = sw + 3.5f * u; p.color = rgb or (Math.round(0x34 * e) shl 24); cv.drawRoundRect(box, r, r, p)
        // 테두리 안쪽 하얀 빛
        val inner = RectF(box.left + sw * 0.5f, box.top + sw * 0.5f, box.right - sw * 0.5f, box.bottom - sw * 0.5f)
        val ir = Math.max(1f * u, r - sw * 0.5f)
        p.strokeWidth = 4.5f * u; p.color = 0x00FFFFFF or (Math.round(0x38 * e) shl 24); cv.drawRoundRect(inner, ir, ir, p)
        p.strokeWidth = 1.5f * u; p.color = 0x00FFFFFF or (Math.round(0xE0 * e) shl 24); cv.drawRoundRect(inner, ir, ir, p)
    }

    internal fun drawGlow(cv: Canvas, cell: RectF, u: Float, t: Float, color: Int = todayColor) {
        val gap = 1.2f * u
        val r = 7f * u
        val box = RectF(cell.left + gap, cell.top + gap, cell.right - gap, cell.bottom - gap)
        val rgb = color and 0x00FFFFFF
        // 테두리 전체: 빠르게 켜졌다가 서서히 사라짐
        val env = if (t < 0.15f) t / 0.15f else Math.pow((1f - (t - 0.15f) / 0.85f).toDouble(), 1.6).toFloat()
        if (env > 0.01f) {
            val soft = Paint(Paint.ANTI_ALIAS_FLAG)
            soft.style = Paint.Style.STROKE
            soft.strokeWidth = 5f * u
            soft.color = rgb or (Math.round(0x30 * env) shl 24)
            cv.drawRoundRect(box, r, r, soft)
            val line = Paint(Paint.ANTI_ALIAS_FLAG)
            line.style = Paint.Style.STROKE
            line.strokeWidth = 1.6f * u
            line.color = rgb or (Math.round(0x78 * env) shl 24)
            cv.drawRoundRect(box, r, r, line)
        }
        // 도는 빛
        val wS = Math.max(0f, box.width() - 2f * r)
        val hS = Math.max(0f, box.height() - 2f * r)
        val per = 2f * wS + 2f * hS + 2f * Math.PI.toFloat() * r
        val len = per * 0.30f
        val q = Math.min(1f, t / 0.92f)
        val gf = Math.min(1f, t / 0.18f) * (if (t > 0.68f) Math.max(0f, (1f - t) / 0.32f) else 1f)   // v0.164 처음엔 스르르 켜지고 · 끝엔 스르르 사라짐
        val p = if (q < 0.5f) 2f * q * q else 1f - 2f * (1f - q) * (1f - q)   // 천천히 출발 → 빨라졌다 → 부드럽게 끝
        val head = p * (per + len)
        val tail = head - len
        if (head <= 0f || tail >= per) return
        val n = 28
        val a = FloatArray(2)
        val b = FloatArray(2)
        val halo = Paint(Paint.ANTI_ALIAS_FLAG)
        halo.style = Paint.Style.STROKE
        halo.strokeWidth = 6f * u
        val core = Paint(Paint.ANTI_ALIAS_FLAG)
        core.style = Paint.Style.STROKE
        core.strokeWidth = 2.4f * u

        for (k in 0 until n) {
            val s0 = Math.max(0f, tail + len * k / n)
            val s1 = Math.min(per, tail + len * (k + 1) / n)
            if (s1 <= s0) continue
            val f = (k + 1f) / n
            val lum = f * f   // 머리 쪽이 가장 진하고 꼬리는 사라짐
            edgePoint(box, r, s0, a)
            edgePoint(box, r, s1, b)
            halo.color = rgb or (Math.round(0x38 * lum * gf) shl 24)
            // v0.163 머리(앞 15%): 하얀 빛 (앱 오늘 빛과 같은 느낌)
            val hf = if (f > 0.85f) (f - 0.85f) / 0.15f else 0f
            val cc = if (hf > 0f) mixRgb(0xFFFFFFFF.toInt(), color or 0xFF000000.toInt(), hf) else color   // 머리 = 하양 (밝은 위젯은 아래 진한 번짐이 받침)
            core.color = (cc and 0x00FFFFFF) or (Math.round(0xC8 * lum * gf) shl 24)

            cv.drawLine(a[0], a[1], b[0], b[1], halo)
            cv.drawLine(a[0], a[1], b[0], b[1], core)
        }
        if (head < per + len * 0.5f) {   // v0.163 머리 둘레 은은한 번짐 (어두운 위젯 = 하양)
            edgePoint(box, r, Math.min(per, head), a)
            val bl = Paint(Paint.ANTI_ALIAS_FLAG)
            val bc = if (glowNight) 0x00FFFFFF else (deepen(color or 0xFF000000.toInt()) and 0x00FFFFFF)   // 밝은 위젯: 진한 근무 색 번짐이 하얀 머리를 받침
            bl.color = bc or (Math.round((if (glowNight) 0x22 else 0x30) * gf) shl 24); cv.drawCircle(a[0], a[1], 6.5f * u, bl)
            bl.color = bc or (Math.round((if (glowNight) 0x3A else 0x55) * gf) shl 24); cv.drawCircle(a[0], a[1], 3.8f * u, bl)
            bl.color = 0x00FFFFFF or (Math.round(0xEE * gf) shl 24); cv.drawCircle(a[0], a[1], 1.7f * u, bl)
        }
    }

    /** 그림 한 장을 그림 (안드로이드 화면과 따로 컴퓨터에서도 돌려 볼 수 있게 Context 없이 · 밝게/어둡게는 pal 로) */
    // 마지막으로 그린 한 달 위젯에서 가려진 것 (모양 조정 화면에 보여줌)
    @Volatile internal var statMemoHid = 0
    @Volatile internal var statStkHid = 0
    // 오늘 띠 모양 · 색 (앱 달력 설정과 같음 · 위젯 JSON 의 `today`)
    // 마지막으로 그린 그림의 자리 정보 (효과가 씀): 오늘 칸 · 날짜 칸들이 시작하는 높이 · 바탕 모서리 반지름
    @Volatile internal var lastToday: RectF? = null
    @Volatile internal var lastTop = 0f
    @Volatile internal var lastRr = 0f
    @Volatile internal var todayLook = "b"
    @Volatile internal var glowNight = false   // v0.163 오늘 빛 머리: 어두운 위젯이면 하얀 빛
    @Volatile internal var todayColor = 0xFF3182F6.toInt()   // (앱 강조색과 같게 — v0.92 파스텔 강조색)
    @Volatile internal var vivid = false   // 배경 "또렷하게": 칸 색 · 글자를 진하게 (앱 설정 › 화면 › 배경)
    @Volatile internal var todayShift = false   // "근무 색": 오늘 표시 색을 그날 근무 색(한 단계 진하게)으로

    /** 근무 색을 한 단계 진하게 (칸 바탕은 연한 같은 색이라 띠가 묻히지 않게) — 앱 tdcShift 와 같은 계산 */
    internal fun deepen(c: Int, night: Boolean = false): Int {   // night: 어두운 위젯은 칸 색이 어두워서 반대로 밝게
        val r = ((c shr 16) and 255) / 255f; val g = ((c shr 8) and 255) / 255f; val b = (c and 255) / 255f
        val mx = Math.max(r, Math.max(g, b)); val mn = Math.min(r, Math.min(g, b)); val d = mx - mn
        var h = if (d == 0f) 0f else if (mx == r) ((g - b) / d) % 6f else if (mx == g) (b - r) / d + 2f else (r - g) / d + 4f
        h *= 60f; if (h < 0f) h += 360f
        val sat = Math.min(1f, (if (mx == 0f) 0f else d / mx) * (if (night) 1.1f else 1.35f) + (if (night) 0.05f else 0.08f))
        val v = if (night) Math.min(1f, mx * 1.3f + 0.18f) else mx * 0.74f
        val cc = v * sat; val x = cc * (1f - Math.abs((h / 60f) % 2f - 1f)); val m = v - cc
        val (r1, g1, b1) = when { h < 60f -> Triple(cc, x, 0f); h < 120f -> Triple(x, cc, 0f); h < 180f -> Triple(0f, cc, x); h < 240f -> Triple(0f, x, cc); h < 300f -> Triple(x, 0f, cc); else -> Triple(cc, 0f, x) }
        fun ch(f: Float) = Math.round((f + m) * 255f).coerceIn(0, 255)
        return (0xFF shl 24) or (ch(r1) shl 16) or (ch(g1) shl 8) or ch(b1)
    }

    /** 오늘 띠 모양 · 색 읽기 (한 달 위젯 · 작은 위젯 같이 씀) */
    internal fun readToday(data: JSONObject?) {
        val t = data?.optJSONObject("today")
        val lk = t?.optString("look", "b") ?: "b"
        todayLook = "b"   // v0.150 오늘 표시는 하나 (칸 전체 테두리 · 앱 달력과 같음) — 옛 모양 값은 무시
        val col = t?.optString("color", "") ?: ""
        todayShift = col == "shift"
        vivid = data?.optString("bg", "") == "vivid"
        todayColor = try { if (col.matches(Regex("#[0-9a-fA-F]{6}"))) android.graphics.Color.parseColor(col) else 0xFF3182F6.toInt() } catch (e: Exception) { 0xFF3182F6.toInt() }
    }

    /** "근무 색"일 때 오늘 색: 색 있는 근무 = 한 단계 진하게 · 쉬는 날 = 장미 · 색 없음 = 기본 파랑 */
    internal fun shiftToday(hasColor: Boolean, bg: Int, rest: Boolean, night: Boolean): Int =
        if (hasColor) (if (night) deepen(bg, night) else mixRgb(deepen(bg, night), 0xFF000000.toInt(), 0.72f)) else if (rest) 0xFF6B7482.toInt() else 0xFF3182F6.toInt()   // v0.135 쉬는 날 = 회색 (앱과 같게 · 빨강은 명절 느낌)

    internal fun draw(cv: Canvas, w: Float, h: Float, data: JSONObject?, grid: MGrid, ws: Int, offset: Int, ppl: List<JSONObject>, person: JSONObject?, pal: WidgetRenderer.Pal, profileWDp: Float = -1f, part: Int = 0, moving: Boolean = false) {   // part: 0 = 전부 · 1 = 바깥 틀(바탕 · 맨 윗줄 · 요일 줄)만 · 2 = 날짜 칸들만 (월 넘김 · 오늘 효과가 따로 그려 겹침)
        lastToday = null
        glowNight = pal === WidgetRenderer.DARK
        statMemoHid = 0
        statStkHid = 0
        readToday(data)
        two2 = data?.optInt("tx", 1) == 2
        val u = WidgetRenderer.dens
        val alpha = ((data?.optInt("alpha", 100) ?: 100).coerceIn(0, 100) * 255 / 100)
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
        bgPaint.color = (pal.bg and 0x00FFFFFF) or (alpha shl 24)
        val rr = Math.min(Math.min(w, h) * 0.12f, 22f * u)
        lastRr = rr
        lastTop = (HEAD_DP + WEEKDAY_DP) * u
        if (part != 2) cv.drawRoundRect(RectF(0f, 0f, w, h), rr, rr, bgPaint)

        val todayKey = WidgetRenderer.dateKey(Calendar.getInstance())
        if (WidgetRenderer.findDay(data, todayKey) == null) {   // 앱이 데이터를 한 번도 안 보냈거나 너무 오래됨
            val p = TextPaint(Paint.ANTI_ALIAS_FLAG)
            p.color = pal.sub
            p.textSize = Math.min(w, h) * 0.06f
            p.textAlign = Paint.Align.CENTER
            if (part != 2) cv.drawText("앱을 열어 주세요", w / 2, h / 2, p)
            return
        }

        val headH = HEAD_DP * u
        val title = grid.year.toString() + "년 " + (grid.month0 + 1) + "월"
        val chipName = if (ppl.isEmpty()) null else if (person == null) "나" else person.optString("n", "가족")
        val chipDot = if (person == null) pal.fg else WidgetRenderer.parseColor(person.optString("c", ""), pal.sub)
        if (part != 2) drawHeader(cv, w, u, pal, title, chipName, chipDot, covers(data, ws, offset - 1), covers(data, ws, offset + 1), offset != 0, moving)

        // 요일 줄 (앱 설정의 주 시작 요일을 따름)
        val side = SIDE_DP * u
        val cw = (w - 2f * side) / 7f
        if (part != 2) {
            val wp = TextPaint(Paint.ANTI_ALIAS_FLAG)
            wp.typeface = WFont.bold
            wp.textSize = 11f * u
            wp.textAlign = Paint.Align.CENTER
            for (i in 0 until 7) {
                val wd = (i + ws) % 7
                wp.color = if (wd == 0) pal.sun else if (wd == 6) pal.sat else pal.sub
                cv.drawText(DOW[wd], side + cw * i + cw / 2f, headH + 13f * u, wp)
            }
            val lp = Paint(Paint.ANTI_ALIAS_FLAG)   // v0.150 요일 줄 아래 얇은 선 (앱 달력과 같음)
            lp.color = pal.line
            lp.strokeWidth = Math.max(1f, 0.8f * u)
            val ly = headH + WEEKDAY_DP * u - 1f * u
            cv.drawLine(side, ly, w - side, ly, lp)
        }
        if (part == 1) return

        // 날짜 칸
        val top = headH + WEEKDAY_DP * u
        val rowH = (h - top - BOTTOM_DP * u) / grid.rows
        val cells = infos(data, grid, person, pal)
        if (todayShift) {   // 오늘 칸의 근무 색으로 (자정이 지나도 위젯이 다시 그릴 때 그날 근무로 바뀜)
            val tk = java.time.LocalDate.now().toString()
            val tf = cells.firstOrNull { it.key == tk }
            if (tf != null) todayColor = shiftToday(tf.circle, tf.bg, tf.rest, pal === WidgetRenderer.DARK)
        }
        val hasCircle = cells.any { it.circle }
        val rowMemos = IntArray(grid.rows) { r ->
            var m = 0
            for (c in 0 until 7) m = Math.max(m, cells[r * 7 + c].memos.size)
            m
        }
        val tn = Tune.from(data, if (profileWDp > 0f) profileWDp else w / u)
        val plan = WidgetLayout.solveMonth(rowMemos, cw, rowH, u, hasCircle, 3, tn.pill)
        val icons = data?.optJSONObject("ic")
        val fill = data?.optString("look", "fill") != "circle"   // 칸 채우기(기본) · 동그라미(예전 모양) — 앱 설정 › 홈 화면 위젯
        val alphaF = 1f   // v0.193 진하기는 위젯 바탕에만 · 칸 색 · 글자 · 메모는 늘 그대로
        var tdBox: RectF? = null
        for (i in cells.indices) {
            val f = cells[i]
            val r = i / 7
            val c = i % 7
            val isToday = f.inMonth && f.key == todayKey
            if (isToday) lastToday = RectF(side + cw * c, top + rowH * r, side + cw * (c + 1), top + rowH * (r + 1))
            if (isToday) tdBox = RectF(side + cw * c, top + rowH * r, side + cw * (c + 1), top + rowH * (r + 1))
            drawCell(cv, cells.subList(r * 7, r * 7 + 7), c, r < grid.rows - 1, side + cw * c, top + rowH * r, cw, rowH, r, plan, pal, icons, person != null, isToday, u, fill, alphaF, tn)
        }
        // 오늘 칸 그림자(앱 오늘 모양 a · d 와 같음: 0 5px 8px -4px) — 아래 칸 위에 그려야 보여서 맨 마지막에
        val tb = tdBox
        if (fill && tb != null && (todayLook == "a" || todayLook == "d")) drawTodayShadow(cv, tb, u, pal === WidgetRenderer.DARK)
    }

    /** 맨 윗줄: [이름 칩] ‹ 2026년 10월 › — 화살표는 칩이 있든 없든 제목 바로 옆에 굵고 진하게 (예전에 칩이 없을 때 위젯 맨 끝에 뒀더니 폰에서 안 보였음). 위치는 WidgetLayout.monthArrows */
    private fun drawHeader(cv: Canvas, w: Float, u: Float, pal: WidgetRenderer.Pal, title: String, chipName: String?, chipDot: Int, canPrev: Boolean, canNext: Boolean, notToday: Boolean, moving: Boolean) {
        val headH = HEAD_DP * u
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.typeface = WFont.bold
        tp.textSize = 17f * u
        tp.color = if (moving) todayColor or 0xFF000000.toInt() else pal.fg   // 달을 넘기는 순간에는 제목을 강조색으로 → 넘어갔다는 표시
        tp.textAlign = Paint.Align.CENTER
        var tw = tp.measureText(title)
        val maxTw = WidgetLayout.monthTitleMax(w, u, chipName != null)
        if (tw > maxTw) {   // 아주 좁은 위젯 + 이름 칩: 제목 글자를 줄여 화살표 자리를 남김
            tp.textSize = tp.textSize * maxTw / tw
            tw = tp.measureText(title)
        }
        val ar = WidgetLayout.monthArrows(w, u, chipName != null, tw)
        // 이번 달이 아니면 제목 아래에 "오늘" 알약 (제목 누르는 자리를 누르면 이번 달로 돌아감) — 제목은 조금 위로
        val titleCy = if (notToday) headH * 0.40f else headH / 2f
        cv.drawText(title, ar.titleCx, titleCy - (tp.ascent() + tp.descent()) / 2f, tp)   // 제목 가운데 = 제목 누르는 자리(xml 의 mz_title)의 가운데
        if (notToday) {
            val hp = TextPaint(Paint.ANTI_ALIAS_FLAG)
            hp.typeface = WFont.bold
            hp.textSize = 11f * u
            hp.textAlign = Paint.Align.CENTER
            val label = "오늘"
            val lw = hp.measureText(label)
            val ph = 17f * u
            val cy = headH * 0.78f
            val bg = Paint(Paint.ANTI_ALIAS_FLAG)
            bg.color = (todayColor and 0x00FFFFFF) or (if (pal === WidgetRenderer.DARK) 0x55000000 else 0x30000000)
            cv.drawRoundRect(RectF(ar.titleCx - lw / 2f - 10f * u, cy - ph / 2f, ar.titleCx + lw / 2f + 10f * u, cy + ph / 2f), ph / 2f, ph / 2f, bg)
            hp.color = if (pal === WidgetRenderer.DARK) 0xFFFFFFFF.toInt() else (mixRgb(todayColor or 0xFF000000.toInt(), 0xFF000000.toInt(), 0.72f))
            cv.drawText(label, ar.titleCx, cy - (hp.ascent() + hp.descent()) / 2f, hp)
        }
        // ‹ › : 부드러운 동그란 버튼 위에 크게 (눌러야 하는 자리가 보이게) · 넘길 수 없는 쪽은 흐리게
        val ap = TextPaint(Paint.ANTI_ALIAS_FLAG)
        ap.typeface = WFont.bold
        ap.textSize = 26f * u   // v0.150 앱 달력처럼 조금 크게
        ap.textAlign = Paint.Align.CENTER
        val ay = headH / 2f - (ap.ascent() + ap.descent()) / 2f
        val btn = Paint(Paint.ANTI_ALIAS_FLAG)
        for (side in 0..1) {
            val ok = if (side == 0) canPrev else canNext
            val x = if (side == 0) ar.prevX else ar.nextX
            btn.color = pal.pill
            btn.alpha = if (ok) 150 else 45
            cv.drawCircle(x, headH / 2f, 15f * u, btn)
            ap.color = pal.fg
            ap.alpha = if (ok) 230 else 60
            cv.drawText(if (side == 0) "‹" else "›", x, ay - 1.5f * u, ap)
        }
        if (chipName != null) drawChip(cv, chipName, chipDot, pal, headH, u)
        // 오른쪽 위 앱 열기: ‹ › 와 같은 연한 동그라미 + 달력 선 아이콘
        run {
            val ox = w - WidgetLayout.MONTH_OPEN_DP * u / 2f
            val oy = headH / 2f
            btn.color = pal.pill; btn.alpha = 150
            cv.drawCircle(ox, oy, 15f * u, btn)
            val lp = Paint(Paint.ANTI_ALIAS_FLAG)
            lp.style = Paint.Style.STROKE; lp.strokeWidth = 2.2f * u; lp.strokeCap = Paint.Cap.ROUND; lp.strokeJoin = Paint.Join.ROUND
            lp.color = pal.fg; lp.alpha = 210
            val s = 1.2f * u   // 16 단위 그림을 동그라미(30dp)를 거의 채우게 (v0.113: 작다는 의견)
            val x0 = ox - 8f * s
            val y0 = oy - 8f * s
            cv.drawRoundRect(RectF(x0 + 2.5f * s, y0 + 3.5f * s, x0 + 13.5f * s, y0 + 13.5f * s), 2f * s, 2f * s, lp)
            cv.drawLine(x0 + 2.5f * s, y0 + 7f * s, x0 + 13.5f * s, y0 + 7f * s, lp)
            cv.drawLine(x0 + 5.5f * s, y0 + 2f * s, x0 + 5.5f * s, y0 + 5f * s, lp)
            cv.drawLine(x0 + 10.5f * s, y0 + 2f * s, x0 + 10.5f * s, y0 + 5f * s, lp)
        }
    }

    /** 누구 달력인지 보여 주는 알약: ● 이름 ▾ (누르면 다음 사람). 이름이 길면 글자를 줄이고 그래도 길면 … */
    private fun drawChip(cv: Canvas, name: String, dot: Int, pal: WidgetRenderer.Pal, headH: Float, u: Float) {
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.typeface = WFont.bold
        tp.textSize = 11.5f * u
        val maxChip = 96f * u
        val fixed = (6f + 8f + 4f + 4f + 7f + 6f) * u   // 왼쪽 여백 · 점 · 사이 · 사이 · ▾ · 오른쪽 여백
        var label = name
        var nw = tp.measureText(label)
        if (fixed + nw > maxChip) {
            tp.textSize = tp.textSize * Math.max(0.75f, (maxChip - fixed) / nw)
            nw = tp.measureText(label)
            if (fixed + nw > maxChip) {
                label = TextUtils.ellipsize(label, tp, maxChip - fixed, TextUtils.TruncateAt.END).toString()
                nw = tp.measureText(label)
            }
        }
        val x = 8f * u
        val cy = headH / 2f
        val ch = 22f * u
        val bp = Paint(Paint.ANTI_ALIAS_FLAG)
        bp.color = pal.pill
        cv.drawRoundRect(RectF(x, cy - ch / 2f, x + fixed + nw, cy + ch / 2f), ch / 2f, ch / 2f, bp)
        val dp = Paint(Paint.ANTI_ALIAS_FLAG)
        dp.color = dot
        cv.drawCircle(x + 6f * u + 4f * u, cy, 4f * u, dp)
        tp.color = pal.fg
        tp.textAlign = Paint.Align.LEFT
        cv.drawText(label, x + 18f * u, cy - (tp.ascent() + tp.descent()) / 2f, tp)
        val tx = x + 18f * u + nw + 4f * u   // ▾ (글꼴에 없을 수 있어 작은 세모로 그림)
        val tri = Path()
        tri.moveTo(tx, cy - 2f * u)
        tri.lineTo(tx + 7f * u, cy - 2f * u)
        tri.lineTo(tx + 3.5f * u, cy + 2.5f * u)
        tri.close()
        val sp = Paint(Paint.ANTI_ALIAS_FLAG)
        sp.color = pal.sub
        cv.drawPath(tri, sp)
    }

    /** 글자가 maxW 를 넘으면 maxW 안에 들어올 때까지 줄임 */
    /** a 를 t 만큼, b 를 (1-t) 만큼 섞은 불투명 색 */
    /** 또렷하게: 근무 글자를 더 진하게(어두운 화면은 더 밝게) */
    internal fun vividInk(c: Int, night: Boolean): Int = if (!vivid) c else if (night) mixRgb(c, 0xFFFFFFFF.toInt(), 0.55f) else mixRgb(c, 0xFF000000.toInt(), 0.45f)
    /** "휴" 글자 색: 또렷하게면 진한 빨강 */
    internal fun restInk(fill: Boolean, night: Boolean): Int = if (vivid) (if (night) 0xFFFF7088.toInt() else 0xFFC8102E.toInt()) else if (night) (if (fill) 0xFFF28B9B.toInt() else REST_COL) else 0xFFC23A5A.toInt()
    /** 또렷하게: 이번 달 칸 테두리 */
    internal fun vividBorder(cv: Canvas, x0: Float, y0: Float, cw: Float, ch: Float, u: Float, night: Boolean, col: Int = 0) {
        if (!vivid) return
        val gap = 1.2f * u
        val bp = Paint(Paint.ANTI_ALIAS_FLAG)
        bp.style = Paint.Style.STROKE
        bp.strokeWidth = Math.max(1f, 0.8f * u)
        bp.color = if (night) 0x2EFFFFFF else if (col != 0) (deepen(col) and 0x00FFFFFF) or 0x80000000.toInt() else 0x1F000000
        cv.drawRoundRect(RectF(x0 + gap, y0 + gap, x0 + cw - gap, y0 + ch - gap), 7f * u, 7f * u, bp)
    }

    internal fun mixRgb(a: Int, b: Int, t: Float): Int {
        val r = (((a shr 16) and 255) * t + ((b shr 16) and 255) * (1f - t)).toInt()
        val g = (((a shr 8) and 255) * t + ((b shr 8) and 255) * (1f - t)).toInt()
        val bl = ((a and 255) * t + (b and 255) * (1f - t)).toInt()
        return (0xFF shl 24) or (r shl 16) or (g shl 8) or bl
    }

    /** 근무 색(칸 바탕색)에서 글자색: 같은 색 계열을 진하게 (밝은 위젯) · 밝게 (어두운 위젯) */
    internal fun inkOf(c: Int, night: Boolean): Int {
        val r = ((c shr 16) and 255) / 255f
        val g = ((c shr 8) and 255) / 255f
        val b = (c and 255) / 255f
        val mx = Math.max(r, Math.max(g, b))
        val mn = Math.min(r, Math.min(g, b))
        val d = mx - mn
        var h = 0f
        if (d > 0f) {
            h = when (mx) {
                r -> ((g - b) / d) % 6f
                g -> (b - r) / d + 2f
                else -> (r - g) / d + 4f
            }
            h *= 60f
            if (h < 0f) h += 360f
        }
        val s0 = if (mx == 0f) 0f else d / mx
        val s = if (night) Math.min(1f, s0 * 0.9f + 0.05f) else Math.min(1f, s0 * 1.5f + 0.12f)
        val v = if (night) 0.93f else 0.38f
        val c1 = v * s
        val x = c1 * (1f - Math.abs((h / 60f) % 2f - 1f))
        val m = v - c1
        val (rr, gg, bb) = when {
            h < 60f -> Triple(c1, x, 0f)
            h < 120f -> Triple(x, c1, 0f)
            h < 180f -> Triple(0f, c1, x)
            h < 240f -> Triple(0f, x, c1)
            h < 300f -> Triple(x, 0f, c1)
            else -> Triple(c1, 0f, x)
        }
        return (0xFF shl 24) or (((rr + m) * 255).toInt() shl 16) or (((gg + m) * 255).toInt() shl 8) or ((bb + m) * 255).toInt()
    }

    private fun fitText(p: TextPaint, text: String, maxW: Float) {
        var n = 0
        while (p.measureText(text) > maxW && n < 12) {
            p.textSize = p.textSize * 0.92f
            n++
        }
    }

    /** 오늘 칸이 살짝 떠 보이는 그림자 (CSS box-shadow 0 5px 8px -4px 를 몇 겹의 옅은 둥근 사각형으로 흉내) · 칸 아래쪽 바깥에만 */
    internal fun drawTodayShadow(cv: Canvas, cell: RectF, u: Float, night: Boolean) {
        val gap = 1.2f * u
        val box = RectF(cell.left + gap, cell.top + gap, cell.right - gap, cell.bottom - gap)
        val total = if (night) 0.22f else 0.28f   // 어두운 화면에선 조금 옅게
        val n = 8
        val p = Paint(Paint.ANTI_ALIAS_FLAG)
        cv.save()
        cv.clipRect(box.left - 10f * u, box.bottom, box.right + 10f * u, box.bottom + 12f * u)
        for (i in 0 until n) {
            val e = 8f * u * (i + 0.5f) / n - 4f * u   // 퍼짐 -4 에서 흐림 8 까지
            val sr = RectF(box.left - e, box.top - e + 5f * u, box.right + e, box.bottom + e + 5f * u)
            p.color = (((total / n) * 255).toInt().coerceAtLeast(1) shl 24)
            cv.drawRoundRect(sr, 7f * u + Math.max(0f, e), 7f * u + Math.max(0f, e), p)
        }
        cv.restore()
    }

    /** 오늘: 칸 전체 테두리 3dp (앱 달력 오늘 칸과 같음 · 숫자 · 스티커는 그대로) */
    private const val TD_GAP = 0.7f   // 오늘 띠 가운데 줄 자리: 1.2(칸 바탕) - 2(바깥) + 1.5(띠 반)
    private const val TD_R = 8.5f      // 칸 모서리(7) + 바깥으로 나간 만큼
    internal fun drawTodayBand(cv: Canvas, x0: Float, y0: Float, cw: Float, rowH: Float, u: Float, rad: Float = TD_R * u) {
        val sw = 3f * u
        val gap = TD_GAP * u   // v0.171 칸 경계에 걸치기: 칸 바탕 끝(1.2dp)에서 2dp 바깥 · 1dp 안쪽 (메모 · 스티커 자리가 넓어짐)
        val box = RectF(x0 + gap, y0 + gap, x0 + cw - gap, y0 + rowH - gap)
        val bp = Paint(Paint.ANTI_ALIAS_FLAG)
        bp.style = Paint.Style.STROKE
        bp.strokeWidth = sw
        bp.color = todayColor or 0xFF000000.toInt()
        cv.drawRoundRect(box, rad, rad, bp)
    }

    /** 근무 요청 링 색 (답할 요청 주황 · 보류 청록 · 승인 초록 · 거절 빨강 — 앱 달력과 같은 색) */
    internal fun rqColor(rq: String): Int = when (rq) {
        "ask" -> 0xFFF08A00.toInt()
        "hold" -> 0xFF0E9BB0.toInt()
        "ok" -> 0xFF1FA971.toInt()
        else -> 0xFFD12F4A.toInt()
    }

    /**
     * v0.250 7일 위젯의 7칸: 한 달 위젯과 같은 칸 그리기(공휴일 이름 · 분홍 띠 · 스티커 · 요청 링 · 하트 규칙이 저절로 같음).
     * 메모는 근무 글자 바로 아래부터 자리만큼 · 긴 메모는 두 줄 · 지난 날은 흐리게.
     */
    internal fun drawWeekCells(cv: Canvas, data: JSONObject?, person: JSONObject?, start: Calendar, x0: Float, y0: Float, w: Float, h: Float, pal: WidgetRenderer.Pal, u: Float) {
        readToday(data)
        two2 = data?.optInt("tx", 1) == 2
        val cells = infos(data, MGrid(start.get(Calendar.YEAR), start.get(Calendar.MONTH), 1, start, true), person, pal)
        val tk = WidgetRenderer.dateKey(Calendar.getInstance())
        if (todayShift) cells.firstOrNull { it.key == tk }?.let { todayColor = shiftToday(it.circle, it.bg, it.rest, pal === WidgetRenderer.DARK) }
        val cw = w / 7f
        val fill = data?.optString("look", "fill") != "circle"
        val plan = WidgetLayout.solveWeek(cw, h, u, cells.any { it.circle || it.rest }, fill)
        val icons = data?.optJSONObject("ic")
        if (!fill) {   // 동그라미 모양: 날짜 사이 연한 세로선
            val lp = Paint(Paint.ANTI_ALIAS_FLAG)
            lp.color = pal.divider
            lp.strokeWidth = 1f * u
            for (i in 1 until 7) cv.drawLine(x0 + cw * i, y0 + 4f * u, x0 + cw * i, y0 + h - 4f * u, lp)
        }
        for (i in cells.indices) {
            val f = cells[i]
            val lay = if (f.day != null && f.key < tk) cv.saveLayerAlpha(RectF(x0 + cw * i, y0, x0 + cw * (i + 1), y0 + h), 115) else -1
            drawCell(cv, cells, i, false, x0 + cw * i, y0, cw, h, 0, plan, pal, icons, person != null, f.key == tk, u, fill, 1f, Tune.NONE)
            if (lay >= 0) cv.restoreToCount(lay)
        }
    }
    private var two2 = false   // 지금 그리는 위젯이 근무를 두 글자로 보는지

    private fun drawCell(cv: Canvas, row: List<Info>, ci: Int, next: Boolean, x0: Float, y0: Float, cw: Float, rowH: Float, r: Int, plan: WidgetLayout.MonthPlan, pal: WidgetRenderer.Pal, icons: JSONObject?, family: Boolean, isToday: Boolean, u: Float, fill: Boolean, alphaF: Float, tn: Tune) {
        val f = row[ci]
        val night = pal === WidgetRenderer.DARK
        if (isToday && !fill) drawTodayBand(cv, x0, y0, cw, rowH, u)   // v0.150 동그라미 모양도 같은 테두리
        if (r > 0 && !fill) {   // 줄 사이 연한 가로선
            val lp = Paint(Paint.ANTI_ALIAS_FLAG)
            lp.color = pal.line
            lp.strokeWidth = Math.max(1f, 0.7f * u)
            cv.drawLine(x0 + 3f * u, y0, x0 + cw - 3f * u, y0, lp)
        }
        if (fill && !f.inMonth) {   // 앞뒤 달: 아주 연한 회색 바탕(휴무 칸도 · 앱 달력과 같음) — 흐리게 하기 전에 그려서 또렷하게
            val gap = 1.2f * u
            val gp = Paint(Paint.ANTI_ALIAS_FLAG)
            val gc = if (night) 0xFF2A2F36.toInt() else 0xFFF4F5F6.toInt()
            gp.color = (gc and 0x00FFFFFF) or ((alphaF * 255).toInt() shl 24)
            cv.drawRoundRect(RectF(x0 + gap, y0 + gap, x0 + cw - gap, y0 + rowH - gap), 7f * u, 7f * u, gp)
        }
        val layer = if (f.inMonth) -1 else cv.saveLayerAlpha(RectF(x0, y0, x0 + cw, y0 + rowH), 64)   // 이번 달이 아닌 날은 더 흐리게 (25%)
        val d = f.day
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG)
        val pad = plan.padX
        // 날짜 숫자 · 공휴일 글자 · 스티커 (자리는 숫자 · 글자 폭을 재서 WidgetLayout.monthTop 이 정함)
        val hol = d?.optString("hol", "") ?: ""
        val dateColor = if (hol.isNotEmpty() || f.dow == 0) pal.sun else if (f.dow == 6) pal.sat else pal.fg
        val num = f.num.toString()
        paint.typeface = WFont.bold
        paint.textAlign = Paint.Align.LEFT
        paint.textSize = plan.dateSize
        val numW = paint.measureText(num)
        var h2 = ""
        var h1 = ""
        var h3 = ""
        var holW2 = 0f
        var holW1 = 0f
        var holW3 = 0f
        if (hol.isNotEmpty() && d != null) {
            h2 = d.optString("h2", "")
            if (h2.isEmpty()) h2 = hol.take(2)
            h1 = d.optString("h1", "")
            if (h1.isEmpty()) h1 = hol.take(1)
            val hp = TextPaint(Paint.ANTI_ALIAS_FLAG)
            hp.textSize = plan.holSize
            holW2 = hp.measureText(h2)
            holW1 = hp.measureText(h1)
            // 전체 이름: 앱과 같은 짧은 이름 규칙(대체공휴일 · 선거 · 연휴 같은 긴 이름은 두 글자 그대로)
            val full = hol.split('·')[0]
            if (full.length in 3..5 && !full.startsWith("대체") && !full.contains("선거") && !full.contains("(") && full != "임시공휴일") { h3 = if (full == "부처님오신날") "부처님" else full; holW3 = hp.measureText(h3) }
        }
        // 숫자 아래에 이름이 쓸 수 있는 폭: 근무 표시와 위아래로 안 겹치면 칸 끝까지 · 겹치면 근무 표시 왼쪽까지만
        val nameBottom = plan.dateBase + plan.holSize * 1.4f
        val inkR = if (fill) plan.circleD * 0.32f * tn.ink else Math.min(plan.circleD / 2f * tn.ink, plan.circleD / 2f * 1.25f)   // 칸 채우기는 동그라미 없이 글자만 (글자 폭 ≈ 동그라미의 0.6)
        val inkTop = plan.circleCy[r] + tn.inkY * rowH * 0.1f - inkR
        val belowW = if (f.memos.isNotEmpty() && plan.dateBase + plan.holSize * 1.35f > plan.memoArea(r)) 0f   // 메모와 겹치는 낮은 칸 → 숫자 옆 한 글자
            else if (plan.circleD <= 0f || f.shift.isEmpty() || nameBottom <= inkTop - 0.5f * u) cw - 2f * pad else cw / 2f - inkR - pad - 1f * u
        val top = WidgetLayout.monthTop(plan, cw, u, numW, f.stk.size, holW2, holW1, holW3, belowW)
        val holBelow = hol.isNotEmpty() && !top.holBeside
        if (fill) {   // 칸 채우기: 일하는 날은 근무 색을 연하게 칸 전체에 · 쉬는 날은 비움 (명절은 칸 전체가 아니라 윗줄 띠 — 아래)
            val tint = if (f.shift.isNotEmpty() && f.circle) mixRgb(f.bg, pal.bg, if (vivid) (if (night) 0.62f else 0.58f) else if (night) 0.30f else 0.40f) else 0   // v0.161 기본 0.24 → 0.40 (앱 달력과 같이 진하게)
            if (tint != 0) {
                val gap = 1.2f * u
                val box = RectF(x0 + gap, y0 + gap, x0 + cw - gap, y0 + rowH - gap)
                val tp = Paint(Paint.ANTI_ALIAS_FLAG)
                tp.color = (tint and 0x00FFFFFF) or ((alphaF * 255).toInt() shl 24)
                cv.drawRoundRect(box, 7f * u, 7f * u, tp)
            }
        }

        if (fill && hol.isNotEmpty()) {   // 명절: 앱 달력처럼 날짜 줄에 연분홍 띠 (이름이 아래면 이름까지 · 낮은 칸이라 근무 글자 옆에 붙은 이름이면 날짜 줄만)
            val gap = 1.2f * u
            val bh = Math.min(rowH - 2f * gap, if (holBelow && belowW > cw * 0.6f) plan.dateBase + plan.holSize * 1.5f else plan.dateBase + plan.dateSize * 0.34f)
            val rr = 7f * u
            val path = Path()
            path.addRoundRect(RectF(x0 + gap, y0 + gap, x0 + cw - gap, y0 + bh), floatArrayOf(rr, rr, rr, rr, 0f, 0f, 0f, 0f), Path.Direction.CW)
            val hp = Paint(Paint.ANTI_ALIAS_FLAG)
            hp.color = ((if (night) 0xFF3A2429.toInt() else 0xFFFCEBEE.toInt()) and 0x00FFFFFF) or ((alphaF * 255).toInt() shl 24)
            cv.drawPath(path, hp)
        }

        if (fill && f.inMonth && (night || (f.shift.isNotEmpty() && f.circle))) vividBorder(cv, x0, y0, cw, rowH, u, night, if (night) 0 else f.bg)
        if (fill && isToday) drawTodayBand(cv, x0, y0, cw, rowH, u)   // 오늘: 오른쪽 가장자리 띠(앱 달력과 같음 · 가장 아래층)

        // 근무: 일하는 날은 동그라미 · 쉬는 날은 글자만 (줄 안에서 높이가 같음 · 모든 동그라미가 같은 크기)
        if (f.shift.isNotEmpty() && plan.circleD > 0f && (f.circle || f.rest)) {
            val cx = x0 + cw / 2f
            var cy = y0 + plan.circleCy[r] + tn.inkY * rowH * 0.1f
            var rad = plan.circleD / 2f
            if (plan.memoStart >= 0f && f.rq.isNotEmpty()) {   // 7일 위젯의 요청 링: 둘째 줄 스티커 · 메모와 안 겹치게 링(과 글자)을 줄임
                val a = Math.max(cy - rad, y0 + (if (top.row2 > 0) plan.stk2Top + plan.stkSize * 0.94f else plan.dateBase + 1f * u) + 1.2f * u)
                val b = Math.min(cy + rad, y0 + plan.memoStart - 1.5f * u)
                if (b - a < rad * 2f) { rad = Math.max(rad * 0.6f, (b - a) / 2f); cy = (a + b) / 2f }
            }
            paint.typeface = WFont.bold
            paint.textAlign = Paint.Align.CENTER
            val picD = Math.min(Math.min(Math.min(rad * 2.2f * tn.ink, rad * 2.5f), cw - 16f * u), if (plan.memoStart >= 0f) 2.1f * (y0 + plan.memoStart - cy) else rowH)   // 7일 위젯: 메모에 안 닿게
            val pic = ShiftPic.draw(cv, f.pic, cx, cy, picD, f.rest, night)   // v0.248 근무 그림
            val two = two2 && f.shift.length == 2   // v0.250 두 글자로 보기: 칸 폭까지 씀 (바꾼 날 빨간 점 · 요청 링 자리는 남김)
            val twoW = cw - 2f * pad - (if (f.rq.isNotEmpty()) 8f * u else if (f.ov) 11f * u else 0f)
            var circR = if (pic) picD * 0.45f else 0f   // v0.184 동그라미 모양: 근무 동그라미 반지름 (빨간 점을 그 바로 왼쪽에)
            if (pic) {
            } else if (f.circle) {
                if (fill) {   // 칸 채우기: 동그라미 없이 근무 색을 진하게 한 글자
                    paint.color = if (vivid || night) vividInk(inkOf(f.bg, night), night) else mixRgb(inkOf(f.bg, night), 0xFF000000.toInt(), 0.8f)
                    paint.typeface = WFont.bold
                    paint.textSize = rad * 1.12f * tn.ink * (if (two) 0.9f else 1f)
                    fitText(paint, f.shift, if (two) twoW else rad * 1.8f * tn.ink)
                } else {
                    val cp = Paint(Paint.ANTI_ALIAS_FLAG)
                    cp.color = if (vivid) deepen(f.bg) else f.bg   // 또렷하게: 진한 동그라미 + 흰 글자
                    val rr2 = Math.min(Math.min(rad * 1.12f * tn.ink, rad * 1.25f), cw / 2f - 10f * u)
                    circR = rr2   // v0.161 조금 크게 (빨간 점 자리 남김) · 주야 크기 배율: 동그라미도 같이 (칸에서 넘치지 않게 최대 1.25배)
                    cv.drawCircle(cx, cy, rr2, cp)
                    paint.color = if (vivid) 0xFFFFFFFF.toInt() else f.fg
                    paint.textSize = rr2 * 1.04f
                    fitText(paint, f.shift, rr2 * 2f * (if (two && f.rq.isEmpty()) 0.88f else if (two) 0.78f else 0.82f))
                }
            } else {
                paint.color = restInk(fill, night)
                paint.typeface = WFont.bold
                paint.textSize = (if (fill) rad * 1.12f else rad * 1.24f) * tn.ink * (if (two) 0.9f else 1f)   // v0.97 칸 채우기: "휴"도 근무 글자와 같은 크기
                fitText(paint, f.shift, if (two) twoW else plan.circleD * (if (fill) 0.9f else 1.1f) * tn.ink)
            }
            if (!pic) cv.drawText(f.shift, cx, cy + paint.textSize * 0.36f, paint)
            var ringW = 0f
            if (f.rq.isNotEmpty()) {   // 근무 요청 링 (답할 요청 주황 · 보류 청록 · 승인 초록 · 거절 빨강 — 앱 달력과 같은 색)
                val rp = Paint(Paint.ANTI_ALIAS_FLAG)
                rp.style = Paint.Style.STROKE
                rp.strokeWidth = Math.max(2f, 2.4f * u)
                rp.color = rqColor(f.rq)
                val rg = Math.min(rad * tn.ink, rad * 1.25f) * (if (fill) 0.98f else 1.06f)
                if (two && !pic && circR <= 0f) {   // 두 글자: 글자를 감싸는 알약 링
                    ringW = Math.max(rg, paint.measureText(f.shift) / 2f + 3.4f * u)
                    val rh = Math.min(rg, paint.textSize * 0.85f)
                    cv.drawRoundRect(RectF(cx - ringW, cy - rh, cx + ringW, cy + rh), rh, rh, rp)
                } else { ringW = rg; cv.drawCircle(cx, cy, rg, rp) }
            }
            if (f.ov) {   // 근무를 바꾼 날: 왼쪽에 붉은 점
                val op = Paint(Paint.ANTI_ALIAS_FLAG)
                op.color = 0xFFE5322D.toInt()
                val half = if (circR > 0f) circR else paint.measureText(f.shift) / 2f   // v0.184 앱처럼 근무 글자(동그라미면 동그라미) 바로 왼쪽 · 요청 링이 있으면 링 바깥
                val ring = if (ringW > 0f) ringW + 1.2f * u else 0f
                val dx = Math.max(x0 + pad + 2.2f * u, cx - Math.max(half, ring) - 4.2f * u)
                cv.drawCircle(dx, cy, 2.2f * u, op)
            }
        }

        // 날짜 숫자 · 스티커 · 공휴일 이름 (자리는 맨 위에서 재 둠)
        statStkHid += Math.max(0, f.stk.size - top.row1 - top.row2)
        for (k in 0 until top.row1) {   // 스티커 첫 줄: 숫자 옆 (오른쪽 끝 · 살짝 겹침 — 앱 달력과 같음)
            val sx = x0 + cw - pad * 0.7f - (top.row1 - k) * plan.stkSize - (top.row1 - k - 1) * plan.stkGap
            WidgetRenderer.drawSticker(cv, f.stk[k], sx, y0 + plan.stkTop, plan.stkSize, TextPaint(Paint.ANTI_ALIAS_FLAG), icons)
        }
        val g2 = WidgetLayout.row2Gap(plan, holBelow)
        for (j in 0 until top.row2) {   // 3 · 4번째: 바로 아래 줄 오른쪽 끝 (근무 동그라미 오른쪽 위에 살짝 걸쳐도 스티커가 위에 보임)
            val sx = x0 + cw - pad * 0.7f - (top.row2 - j) * plan.stkSize - (top.row2 - j - 1) * g2
            WidgetRenderer.drawSticker(cv, f.stk[top.row1 + j], sx, y0 + plan.stk2Top, plan.stkSize, TextPaint(Paint.ANTI_ALIAS_FLAG), icons)
        }
        paint.typeface = WFont.bold
        paint.textAlign = Paint.Align.LEFT
        paint.color = dateColor
        paint.textSize = plan.dateSize
        cv.drawText(num, x0 + pad, y0 + plan.dateBase, paint)
        if (hol.isNotEmpty()) {   // 공휴일: 스티커가 없으면 숫자 옆 · 있으면 숫자 아래 · 칸 채우기는 띠 위에 장미빛 굵은 글자
            paint.typeface = if (fill) WFont.bold else WFont.reg
            if (fill) paint.color = if (night) 0xFFE49AAA.toInt() else 0xFFC8627A.toInt()
            paint.textSize = plan.holSize
            val lab = if (top.holChars == 3) h3 else if (top.holChars == 2) h2 else h1
            if (top.holBeside) cv.drawText(lab, x0 + pad + numW + 2.5f * u, y0 + plan.dateBase, paint)
            else cv.drawText(lab, x0 + pad, y0 + plan.dateBase + plan.holSize * 1.15f, paint)
        }

        // 메모: 줄 수만큼 (맨 아래부터 쌓음) · 더 있으면 마지막 줄 끝에 "+n" 칩 · 가족 달력의 메모는 연보라 칸
        val lo = if (!family) WidgetRenderer.lineOrder(f.day, f.memos.size, plan.lines[r]) else null   // v0.236 기간 띠 줄 · 빈자리 (겹치면 두 줄)
        val total = lo?.idx?.size ?: f.memos.size
        val shown = Math.min(total, plan.lines[r])
        val more = total - shown
        val flow = plan.memoStart >= 0f   // 7일 위젯: 위에서부터 · 긴 메모는 두 줄
        val memoTs = Math.min(Math.min(plan.pillH * 0.77f, cw * 0.215f) * tn.memo, plan.pillH * 0.95f)
        val spans = if (!flow) null else {
            paint.typeface = WFont.med
            paint.textSize = memoTs
            WidgetLayout.share(IntArray(total) { k ->
                val mi = if (lo != null) lo.idx[k] else k
                val t = if (mi in f.memos.indices) f.memos[mi] else ""
                val kd = lo?.kind?.getOrNull(mi)
                if (mi < 0 || lo?.pv?.getOrNull(mi) != null || kd == 'w' || t.indexOf('\u0001') >= 0) 1
                else if (paint.measureText(t) > cw - pad * 2.6f - (if (family || (if (kd != null) kd == 'f' else mi < f.nf)) plan.pillH * 0.75f else 0f)) 2 else 1
            }, plan.lines[r])
        }
        statMemoHid += Math.max(0, more)
        val mGap = plan.pillGap + tn.memoG * plan.pillH * 0.25f
        // 기간 띠가 있는 칸은 메모를 줄의 맨 위 자리부터 (아래부터 쌓으면 칸마다 메모 수가 달라 띠 높이가 어긋나 이어지지 않음)
        val posN = if (lo != null) Math.max(shown, plan.lines[r]) else shown
        val memoTop0 = y0 + plan.memoTop(posN) + (plan.pillGap - mGap) * Math.max(0, posN - 1)   // 줄 간격을 바꿔도 아래 끝은 그대로
        val memoLow = Math.max(memoTop0, y0 + rowH - (posN * plan.pillH + Math.max(0, posN - 1) * mGap))   // 아래로 내려도 칸 아래 끝까지만 (다음 줄 날짜를 안 덮게)
        val memoTop = if (flow) y0 + plan.memoStart else Math.min(memoTop0 + tn.memoY * rowH * 0.06f, memoLow)   // 위치(위 − · 아래 +)
        val wlOff = if (!family && f.day != null && f.day.optInt("wl", 0) == 1 && f.memos.isNotEmpty()) 1 else 0   // 업무 일지 줄(맨 위 · 표시만)
        val dn = if (family) emptySet() else WidgetRenderer.doneLines(f.day)   // 완료한 할 일 줄
        for (k in 0 until shown) {
            val mi = if (lo != null) lo.idx[k] else k   // 업무 일지는 칸이 작아도 늘 맨 위 (사용자)
            val slot = if (spans == null) k else { var q = 0; for (j in 0 until k) q += spans[j]; q }
            if (mi < 0) continue   // 빈자리 (다른 줄의 띠 자리)
            val py = memoTop + slot * (plan.pillH + mGap)
            val ph = if (spans != null && spans[k] == 2) plan.pillH * 2f + mGap else plan.pillH   // 두 줄 메모
            val pvD = lo?.pv?.getOrNull(mi)
            if (pvD != null) {   // 기간 띠 (앱 달력과 같은 모양)
                val ts = memoTs
                WidgetRenderer.drawPeriod(cv, pvD, WidgetRenderer.bandName(7, { row[it].day }, { row[it].memos }, ci, mi, plan.lines[r], x0, cw, pad, plan.pillH, ts, u, next), x0, x0 + cw, pad, py, plan.pillH, night, pal.bg, ts, u)
                if (more > 0 && k == shown - 1) WidgetRenderer.drawMoreChip(cv, more, x0 + cw - pad - plan.pillH * 0.12f, py, plan.pillH, pal, ts)
                continue
            }
            val kd = lo?.kind?.getOrNull(mi)
            val pp = Paint(Paint.ANTI_ALIAS_FLAG)
            val isWl = if (kd != null) kd == 'w' else mi < wlOff
            val isFam = family || (if (kd != null) kd == 'f' else mi >= wlOff && mi - wlOff < f.nf)
            pp.color = if (isWl) (if (night) 0xFF2C2A48.toInt() else 0xFFEFECFB.toInt()) else if (isFam) (if (night) 0xFF3A3360.toInt() else 0xFFEDE8FF.toInt()) else pal.pill
            cv.drawRoundRect(RectF(x0 + pad, py, x0 + cw - pad, py + ph), Math.min(4f * u, plan.pillH * 0.3f), Math.min(4f * u, plan.pillH * 0.3f), pp)   // v0.150 모서리 4dp (앱 .pl)
            var barW = 0f
            if (isFam && !isWl) barW = WidgetRenderer.drawHeart(cv, x0 + pad * 1.4f, py + plan.pillH / 2f, plan.pillH * 0.62f, night)   // v0.246 가족 메모는 맨 앞 보라 하트 (앱 달력과 같음)
            else if (fill && (!flow || isWl)) {   // 왼쪽 가는 선: 내 메모는 회색 (7일 위젯은 글자 자리가 좁아 안 그림)
                barW = Math.max(1.6f, 2.2f * u)
                val bp = Paint(Paint.ANTI_ALIAS_FLAG)
                bp.color = if (isWl) (if (night) 0xFFA99FE0.toInt() else 0xFF8B7FD6.toInt()) else (if (night) 0xFF8A8F98.toInt() else 0xFFB0B5BC.toInt())
                cv.drawRoundRect(RectF(x0 + pad, py + plan.pillH * 0.12f, x0 + pad + barW, py + ph - plan.pillH * 0.12f), barW / 2f, barW / 2f, bp)
            }
            paint.typeface = WFont.med   // 메모 글자는 한 단계 굵게(앱 글씨와 비슷하게)
            paint.textAlign = Paint.Align.LEFT
            paint.color = pal.fg
            paint.textSize = memoTs   // 메모 글자 (모양 조정 배율 · 칸 높이를 넘지 않게)
            val chipW = if (more > 0 && k == shown - 1) WidgetLayout.moreBadge(plan.pillH)[0] else 0f
            paint.isStrikeThruText = mi in dn   // 완료한 할 일: 줄 긋고 흐리게 (앱 달력과 같음)
            val ink = if (mi in dn) WidgetRenderer.doneInk(pal.fg) else pal.fg
            val room = cw - pad * 2.6f - barW
            if (ph > plan.pillH) {   // 두 줄: 낱말이 안 잘리게 띄어쓰기에서 · 안 되면 글자에서 나눔
                val cut = WidgetRenderer.cutAt(f.memos[mi], paint, room)
                WidgetRenderer.drawRich(cv, f.memos[mi].substring(0, cut).trimEnd(), x0 + pad * 1.4f + barW, py + plan.pillH * 0.8f, room + 1f, paint, ink, pal.link)
                WidgetRenderer.drawRich(cv, f.memos[mi].substring(cut).trimStart(), x0 + pad * 1.4f, py + ph - plan.pillH * 0.32f, cw - pad * 2.6f - (if (chipW > 0f) chipW else 0f), paint, ink, pal.link)
            } else WidgetRenderer.drawRich(cv, f.memos[mi], x0 + pad * 1.4f + barW, py + plan.pillH * 0.74f, room - (if (chipW > 0f) chipW + plan.pillH * 0.15f else 0f), paint, ink, pal.link)
            paint.isStrikeThruText = false
            if (chipW > 0f) WidgetRenderer.drawMoreChip(cv, more, x0 + cw - pad - plan.pillH * 0.12f, py + ph - plan.pillH, plan.pillH, pal, paint.textSize)
        }
        if (layer >= 0) cv.restoreToCount(layer)
    }
}
