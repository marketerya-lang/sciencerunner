package com.marketerya.marathon

import android.app.Activity
import android.os.Bundle
import android.webkit.WebView

/** 헬스 커넥트 권한 화면에서 여는 개인정보처리방침. */
class PrivacyActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val web = WebView(this)
        setContentView(web)
        web.loadUrl(MainActivity.PRIVACY_URL)
    }
}
