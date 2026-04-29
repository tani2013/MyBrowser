package com.mybrowser.calendar.data

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Single calendar event stored for a specific date (ISO-8601: "yyyy-MM-dd").
 */
@Entity(tableName = "calendar_events")
data class CalendarEvent(
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val date: String,           // e.g. "2024-12-25"
    val title: String,
    val description: String = ""
)
