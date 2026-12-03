package com.musicvault.app.data.api

import com.musicvault.app.data.model.HealthResponse
import com.musicvault.app.data.model.ShelvesResponse
import com.musicvault.app.data.model.Song
import retrofit2.Response
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.http.Query

interface ApiService {

    @GET("health")
    suspend fun checkHealth(): Response<HealthResponse>

    @GET("api/shelves")
    suspend fun getShelves(): Response<ShelvesResponse>

    @GET("api/songs")
    suspend fun getSongs(
        @Query("q") query: String? = null,
        @Query("artist") artist: String? = null
    ): Response<Map<String, Any>>

    @POST("api/songs/{id}/play")
    suspend fun recordPlay(
        @Path("id") songId: String
    ): Response<Map<String, Any>>
}
