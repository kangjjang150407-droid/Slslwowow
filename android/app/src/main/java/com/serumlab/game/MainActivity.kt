package com.serumlab.game

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import org.json.JSONObject
import java.io.IOException

/** 웹 게임을 전체 화면으로 보여주고, 로컬 AI 와 JSON 업데이트를 이어 준다. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var files: GameFiles
    private lateinit var ai: AiManager
    @Volatile private var opened = false // 게임 화면이 끝까지 열렸는지
    private val giveUpUpdate = Runnable {
        files.reset()
        toast("업데이트가 제대로 열리지 않아 설치 버전으로 되돌렸습니다.")
        web.loadUrl(HOME)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        files = GameFiles(filesDir, BuildConfig.VERSION_CODE)
        ai = AiManager(applicationContext, ::send)

        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true // 진행 상황 저장
            settings.textZoom = 100
            settings.allowFileAccess = false
            overScrollMode = WebView.OVER_SCROLL_NEVER
            setBackgroundColor(getColor(R.color.lab))
            webViewClient = GameClient()
            addJavascriptInterface(Bridge(), "AndroidApp")
        }
        val root = FrameLayout(this)
        root.setBackgroundColor(getColor(R.color.lab))
        root.addView(web)
        // 안드로이드 15부터는 화면이 상태 표시줄과 키보드 밑까지 깔리므로 그만큼 안쪽으로 민다
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener { view, insets ->
                val bars = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime(),
                )
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                WindowInsets.CONSUMED
            }
        }
        setContentView(root)
        openGame()
    }

    override fun onDestroy() {
        web.removeCallbacks(giveUpUpdate)
        ai.close()
        web.destroy()
        super.onDestroy()
    }

    private fun openGame() {
        opened = false
        web.removeCallbacks(giveUpUpdate)
        if (files.updateName != null) web.postDelayed(giveUpUpdate, 15_000)
        web.loadUrl(HOME)
    }

    private fun send(event: JSONObject) = runOnUiThread {
        if (!isDestroyed) web.evaluateJavascript("window.onAppEvent && onAppEvent($event)", null)
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_LONG).show()

    @Deprecated("외부 라이브러리 없이 파일 선택 결과를 받는 방법")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val uri = data?.data
        if (requestCode != PICK_UPDATE || resultCode != RESULT_OK || uri == null) return
        try {
            val name = files.apply(readText(uri))
            toast("$name 버전으로 업데이트했습니다.")
            openGame()
        } catch (e: Exception) {
            val reason = if (e is GameFiles.UpdateError) e.message else "파일을 읽지 못했습니다."
            send(JSONObject().put("type", "update").put("message", "업데이트하지 못했습니다. $reason"))
        }
    }

    private fun readText(uri: Uri): String {
        val size = contentResolver.openAssetFileDescriptor(uri, "r")?.use { it.length } ?: 0
        if (size > MAX_UPDATE) throw GameFiles.UpdateError("파일이 너무 큽니다.")
        return contentResolver.openInputStream(uri)!!.use { it.readBytes().decodeToString() }
    }

    /** 게임 주소로 온 요청에 업데이트 파일이나 APK 원본을 돌려주고, 다른 주소는 막는다. */
    private inner class GameClient : WebViewClient() {
        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val path = request.url.path.orEmpty().removePrefix("/").ifEmpty { "index.html" }
            val stream = if (request.url.host != HOST) null else {
                files.open(path) ?: try { assets.open(path) } catch (_: IOException) { null }
            }
            val type = TYPES[path.substringAfterLast('.')] ?: "application/octet-stream"
            return if (stream != null) WebResourceResponse(type, if (type.startsWith("text")) "utf-8" else null, stream)
                .apply { responseHeaders = mapOf("Cache-Control" to "no-store") }
            else WebResourceResponse("text/plain", "utf-8", 404, "Not Found", emptyMap(), "".byteInputStream())
        }

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = request.url.host != HOST

        /** 메모리 부족 등으로 웹 화면이 죽으면 앱이 함께 꺼지지 않게 화면을 새로 연다. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            when {
                opened -> { toast("화면이 멈춰 게임을 다시 열었습니다."); recreate() }
                // 열리기도 전에 죽었다면 같은 일이 되풀이되므로 업데이트를 버리거나 끝낸다
                files.updateName != null -> { files.reset(); toast("업데이트가 제대로 열리지 않아 설치 버전으로 되돌렸습니다."); recreate() }
                else -> { toast("게임 화면을 열지 못했습니다. 안드로이드 시스템 WebView를 업데이트해 주세요."); finish() }
            }
            return true
        }
    }

    /** 웹 게임이 AndroidApp 으로 부르는 기능 (js/app.js) */
    private inner class Bridge {
        @JavascriptInterface
        fun info() = JSONObject()
            .put("version", files.updateName ?: BuildConfig.VERSION_NAME)
            .put("updated", files.updateName != null)
            .put("fast", ai.fast)
            .put("models", ai.describe()).toString()

        @JavascriptInterface
        fun ready() { opened = true; web.removeCallbacks(giveUpUpdate) }

        @JavascriptInterface
        fun setAiFast(fast: Boolean) { ai.fast = fast }

        @JavascriptInterface
        fun loadAi(id: String) = ai.load(id)

        @JavascriptInterface
        fun generate(id: Int, messages: String) = ai.generate(id, messages)

        @JavascriptInterface
        fun cancelAi() = ai.cancel()

        @JavascriptInterface
        fun pickUpdate() = runOnUiThread {
            // 파일 앱마다 JSON 을 다른 형식으로 알려 주므로 모든 파일을 보여 준다
            startActivityForResult(
                Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),
                PICK_UPDATE,
            )
        }

        @JavascriptInterface
        fun resetUpdate() = runOnUiThread { files.reset(); openGame() }
    }

    private companion object {
        const val HOST = "game.invalid"
        const val HOME = "https://$HOST/index.html"
        const val PICK_UPDATE = 1
        const val MAX_UPDATE = 30_000_000L
        val TYPES = mapOf(
            "html" to "text/html", "css" to "text/css", "js" to "text/javascript",
            "webp" to "image/webp", "png" to "image/png", "jpg" to "image/jpeg", "woff2" to "font/woff2",
        )
    }
}
