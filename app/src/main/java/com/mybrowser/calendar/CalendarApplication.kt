package com.mybrowser.calendar

import android.app.Application
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import com.mybrowser.calendar.util.LocaleHelper

class CalendarApplication : Application() {

    override fun onCreate() {
        super.onCreate()

        val prefs = getSharedPreferences("calendar_prefs", MODE_PRIVATE)
        if (!prefs.contains("selected_language")) {
            // First launch: default to Albanian and persist the choice so the
            // checkmark in the language menu renders correctly on first open.
            prefs.edit().putString("selected_language", LocaleHelper.LANG_ALBANIAN).apply()
            AppCompatDelegate.setApplicationLocales(
                LocaleListCompat.forLanguageTags(LocaleHelper.LANG_ALBANIAN)
            )
        }
        // On subsequent launches AppCompat restores the locale automatically.
    }
}
