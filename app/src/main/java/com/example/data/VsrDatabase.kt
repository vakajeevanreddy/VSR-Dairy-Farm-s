package com.example.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

@Database(
  entities = [
    DairyProductEntity::class,
    CartItemEntity::class,
    OrderEntity::class,
    EnquiryEntity::class,
  ],
  version = 2,
  exportSchema = false,
)
abstract class VsrDatabase : RoomDatabase() {
  abstract fun dairyDao(): DairyDao

  companion object {
    @Volatile
    private var INSTANCE: VsrDatabase? = null

    val MIGRATION_1_2 = object : Migration(1, 2) {
      override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE orders ADD COLUMN riderName TEXT NOT NULL DEFAULT 'Suresh (VSR Rider)'")
        db.execSQL("ALTER TABLE orders ADD COLUMN riderPhone TEXT NOT NULL DEFAULT '+91 81437 13538'")
        db.execSQL("ALTER TABLE orders ADD COLUMN trackingCheckpoint TEXT NOT NULL DEFAULT 'Sai Baba Temple Hub, Kavali'")
        db.execSQL("ALTER TABLE orders ADD COLUMN etaMinutes INTEGER NOT NULL DEFAULT 20")
        db.execSQL("ALTER TABLE orders ADD COLUMN distanceKm REAL NOT NULL DEFAULT 1.2")
        db.execSQL("ALTER TABLE orders ADD COLUMN deliveryProgress REAL NOT NULL DEFAULT 0.14")
      }
    }

    fun getInstance(context: Context): VsrDatabase {
      return INSTANCE ?: synchronized(this) {
        INSTANCE ?: Room.databaseBuilder(
          context.applicationContext,
          VsrDatabase::class.java,
          "vsr_dairy_farms.db",
        )
          .addMigrations(MIGRATION_1_2)
          .fallbackToDestructiveMigration(false)
          .build()
          .also { INSTANCE = it }
      }
    }
  }
}
