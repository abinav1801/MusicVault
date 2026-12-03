package com.musicvault.app.data.model

import com.google.gson.annotations.SerializedName

data class ShelvesResponse(
    @SerializedName("success")
    val success: Boolean,

    @SerializedName("shelves")
    val shelves: List<Shelf> = emptyList()
)

data class HealthResponse(
    @SerializedName("status")
    val status: String,

    @SerializedName("service")
    val service: String? = null,

    @SerializedName("uptime")
    val uptime: Double? = null,

    @SerializedName("timestamp")
    val timestamp: String? = null
)
