package com.eonjeswieo.app

/**
 * 위젯 칸의 배치 계산. 안드로이드 클래스 없이 숫자만 다루어서(그리기와 따로) 컴퓨터에서도 시험할 수 있다.
 *
 * 한 줄(7일 위젯의 7칸 / 2칸 위젯의 2칸 / 1칸 위젯의 1칸)이 같은 높이를 쓰므로,
 * 위쪽(날짜 · 스티커) 끝과 메모 줄 수 · 근무 동그라미 높이는 줄 전체가 함께 정한다 (칸마다 동그라미 높이가 같도록).
 * 모든 y 는 칸 맨 위를 0 으로 잰 값이다.
 */
object WidgetLayout {
    private fun clamp(v: Float, lo: Float, hi: Float): Float = if (hi < lo) lo else Math.max(lo, Math.min(hi, v))

    /** 메모가 칸에 다 안 들어갈 때 마지막 메모 줄 끝에 붙이는 작은 알약 모양 표시("+1")의 [가로, 세로] — 글자(메모)가 아니라 그림(이모티콘)처럼 보이게 색을 칠한 작은 칩 */
    fun moreBadge(pillH: Float): FloatArray {
        val h = pillH * 0.8f
        return floatArrayOf(h * 1.15f, h)   // (알약 없이 글자 "+1" 만 — 메모 글자의 90% 크기가 들어가는 폭)
    }

    /** 칩 안의 글자: 더 있는 메모 수 ("+1" … "+9", 열 개 이상은 "9+") */
    fun moreLabel(more: Int): String = if (more > 9) "9+" else "+" + more

    /** 7일 위젯 맨 윗줄(월 화 수 …)의 글자 크기(text)와 줄 높이(height). 칸 폭 · 위젯 높이로만 정함 */
    class Head(val text: Float, val height: Float)

    fun weekHead(cw: Float, h: Float, u: Float): Head {
        val hs = clamp(Math.min(cw * 0.22f, h * 0.105f), 6f * u, 12f * u)
        return Head(hs, hs * 1.5f)
    }

    // ───────── 1칸 · 2칸 위젯 (v0.250) ─────────

    /**
     * 하루 칸의 자리: 날짜 줄 → 근무 이름(+시간) → 메모 → (1칸만) 내일 줄. 모든 y 는 칸 맨 위를 0 으로 잰 값.
     * 칸 크기와 "시간이 있는 줄인지"로만 정함 (그날 스티커 · 메모 수로는 안 바뀜 → 2칸의 두 날 메모 자리가 같음).
     */
    class DayPlan(
        val pad: Float,
        val dateSize: Float,
        val dateBase: Float,
        val holSize: Float,
        val stkSize: Float,
        val stkGap: Float,
        val stkTop: Float,
        /** 스티커를 두 줄(2+2)로 · 아니면 날짜 옆 한 줄 */
        val twoRows: Boolean,
        /** 근무 이름이 들어갈 자리의 위 · 아래 */
        val nameTop: Float,
        val nameBottom: Float,
        val nameSize: Float,
        val timeSize: Float,
        /** 시간 자리: 0 없음 · 1 이름 아래 · 2 이름 옆 */
        val timeAt: Int,
        val lines: Int,
        val pillH: Float,
        val pillGap: Float,
        val memoBottom: Float,
        /** 맨 아래 "내일 휴무" 글자 크기 (0 = 자리 없음) · 글자 밑줄 y */
        val tomSize: Float,
        val tomBase: Float
    ) {
        fun memoTop(shown: Int): Float = if (shown <= 0) memoBottom else memoBottom - (shown * pillH + (shown - 1) * pillGap)
    }

    /** 근무 이름 한 줄이 쓰는 높이 = 글자 크기 × 이 값 (요청 링 · 동그라미 모양의 알약까지) */
    const val NAME_H = 1.6f
    /** 이름 아래 시간 줄이 쓰는 높이 = 글자 크기 × 이 값 */
    const val TIME_H = 1.5f

    fun solveDay(cw: Float, ch: Float, u: Float, hasTime: Boolean, hasTom: Boolean): DayPlan {
        val ks = 1f + (clamp(Math.min(cw / (110f * u), ch / (110f * u)), 1f, 1.6f) - 1f) * 0.55f   // 칸이 폰 크기보다 큰 위젯은 같이 커짐
        val pad = clamp(cw * 0.065f, 3.5f * u, 9f * u * ks)
        val topPad = clamp(ch * 0.055f, 3f * u, 7f * u * ks)
        val bottom = ch - clamp(ch * 0.05f, 3f * u, 6f * u * ks)
        val dateSize = Math.min(clamp(cw * 0.13f, 9.5f * u, 15f * u * ks), ch * 0.18f)
        val dateBase = topPad + dateSize * 0.92f
        val dateEnd = topPad + dateSize * 1.15f
        val holSize = dateSize * 0.72f
        val ss = Math.min(clamp(cw * 0.125f, 8.5f * u, 17f * u * ks), ch * 0.17f)
        val sg = 1f * u
        val pill = clamp(ch * 0.125f, 10.5f * u, 15f * u * ks)
        val pg = 1.2f * u
        val tomS = clamp(cw * 0.085f, 8f * u, 11.5f * u * ks)
        val tomH = if (hasTom) tomS * 1.5f else 0f
        val nMax = clamp(cw * 0.18f, 12f * u, 26f * u * ks)
        val nMin = 12f * u
        val timeS = clamp(cw * 0.083f, 8f * u, 12f * u * ks)
        val timeH = if (hasTime) timeS * TIME_H else 0f
        fun memo(l: Int): Float = if (l <= 0) 0f else l * (pill + pg) + 1f * u
        val headTall = Math.max(dateEnd + holSize * 1.2f, topPad + 2f * ss + sg - ss * 0.3f)
        val headLow = Math.max(dateEnd, topPad + ss * 0.95f)

        var head = headTall
        var two = true
        var at = if (hasTime) 1 else 0
        var lines = 2
        var tom = tomH
        fun name(h: Float, a: Int, l: Int, t: Float): Float = (bottom - t - memo(l) - h - (if (a == 1) timeH else 0f)) / NAME_H
        if (name(headTall, at, 2, tomH) >= nMin * 1.15f) {   // 넉넉한 칸: 스티커 두 줄 · 시간은 이름 아래 · 메모 두 줄 (더 크면 네 줄까지)
            while (lines < 4 && name(headTall, at, lines + 1, tomH) >= nMax * 1.5f) lines++
        } else {   // 낮은 칸: 스티커 한 줄 · 시간은 이름 옆(좁으면 뺌) · 메모 한 줄
            head = headLow
            two = false
            lines = 1
            at = if (!hasTime) 0 else if (cw >= 95f * u) 2 else if (name(headLow, 1, 1, tomH) >= nMin * 1.1f) 1 else 0
            if (name(headLow, at, 2, tomH) >= nMin * 1.4f) lines = 2
            if (name(headLow, at, 1, tom) < nMin) tom = 0f
            if (name(headLow, at, 1, tom) < nMin * 0.8f) lines = 0
        }
        val nm = clamp(name(head, at, lines, tom), Math.min(nMin * 0.7f, nMax), nMax)
        return DayPlan(pad, dateSize, dateBase, holSize, ss, sg, topPad - Math.max(0f, ss - dateSize) * 0.4f, two, head, bottom - tom - memo(lines), nm, timeS, at, lines, pill, pg, bottom - tom, if (tom > 0f) tomS else 0f, bottom - tomS * 0.25f)
    }

    // ───────── 7일 위젯 (v0.250) ─────────

    /**
     * 7일 위젯의 칸 = 한 달 위젯의 칸과 같은 짜임(날짜 · 공휴일 이름 · 스티커 규칙이 같음)에서, 근무 글자를 위로 올리고 메모를 바로 아래부터 채움.
     * 낮은 칸은 한 달 위젯처럼 메모 두 줄 자리를 먼저 잡고 그 위 한가운데에 근무 글자.
     */
    fun solveWeek(cw: Float, ch: Float, u: Float, hasCircle: Boolean, ink: Boolean): MonthPlan {   // ink: 칸 채우기(글자만 · 동그라미 바탕 없음)
        val b = solveMonth(IntArray(1), cw, ch, u, hasCircle, 2, 1.14f, 0.62f)
        val r = b.circleD / 2f
        val cy = if (hasCircle) Math.min(b.circleCy[0], Math.max(b.stk2Top + b.stkSize, b.dateBase + b.holSize * 1.4f) + 2f * u + r) else b.dateBottom
        val under = if (hasCircle) cy + r + 3f * u else Math.max(b.stk2Top + b.stkSize, b.dateBase + b.holSize * 1.4f) + 2f * u
        val start = if (b.lines[0] > 0) Math.min(b.memoTop(b.lines[0]), under) else under
        // 낮은 칸 · 칸 채우기: 숫자 아래 공휴일 이름과 안 닿게 글자를 조금 내림 (메모에는 안 닿게)
        val low = b.dateBase + b.holSize * 1.4f + 0.8f * u + b.circleD * 0.32f
        val cy2 = if (hasCircle && ink && low > cy && low + b.circleD * 0.3f + 1f * u <= start) low else cy
        val n = Math.floor(((b.bottom - start + b.pillGap + 0.5f) / (b.pillH + b.pillGap)).toDouble()).toInt()
        return MonthPlan(b.padX, b.dateSize, b.dateBase, b.dateBottom, b.stkSize, b.stkGap, b.stkTop, b.holSize, b.pillH, b.pillGap, b.bottom, b.circleD,
            intArrayOf(Math.max(0, Math.min(8, n))), floatArrayOf(cy2), b.stk2Top, b.row2Ok, b.narrow, start)
    }

    /** 7일 위젯: 보이는 메모(줄 수 need: 1 또는 2)에 줄을 나눠 줌 — 먼저 한 줄씩, 남는 줄은 앞 메모부터 두 줄로. 돌려주는 것: 메모마다 줄 수 (못 보이는 메모는 0) */
    fun share(need: IntArray, cap: Int): IntArray {
        val out = IntArray(need.size) { if (it < cap) 1 else 0 }
        var left = cap - Math.min(cap, need.size)
        for (i in need.indices) if (left > 0 && out[i] == 1 && need[i] > 1) { out[i] = 2; left-- }
        return out
    }

    // ───────── 한 달 위젯 ─────────

    /** 그 달 달력이 몇 줄(주)인지: 첫 날이 주 시작 요일에서 떨어진 칸 수 + 날 수 (ws: 0 = 일요일 시작 · 1 = 월요일 시작) */
    fun monthWeeks(year: Int, month0: Int, ws: Int): Int {
        val c = java.util.Calendar.getInstance()
        c.set(year, month0, 1, 12, 0, 0)
        val lead = ((c.get(java.util.Calendar.DAY_OF_WEEK) - 1) - ws + 7) % 7
        return (lead + c.getActualMaximum(java.util.Calendar.DAY_OF_MONTH) + 6) / 7
    }

    /**
     * 한 달 위젯의 날짜 칸 자리 (모든 칸이 같은 크기 · 같은 줄(주)의 칸은 동그라미 · 메모 자리가 같음).
     * y 는 칸 맨 위를 0 으로 잰 값. 날짜 줄 → (동그라미) → 메모 줄을 위에서 아래로 쌓고, 스티커는 날짜 줄 오른쪽 끝.
     */
    class MonthPlan(
        val padX: Float,
        val dateSize: Float,
        val dateBase: Float,
        val dateBottom: Float,
        val stkSize: Float,
        val stkGap: Float,
        val stkTop: Float,
        val holSize: Float,
        val pillH: Float,
        val pillGap: Float,
        val bottom: Float,
        val circleD: Float,
        /** 줄(주)마다 메모에 잡아 둔 줄 수 (그 줄에서 메모가 가장 많은 날 기준 · 한 칸에 보이는 건 이 안에서) */
        val lines: IntArray,
        /** 줄마다 근무 동그라미 한가운데 y */
        val circleCy: FloatArray,
        /** 둘째 줄 스티커 맨 위 y (명절 글자 아래로 · 모든 칸 같은 자리) */
        val stk2Top: Float = 0f,
        /** 둘째 줄 스티커가 메모와 안 겹치게 들어갈 자리가 있는지 (아주 작은 칸에서는 false → 둘째 줄 스티커를 그리지 않음) */
        val row2Ok: Boolean = true,
        /** 명절 글자가 숫자 옆에 못 들어갈 만큼 좁은 칸이면 숫자 아래에 한 글자 (그 높이까지 메모와 띄움) */
        val narrow: Boolean = false,
        /** 7일 위젯: 메모가 시작하는 y (위에서부터 채움) · 음수 = 한 달 위젯처럼 맨 아래부터 쌓음 */
        val memoStart: Float = -1f
    ) {
        /** 메모 자리의 맨 위 (줄이 다 찼을 때) */
        fun memoArea(r: Int): Float = if (memoStart >= 0f) memoStart else memoTop(lines[r])

        /** 메모를 shown 줄 보일 때 맨 위 y (맨 아래에 붙여 쌓음) */
        fun memoTop(shown: Int): Float = if (shown <= 0) bottom else bottom - (shown * pillH + (shown - 1) * pillGap)
    }

    /**
     * @param rowMemos 줄(주)마다, 그 줄에서 메모가 가장 많은 날의 메모 수
     * @param cw 칸 폭 · rowH 칸 높이 (px) · u = 1dp 가 몇 px 인지
     * @param hasCircle 이 달에 근무 동그라미가 하나라도 있는지
     * @param memoMax 칸에 보일 메모 줄 수 최대 (위젯 설정)
     */
    fun solveMonth(rowMemos: IntArray, cw: Float, rowH: Float, u: Float, hasCircle: Boolean, memoMax: Int, pillK: Float = 1f, dK: Float = 0.5f): MonthPlan {
        // 칸이 폰 크기(약 58x72dp)보다 커지면 날짜 숫자 · 스티커 · 공휴일 글자 · 메모 줄을 같이 키움 (칸이 커진 비율의 절반쯤 — 동그라미 자리를 지키려고). 폰 크기 이하는 ks = 1 (예전과 같음)
        val ks = 1f + (clamp(Math.min(cw / (58f * u), rowH / (72f * u)), 1f, 1.6f) - 1f) * 0.55f
        val padX = clamp(cw * 0.07f, 2f * u, 4f * u * ks)
        val topPad = 3f * u * ks
        val botPad = 2f * u
        val bottom = rowH - botPad
        val dateSize = Math.min(clamp(cw * 0.26f, 9f * u, 13f * u * ks), rowH * 0.24f)
        val dateBase = topPad + dateSize * 0.95f
        val dateBottom = topPad + dateSize * 1.35f
        val ss = Math.min(Math.min(cw * 0.255f, 20f * u), dateSize * 1.15f)   // v0.249 앱 달력과 같이 칸 폭의 25.5% (낮은 칸은 숫자 높이에 맞춤)
        val holSize = dateSize * 0.78f   // 명절 글자 키움
        val pillFull = Math.min(clamp(rowH * 0.19f, 9f * u, 12f * u * ks) * pillK, rowH * 0.34f)   // 모양 조정(메모 칸 높이 배율) · 기본 1
        var pillH = pillFull   // (3줄이면 줄 하나를 조금 낮춰서 동그라미 자리를 지킴)
        val pg = 1f * u
        val dTop = clamp(Math.min(cw * dK, rowH * 0.4f), 14f * u, 44f * u)   // 근무 동그라미 크기 (칸 폭의 절반 · 칸 높이의 40% 중 작은 쪽 · 상한은 7일 위젯과 같은 44dp — 칸이 큰 위젯에서도 칸에 맞게 커짐)
        val dMin = Math.min(dTop, 12f * u)
        val cm = 1.5f * u   // 동그라미 위아래 여백 합
        fun blk(l: Int): Float = if (l <= 0) 0f else l * pillH + (l - 1) * pg
        fun region(l: Int): Float = bottom - (if (l > 0) blk(l) + pg else 0f) - dateBottom   // 날짜 줄과 메모 사이 (동그라미 자리)

        // (ks > 1 인 큰 위젯에서는 2줄이 동그라미를 칸 기준 크기의 85% 아래로 줄이면 1줄 + "+n" 칩으로 — 동그라미가 작아지지 않게)
        // 메모 줄 수: 칸이 높으면 2줄, 낮으면 1줄, 더 낮으면 0줄. 근무 동그라미가 1줄일 땐 dMin(12dp) · 2줄일 땐 17dp 이상 남아야 하고(둘째 줄 때문에 동그라미가 너무 작아지지 않게),
        // 공휴일 한 글자가 숫자 아래로 내려온 날에도 메모와 안 닿아야 함
        val narrow = 2f * padX + dateSize * 1.3f + 2.5f * u + holSize * 1.05f > cw   // 아주 좁은 칸은 명절 한 글자도 숫자 옆에 못 들어가 숫자 아래에 (예전처럼)
        val labelEnd = if (narrow) dateBase + holSize * 1.35f else dateBottom   // 보통 칸은 명절 글자가 늘 숫자 옆이라 아래로 내려오지 않음
        var lines = Math.max(0, Math.min(memoMax, 3))
        while (lines > 0) {
            pillH = if (lines >= 3) pillFull * 0.88f else pillFull
            if (lines >= 3 && pillH < 9f * u) { lines--; continue }   // 3줄이면 줄이 너무 낮아질 때는 2줄로
            val need = if (!hasCircle) 0f
                else if (lines >= 3) Math.max(Math.min(dTop, 17f * u), dTop * 0.62f * clamp((ks - 1f) / 0.1f, 0f, 1f)) + cm
                else if (lines >= 2) Math.max(Math.min(dTop, 17f * u), dTop * 0.85f * clamp((ks - 1f) / 0.1f, 0f, 1f)) + cm
                else dMin + cm
            if (region(lines) >= need && bottom - blk(lines) - pg >= labelEnd) break
            lines--
        }
        if (lines <= 0) pillH = pillFull

        val rowLines = IntArray(rowMemos.size) { lines }   // 주마다 · 달마다 위치가 달라 보이지 않게: 메모가 적은 줄도 메모 칸을 똑같이 잡아 둠(스티커 4개 · 명절 · 메모 꽉 참 기준)
        val cy = FloatArray(rowMemos.size)
        var d = if (hasCircle) dTop else 0f
        for (r in rowMemos.indices) {
            val reg = region(rowLines[r])
            cy[r] = dateBottom + reg / 2f
            if (hasCircle) d = Math.min(d, reg - cm)   // 모든 칸의 동그라미는 같은 크기 (가장 빡빡한 줄 기준)
        }
        var stk2 = Math.max(topPad + ss + 1f * u, (if (narrow) dateBase + holSize * 1.35f else dateBase + holSize * 0.2f + 0.5f * u))   // 첫 줄(숫자 · 명절 글자) 바로 아래
        val row2Ok = bottom - blk(lines) - pg >= stk2 + ss && !(hasCircle && cy.isNotEmpty() && stk2 + ss > cy[0] + 0.01f)   // 아주 작은 칸에서 둘째 줄이 메모 · 동그라미와 겹치면 둘째 줄 스티커는 안 그림
        return MonthPlan(padX, dateSize, dateBase, dateBottom, ss, -1.5f * u, topPad - Math.max(0f, ss - dateSize) * 0.4f, holSize, pillH, pg, bottom, Math.max(0f, d), rowLines, cy, stk2, row2Ok, narrow)
    }

    /** 한 칸의 윗줄 자리: 첫 줄 스티커 수(row1) · 3 · 4번째가 들어가는 둘째 줄 수(row2) · 공휴일 이름이 숫자 옆인지(아니면 숫자 아래) · 몇 글자로(3 = 전부 · 2 · 1) */
    class MonthTop(val row1: Int, val row2: Int, val holBeside: Boolean, val holChars: Int = 2)

    /** 둘째 줄 스티커 사이: 이름이 숫자 아래에 있는 날은 더 겹쳐서 이름을 비킴 (앱 달력과 같음) */
    fun row2Gap(plan: MonthPlan, holBelow: Boolean): Float = if (holBelow) -plan.stkSize * 0.55f else plan.stkGap

    /**
     * v0.249 앱 달력과 같은 규칙: 공휴일 이름은 스티커가 없으면 숫자 옆 · 하나라도 있으면 숫자 아래.
     * 위젯 칸은 낮아서 숫자 아래에 근무 표시가 있으면(belowW = 이름이 쓸 수 있는 폭) 들어가는 만큼 글자를 줄이고, 한 글자도 안 되면 숫자 옆 한 글자로.
     * @param numW 날짜 숫자 폭 · holW1/2/3 이름 한 글자 · 두 글자 · 전부의 폭 (없으면 0) · want 그날 스티커 수(최대 4)
     */
    fun monthTop(plan: MonthPlan, cw: Float, u: Float, numW: Float, want: Int, holW2: Float, holW1: Float = 0f, holW3: Float = 0f, belowW: Float = 0f): MonthTop {
        val ss = plan.stkSize
        val pad = plan.padX
        fun wid(k: Int, g: Float): Float = if (k <= 0) 0f else k * ss + (k - 1) * g
        val total = Math.min(Math.max(0, want), 4)
        fun nameW(c: Int): Float = if (c == 3) holW3 else if (c == 2) holW2 else if (holW1 > 0f) holW1 else holW2 * 0.55f
        fun fit1(c: Int): Int {
            val nw = if (c > 0) nameW(c) + 2.5f * u else 0f
            var n = Math.min(total, 2)
            while (n > 0 && pad + numW + 0.5f * u + nw + wid(n, plan.stkGap) > cw - pad) n--
            return n
        }
        val n0 = fit1(0)
        val r2 = if (plan.row2Ok) Math.min(total - n0, 2) else 0
        if (holW2 <= 0f) return MonthTop(n0, r2, false, 0)
        if (total > 0 || plan.narrow) {
            val room = Math.min(belowW, if (r2 > 0) cw - 2f * pad - wid(r2, row2Gap(plan, true)) + 1f * u else cw - 2f * pad)
            for (c in intArrayOf(3, 2, 1)) if (nameW(c) > 0f && nameW(c) <= room + 0.01f) return MonthTop(n0, r2, false, c)
            if (plan.narrow) return MonthTop(n0, r2, false, 1)
        }
        for (c in intArrayOf(3, 2, 1)) if (nameW(c) > 0f && pad + numW + 2.5f * u + nameW(c) <= cw - pad * 0.5f && fit1(c) >= fit1(1)) {
            val n1 = fit1(c)
            return MonthTop(n1, if (plan.row2Ok) Math.min(total - n1, 2) else 0, true, c)
        }
        return MonthTop(n0, r2, false, 1)
    }

    /** 한 달 위젯 맨 윗줄 누르는 자리의 폭(dp) — widget_month_view.xml 의 mz_chip · mz_title 폭과 같아야 함 */
    const val MONTH_CHIP_ZONE_DP = 104f
    const val MONTH_TITLE_ZONE_DP = 100f

    class MonthArrows(val prevX: Float, val nextX: Float, val titleCx: Float)

    /** 오른쪽 위 "앱 열기" 버튼 자리(dp) — xml 의 mz_open 폭과 같아야 함 · 넓은 위젯은 오른쪽에도 칩 자리만큼(mz_rnext 56 + 버튼 48) 둬서 제목을 정중앙에 */
    const val MONTH_OPEN_DP = 48f
    const val MONTH_SYM_MIN_DP = 360f
    /** 맨 윗줄 왼쪽 · 오른쪽 자리(px): 넓으면 양쪽 104dp(제목 정중앙) · 좁으면 왼쪽 = 칩 있을 때만 104dp, 오른쪽 = 버튼 48dp */
    fun monthSym(w: Float, u: Float): Boolean = w / u >= MONTH_SYM_MIN_DP
    fun monthZones(w: Float, u: Float, hasChip: Boolean): FloatArray =
        if (monthSym(w, u)) floatArrayOf(MONTH_CHIP_ZONE_DP * u, MONTH_CHIP_ZONE_DP * u)
        else floatArrayOf(if (hasChip) MONTH_CHIP_ZONE_DP * u else 0f, MONTH_OPEN_DP * u)

    /** 제목 글자가 이 폭(px)보다 넓으면 줄여서 그림 — 좁은 위젯에서도 양옆 화살표 자리(각 22dp)를 남김 */
    fun monthTitleMax(w: Float, u: Float, hasChip: Boolean): Float { val z = monthZones(w, u, hasChip); return (w - z[0] - z[1]) - 44f * u }

    /**
     * 한 달 위젯 맨 윗줄: 제목 양옆의 ‹ › 글자 가운데 x (제목 가운데 = 이름 칩 자리를 뺀 나머지의 가운데).
     * 화살표는 칩이 있든 없든 제목 바로 옆(16dp)에 두되, 자기 눌리는 칸(앞 달 칸 · 다음 달 칸) 안쪽으로 밀어 넣음 (좁은 위젯 + 이름 칩 + 넓은 제목일 때만 닿음)
     */
    fun monthArrows(w: Float, u: Float, hasChip: Boolean, titleW: Float): MonthArrows {
        val z = monthZones(w, u, hasChip)
        val chipZone = z[0]
        val cx = chipZone + (w - chipZone - z[1]) / 2f
        val half = 6f * u   // 화살표 글자 폭의 절반쯤
        val halfZone = MONTH_TITLE_ZONE_DP * u / 2f
        val p = clamp(cx - titleW / 2f - 22f * u, chipZone + half, cx - halfZone - half)
        val n = clamp(cx + titleW / 2f + 22f * u, cx + halfZone + half, w - z[1] - half)
        return MonthArrows(p, n, cx)
    }
}
