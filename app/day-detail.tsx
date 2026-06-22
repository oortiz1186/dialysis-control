import { db } from "@/lib/database/db";
import {
    formatBalance,
    getBalanceStatus,
    getDayName,
} from "@/lib/utils/formatters";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

type DailyRecord = {
  id: string;
  date: string;
  weightKg: number | null;
  systolic: number | null;
  diastolic: number | null;
  globalBalance: number;
  plannedExchanges: number | null;
};

type Exchange = {
  id: string;
  exchangeNumber: number;
  concentration: string | null;

  medicationIp: string | null;

  drainStartTime: string | null;
  drainEndTime: string | null;
  drainAmount: number | null;

  fillStartTime: string | null;
  fillEndTime: string | null;
  fillAmount: number | null;

  appearance: string | null;
  observations: string | null;

  partialBalance: number | null;
};

export default function DayDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [record, setRecord] = useState<DailyRecord | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);

  const loadData = () => {
    const day = db.getFirstSync<DailyRecord>(
      `SELECT * FROM daily_records WHERE id = ?`,
      [id],
    );

    const exchangeRows = db.getAllSync<Exchange>(
      `SELECT * FROM exchanges WHERE dailyRecordId = ? ORDER BY exchangeNumber ASC`,
      [id],
    );

    setRecord(day ?? null);
    setExchanges(exchangeRows);
  };

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [id]),
  );

  if (!record) {
    return (
      <View style={styles.container}>
        <Text>No se encontró el registro.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Detalle del día</Text>

      <View style={styles.card}>
        <Text style={styles.date}>{record.date}</Text>
        <Text>{getDayName(record.date)}</Text>
        <Text>Peso: {record.weightKg ?? "-"} kg</Text>
        <Text>
          TA: {record.systolic ?? "-"}/{record.diastolic ?? "-"}
        </Text>
        <Text style={styles.balance}>
          Balance global: {formatBalance(record.globalBalance)}
        </Text>
        <Text>
          Baños registrados: {exchanges.length}/{record.plannedExchanges ?? 4}
        </Text>
      </View>

      {exchanges.length >= (record.plannedExchanges ?? 4) ? (
        <View style={styles.completedCard}>
          <Text style={styles.completedText}>✅ Tratamiento completado</Text>
        </View>
      ) : (
        <Pressable
          style={styles.button}
          onPress={() =>
            router.push(`/add-exchange?dailyRecordId=${record.id}`)
          }
        >
          <Text style={styles.buttonText}>+ Registrar baño</Text>
        </Pressable>
      )}

      <FlatList
        data={exchanges}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>Aún no hay baños registrados.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.exchangeCard}>
            <Text style={styles.exchangeTitle}>Baño {item.exchangeNumber}</Text>

            <Text style={styles.sectionLabel}>Drenado</Text>
            <Text style={styles.text}>
              {item.drainStartTime || "--:--"} - {item.drainEndTime || "--:--"}
            </Text>
            <Text style={styles.amount}>{item.drainAmount ?? 0} ml</Text>

            <Text style={styles.sectionLabel}>Infusión</Text>
            <Text style={styles.text}>
              {item.fillStartTime || "--:--"} - {item.fillEndTime || "--:--"}
            </Text>
            <Text style={styles.amount}>{item.fillAmount ?? 0} ml</Text>

            <Text style={styles.sectionLabel}>Bolsa</Text>
            <Text style={styles.text}>{item.concentration ?? "-"}%</Text>

            <Text style={styles.sectionLabel}>Medicamento IP</Text>
            <Text style={styles.text}>
              {item.medicationIp || "Sin medicamento"}
            </Text>

            <Text style={styles.sectionLabel}>Aspecto</Text>
            <Text style={styles.text}>{item.appearance ?? "-"}</Text>

            {item.observations ? (
              <>
                <Text style={styles.sectionLabel}>Observaciones</Text>
                <Text style={styles.text}>{item.observations}</Text>
              </>
            ) : null}

            <View style={styles.balanceBox}>
              <Text style={styles.sectionLabel}>Balance parcial</Text>
              <Text
                style={[
                  styles.partial,
                  { color: getBalanceStatus(item.partialBalance).color },
                ]}
              >
                {formatBalance(item.partialBalance)}
              </Text>
              <Text
                style={{ color: getBalanceStatus(item.partialBalance).color }}
              >
                {getBalanceStatus(item.partialBalance).text}
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7FA", padding: 20 },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 16 },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  date: { fontSize: 20, fontWeight: "700", marginBottom: 8 },
  balance: { fontSize: 18, fontWeight: "700", marginTop: 8 },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  buttonText: { color: "white", fontSize: 17, fontWeight: "700" },
  empty: { textAlign: "center", color: "#666", marginTop: 30 },
  exchangeCard: {
    backgroundColor: "white",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  exchangeTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
  partial: { fontWeight: "700", marginTop: 6 },
  completedCard: {
    backgroundColor: "#DCFCE7",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 16,
  },
  completedText: {
    color: "#166534",
    fontSize: 17,
    fontWeight: "700",
  },

  sectionLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#555",
    marginTop: 10,
  },
  text: {
    fontSize: 16,
    color: "#333",
    marginTop: 2,
  },
  amount: {
    fontSize: 20,
    fontWeight: "700",
    marginTop: 2,
  },
  balanceBox: {
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
});
