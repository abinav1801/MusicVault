package com.musicvault.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.viewModels
import com.musicvault.app.ui.screens.HomeScreen
import com.musicvault.app.ui.theme.MusicVaultTheme
import com.musicvault.app.ui.viewmodel.MainViewModel

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate()

        // Initialize MediaController connection to PlaybackService
        viewModel.initMediaController(this)

        setContent {
            MusicVaultTheme {
                HomeScreen(viewModel = viewModel)
            }
        }
    }
}
