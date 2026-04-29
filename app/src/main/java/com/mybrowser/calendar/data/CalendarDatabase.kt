package com.mybrowser.calendar.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [CalendarEvent::class],
    version = 1,
    exportSchema = false
)
abstract class CalendarDatabase : RoomDatabase() {

    abstract fun calendarEventDao(): CalendarEventDao

    companion object {
        @Volatile private var INSTANCE: CalendarDatabase? = null

        fun getDatabase(context: Context): CalendarDatabase =
            INSTANCE ?: synchronized(this) {
                Room.databaseBuilder(
                    context.applicationContext,
                    CalendarDatabase::class.java,
                    "calendar_database"
                ).build().also { INSTANCE = it }
            }
    }
}
