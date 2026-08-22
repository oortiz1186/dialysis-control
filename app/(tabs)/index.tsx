import { Ionicons } from "@expo/vector-icons";
import { db } from "@/lib/database/db";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AutomaticSession = {
  id: string;
  startDate: string | null;
  endDate: string | null;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  cycles: number | null;
  ultrafiltrationMl: number | null;
};

type DailyRecord = {
  id: string;
  date: string;
  globalBalance: number | null;
  plannedExchanges: number | null;
};

export default function DashboardScreen() {
  const [automatic, setAutomatic] = useState<AutomaticSession | null>(null);
  const [manual, setManual] = useState<DailyRecord | null>(null);
  const [manualCount, setManualCount] = useState(0);

  const load = () => {
    const lastAutomatic = db.getFirstSync<AutomaticSession>(`
      SELECT id, startDate, endDate, date, startTime, endTime, cycles, ultrafiltrationMl
      FROM automatic_sessions
      ORDER BY createdAt DESC
      LIMIT 1
    `);
    setAutomatic(lastAutomatic ?? null);

    const lastManual = db.getFirstSync<DailyRecord>(`
      SELECT id, date, globalBalance, plannedExchanges
      FROM daily_records
      ORDER BY id DESC
      LIMIT 1
    `);
    setManual(lastManual ?? null);

    if (lastManual) {
      const result = db.getFirstSync<{ total: number }>(
        `SELECT COUNT(*) AS total FROM exchanges WHERE dailyRecordId = ?`,
        [lastManual.id],
      );
      setManualCount(result?.total ?? 0);
    } else {
      setManualCount(0);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );

  const autoStartDate = automatic?.startDate || automatic?.date || "—";
  const autoEndDate = automatic?.endDate || automatic?.date || "—";
  const hasRecent = Boolean(automatic || manual);

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={styles.brandIcon}>
            <Ionicons name="water" size={25} color="#FFFFFF" />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.title}>Control DP</Text>
            <Text style={styles.subtitle}>Tu registro diario, sin complicaciones</Text>
          </View>
        </View>

        <Text style={styles.sectionEyebrow}>REGISTRAR</Text>

        <Pressable style={styles.primaryAction} onPress={() => router.push("/automatic-dialysis")}>
          <View style={styles.actionIconPrimary}>
            <Ionicons name="camera" size={26} color="#FFFFFF" />
          </View>
          <View style={styles.actionTextWrap}>
            <Text style={styles.primaryActionTitle}>Diálisis automática</Text>
            <Text style={styles.primaryActionText}>Toma fotos de Pacifica o elige fotos anteriores</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#FFFFFF" />
        </Pressable>

        <Pressable style={styles.secondaryAction} onPress={() => router.push("/(tabs)/new-day")}>
          <View style={styles.actionIconSecondary}>
            <Ionicons name="water-outline" size={25} color="#1D4ED8" />
          </View>
          <View style={styles.actionTextWrap}>
            <Text style={styles.secondaryActionTitle}>Diálisis manual</Text>
            <Text style={styles.secondaryActionText}>Crea el día y registra tus intercambios</Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#64748B" />
        </Pressable>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Último registro</Text>
          {hasRecent && (
            <Pressable onPress={() => router.push("/(tabs)/history")}>
              <Text style={styles.link}>Ver historial</Text>
            </Pressable>
          )}
        </View>

        {automatic ? (
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryIcon}>
                <Ionicons name="moon-outline" size={21} color="#1D4ED8" />
              </View>
              <View style={styles.summaryHeadingWrap}>
                <Text style={styles.summaryType}>Automática · Pacifica</Text>
                <Text style={styles.summaryDate}>
                  {autoStartDate === autoEndDate ? autoStartDate : `${autoStartDate} → ${autoEndDate}`}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>UF total</Text>
                <Text style={styles.metricValue}>
                  {automatic.ultrafiltrationMl ?? "—"}
                  {automatic.ultrafiltrationMl !== null && automatic.ultrafiltrationMl !== undefined ? " ml" : ""}
                </Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Ciclos</Text>
                <Text style={styles.metricValue}>{automatic.cycles ?? "—"}</Text>
              </View>
            </View>

            {(automatic.startTime || automatic.endTime) && (
              <Text style={styles.timeText}>
                {automatic.startTime || "—"} → {automatic.endTime || "—"}
              </Text>
            )}
          </View>
        ) : manual ? (
          <View style={styles.summaryCard}>
            <View style={styles.summaryTopRow}>
              <View style={styles.summaryIcon}>
                <Ionicons name="water-outline" size={21} color="#1D4ED8" />
              </View>
              <View style={styles.summaryHeadingWrap}>
                <Text style={styles.summaryType}>Diálisis manual</Text>
                <Text style={styles.summaryDate}>{manual.date}</Text>
              </View>
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Intercambios</Text>
                <Text style={styles.metricValue}>{manualCount}/{manual.plannedExchanges ?? 4}</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metric}>
                <Text style={styles.metricLabel}>Balance</Text>
                <Text style={styles.metricValue}>{manual.globalBalance ?? 0} ml</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Ionicons name="document-text-outline" size={28} color="#64748B" />
            <Text style={styles.emptyTitle}>Aún no hay registros</Text>
            <Text style={styles.emptyText}>Elige arriba cómo quieres registrar tu siguiente tratamiento.</Text>
          </View>
        )}

        <View style={styles.quickRow}>
          <Pressable style={styles.quickCard} onPress={() => router.push("/(tabs)/history")}>
            <Ionicons name="time-outline" size={23} color="#334155" />
            <Text style={styles.quickText}>Historial</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push("/(tabs)/reports")}>
            <Ionicons name="bar-chart-outline" size={23} color="#334155" />
            <Text style={styles.quickText}>Reportes</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#F8FAFC" },
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  brandIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: "#2563EB", alignItems: "center", justifyContent: "center", marginRight: 13 },
  headerText: { flex: 1 },
  title: { color: "#0F172A", fontSize: 28, fontWeight: "900" },
  subtitle: { color: "#64748B", fontSize: 14, marginTop: 2 },
  sectionEyebrow: { color: "#64748B", fontSize: 12, fontWeight: "800", letterSpacing: 1.1, marginBottom: 10 },
  primaryAction: { backgroundColor: "#2563EB", borderRadius: 20, padding: 17, flexDirection: "row", alignItems: "center", marginBottom: 12 },
  secondaryAction: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 17, flexDirection: "row", alignItems: "center", marginBottom: 28, borderWidth: 1, borderColor: "#E2E8F0" },
  actionIconPrimary: { width: 46, height: 46, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center", marginRight: 13 },
  actionIconSecondary: { width: 46, height: 46, borderRadius: 14, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center", marginRight: 13 },
  actionTextWrap: { flex: 1, paddingRight: 8 },
  primaryActionTitle: { color: "#FFFFFF", fontSize: 18, fontWeight: "900", marginBottom: 3 },
  primaryActionText: { color: "#DBEAFE", fontSize: 13, lineHeight: 18 },
  secondaryActionTitle: { color: "#0F172A", fontSize: 18, fontWeight: "900", marginBottom: 3 },
  secondaryActionText: { color: "#64748B", fontSize: 13, lineHeight: 18 },
  sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  sectionTitle: { color: "#0F172A", fontSize: 19, fontWeight: "900" },
  link: { color: "#2563EB", fontSize: 14, fontWeight: "800" },
  summaryCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 18, borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 14 },
  summaryTopRow: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  summaryIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center", marginRight: 11 },
  summaryHeadingWrap: { flex: 1 },
  summaryType: { color: "#0F172A", fontSize: 16, fontWeight: "900" },
  summaryDate: { color: "#64748B", fontSize: 13, marginTop: 2 },
  metricsRow: { flexDirection: "row", alignItems: "stretch" },
  metric: { flex: 1 },
  metricDivider: { width: 1, backgroundColor: "#E2E8F0", marginHorizontal: 16 },
  metricLabel: { color: "#64748B", fontSize: 12, fontWeight: "700", marginBottom: 4 },
  metricValue: { color: "#0F172A", fontSize: 22, fontWeight: "900" },
  timeText: { color: "#475569", marginTop: 14, fontSize: 14, fontWeight: "700" },
  emptyCard: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 22, borderWidth: 1, borderColor: "#E2E8F0", alignItems: "center", marginBottom: 14 },
  emptyTitle: { color: "#0F172A", fontSize: 16, fontWeight: "900", marginTop: 9 },
  emptyText: { color: "#64748B", textAlign: "center", lineHeight: 19, marginTop: 4 },
  quickRow: { flexDirection: "row", gap: 12, marginTop: 4 },
  quickCard: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 16, paddingVertical: 16, alignItems: "center", borderWidth: 1, borderColor: "#E2E8F0" },
  quickText: { color: "#334155", fontSize: 13, fontWeight: "800", marginTop: 6 },
});
