package com.musicvault.app.ui.components

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.musicvault.app.data.model.Shelf
import com.musicvault.app.data.model.Song
import com.musicvault.app.ui.theme.SpotifySubtext
import com.musicvault.app.ui.theme.White

@Composable
fun ShelfSection(
    shelf: Shelf,
    onSongClick: (Song, List<Song>) -> Unit,
    modifier: Modifier = Modifier
) {
    if (shelf.items.isEmpty()) return

    Column(modifier = modifier.fillMaxWidth()) {
        // Shelf Header
        Text(
            text = shelf.title,
            color = White,
            fontSize = 20.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.padding(horizontal = 16.dp)
        )

        shelf.description?.let { desc ->
            Text(
                text = desc,
                color = SpotifySubtext,
                fontSize = 12.sp,
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)
            )
        }

        Spacer(modifier = Modifier.height(10.dp))

        // Horizontal LazyRow Shelves
        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            items(shelf.items) { song ->
                SongCard(
                    song = song,
                    onSongClick = { selected -> onSongClick(selected, shelf.items) }
                )
            }
        }
    }
}
