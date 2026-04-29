package com.mybrowser.calendar.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.mybrowser.calendar.data.CalendarDatabase
import com.mybrowser.calendar.data.CalendarEvent
import com.mybrowser.calendar.data.CalendarRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@OptIn(ExperimentalCoroutinesApi::class)
class CalendarViewModel(application: Application) : AndroidViewModel(application) {

    private val repository: CalendarRepository

    private val _selectedDate = MutableStateFlow(LocalDate.now())
    val selectedDate: StateFlow<LocalDate> = _selectedDate.asStateFlow()

    private val _currentMonth = MutableStateFlow(LocalDate.now().withDayOfMonth(1))
    val currentMonth: StateFlow<LocalDate> = _currentMonth.asStateFlow()

    /** Events for the currently selected day, updated reactively. */
    val eventsForSelectedDate: StateFlow<List<CalendarEvent>>

    /** ISO date strings that have at least one event in the displayed month. */
    val datesWithEventsInMonth: StateFlow<Set<String>>

    private val isoDate = DateTimeFormatter.ISO_LOCAL_DATE            // yyyy-MM-dd
    private val yearMonth = DateTimeFormatter.ofPattern("yyyy-MM")   // yyyy-MM

    init {
        val db = CalendarDatabase.getDatabase(application)
        repository = CalendarRepository(db.calendarEventDao())

        eventsForSelectedDate = _selectedDate
            .flatMapLatest { date -> repository.getEventsForDate(date.format(isoDate)) }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

        datesWithEventsInMonth = _currentMonth
            .flatMapLatest { month -> repository.getDatesWithEventsInMonth(month.format(yearMonth)) }
            .map { it.toSet() }
            .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptySet())
    }

    fun selectDate(date: LocalDate) {
        _selectedDate.value = date
        // Keep the calendar grid in sync when the user taps a date in a different month
        if (date.year != _currentMonth.value.year || date.month != _currentMonth.value.month) {
            _currentMonth.value = date.withDayOfMonth(1)
        }
    }

    fun goToPreviousMonth() = _currentMonth.update { it.minusMonths(1) }

    fun goToNextMonth() = _currentMonth.update { it.plusMonths(1) }

    fun addEvent(title: String, description: String) {
        if (title.isBlank()) return
        val event = CalendarEvent(
            date = _selectedDate.value.format(isoDate),
            title = title.trim(),
            description = description.trim()
        )
        viewModelScope.launch { repository.addEvent(event) }
    }

    fun deleteEvent(event: CalendarEvent) {
        viewModelScope.launch { repository.deleteEvent(event) }
    }
}
