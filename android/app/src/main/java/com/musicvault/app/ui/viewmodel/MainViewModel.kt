package com.musicvault.app.ui.viewmodel

import android.content.ComponentName
import android.content.Context
import androidx.annotation.OptIn
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import com.google.common.util.concurrent.ListenableFuture
import com.google.common.util.concurrent.MoreExecutors
import com.musicvault.app.data.api.RetrofitClient
import com.musicvault.app.data.model.Shelf
import com.musicvault.app.data.model.Song
import com.musicvault.app.data.repository.MusicRepository
import com.musicvault.app.service.PlaybackService
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class MainViewModel : ViewModel() {

    private val repository = MusicRepository()

    // UI States
    private val _shelves = MutableStateFlow<List<Shelf>>(emptyList())
    val shelves: StateFlow<List<Shelf>> = _shelves.asStateFlow()

    private val _isLoading = MutableStateFlow(true)
    val isLoading: StateFlow<Boolean> = _isLoading.asStateFlow()

    private val _isHealthOk = MutableStateFlow(false)
    val isHealthOk: StateFlow<Boolean> = _isHealthOk.asStateFlow()

    private val _currentSong = MutableStateFlow<Song?>(null)
    val currentSong: StateFlow<Song?> = _currentSong.asStateFlow()

    private val _isPlaying = MutableStateFlow(false)
    val isPlaying: StateFlow<Boolean> = _isPlaying.asStateFlow()

    private val _playbackPosition = MutableStateFlow(0L)
    val playbackPosition: StateFlow<Long> = _playbackPosition.asStateFlow()

    private val _duration = MutableStateFlow(0L)
    val duration: StateFlow<Long> = _duration.asStateFlow()

    private val _isFullScreenPlayerVisible = MutableStateFlow(false)
    val isFullScreenPlayerVisible: StateFlow<Boolean> = _isFullScreenPlayerVisible.asStateFlow()

    private var currentQueue: List<Song> = emptyList()
    private var currentIndex: Int = -1

    private var mediaControllerFuture: ListenableFuture<MediaController>? = null
    private var mediaController: MediaController? = null

    init {
        performHealthCheck()
        loadShelves()
        startPositionUpdateLoop()
    }

    // Connect to background PlaybackService
    @OptIn(UnstableApi::class)
    fun initMediaController(context: Context) {
        val sessionToken = SessionToken(context, ComponentName(context, PlaybackService::class.java))
        mediaControllerFuture = MediaController.Builder(context, sessionToken).buildAsync()
        
        mediaControllerFuture?.addListener({
            try {
                mediaController = mediaControllerFuture?.get()
                setupPlayerListener()
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }, MoreExecutors.directExecutor())
    }

    private fun setupPlayerListener() {
        mediaController?.addListener(object : Player.Listener {
            override fun onIsPlayingChanged(isPlaying: Boolean) {
                _isPlaying.value = isPlaying
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_READY) {
                    _duration.value = mediaController?.duration ?: 0L
                } else if (playbackState == Player.STATE_ENDED) {
                    playNext()
                }
            }
        })
    }

    fun performHealthCheck() {
        viewModelScope.launch {
            repository.checkHealth().onSuccess { response ->
                _isHealthOk.value = (response.status == "ok")
            }.onFailure {
                _isHealthOk.value = false
            }
        }
    }

    fun loadShelves() {
        viewModelScope.launch {
            _isLoading.value = true
            repository.fetchShelves().onSuccess { response ->
                _shelves.value = response.shelves
            }.onFailure {
                // Keep empty or default UI state
            }
            _isLoading.value = false
        }
    }

    fun playSong(song: Song, playlistQueue: List<Song> = emptyList()) {
        _currentSong.value = song
        if (playlistQueue.isNotEmpty()) {
            currentQueue = playlistQueue
            currentIndex = playlistQueue.indexOf(song)
        } else {
            currentQueue = listOf(song)
            currentIndex = 0
        }

        // Build MediaItem pointing to backend streaming proxy
        val streamUrl = song.getStreamUrl(RetrofitClient.baseUrl.removeSuffix("/"))
        val metadata = MediaMetadata.Builder()
            .setTitle(song.title)
            .setArtist(song.artist)
            .setAlbumTitle(song.album)
            .setArtworkUri(android.net.Uri.parse(song.coverUrl ?: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&auto=format&fit=crop&q=80"))
            .build()

        val mediaItem = MediaItem.Builder()
            .setUri(streamUrl)
            .setMediaId(song.telegramFileId)
            .setMediaMetadata(metadata)
            .build()

        mediaController?.let { controller ->
            controller.setMediaItem(mediaItem)
            controller.prepare()
            controller.play()
            _isPlaying.value = true
        }

        // Record play event on Supabase backend
        song.id?.let { songId ->
            viewModelScope.launch {
                repository.recordPlay(songId)
            }
        }
    }

    fun togglePlayPause() {
        mediaController?.let { controller ->
            if (controller.isPlaying) {
                controller.pause()
                _isPlaying.value = false
            } else {
                controller.play()
                _isPlaying.value = true
            }
        }
    }

    fun playNext() {
        if (currentQueue.isNotEmpty() && currentIndex >= 0) {
            val nextIdx = (currentIndex + 1) % currentQueue.size
            playSong(currentQueue[nextIdx], currentQueue)
        }
    }

    fun playPrevious() {
        if (currentQueue.isNotEmpty() && currentIndex >= 0) {
            val prevIdx = (currentIndex - 1 + currentQueue.size) % currentQueue.size
            playSong(currentQueue[prevIdx], currentQueue)
        }
    }

    fun seekTo(positionMs: Long) {
        mediaController?.seekTo(positionMs)
        _playbackPosition.value = positionMs
    }

    fun setFullScreenPlayerVisible(visible: Boolean) {
        _isFullScreenPlayerVisible.value = visible
    }

    private fun startPositionUpdateLoop() {
        viewModelScope.launch {
            while (true) {
                delay(500)
                mediaController?.let { controller ->
                    if (controller.isPlaying) {
                        _playbackPosition.value = controller.currentPosition
                        if (controller.duration > 0) {
                            _duration.value = controller.duration
                        }
                    }
                }
            }
        }
    }

    override fun onCleared() {
        mediaControllerFuture?.let {
            MediaController.releaseFuture(it)
        }
        super.onCleared()
    }
}
