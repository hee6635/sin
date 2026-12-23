package com.eonjeswieo.app

import android.content.Context
import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.LightingColorFilter
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface

/** v0.150 위젯 글꼴 = 앱과 같은 Pretendard (assets/fonts/w_r · w_m · w_b.ttf — 한글 · 영문만 남긴 고정 굵기 400 · 500 · 700). 못 읽으면 폰 기본 글꼴 */
internal object WFont {
    @Volatile private var done = false
    @Volatile var reg: Typeface = Typeface.DEFAULT
    @Volatile var med: Typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
    @Volatile var bold: Typeface = Typeface.DEFAULT_BOLD

    fun init(ctx: Context) {
        ShiftPic.init(ctx)
        if (done) return
        done = true
        try {
            val a = ctx.applicationContext.assets
            reg = Typeface.createFromAsset(a, "fonts/w_r.ttf")
            med = Typeface.createFromAsset(a, "fonts/w_m.ttf")
            bold = Typeface.createFromAsset(a, "fonts/w_b.ttf")
        } catch (e: Exception) {
            reg = Typeface.DEFAULT; med = Typeface.create("sans-serif-medium", Typeface.NORMAL); bold = Typeface.DEFAULT_BOLD
        }
    }
}

/** v0.248 근무 그림 (앱 설정 "근무 표시 = 그림"): assets/shift/이름.png — 앱과 같은 파일. 데이터의 pc(내 근무) · pm(가족: 근무 글자 → 그림)에 이름이 있을 때만 씀 */
internal object ShiftPic {
    @Volatile private var am: AssetManager? = null
    private val mem = HashMap<String, Bitmap?>()

    fun init(ctx: Context) {
        if (am == null) am = try { ctx.applicationContext.assets } catch (e: Exception) { null }
    }

    @Synchronized
    fun bmp(id: String): Bitmap? {
        if (id.isEmpty() || !id.all { it in 'a'..'z' || it in '0'..'9' }) return null
        if (mem.containsKey(id)) return mem[id]
        val a = am ?: return null
        mem[id] = try { a.open("shift/$id.png").use { BitmapFactory.decodeStream(it) } } catch (e: Exception) { null }
        return mem[id]
    }

    /** 가운데(cx, cy)에 지름 d 로 그림. 그림이 없으면 false → 부르는 쪽에서 글자로 */
    fun draw(cv: Canvas, id: String, cx: Float, cy: Float, d: Float, rest: Boolean, night: Boolean): Boolean {
        val b = bmp(id) ?: return false
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        if (rest) p.alpha = 205   // 쉬는 날 그림은 조금 조용하게 (앱 달력과 같음)
        if (night) p.colorFilter = LightingColorFilter(0xFFFFFF, 0x1C1C1C)   // 어두운 화면: 조금 밝게
        cv.drawBitmap(b, null, RectF(cx - d / 2f, cy - d / 2f, cx + d / 2f, cy + d / 2f), p)
        return true
    }
}
