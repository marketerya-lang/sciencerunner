package com.marketerya.marathon

import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * 게임(웹)을 그대로 띄우고, 웹이 못 하는 일만 대신 해 준다:
 * 헬스 커넥트 읽기, 기록 파일 고르기, 이미지 저장, 바깥 링크 열기.
 */
class MainActivity : ComponentActivity() {
    companion object {
        const val HOME = "https://marketerya-lang.github.io/sciencerunner/game/"
        const val HOST = "marketerya-lang.github.io"
        const val PRIVACY_URL = "https://marketerya-lang.github.io/sciencerunner/game/privacy.html"
    }

    private lateinit var web: WebView
    private var fileCb: ValueCallback<Array<Uri>>? = null

    private val pickFile = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        fileCb?.onReceiveValue(if (uri != null) arrayOf(uri) else null)
        fileCb = null
    }
    private val askPerms = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract(HealthBridge.PROVIDER)
    ) { granted -> emit("perm", JSONObject().put("ok", granted.containsAll(HealthBridge.PERMS))) }

    /** 웹으로 결과를 보낸다: window.__hc(kind, data) */
    private fun emit(kind: String, data: JSONObject) {
        runOnUiThread { web.evaluateJavascript("window.__hc&&window.__hc(${JSONObject.quote(kind)},$data)", null) }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true          // 플레이어 정보(기기 저장)를 유지한다
            mediaPlaybackRequiresUserGesture = false
            setSupportMultipleWindows(false)  // 새 창 링크도 아래 규칙으로 바깥 앱에서 연다
            userAgentString = "$userAgentString MarathonApp/1"
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val u = request.url
                if (u.scheme == "https" && u.host == HOST && (u.path ?: "").startsWith("/sciencerunner/")) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, u)) } catch (_: Exception) {}
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                fileCb?.onReceiveValue(null)
                fileCb = cb
                return try { pickFile.launch("*/*"); true } catch (_: Exception) { fileCb = null; false }
            }
        }
        web.addJavascriptInterface(Bridge(), "AndroidHC")
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        if (savedInstanceState == null) web.loadUrl(HOME) else web.restoreState(savedInstanceState)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    /** 웹에서 부르는 기능. 주소가 게임 페이지일 때만 동작한다. */
    inner class Bridge {
        private var page = ""
        private fun trusted(): Boolean {
            val u = Uri.parse(page)
            return u.scheme == "https" && u.host == HOST && (u.path ?: "").startsWith("/sciencerunner/")
        }
        private fun guard(block: () -> Unit) {
            runOnUiThread { page = web.url ?: ""; if (trusted()) block() }
        }

        @JavascriptInterface
        fun status() = guard {
            val st = HealthBridge.status(this@MainActivity)
            if (st != "ok") { emit("status", JSONObject().put("st", st).put("ok", false)); return@guard }
            lifecycleScope.launch {
                val ok = try { HealthBridge.granted(this@MainActivity) } catch (_: Exception) { false }
                emit("status", JSONObject().put("st", st).put("ok", ok))
            }
        }

        @JavascriptInterface
        fun request() = guard {
            try { askPerms.launch(HealthBridge.PERMS) } catch (_: Exception) { emit("perm", JSONObject().put("ok", false)) }
        }

        @JavascriptInterface
        fun read(days: Int) = guard {
            lifecycleScope.launch {
                try {
                    if (!HealthBridge.granted(this@MainActivity)) { emit("runs", JSONObject().put("error", "perm")); return@launch }
                    emit("runs", JSONObject().put("runs", HealthBridge.readRuns(this@MainActivity, days.coerceIn(1, 7))))
                } catch (e: Exception) {
                    emit("runs", JSONObject().put("error", "read"))
                }
            }
        }

        /** 헬스 커넥트 설치·업데이트 화면을 연다 */
        @JavascriptInterface
        fun install() = guard {
            val u = Uri.parse("market://details?id=${HealthBridge.PROVIDER}&url=healthconnect%3A%2F%2Fonboarding")
            try { startActivity(Intent(Intent.ACTION_VIEW, u).setPackage("com.android.vending")) } catch (_: Exception) {}
        }

        /** 기념패·레디샷 이미지를 사진첩(Pictures/Marathon)에 저장한다 */
        @JavascriptInterface
        fun saveImage(dataUrl: String, name: String) = guard {
            try {
                val bytes = Base64.decode(dataUrl.substringAfter("base64,"), Base64.DEFAULT)
                val safe = name.replace(Regex("[^A-Za-z0-9._-]"), "_").take(60).ifEmpty { "marathon.png" }
                val cv = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, safe)
                    put(MediaStore.Images.Media.MIME_TYPE, "image/png")
                    if (Build.VERSION.SDK_INT >= 29) put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Marathon")
                }
                if (Build.VERSION.SDK_INT < 29) throw IllegalStateException("old")
                val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv) ?: throw IllegalStateException("insert")
                contentResolver.openOutputStream(uri)?.use { it.write(bytes) }
                Toast.makeText(this@MainActivity, "사진첩에 저장했습니다", Toast.LENGTH_SHORT).show()
                emit("saved", JSONObject().put("ok", true))
            } catch (_: Exception) {
                emit("saved", JSONObject().put("ok", false))
            }
        }
    }
}
