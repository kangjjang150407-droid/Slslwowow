package com.serumlab.game

import org.json.JSONObject
import java.io.File
import java.util.Base64

/** 업데이트 파일(JSON)로 받은 게임 파일을 보관하고, 없으면 APK 에 담긴 원본을 쓰게 한다. */
class GameFiles(private val root: File, private val apkVersion: Int) {
    private val current = File(root, "update")
    private val info = File(current, INFO)

    init {
        // 업데이트보다 새로운 APK 를 설치했으면 옛 업데이트는 버린다
        val version = runCatching { JSONObject(info.readText()).getInt("version") }.getOrDefault(0)
        if (version <= apkVersion) reset()
    }

    val updateName: String?
        get() = if (info.exists()) JSONObject(info.readText()).getString("name") else null

    /** 업데이트에 든 파일. 없으면 null */
    fun open(path: String) = File(current, path)
        .takeIf { PATH.matches(path) && it.isFile }?.inputStream()

    /** 업데이트를 검사하고 적용한다. 문제가 있으면 아무것도 바꾸지 않고 예외를 던진다. */
    fun apply(json: String): String {
        val update = runCatching { JSONObject(json) }.getOrElse { throw UpdateError("JSON 형식이 아닙니다.") }
        if (update.optString("format") != FORMAT) throw UpdateError("이 게임의 업데이트 파일이 아닙니다.")
        val version = update.optInt("version")
        if (version <= apkVersion) throw UpdateError("설치된 앱보다 새 버전이 아닙니다.")
        val name = update.optString("name")
        val files = update.optJSONObject("files")
        if (name.isEmpty() || files == null || !files.has("index.html")) throw UpdateError("업데이트 내용이 빠져 있습니다.")

        val next = File(root, "update-new").apply { deleteRecursively() }
        try {
            for (path in files.keys()) {
                if (!PATH.matches(path)) throw UpdateError("허용되지 않는 파일입니다: $path")
                val value = files.get(path)
                val bytes = if (value is JSONObject) {
                    runCatching { Base64.getDecoder().decode(value.getString("base64")) }
                        .getOrElse { throw UpdateError("파일이 손상됐습니다: $path") }
                } else {
                    value.toString().toByteArray()
                }
                File(next, path).apply { parentFile!!.mkdirs() }.writeBytes(bytes)
            }
            File(next, INFO).writeText(JSONObject().put("version", version).put("name", name).toString())
            current.deleteRecursively()
            if (!next.renameTo(current)) throw UpdateError("파일을 저장하지 못했습니다.")
        } finally {
            next.deleteRecursively()
        }
        return name
    }

    fun reset() {
        current.deleteRecursively()
    }

    class UpdateError(message: String) : Exception(message)

    private companion object {
        const val FORMAT = "faust-lab-update"
        const val INFO = "update.info"
        val PATH = Regex("""index\.html|(css|js|ai|img|fonts)/[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.(css|js|webp|png|jpg|woff2)""")
    }
}
