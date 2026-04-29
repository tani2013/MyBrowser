package com.mybrowser.calendar.data

import androidx.room.Dao
import androidx.room.Delete
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface CalendarEventDao {

    /** All events for an exact date, in insertion order. */
    @Query("SELECT * FROM calendar_events WHERE date = :date ORDER BY id ASC")
    fun getEventsForDate(date: String): Flow<List<CalendarEvent>>

    /**
     * Dates that have at least one event within the given month.
     * [yearMonth] must be the "yyyy-MM" prefix (e.g. "2024-12").
     */
    @Query("SELECT DISTINCT date FROM calendar_events WHERE date LIKE :yearMonth || '-%'")
    fun getDatesWithEventsInMonth(yearMonth: String): Flow<List<String>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertEvent(event: CalendarEvent)

    @Delete
    suspend fun deleteEvent(event: CalendarEvent)
}
