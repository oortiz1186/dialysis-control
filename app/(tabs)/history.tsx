import { db } from "@/lib/database/db";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

type DailyRecordRow = {
  id: string;
  date: string;
  weightKg: number | null;
  systolic: number | null;
  diastolic: number | null;
  globalBalance: number;
};

export default function HistoryScreen() {
  const [records, setRecords] = useState<DailyRecordRow[]>([]);

  const loadRecords = () => {
    const result = db.getAllSync<DailyRecordRow>(`
      SELECT *
      FROM daily_records
      ORDER BY date DESC
    `);

    setRecords(result);
  };

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, []),
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Historial</Text>

      <FlatList
        data={records}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          <Text style={styles.empty}>Aún no hay registros guardados.</Text>
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() => router.push(`/day-detail?id=${item.id}`)}
          >
            <Text style={styles.date}>{item.date}</Text>

            <Text style={styles.text}>Peso: {item.weightKg ?? "-"} kg</Text>

            <Text style={styles.text}>
              TA: {item.systolic ?? "-"}/{item.diastolic ?? "-"}
            </Text>

            <Text style={styles.balance}>
              Balance global: {item.globalBalance} ml
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F7FA",
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 20,
  },
  empty: {
    textAlign: "center",
    color: "#666",
    marginTop: 40,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
  },
  date: {
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
  },
  text: {
    fontSize: 16,
    color: "#444",
    marginBottom: 4,
  },
  balance: {
    fontSize: 16,
    fontWeight: "700",
    marginTop: 8,
  },
});
