package com.musicvault.app.data.model

import com.google.gson.annotations.SerializedName

data class Song(
    @SerializedName("id")
    val id: String? = null,

    @SerializedName("telegram_file_id")
    val telegramFileId: String,

    @SerializedName("title")
    val title: String,

    @SerializedName("artist")
    val artist: String,

    @SerializedName("album")
    val album: String? = "Single",

    @SerializedName("duration")
    val duration: Int = 0, // in seconds

    @SerializedName("cover_url")
    val coverUrl: String? = null,

    @SerializedName("genre")
    val genre: String? = "Tamil Pop",

    @SerializedName("play_count")
    val playCount: Int = 0,

    @SerializedName("last_played_at")
    val lastPlayedAt: String? = null,

    @SerializedName("created_at")
    val createdAt: String? = null
) {
    // Helper property to construct streaming URL pointing to Express proxy
    fun getStreamUrl(baseUrl: String): String {
        return "$baseUrl/api/stream?file_id=$telegramFileId"
    }
}
