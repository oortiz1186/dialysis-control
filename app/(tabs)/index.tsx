import { db } from "@/lib/database/db";
import {
  formatBalance,
  getBalanceStatus,
  getDayName,
} from "@/lib/utils/formatters";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type DailyRecord = {
  id: string;
  date: string;
  weightKg: number | null;
  systolic: number | null;
  diastolic: number | null;
  globalBalance: number;
  plannedExchanges: number | null;
  urineMl: number | null;
  //temperature: number | null;
};

type LastExchange = {
  drainAmount: number | null;
  fillAmount: number | null;
  partialBalance: number | null;
  appearance: string | null;
};

export default function DashboardScreen() {
  const [record, setRecord] = useState<DailyRecord | null>(null);
  const [exchangeCount, setExchangeCount] = useState(0);
  const [lastExchange, setLastExchange] = useState<LastExchange | null>(null);

  const loadDashboard = () => {
    const lastDay = db.getFirstSync<DailyRecord>(`
      SELECT *
      FROM daily_records
      ORDER BY id DESC
      LIMIT 1
    `);

    setRecord(lastDay ?? null);

    if (!lastDay) {
      setExchangeCount(0);
      setLastExchange(null);
      return;
    }

    const countResult = db.getFirstSync<{ total: number }>(
      `SELECT COUNT(*) as total
       FROM exchanges
       WHERE dailyRecordId = ?`,
      [lastDay.id],
    );

    setExchangeCount(countResult?.total ?? 0);

    const lastExchangeResult = db.getFirstSync<LastExchange>(
      `SELECT drainAmount, fillAmount, partialBalance, appearance
       FROM exchanges
       WHERE dailyRecordId = ?
       ORDER BY exchangeNumber DESC
       LIMIT 1`,
      [lastDay.id],
    );

    setLastExchange(lastExchangeResult ?? null);
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, []),
  );

  if (!record) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.title}>Control DP</Text>
        <Text style={styles.emptyText}>Aún no hay registros.</Text>

        <Pressable
          style={styles.button}
          onPress={() => router.push("/new-day")}
        >
          <Text style={styles.buttonText}>Crear primer día</Text>
        </Pressable>
      </View>
    );
  }

  const planned = record.plannedExchanges ?? 4;
  const isCompleted = exchangeCount >= planned;

  const progressPercent = planned > 0 ? exchangeCount / planned : 0;

  const progressBlocks = Array.from({ length: planned }, (_, index) =>
    index < exchangeCount ? "■" : "□",
  );

  const balanceStatus = getBalanceStatus(record.globalBalance);

  const alerts: string[] = [];

  if (record.globalBalance >= 1000) {
    alerts.push("🔴 Retención acumulada importante.");
  }

  const appearance = lastExchange?.appearance?.toLowerCase();

  if (appearance === "turbio") {
    alerts.push("🔴 Líquido turbio. Contacte a nefrología.");
  }

  if (appearance === "hemático" || appearance === "hematico") {
    alerts.push("🔴 Drenado hemático. Regístrelo y avise si persiste.");
  }

  if ((record.urineMl ?? 0) > 0 && (record.urineMl ?? 0) < 300) {
    alerts.push("🟡 Orina baja registrada.");
  }

  if (!isCompleted) {
    alerts.push("🟡 Tratamiento pendiente.");
  } else {
    alerts.push("🟢 Tratamiento completado.");
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Control DP</Text>
      <Text style={styles.subtitle}>Dashboard clínico</Text>
      {alerts.map((alert, index) => (
        <View key={index} style={styles.alertCard}>
          <Text style={styles.alertText}>{alert}</Text>
        </View>
      ))}

      <View style={styles.mainCard}>
        <Text style={styles.cardLabel}>Último día registrado</Text>
        <Text style={styles.date}>{record.date}</Text>
        <Text style={styles.dayName}>{getDayName(record.date)}</Text>

        <Text style={styles.cardLabel}>Balance global</Text>
        <Text style={styles.globalBalance}>
          {formatBalance(record.globalBalance)}
        </Text>
        <Text style={[styles.balanceStatus, { color: balanceStatus.color }]}>
          {balanceStatus.text}
        </Text>
      </View>

      <View style={styles.progressCard}>
        <Text style={styles.cardLabel}>Progreso del tratamiento</Text>
        <Text style={styles.progressText}>{progressBlocks.join(" ")}</Text>
        <Text style={styles.infoText}>
          {exchangeCount} de {planned} baños registrados
        </Text>
      </View>

      <View style={styles.grid}>
        <View style={styles.smallCard}>
          <Text style={styles.cardLabel}>Baños</Text>
          <Text style={styles.cardValue}>
            {exchangeCount}/{planned}
          </Text>
        </View>

        <View style={styles.smallCard}>
          <Text style={styles.cardLabel}>Peso</Text>
          <Text style={styles.cardValue}>{record.weightKg ?? "-"} kg</Text>
        </View>

        <View style={styles.smallCard}>
          <Text style={styles.cardLabel}>TA</Text>
          <Text style={styles.cardValue}>
            {record.systolic ?? "-"}/{record.diastolic ?? "-"}
          </Text>
        </View>

        <View style={styles.smallCard}>
          <Text style={styles.cardLabel}>Último drenado</Text>
          <Text style={styles.cardValue}>
            {lastExchange?.drainAmount ?? "-"} ml
          </Text>
        </View>

        <View style={styles.smallCard}>
          <Text style={styles.cardLabel}>Orina</Text>
          <Text style={styles.cardValue}>{record.urineMl ?? "-"} ml</Text>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.cardLabel}>Último intercambio</Text>
          <Text style={styles.infoText}>
            Entró: {lastExchange?.fillAmount ?? "-"} ml
          </Text>
          <Text style={styles.infoText}>
            Balance:{" "}
            {lastExchange ? formatBalance(lastExchange.partialBalance) : "-"}
          </Text>
          <Text style={styles.infoText}>
            Aspecto: {lastExchange?.appearance ?? "-"}
          </Text>
        </View>

        <Pressable
          style={styles.button}
          onPress={() => router.push(`/day-detail?id=${record.id}`)}
        >
          <Text style={styles.buttonText}>Ver detalle del día</Text>
        </Pressable>

        {!isCompleted && (
          <Pressable
            style={styles.secondaryButton}
            onPress={() =>
              router.push(`/add-exchange?dailyRecordId=${record.id}`)
            }
          >
            <Text style={styles.secondaryButtonText}>
              Registrar siguiente baño
            </Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
    padding: 20,
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: "#F5F7FA",
    padding: 20,
    justifyContent: "center",
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: "#666",
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
    marginBottom: 20,
  },
  mainCard: {
    backgroundColor: "white",
    borderRadius: 20,
    padding: 22,
    marginBottom: 16,
  },
  cardLabel: {
    fontSize: 14,
    color: "#666",
    fontWeight: "700",
    marginBottom: 4,
  },
  date: {
    fontSize: 22,
    fontWeight: "800",
    marginBottom: 18,
  },
  globalBalance: {
    fontSize: 44,
    fontWeight: "900",
    marginBottom: 10,
  },
  status: {
    fontSize: 17,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  smallCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    width: "48%",
  },
  cardValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  infoCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },
  infoText: {
    fontSize: 16,
    marginTop: 4,
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 12,
  },
  buttonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
  },
  secondaryButton: {
    backgroundColor: "white",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 40,
  },
  secondaryButtonText: {
    color: "#2563EB",
    fontSize: 17,
    fontWeight: "700",
  },
  alertCard: {
    backgroundColor: "#FFF7ED",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  alertText: {
    fontSize: 15,
    fontWeight: "700",
  },
  balanceStatus: {
    fontSize: 16,
    fontWeight: "700",
    color: "#555",
    marginBottom: 8,
  },

  progressCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
  },

  progressText: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 3,
    marginVertical: 8,
  },
  dayName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#666",
    marginBottom: 18,
  },
});
