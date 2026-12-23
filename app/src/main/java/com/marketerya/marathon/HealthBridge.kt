package com.marketerya.marathon

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant

/**
 * 헬스 커넥트에서 최근 달리기 기록을 읽어 게임이 쓰는 모양으로 바꾼다.
 * 한 기록 = { t0: 출발 시각(초), pts: [[출발 후 초, 누적 거리 m], ...] }.
 * 위치(경로)는 읽지 않는다. 손으로 입력한 기록은 뺀다.
 */
object HealthBridge {
    const val PROVIDER = "com.google.android.apps.healthdata"

    val PERMS: Set<String> = setOf(
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
    )

    private val RUN_TYPES = setOf(
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING,
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL,
    )

    /** "ok" 사용 가능, "update" 헬스 커넥트 설치·업데이트 필요, "none" 이 기기에서는 쓸 수 없음 */
    fun status(ctx: Context): String = when (HealthConnectClient.getSdkStatus(ctx, PROVIDER)) {
        HealthConnectClient.SDK_AVAILABLE -> "ok"
        HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update"
        else -> "none"
    }

    suspend fun granted(ctx: Context): Boolean =
        HealthConnectClient.getOrCreate(ctx).permissionController.getGrantedPermissions().containsAll(PERMS)

    suspend fun readRuns(ctx: Context, days: Int): JSONArray {
        val client = HealthConnectClient.getOrCreate(ctx)
        val now = Instant.now()
        val sessions = client.readRecords(
            ReadRecordsRequest(
                ExerciseSessionRecord::class,
                TimeRangeFilter.between(now.minus(Duration.ofDays(days.toLong())), now),
            )
        ).records
        val out = JSONArray()
        for (s in sessions.sortedBy { it.startTime }) {
            if (s.exerciseType !in RUN_TYPES) continue
            if (s.metadata.recordingMethod == Metadata.RECORDING_METHOD_MANUAL_ENTRY) continue
            val total = Duration.between(s.startTime, s.endTime).seconds
            if (total < 60) continue
            val range = TimeRangeFilter.between(s.startTime, s.endTime)
            val origin = setOf(s.metadata.dataOrigin)
            val recs = client.readRecords(
                ReadRecordsRequest(DistanceRecord::class, range, dataOriginFilter = origin, pageSize = 5000)
            ).records.sortedBy { it.endTime }
            // 겹치는 기록을 한 번만 세도록 합계는 헬스 커넥트의 집계값을 쓴다
            val sum = client.aggregate(AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL), range, origin))[DistanceRecord.DISTANCE_TOTAL]?.inMeters ?: 0.0
            if (sum < 100.0) continue

            // 누적 거리 곡선
            val curve = ArrayList<DoubleArray>()
            curve.add(doubleArrayOf(0.0, 0.0))
            var cum = 0.0
            for (r in recs) {
                cum += r.distance.inMeters
                val t = Duration.between(s.startTime, r.endTime).seconds.toDouble().coerceIn(0.0, total.toDouble())
                if (t > curve.last()[0]) curve.add(doubleArrayOf(t, cum)) else curve.last()[1] = cum
            }
            if (curve.last()[0] < total) curve.add(doubleArrayOf(total.toDouble(), cum))
            val scale = if (cum > 0) sum / cum else 0.0
            if (curve.size == 2 && cum <= 0.0) curve[1][1] = sum   // 구간 기록 없이 합계만 있을 때

            // 60~300개 지점으로 고르게 다시 뽑는다 (구간이 성기면 직선으로 잇는다)
            val n = curve.size.coerceIn(60, 300)
            val pts = JSONArray()
            var j = 0
            for (i in 0..n) {
                val t = total.toDouble() * i / n
                while (j < curve.size - 2 && curve[j + 1][0] < t) j++
                val a = curve[j]; val b = curve[j + 1]
                val d = if (b[0] > a[0]) a[1] + (b[1] - a[1]) * ((t - a[0]) / (b[0] - a[0])).coerceIn(0.0, 1.0) else b[1]
                pts.put(JSONArray().put(Math.round(t)).put(Math.round(d * (if (scale > 0) scale else 1.0))))
            }
            out.put(
                JSONObject()
                    .put("t0", s.startTime.epochSecond)
                    .put("pts", pts)
                    .put("coarse", recs.size < 20)
                    .put("src", s.metadata.dataOrigin.packageName)
            )
        }
        return out
    }
}
