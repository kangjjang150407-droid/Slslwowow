package com.serumlab.game

import android.app.DownloadManager
import android.content.Context
import android.net.Uri
import android.os.SystemClock
import com.google.ai.edge.litertlm.Backend
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

/** 모델을 내려받아 불러오고, 화면의 요청에 답한다. [send] 로 화면에 결과를 알린다. */
class AiManager(private val context: Context, private val send: (JSONObject) -> Unit) {
    private class Model(val id: String, val name: String, val url: String, val bytes: Long)

    private val models = listOf(
        Model(
            "gemma-4-e2b", "고품질 (Gemma 4)",
            "https://huggingface.co/litert-community/gemma-4-E2B-it-litert-lm/resolve/main/gemma-4-E2B-it.litertlm",
            2_481_831_936,
        ),
        Model(
            "qwen2.5-1.5b", "가벼움 (Qwen2.5)",
            "https://huggingface.co/litert-community/Qwen2.5-1.5B-Instruct/resolve/main/Qwen2.5-1.5B-Instruct_multi-prefill-seq_q8_ekv4096.litertlm",
            1_597_922_856,
        ),
    )

    private val folder = context.getExternalFilesDir("models")
    private val prefs = context.getSharedPreferences("ai", Context.MODE_PRIVATE)
    private val worker = Executors.newSingleThreadExecutor()

    @Volatile private var ai: LocalAi? = null
    @Volatile private var newest = 0
    @Volatile private var canceled = 0
    @Volatile private var closed = false

    private fun file(model: Model) = File(folder, "${model.id}.litertlm")
    private fun isReady(model: Model) = file(model).length() == model.bytes

    fun describe() = JSONArray(models.map {
        JSONObject().put("id", it.id).put("name", it.name)
            .put("size", "%.1fGB".format(it.bytes / 1e9)).put("downloaded", isReady(it))
    })

    fun load(id: String) {
        val model = models.find { it.id == id } ?: return
        worker.execute {
            try {
                ai?.close()
                ai = null
                if (!isReady(model)) download(model)
                status("loading", "AI를 불러오고 있습니다. 1분쯤 걸릴 수 있습니다.")
                ai = open(model)
                status("ready", "AI가 켜졌습니다. 파우스트에게 말을 걸 수 있습니다.")
            } catch (e: Throwable) { // 메모리 부족이나 지원하지 않는 기기(UnsatisfiedLinkError)도 여기서 알린다
                if (!closed) status("error", "AI를 켜지 못했습니다. ${e.message ?: e.javaClass.simpleName}")
            }
        }
    }

    private fun open(model: Model): LocalAi {
        val path = file(model).path
        val cache = context.cacheDir.path
        // 일부 기기는 GPU 를 준비하다 앱이 통째로 꺼진다. 그런 적이 있으면 다음부터는 CPU 만 쓴다
        if (!prefs.getBoolean(GPU_FAILED, false)) {
            prefs.edit().putBoolean(GPU_FAILED, true).commit()
            val gpu = runCatching {
                LocalAi(path, cache, Backend.GPU()).also { it.generate(listOf("system" to "짧게 답한다.", "user" to "안녕?")) }
            }.getOrNull()
            if (gpu != null) {
                prefs.edit().putBoolean(GPU_FAILED, false).commit()
                return gpu
            }
        }
        return LocalAi(path, cache, Backend.CPU())
    }

    private fun download(model: Model) {
        val manager = context.getSystemService(DownloadManager::class.java)
        val key = "download-${model.id}"
        var id = prefs.getLong(key, -1)
        // 앱을 껐다 켜도 진행 중이던 내려받기를 이어서 본다
        if (id == -1L || state(manager, id) == null) {
            file(model).delete()
            id = manager.enqueue(
                DownloadManager.Request(Uri.parse(model.url))
                    .setTitle("파우스트 AI 모델")
                    .setAllowedOverMetered(false)
                    .setDestinationUri(Uri.fromFile(file(model))),
            )
            prefs.edit().putLong(key, id).apply()
        }
        while (!closed) {
            val (state, done) = state(manager, id) ?: throw Exception("내려받기가 취소됐습니다.")
            when (state) {
                DownloadManager.STATUS_SUCCESSFUL -> {
                    prefs.edit().remove(key).apply()
                    if (isReady(model)) return
                    file(model).delete()
                    throw Exception("받은 파일이 올바르지 않습니다. 다시 시도해 주세요.")
                }
                DownloadManager.STATUS_FAILED -> {
                    prefs.edit().remove(key).apply()
                    manager.remove(id)
                    throw Exception("내려받지 못했습니다. 저장 공간과 와이파이를 확인해 주세요.")
                }
                DownloadManager.STATUS_PAUSED -> status("download", "와이파이 연결을 기다리고 있습니다.", done.toDouble() / model.bytes)
                else -> status("download", "모델을 내려받고 있습니다. ${done * 100 / model.bytes}%", done.toDouble() / model.bytes)
            }
            SystemClock.sleep(1000)
        }
        throw Exception("앱이 닫혔습니다.")
    }

    private fun state(manager: DownloadManager, id: Long): Pair<Int, Long>? =
        manager.query(DownloadManager.Query().setFilterById(id)).use {
            if (!it.moveToFirst()) return null
            it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) to
                it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
        }

    fun generate(id: Int, messages: String) {
        newest = id
        worker.execute {
            val answer = JSONObject().put("type", "answer").put("id", id)
            try {
                val list = JSONArray(messages)
                val turns = (0 until list.length()).map {
                    list.getJSONObject(it).run { getString("role") to getString("content") }
                }
                val text = if (id <= canceled) null else ai?.generate(turns)
                if (text == null || id <= canceled) answer.put("error", "취소됨") else answer.put("text", text)
            } catch (e: Throwable) {
                answer.put("error", e.message ?: e.javaClass.simpleName)
            }
            send(answer)
        }
    }

    fun cancel() {
        canceled = newest
        ai?.cancel()
    }

    fun close() {
        closed = true
        cancel()
        worker.execute { ai?.close(); ai = null }
        worker.shutdown()
    }

    private fun status(state: String, message: String, progress: Double = -1.0) =
        send(JSONObject().put("type", "ai").put("state", state).put("message", message).put("progress", progress))

    private companion object {
        const val GPU_FAILED = "gpu-failed"
    }
}
