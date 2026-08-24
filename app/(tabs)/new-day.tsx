import { Ionicons } from "@expo/vector-icons";
import { db } from "@/lib/database/db";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

const inputProps = { placeholderTextColor: "#94A3B8" };

export default function NewDayScreen() {
  const today = useMemo(() => new Date().toLocaleDateString("es-MX"), []);
  const [date, setDate] = useState(today);
  const [plannedExchanges, setPlannedExchanges] = useState("4");
  const [showMore, setShowMore] = useState(false);
  const [weightKg, setWeightKg] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [urineMl, setUrineMl] = useState("");

  const saveDailyRecord = () => {
    if (!date.trim()) {
      Alert.alert("Falta la fecha", "Captura la fecha del registro.");
      return;
    }

    const id = Date.now().toString();
    db.runSync(
      `INSERT INTO daily_records
        (id, date, weightKg, systolic, diastolic, globalBalance, plannedExchanges, urineMl)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        date.trim(),
        Number(weightKg) || null,
        Number(systolic) || null,
        Number(diastolic) || null,
        0,
        Number(plannedExchanges) || 4,
        Number(urineMl) || null,
      ],
    );

    Alert.alert("Día creado", "Ya puedes registrar el primer intercambio.", [
      {
        text: "Registrar intercambio",
        onPress: () => router.push(`/add-exchange?dailyRecordId=${id}`),
      },
      { text: "Después", onPress: () => router.push("/(tabs)") },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={23} color="#0F172A" />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>Diálisis manual</Text>
          <Text style={styles.subtitle}>Crea el día y empieza a registrar intercambios</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Fecha</Text>
        <TextInput {...inputProps} style={styles.input} value={date} onChangeText={setDate} placeholder="21/08/2026" />

        <Text style={styles.label}>Intercambios programados</Text>
        <View style={styles.exchangeOptions}>
          {["3", "4", "5"].map((item) => (
            <Pressable
              key={item}
              style={[styles.exchangeChip, plannedExchanges === item && styles.exchangeChipActive]}
              onPress={() => setPlannedExchanges(item)}
            >
              <Text style={[styles.exchangeChipText, plannedExchanges === item && styles.exchangeChipTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <Pressable style={styles.moreButton} onPress={() => setShowMore((value) => !value)}>
        <View style={styles.moreLeft}>
          <Ionicons name="add-circle-outline" size={21} color="#475569" />
          <Text style={styles.moreText}>{showMore ? "Ocultar datos adicionales" : "Agregar peso, presión y orina"}</Text>
        </View>
        <Ionicons name={showMore ? "chevron-up" : "chevron-down"} size={20} color="#64748B" />
      </Pressable>

      {showMore && (
        <View style={styles.card}>
          <Text style={styles.label}>Peso</Text>
          <TextInput {...inputProps} style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="kg" keyboardType="decimal-pad" />

          <Text style={styles.label}>Presión arterial</Text>
          <View style={styles.row}>
            <TextInput {...inputProps} style={[styles.input, styles.half]} value={systolic} onChangeText={setSystolic} placeholder="Sistólica" keyboardType="numeric" />
            <TextInput {...inputProps} style={[styles.input, styles.half]} value={diastolic} onChangeText={setDiastolic} placeholder="Diastólica" keyboardType="numeric" />
          </View>

          <Text style={styles.label}>Orina del día</Text>
          <TextInput {...inputProps} style={styles.input} value={urineMl} onChangeText={setUrineMl} placeholder="ml" keyboardType="numeric" />
        </View>
      )}

      <Pressable style={styles.button} onPress={saveDailyRecord}>
        <Text style={styles.buttonText}>Crear día y continuar</Text>
        <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
      </Pressable>

      <Pressable style={styles.switchMode} onPress={() => router.push("/automatic-dialysis")}>
        <Ionicons name="camera-outline" size={20} color="#2563EB" />
        <Text style={styles.switchModeText}>¿Usaste cicladora? Registrar automática</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 44 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  backButton: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E2E8F0", marginRight: 12 },
  headerText: { flex: 1 },
  title: { color: "#0F172A", fontSize: 26, fontWeight: "900" },
  subtitle: { color: "#64748B", fontSize: 13, marginTop: 2, lineHeight: 18 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 17, borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 14 },
  label: { color: "#334155", fontSize: 13, fontWeight: "800", marginBottom: 7 },
  input: { backgroundColor: "#F8FAFC", color: "#0F172A", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 13, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 14, fontSize: 16 },
  exchangeOptions: { flexDirection: "row", gap: 10 },
  exchangeChip: { flex: 1, backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 13, paddingVertical: 13, alignItems: "center" },
  exchangeChipActive: { backgroundColor: "#EFF6FF", borderColor: "#2563EB" },
  exchangeChipText: { color: "#475569", fontSize: 17, fontWeight: "800" },
  exchangeChipTextActive: { color: "#1D4ED8" },
  moreButton: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 15, borderWidth: 1, borderColor: "#E2E8F0", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  moreLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  moreText: { color: "#475569", fontSize: 14, fontWeight: "800", marginLeft: 9 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  button: { backgroundColor: "#2563EB", borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  switchMode: { paddingVertical: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  switchModeText: { color: "#2563EB", fontSize: 14, fontWeight: "800" },
});
