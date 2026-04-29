package com.mybrowser.calendar.data

import kotlinx.coroutines.flow.Flow

class CalendarRepository(private val dao: CalendarEventDao) {

    fun getEventsForDate(date: String): Flow<List<CalendarEvent>> =
        dao.getEventsForDate(date)

    fun getDatesWithEventsInMonth(yearMonth: String): Flow<List<String>> =
        dao.getDatesWithEventsInMonth(yearMonth)

    suspend fun addEvent(event: CalendarEvent) = dao.insertEvent(event)

    suspend fun deleteEvent(event: CalendarEvent) = dao.deleteEvent(event)
}
