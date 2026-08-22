import { Ionicons } from "@expo/vector-icons";
import { db, resetAllData } from "@/lib/database/db";
import * as FileSystem from "expo-file-system/legacy";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type HistoryItem =
  | {
      id: string;
      kind: "manual";
      sortKey: number;
      date: string;
      weightKg: number | null;
      systolic: number | null;
      diastolic: number | null;
      globalBalance: number;
      plannedExchanges: number | null;
      exchangeCount: number;
    }
  | {
      id: string;
      kind: "automatic";
      sortKey: number;
      startDate: string | null;
      endDate: string | null;
      date: string;
      startTime: string | null;
      endTime: string | null;
      cycles: number | null;
      ultrafiltrationMl: number | null;
      totalDrainMl: number | null;
      machineModel: string | null;
      photoCount: number;
    };

export default function HistoryScreen() {
  const [records, setRecords] = useState<HistoryItem[]>([]);

  const loadRecords = () => {
    const manualRows = db.getAllSync<any>(`
      SELECT
        d.id,
        d.date,
        d.weightKg,
        d.systolic,
        d.diastolic,
        d.globalBalance,
        d.plannedExchanges,
        (SELECT COUNT(*) FROM exchanges e WHERE e.dailyRecordId = d.id) AS exchangeCount
      FROM daily_records d
    `);

    const automaticRows = db.getAllSync<any>(`
      SELECT
        a.id,
        a.date,
        a.startDate,
        a.endDate,
        a.startTime,
        a.endTime,
        a.cycles,
        a.ultrafiltrationMl,
        a.totalDrainMl,
        a.machineModel,
        (SELECT COUNT(*) FROM automatic_session_photos p WHERE p.sessionId = a.id) AS photoCount
      FROM automatic_sessions a
    `);

    const combined: HistoryItem[] = [
      ...manualRows.map((row: any) => ({
        ...row,
        kind: "manual" as const,
        sortKey: Number(row.id) || 0,
      })),
      ...automaticRows.map((row: any) => ({
        ...row,
        kind: "automatic" as const,
        sortKey: Number(row.id) || 0,
      })),
    ].sort((a, b) => b.sortKey - a.sortKey);

    setRecords(combined);
  };

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, []),
  );

  const resetEverything = () => {
    Alert.alert(
      "Empezar desde cero",
      "Se borrarán todos los registros manuales y automáticos guardados dentro de Control DP. Las fotos originales de tu galería NO se borrarán.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar todo",
          style: "destructive",
          onPress: async () => {
            try {
              resetAllData();
              if (FileSystem.documentDirectory) {
                const folder = `${FileSystem.documentDirectory}automatic-sessions/`;
                const info = await FileSystem.getInfoAsync(folder);
                if (info.exists) {
                  await FileSystem.deleteAsync(folder, { idempotent: true });
                }
              }
              loadRecords();
              Alert.alert("Listo", "Control DP quedó sin registros guardados.");
            } catch (error) {
              console.error(error);
              Alert.alert("No se pudo borrar", "Inténtalo nuevamente.");
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.container}>
        <Text style={styles.title}>Historial</Text>
        <Text style={styles.subtitle}>Todos tus registros manuales y automáticos.</Text>

        <FlatList
          data={records}
          keyExtractor={(item) => `${item.kind}-${item.id}`}
          contentContainerStyle={records.length ? styles.list : styles.emptyList}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <Ionicons name="file-tray-outline" size={32} color="#64748B" />
              <Text style={styles.emptyTitle}>Aún no hay registros</Text>
              <Text style={styles.emptyText}>Cuando guardes una sesión aparecerá aquí.</Text>
            </View>
          }
          renderItem={({ item }) => {
            if (item.kind === "automatic") {
              const startDate = item.startDate || item.date;
              const endDate = item.endDate || item.date;
              const dateText = startDate === endDate ? startDate : `${startDate} → ${endDate}`;

              return (
                <View style={styles.card}>
                  <View style={styles.cardHeader}>
                    <View style={styles.iconWrapBlue}>
                      <Ionicons name="camera-outline" size={21} color="#1D4ED8" />
                    </View>
                    <View style={styles.cardHeaderText}>
                      <Text style={styles.type}>Automática · {item.machineModel || "Pacifica"}</Text>
                      <Text style={styles.date}>{dateText}</Text>
                    </View>
                  </View>

                  <View style={styles.metricsRow}>
                    <View style={styles.metric}>
                      <Text style={styles.metricLabel}>UF total</Text>
                      <Text style={styles.metricValue}>{item.ultrafiltrationMl ?? "—"}{item.ultrafiltrationMl != null ? " ml" : ""}</Text>
                    </View>
                    <View style={styles.metric}>
                      <Text style={styles.metricLabel}>Ciclos</Text>
                      <Text style={styles.metricValue}>{item.cycles ?? "—"}</Text>
                    </View>
                    <View style={styles.metric}>
                      <Text style={styles.metricLabel}>Fotos</Text>
                      <Text style={styles.metricValue}>{item.photoCount}</Text>
                    </View>
                  </View>

                  {(item.startTime || item.endTime) && (
                    <Text style={styles.detailText}>{item.startTime || "—"} → {item.endTime || "—"}</Text>
                  )}
                  {item.totalDrainMl != null && (
                    <Text style={styles.detailText}>Drenaje total: {item.totalDrainMl} ml</Text>
                  )}
                </View>
              );
            }

            return (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/day-detail?id=${item.id}`)}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.iconWrapSoft}>
                    <Ionicons name="water-outline" size={21} color="#1D4ED8" />
                  </View>
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.type}>Diálisis manual</Text>
                    <Text style={styles.date}>{item.date}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#94A3B8" />
                </View>

                <View style={styles.metricsRow}>
                  <View style={styles.metric}>
                    <Text style={styles.metricLabel}>Intercambios</Text>
                    <Text style={styles.metricValue}>{item.exchangeCount}/{item.plannedExchanges ?? 4}</Text>
                  </View>
                  <View style={styles.metric}>
                    <Text style={styles.metricLabel}>Balance</Text>
                    <Text style={styles.metricValue}>{item.globalBalance ?? 0} ml</Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListFooterComponent={
            <Pressable style={styles.resetButton} onPress={resetEverything}>
              <Ionicons name="trash-outline" size={18} color="#B91C1C" />
              <Text style={styles.resetText}>Borrar todos los registros</Text>
            </Pressable>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { flex: 1, backgroundColor: "#F8FAFC", paddingHorizontal: 20 },
  title: { color: "#0F172A", fontSize: 28, fontWeight: "900", marginTop: 8 },
  subtitle: { color: "#64748B", fontSize: 14, marginTop: 3, marginBottom: 18 },
  list: { paddingBottom: 30 },
  emptyList: { flexGrow: 1 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#E2E8F0" },
  cardHeader: { flexDirection: "row", alignItems: "center", marginBottom: 14 },
  cardHeaderText: { flex: 1 },
  iconWrapBlue: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#DBEAFE", alignItems: "center", justifyContent: "center", marginRight: 11 },
  iconWrapSoft: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center", marginRight: 11 },
  type: { color: "#0F172A", fontSize: 16, fontWeight: "900" },
  date: { color: "#64748B", fontSize: 13, marginTop: 2 },
  metricsRow: { flexDirection: "row", gap: 14 },
  metric: { flex: 1 },
  metricLabel: { color: "#64748B", fontSize: 11, fontWeight: "700", marginBottom: 3 },
  metricValue: { color: "#0F172A", fontSize: 17, fontWeight: "900" },
  detailText: { color: "#475569", fontSize: 13, marginTop: 10, fontWeight: "600" },
  emptyCard: { marginTop: 36, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 18, padding: 28, alignItems: "center" },
  emptyTitle: { color: "#0F172A", fontSize: 17, fontWeight: "900", marginTop: 10 },
  emptyText: { color: "#64748B", textAlign: "center", marginTop: 5 },
  resetButton: { marginTop: 20, marginBottom: 20, borderWidth: 1, borderColor: "#FECACA", backgroundColor: "#FEF2F2", borderRadius: 14, padding: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  resetText: { color: "#B91C1C", fontWeight: "800" },
});
