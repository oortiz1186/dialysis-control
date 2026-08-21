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

export default function AutomaticDialysisScreen() {
  const today = useMemo(() => new Date().toLocaleDateString("es-MX"), []);
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [cycles, setCycles] = useState("");
  const [totalFillMl, setTotalFillMl] = useState("");
  const [totalDrainMl, setTotalDrainMl] = useState("");
  const [ultrafiltrationMl, setUltrafiltrationMl] = useState("");
  const [lastFillMl, setLastFillMl] = useState("");
  const [concentration, setConcentration] = useState("1.5");
  const [weightKg, setWeightKg] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [urineMl, setUrineMl] = useState("");
  const [observations, setObservations] = useState("");

  const save = () => {
    if (!date.trim()) {
      Alert.alert("Falta la fecha", "Captura la fecha del tratamiento.");
      return;
    }

    db.runSync(
      `INSERT INTO automatic_sessions (
        id, date, startTime, endTime, cycles, totalFillMl, totalDrainMl,
        ultrafiltrationMl, lastFillMl, concentration, weightKg, systolic,
        diastolic, urineMl, observations, source, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Date.now().toString(),
        date.trim(),
        startTime.trim() || null,
        endTime.trim() || null,
        Number(cycles) || null,
        Number(totalFillMl) || null,
        Number(totalDrainMl) || null,
        Number(ultrafiltrationMl) || null,
        Number(lastFillMl) || null,
        concentration,
        Number(weightKg) || null,
        Number(systolic) || null,
        Number(diastolic) || null,
        Number(urineMl) || null,
        observations.trim() || null,
        "manual",
        new Date().toISOString(),
      ],
    );

    Alert.alert("Guardado", "Tratamiento automático registrado correctamente.", [
      { text: "Aceptar", onPress: () => router.back() },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Diálisis automática</Text>
      <Text style={styles.subtitle}>
        Captura los resultados que muestra la cicladora al finalizar el tratamiento.
      </Text>

      <View style={styles.photoCard}>
        <Text style={styles.photoTitle}>Captura desde foto</Text>
        <Text style={styles.photoText}>
          La lectura automática por cámara quedará aquí. Primero validaremos con una foto real de tu pantalla para definir los campos y evitar lecturas incorrectas.
        </Text>
        <Pressable style={styles.disabledButton} disabled>
          <Text style={styles.disabledButtonText}>Analizar foto — próximamente</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Tratamiento</Text>
      <TextInput {...inputProps} style={styles.input} value={date} onChangeText={setDate} placeholder="Fecha" />
      <View style={styles.row}>
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={startTime} onChangeText={setStartTime} placeholder="Inicio 22:00" />
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={endTime} onChangeText={setEndTime} placeholder="Fin 06:00" />
      </View>
      <TextInput {...inputProps} style={styles.input} value={cycles} onChangeText={setCycles} placeholder="Número de ciclos" keyboardType="numeric" />

      <Text style={styles.label}>Concentración</Text>
      <View style={styles.options}>
        {["1.5", "2.5", "4.25"].map((item) => (
          <Pressable key={item} style={[styles.option, concentration === item && styles.optionSelected]} onPress={() => setConcentration(item)}>
            <Text style={[styles.optionText, concentration === item && styles.optionTextSelected]}>{item}%</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Resultados de la máquina</Text>
      <TextInput {...inputProps} style={styles.input} value={totalFillMl} onChangeText={setTotalFillMl} placeholder="Volumen total infundido (ml)" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={totalDrainMl} onChangeText={setTotalDrainMl} placeholder="Volumen total drenado (ml)" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={ultrafiltrationMl} onChangeText={setUltrafiltrationMl} placeholder="Ultrafiltración / UF (ml)" keyboardType="numeric" />
      <TextInput {...inputProps} style={styles.input} value={lastFillMl} onChangeText={setLastFillMl} placeholder="Último llenado que queda en cavidad (ml)" keyboardType="numeric" />

      <Text style={styles.sectionTitle}>Datos del día</Text>
      <TextInput {...inputProps} style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="Peso (kg)" keyboardType="decimal-pad" />
      <View style={styles.row}>
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={systolic} onChangeText={setSystolic} placeholder="Sistólica" keyboardType="numeric" />
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={diastolic} onChangeText={setDiastolic} placeholder="Diastólica" keyboardType="numeric" />
      </View>
      <TextInput {...inputProps} style={styles.input} value={urineMl} onChangeText={setUrineMl} placeholder="Orina del día (ml)" keyboardType="numeric" />
      <TextInput {...inputProps} style={[styles.input, styles.notes]} value={observations} onChangeText={setObservations} placeholder="Observaciones" multiline />

      <Pressable style={styles.button} onPress={save}>
        <Text style={styles.buttonText}>Guardar tratamiento automático</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7FA" },
  content: { padding: 20, paddingBottom: 48 },
  title: { color: "#111827", fontSize: 30, fontWeight: "800", marginBottom: 6 },
  subtitle: { color: "#4B5563", fontSize: 16, lineHeight: 22, marginBottom: 18 },
  sectionTitle: { color: "#111827", fontSize: 19, fontWeight: "800", marginTop: 10, marginBottom: 10 },
  label: { color: "#111827", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  input: { backgroundColor: "#FFFFFF", color: "#111827", borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 12, fontSize: 16 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  options: { flexDirection: "row", gap: 8, marginBottom: 14 },
  option: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D1D5DB", paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12 },
  optionSelected: { backgroundColor: "#2563EB", borderColor: "#2563EB" },
  optionText: { color: "#374151", fontWeight: "700" },
  optionTextSelected: { color: "#FFFFFF" },
  notes: { minHeight: 90, textAlignVertical: "top" },
  photoCard: { backgroundColor: "#EFF6FF", borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: "#BFDBFE" },
  photoTitle: { color: "#1E3A8A", fontSize: 17, fontWeight: "800", marginBottom: 6 },
  photoText: { color: "#1F2937", lineHeight: 20, marginBottom: 12 },
  disabledButton: { backgroundColor: "#D1D5DB", padding: 13, borderRadius: 12, alignItems: "center" },
  disabledButtonText: { color: "#4B5563", fontWeight: "700" },
  button: { backgroundColor: "#2563EB", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
});
