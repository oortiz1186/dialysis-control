import { db } from "@/lib/database/db";
import { formatBalance, getBalanceStatus } from "@/lib/utils/formatters";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    Dimensions,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { LineChart } from "react-native-chart-kit";
import { exportDialysisExcel } from "../../lib/services/exportExcel";
const [period, setPeriod] = useState<"all" | "7days" | "30days" | "month">(
  "all",
);

type ReportSummary = {
  totalDays: number;
  totalExchanges: number;
  totalBalance: number;
  totalUrine: number;
  averageWeight: number | null;
  averageSystolic: number | null;
  averageDiastolic: number | null;
};
type DailyBalanceChart = {
  label: string;
  balance: number;
};

type Period = "all" | "7days" | "30days" | "month";

function parseDate(dateText: string) {
  const [day, month, year] = dateText.split("/").map(Number);
  return new Date(year, month - 1, day);
}

function isDateInPeriod(dateText: string, period: Period) {
  if (period === "all") return true;

  const date = parseDate(dateText);
  const today = new Date();

  if (period === "7days") {
    const limit = new Date();
    limit.setDate(today.getDate() - 7);
    return date >= limit;
  }

  if (period === "30days") {
    const limit = new Date();
    limit.setDate(today.getDate() - 30);
    return date >= limit;
  }

  if (period === "month") {
    return (
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  }

  return true;
}

export default function ReportsScreen() {
  const [period, setPeriod] = useState<Period>("all");
  const [summary, setSummary] = useState<ReportSummary>({
    totalDays: 0,
    totalExchanges: 0,
    totalBalance: 0,
    totalUrine: 0,
    averageWeight: null,
    averageSystolic: null,
    averageDiastolic: null,
  });
  const [dailyBalances, setDailyBalances] = useState<DailyBalanceChart[]>([]);

  const loadReport = () => {
    const days = db.getAllSync<{
      id: string;
      date: string;
      weightKg: number | null;
      systolic: number | null;
      diastolic: number | null;
      urineMl: number | null;
    }>(`
      SELECT id, date, weightKg, systolic, diastolic, urineMl
      FROM daily_records
    `);

    const filteredDays = days.filter((day) => isDateInPeriod(day.date, period));

    const filteredDayIds = filteredDays.map((day) => day.id);

    let totalBalance = 0;
    let totalExchanges = 0;

    if (filteredDayIds.length > 0) {
      const placeholders = filteredDayIds.map(() => "?").join(",");

      const balanceResult = db.getFirstSync<{ totalBalance: number | null }>(
        `SELECT SUM(partialBalance) as totalBalance
     FROM exchanges
     WHERE dailyRecordId IN (${placeholders})`,
        filteredDayIds,
      );

      const exchangeResult = db.getFirstSync<{ totalExchanges: number }>(
        `SELECT COUNT(*) as totalExchanges
     FROM exchanges
     WHERE dailyRecordId IN (${placeholders})`,
        filteredDayIds,
      );

      totalBalance = balanceResult?.totalBalance ?? 0;
      totalExchanges = exchangeResult?.totalExchanges ?? 0;
    }

    const validWeights = filteredDays
      .map((d) => d.weightKg)
      .filter((v): v is number => v !== null);

    const validSystolic = filteredDays
      .map((d) => d.systolic)
      .filter((v): v is number => v !== null);

    const validDiastolic = filteredDays
      .map((d) => d.diastolic)
      .filter((v): v is number => v !== null);

    const totalUrine = filteredDays.reduce(
      (sum, day) => sum + (day.urineMl ?? 0),
      0,
    );
    const chartData: DailyBalanceChart[] = filteredDays.map((day) => {
      const result = db.getFirstSync<{ total: number | null }>(
        `SELECT SUM(partialBalance) as total
     FROM exchanges
     WHERE dailyRecordId = ?`,
        [day.id],
      );

      return {
        label: day.date.substring(0, 5),
        balance: result?.total ?? 0,
      };
    });

    setDailyBalances(chartData);

    setSummary({
      totalDays: filteredDays.length,
      totalExchanges,
      totalBalance,
      totalUrine,
      averageWeight:
        validWeights.length > 0
          ? validWeights.reduce((a, b) => a + b, 0) / validWeights.length
          : null,
      averageSystolic:
        validSystolic.length > 0
          ? validSystolic.reduce((a, b) => a + b, 0) / validSystolic.length
          : null,
      averageDiastolic:
        validDiastolic.length > 0
          ? validDiastolic.reduce((a, b) => a + b, 0) / validDiastolic.length
          : null,
    });
  };

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [period]),
  );

  const balanceStatus = getBalanceStatus(summary.totalBalance);

  const reportAlerts: string[] = [];

  if (summary.totalBalance >= 1000) {
    reportAlerts.push("🔴 Retención acumulada importante.");
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Reportes</Text>
      <Text style={styles.subtitle}>Resumen general</Text>

      {reportAlerts.map((alert, index) => (
        <View key={index} style={styles.alertCard}>
          <Text style={styles.alertText}>{alert}</Text>
        </View>
      ))}

      <View style={styles.filterRow}>
        <Pressable
          style={[
            styles.filterButton,
            period === "all" && styles.filterSelected,
          ]}
          onPress={() => setPeriod("all")}
        >
          <Text>Todo</Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterButton,
            period === "7days" && styles.filterSelected,
          ]}
          onPress={() => setPeriod("7days")}
        >
          <Text>7 días</Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterButton,
            period === "30days" && styles.filterSelected,
          ]}
          onPress={() => setPeriod("30days")}
        >
          <Text>30 días</Text>
        </Pressable>

        <Pressable
          style={[
            styles.filterButton,
            period === "month" && styles.filterSelected,
          ]}
          onPress={() => setPeriod("month")}
        >
          <Text>Mes</Text>
        </Pressable>
      </View>

      <View style={styles.mainCard}>
        <Text style={styles.cardLabel}>Balance acumulado</Text>
        <Text style={[styles.balance, { color: balanceStatus.color }]}>
          {formatBalance(summary.totalBalance)}
        </Text>
        <Text style={[styles.status, { color: balanceStatus.color }]}>
          {balanceStatus.text}
        </Text>
      </View>

      {dailyBalances.length > 0 && (
        <View style={styles.chartCard}>
          <Text style={styles.noteTitle}>Balance por día</Text>

          <LineChart
            data={{
              labels: dailyBalances.map((item) => item.label),
              datasets: [
                {
                  data: dailyBalances.map((item) => item.balance),
                },
              ],
            }}
            width={Dimensions.get("window").width - 56}
            height={220}
            yAxisSuffix=" ml"
            chartConfig={{
              backgroundGradientFrom: "#ffffff",
              backgroundGradientTo: "#ffffff",
              decimalPlaces: 0,
              color: () => "#2563EB",
              labelColor: () => "#555",
            }}
            bezier
            style={styles.chart}
          />
        </View>
      )}

      <View style={styles.grid}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Días registrados</Text>
          <Text style={styles.cardValue}>{summary.totalDays}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Baños registrados</Text>
          <Text style={styles.cardValue}>{summary.totalExchanges}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Orina total</Text>
          <Text style={styles.cardValue}>{summary.totalUrine} ml</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Peso promedio</Text>
          <Text style={styles.cardValue}>
            {summary.averageWeight
              ? `${summary.averageWeight.toFixed(1)} kg`
              : "-"}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>TA promedio</Text>
          <Text style={styles.cardValue}>
            {summary.averageSystolic && summary.averageDiastolic
              ? `${Math.round(summary.averageSystolic)}/${Math.round(summary.averageDiastolic)} mmHg`
              : "-"}
          </Text>
        </View>
      </View>

      <Pressable style={styles.exportButton} onPress={exportDialysisExcel}>
        <Text style={styles.exportButtonText}>Exportar Excel</Text>
      </Pressable>

      <View style={styles.noteCard}>
        <Text style={styles.noteTitle}>Siguiente paso</Text>
        <Text style={styles.noteText}>
          Este resumen será la base para exportar a Excel e imprimir reportes.
        </Text>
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
    marginBottom: 6,
  },
  balance: {
    fontSize: 42,
    fontWeight: "900",
    marginBottom: 6,
  },
  status: {
    fontSize: 16,
    fontWeight: "700",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 16,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    width: "48%",
  },
  cardValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  noteCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginBottom: 40,
  },
  noteTitle: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 8,
  },
  noteText: {
    fontSize: 16,
    color: "#555",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 16,
  },

  filterButton: {
    backgroundColor: "white",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },

  filterSelected: {
    backgroundColor: "#DBEAFE",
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
  chartCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },

  chart: {
    borderRadius: 12,
    marginTop: 8,
  },
  exportButton: {
    backgroundColor: "#16A34A",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 16,
  },

  exportButtonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
  },
});
