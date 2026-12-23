// 작은 위젯(1칸 · 2칸 · 7일)의 칸 배치(WidgetLayout.solveDay · solveWeek)를 아무 크기로 많이 넣어 봐도 겹침 · 넘침이 없는지 검사 (안드로이드 없이 JVM 으로 실행)
// 그림은 진짜 그리기 코드로 그리는 run-month-real.sh 에서 봄
import com.eonjeswieo.app.WidgetLayout

fun fuzz(): Int {
    val rnd = java.util.Random(7)
    var fails = 0
    fun f(m: String) { fails++; if (fails < 20) println("  ✗ $m") }
    val u = 2.75f
    val cnt = IntArray(3)
    val ln = IntArray(9)
    for (n in 0 until 4000) {   // 1칸 · 2칸
        val cwDp = 50f + rnd.nextFloat() * 250f; val chDp = 50f + rnd.nextFloat() * 280f
        val cw = cwDp * u; val ch = chDp * u
        val time = rnd.nextBoolean(); val tom = rnd.nextBoolean()
        val p = WidgetLayout.solveDay(cw, ch, u, time, tom)
        val tag = "하루 ${"%.0f".format(cwDp)}x${"%.0f".format(chDp)} 시간=$time 내일=$tom"
        cnt[p.timeAt]++
        if (p.nameTop < p.dateBase) f("$tag: 근무 이름 자리가 날짜 줄을 침범")
        val need = p.nameSize * WidgetLayout.NAME_H + (if (p.timeAt == 1) p.timeSize * WidgetLayout.TIME_H else 0f)
        if (p.nameTop + need > p.nameBottom + 0.5f) f("$tag: 근무 이름 · 시간이 메모를 침범 (${need / u} > ${(p.nameBottom - p.nameTop) / u})")
        if (p.nameSize < 8f * u - 0.5f) f("$tag: 근무 이름이 너무 작음 ${p.nameSize / u}dp")
        if (p.lines > 0 && p.memoTop(p.lines) < p.nameBottom - 0.5f) f("$tag: 메모가 이름 자리를 침범")
        if (p.memoBottom > ch) f("$tag: 메모가 칸 밖")
        if (p.tomSize > 0f && p.tomBase - p.tomSize * 0.85f < p.memoBottom - 0.5f) f("$tag: 내일 줄이 메모와 겹침")
        if (p.tomBase > ch) f("$tag: 내일 줄이 칸 밖")
        if (time && !tom && cwDp >= 95f && p.timeAt == 0) f("$tag: 폭이 넉넉한데 시간이 빠짐")
        if (cwDp >= 100f && chDp >= 118f && p.lines < 2) f("$tag: 넉넉한데 메모가 ${p.lines}줄")
    }
    for (n in 0 until 4000) {   // 7일
        val cwDp = 30f + rnd.nextFloat() * 70f; val chDp = 40f + rnd.nextFloat() * 260f
        val cw = cwDp * u; val ch = chDp * u
        val c = rnd.nextInt(8) != 0
        val ink = rnd.nextBoolean()
        val p = WidgetLayout.solveWeek(cw, ch, u, c, ink)
        val half = if (ink) p.circleD * 0.29f else p.circleD / 2f   // 칸 채우기는 글자만
        val tag = "7일 ${"%.0f".format(cwDp)}x${"%.0f".format(chDp)}"
        ln[p.lines[0]]++
        if (c && p.circleCy[0] - half < p.dateBase - 0.5f) f("$tag: 근무 글자가 날짜를 침범")
        if (c && p.lines[0] > 0 && p.circleCy[0] + half > p.memoStart + 0.5f) f("$tag: 근무 글자가 메모를 침범")
        if (p.lines[0] > 0 && p.memoStart + p.lines[0] * p.pillH + (p.lines[0] - 1) * p.pillGap > p.bottom + 1f) f("$tag: 메모가 칸 밖")
        if (p.row2Ok && p.lines[0] > 0 && p.stk2Top + p.stkSize > p.memoStart + 0.5f) f("$tag: 둘째 줄 스티커가 메모와 겹침")
        if (chDp >= 95f && cwDp >= 40f && p.lines[0] < 2) f("$tag: 넉넉한데 메모가 ${p.lines[0]}줄")
        if (chDp >= 175f && p.lines[0] < 4) f("$tag: 높은데 메모가 ${p.lines[0]}줄")
        val need = IntArray(rnd.nextInt(7)) { 1 + rnd.nextInt(2) }
        val sh = WidgetLayout.share(need, p.lines[0])
        if (sh.sum() > p.lines[0]) f("$tag: 메모 줄을 자리보다 많이 나눔")
        for (i in need.indices) if (sh[i] > need[i] || (i < p.lines[0] && sh[i] == 0)) f("$tag: 메모 줄 나누기 틀림")
    }
    println("시간 자리: 없음 ${cnt[0]} · 아래 ${cnt[1]} · 옆 ${cnt[2]} / 7일 메모 줄 수별 ${ln.toList()}")
    println(if (fails == 0) "무작위 8000개: 겹침 · 넘침 없음" else "무작위 시험 실패 ${fails}개")
    return fails
}

fun main(args: Array<String>) { System.exit(if (fuzz() == 0) 0 else 1) }
