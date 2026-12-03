package com.musicvault.app.data.repository

import com.musicvault.app.data.api.RetrofitClient
import com.musicvault.app.data.model.HealthResponse
import com.musicvault.app.data.model.ShelvesResponse
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class MusicRepository {

    private val apiService = RetrofitClient.apiService

    suspend fun checkHealth(): Result<HealthResponse> = withContext(Dispatchers.IO) {
        try {
            val response = apiService.checkHealth()
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.failure(Exception("Health check returned status ${response.code()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun fetchShelves(): Result<ShelvesResponse> = withContext(Dispatchers.IO) {
        try {
            val response = apiService.getShelves()
            if (response.isSuccessful && response.body() != null) {
                Result.success(response.body()!!)
            } else {
                Result.failure(Exception("Failed to load shelves: ${response.code()}"))
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun recordPlay(songId: String): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val response = apiService.recordPlay(songId)
            Result.success(response.isSuccessful)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
