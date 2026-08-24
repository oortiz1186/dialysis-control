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
      startDate TEXT,
      endDate TEXT,
      dateSource TEXT DEFAULT 'manual',
      machineModel TEXT DEFAULT 'Pacifica',
      startTime TEXT,
      endTime TEXT,
      tpEst TEXT,
      totalDurationMinutes INTEGER,
      cycles INTEGER,
      initialDrainMl INTEGER,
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

    CREATE TABLE IF NOT EXISTS automatic_session_cycles (
      id TEXT PRIMARY KEY NOT NULL,
      sessionId TEXT NOT NULL,
      cycleNumber INTEGER NOT NULL,
      ufMl INTEGER,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (sessionId) REFERENCES automatic_sessions(id)
    );

    CREATE TABLE IF NOT EXISTS automatic_session_photos (
      id TEXT PRIMARY KEY NOT NULL,
      sessionId TEXT NOT NULL,
      uri TEXT NOT NULL,
      takenAt TEXT,
      dateSource TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (sessionId) REFERENCES automatic_sessions(id)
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

  addColumnIfNotExists("automatic_sessions", "machineModel", "TEXT DEFAULT 'Pacifica'");
  addColumnIfNotExists("automatic_sessions", "tpEst", "TEXT");
  addColumnIfNotExists("automatic_sessions", "initialDrainMl", "INTEGER");
  addColumnIfNotExists("automatic_sessions", "startDate", "TEXT");
  addColumnIfNotExists("automatic_sessions", "endDate", "TEXT");
  addColumnIfNotExists("automatic_sessions", "dateSource", "TEXT DEFAULT 'manual'");
  addColumnIfNotExists("automatic_session_photos", "takenAt", "TEXT");
  addColumnIfNotExists("automatic_session_photos", "dateSource", "TEXT");
}

export function resetAllData() {
  db.withTransactionSync(() => {
    db.runSync("DELETE FROM automatic_session_cycles");
    db.runSync("DELETE FROM automatic_session_photos");
    db.runSync("DELETE FROM automatic_sessions");
    db.runSync("DELETE FROM exchanges");
    db.runSync("DELETE FROM daily_records");
  });
}
