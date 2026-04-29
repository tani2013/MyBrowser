package com.mybrowser.calendar

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.lifecycle.viewmodel.compose.viewModel
import com.mybrowser.calendar.ui.CalendarScreen
import com.mybrowser.calendar.ui.CalendarViewModel
import com.mybrowser.calendar.ui.theme.MyBrowserTheme

/**
 * Extends AppCompatActivity (not ComponentActivity) so that
 * AppCompatDelegate.setApplicationLocales() works correctly on API < 33.
 * AppCompatActivity is a superset of ComponentActivity and fully compatible
 * with Jetpack Compose.
 */
class MainActivity : AppCompatActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MyBrowserTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    val viewModel: CalendarViewModel = viewModel()
                    CalendarScreen(viewModel = viewModel)
                }
            }
        }
    }
}
