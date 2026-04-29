package com.mybrowser.calendar.util

import android.content.Context
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat

/**
 * Centralises per-app language switching.
 *
 * Uses AppCompatDelegate.setApplicationLocales() which:
 *   - On API 33+  delegates to android.app.LocaleManager (persisted by the OS)
 *   - On API <33  persists via AppCompat's internal storage and recreates the activity
 *
 * The preference is also mirrored in our own SharedPreferences so the UI can
 * read the current selection without async overhead.
 */
object LocaleHelper {

    const val LANG_ALBANIAN = "sq"
    const val LANG_GERMAN   = "de"

    private const val PREFS = "calendar_prefs"
    private const val KEY   = "selected_language"

    /** Returns the language code stored by the app (never null; defaults to Albanian). */
    fun getSelectedLanguage(context: Context): String =
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(KEY, LANG_ALBANIAN) ?: LANG_ALBANIAN

    /**
     * Applies [languageCode] immediately. The activity will be recreated by the
     * AppCompat framework so the new locale takes effect across all string resources.
     */
    fun applyLanguage(context: Context, languageCode: String) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY, languageCode)
            .apply()

        AppCompatDelegate.setApplicationLocales(
            LocaleListCompat.forLanguageTags(languageCode)
        )
    }
}
