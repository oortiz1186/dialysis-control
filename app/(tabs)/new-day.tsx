import { db } from "@/lib/database/db";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const inputProps = {
  placeholderTextColor: "#6B7280",
};

export default function NewDayScreen() {
  const today = useMemo(() => new Date().toLocaleDateString("es-MX"), []);
  const [date, setDate] = useState(today);
  const [weightKg, setWeightKg] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [urineMl, setUrineMl] = useState("");
  const [plannedExchanges, setPlannedExchanges] = useState("4");

  const saveDailyRecord = () => {
    const id = Date.now().toString();

    db.runSync(
      `INSERT INTO daily_records
        (id, date, weightKg, systolic, diastolic, globalBalance, plannedExchanges, urineMl)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        date,
        Number(weightKg) || null,
        Number(systolic) || null,
        Number(diastolic) || null,
        0,
        Number(plannedExchanges) || 4,
        Number(urineMl) || null,
      ],
    );

    Alert.alert("Guardado", "Registro del día creado correctamente.");
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Nuevo registro</Text>
      <Text style={styles.subtitle}>Selecciona el tipo de diálisis que vas a registrar.</Text>

      <View style={styles.modeCard}>
        <Text style={styles.modeTitle}>Diálisis automática</Text>
        <Text style={styles.modeText}>Registra el resultado final de la cicladora.</Text>
        <Pressable style={styles.automaticButton} onPress={() => router.push("/automatic-dialysis")}>
          <Text style={styles.automaticButtonText}>Registrar cicladora</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Diálisis manual</Text>
      <TextInput {...inputProps} style={styles.input} value={date} onChangeText={setDate} placeholder="Fecha" />
      <TextInput {...inputProps} style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="Peso kg" keyboardType="decimal-pad" />
      <TextInput {...inputProps} style={styles.input} value={systolic} onChangeText={setSystolic} placeholder="Presión sistólica" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={diastolic} onChangeText={setDiastolic} placeholder="Presión diastólica" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={urineMl} onChangeText={setUrineMl} placeholder="Orina total del día (ml)" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={plannedExchanges} onChangeText={setPlannedExchanges} placeholder="Intercambios programados" keyboardType="numeric" />

      <Pressable style={styles.button} onPress={saveDailyRecord}>
        <Text style={styles.buttonText}>Crear día manual</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 20, paddingBottom: 48 },
  title: { color: "#111827", fontSize: 30, fontWeight: "800", marginBottom: 6 },
  subtitle: { color: "#4B5563", fontSize: 16, marginBottom: 18 },
  sectionTitle: { color: "#111827", fontSize: 20, fontWeight: "800", marginBottom: 12 },
  modeCard: { backgroundColor: "#EFF6FF", borderWidth: 1, borderColor: "#BFDBFE", padding: 16, borderRadius: 16, marginBottom: 20 },
  modeTitle: { color: "#1E3A8A", fontSize: 18, fontWeight: "800", marginBottom: 4 },
  modeText: { color: "#374151", fontSize: 15, marginBottom: 12 },
  automaticButton: { backgroundColor: "#1D4ED8", padding: 14, borderRadius: 12, alignItems: "center" },
  automaticButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  input: { backgroundColor: "#FFFFFF", color: "#111827", borderWidth: 1, borderColor: "#D1D5DB", paddingHorizontal: 14, paddingVertical: 13, borderRadius: 12, marginBottom: 12, fontSize: 16 },
  button: { backgroundColor: "#2563EB", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
});
