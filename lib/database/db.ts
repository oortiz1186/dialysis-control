import * as SQLite from "expo-sqlite";

export const db = SQLite.openDatabaseSync("dialysis_control.db");

function addColumnIfNotExists(table: string, column: string, type: string) {
  try {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${type};`);
  } catch {
    // La columna ya existe.
  }
}

export function initDatabase() {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS daily_records (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      weightKg REAL,
      systolic INTEGER,
      diastolic INTEGER,
      globalBalance INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS exchanges (
      id TEXT PRIMARY KEY NOT NULL,
      dailyRecordId TEXT NOT NULL,
      exchangeNumber INTEGER NOT NULL,
      concentration TEXT,
      medicationIp TEXT,
      drainStartTime TEXT,
      drainEndTime TEXT,
      drainAmount INTEGER,
      fillStartTime TEXT,
      fillEndTime TEXT,
      fillAmount INTEGER,
      appearance TEXT,
      urineMl INTEGER,
      observations TEXT,
      partialBalance INTEGER,
      createdAt TEXT,
      FOREIGN KEY (dailyRecordId) REFERENCES daily_records(id)
    );

    CREATE TABLE IF NOT EXISTS automatic_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      date TEXT NOT NULL,
      startTime TEXT,
      endTime TEXT,
      totalDurationMinutes INTEGER,
      cycles INTEGER,
      totalFillMl INTEGER,
      totalDrainMl INTEGER,
      ultrafiltrationMl INTEGER,
      lastFillMl INTEGER,
      concentration TEXT,
      weightKg REAL,
      systolic INTEGER,
      diastolic INTEGER,
      urineMl INTEGER,
      observations TEXT,
      source TEXT DEFAULT 'manual',
      imageUri TEXT,
      createdAt TEXT NOT NULL
    );
  `);

  addColumnIfNotExists("exchanges", "drainStartTime", "TEXT");
  addColumnIfNotExists("exchanges", "drainEndTime", "TEXT");
  addColumnIfNotExists("exchanges", "fillStartTime", "TEXT");
  addColumnIfNotExists("exchanges", "fillEndTime", "TEXT");
  addColumnIfNotExists("exchanges", "medicationIp", "TEXT");
  addColumnIfNotExists("exchanges", "createdAt", "TEXT");
  addColumnIfNotExists(
    "daily_records",
    "plannedExchanges",
    "INTEGER DEFAULT 4",
  );
  addColumnIfNotExists("daily_records", "urineMl", "INTEGER");
  addColumnIfNotExists("daily_records", "temperature", "REAL");
}
