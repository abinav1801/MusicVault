package com.musicvault.app.data.model

import com.google.gson.annotations.SerializedName

data class Shelf(
    @SerializedName("id")
    val id: String,

    @SerializedName("title")
    val title: String,

    @SerializedName("description")
    val description: String? = null,

    @SerializedName("type")
    val type: String = "songs",

    @SerializedName("items")
    val items: List<Song> = emptyList()
)
