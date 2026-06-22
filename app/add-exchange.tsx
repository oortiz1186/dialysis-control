import { db } from "@/lib/database/db";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function AddExchangeScreen() {
  const { dailyRecordId } = useLocalSearchParams<{
    dailyRecordId: string;
  }>();
  const [exchangeNumber, setExchangeNumber] = useState("1");
  const [previousFillAmount, setPreviousFillAmount] = useState(0);
  const [drainStartTime, setDrainStartTime] = useState("");
  const [drainEndTime, setDrainEndTime] = useState("");

  const [fillStartTime, setFillStartTime] = useState("");
  const [fillEndTime, setFillEndTime] = useState("");

  const [medicationIp, setMedicationIp] = useState("");
  const [concentration, setConcentration] = useState("1.5");
  const [drainAmount, setDrainAmount] = useState("");
  const [fillAmount, setFillAmount] = useState("");
  const [appearance, setAppearance] = useState("Claro");
  const [observations, setObservations] = useState("");

  useEffect(() => {
    const result = db.getFirstSync<{ total: number }>(
      `SELECT COUNT(*) as total
       FROM exchanges
       WHERE dailyRecordId = ?`,
      [dailyRecordId],
    );

    const nextNumber = (result?.total ?? 0) + 1;
    setExchangeNumber(String(nextNumber));

    const lastExchange = db.getFirstSync<{ fillAmount: number }>(
      `SELECT fillAmount
   FROM exchanges
   WHERE dailyRecordId = ?
   ORDER BY exchangeNumber DESC
   LIMIT 1`,
      [dailyRecordId],
    );

    if (lastExchange?.fillAmount) {
      setPreviousFillAmount(lastExchange.fillAmount);
    } else {
      const lastGlobalExchange = db.getFirstSync<{ fillAmount: number }>(
        `SELECT fillAmount
     FROM exchanges
     ORDER BY id DESC
     LIMIT 1`,
      );

      if (lastGlobalExchange?.fillAmount) {
        setPreviousFillAmount(lastGlobalExchange.fillAmount);
      } else {
        setPreviousFillAmount(2000);
      }
    }
  }, [dailyRecordId]);

  const partialBalance = previousFillAmount - (Number(drainAmount) || 0);

  const saveExchange = () => {
    const id = Date.now().toString();

    db.runSync(
      `INSERT INTO exchanges
(
  id,
  dailyRecordId,
  exchangeNumber,
  concentration,
  medicationIp,
  drainStartTime,
  drainEndTime,
  drainAmount,
  fillStartTime,
  fillEndTime,
  fillAmount,
  appearance,
  observations,
  partialBalance,
  createdAt
)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        dailyRecordId,
        Number(exchangeNumber),
        concentration,

        medicationIp,

        drainStartTime,
        drainEndTime,
        Number(drainAmount) || 0,

        fillStartTime,
        fillEndTime,
        Number(fillAmount) || 0,

        appearance,
        observations,
        partialBalance,

        new Date().toISOString(),
      ],
    );

    db.runSync(
      `UPDATE daily_records
       SET globalBalance = globalBalance + ?
       WHERE id = ?`,
      [partialBalance, dailyRecordId],
    );

    Alert.alert("Guardado", "Baño registrado correctamente.");
    router.back();
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Registrar baño</Text>

      <View style={styles.summary}>
        <Text>Registro del día:</Text>
        <Text>{dailyRecordId}</Text>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Número de baño</Text>
        <Text style={styles.balance}>Baño {exchangeNumber}</Text>
      </View>

      <Text style={styles.label}>Concentración</Text>
      <View style={styles.row}>
        {["1.5", "2.5", "4.25"].map((item) => (
          <Pressable
            key={item}
            style={[
              styles.option,
              concentration === item && styles.optionSelected,
            ]}
            onPress={() => setConcentration(item)}
          >
            <Text
              style={
                concentration === item
                  ? styles.optionTextSelected
                  : styles.optionText
              }
            >
              {item}%
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Drenado (Salida)</Text>

      <TextInput
        style={styles.input}
        value={drainStartTime}
        onChangeText={setDrainStartTime}
        placeholder="Hora inicio drenado (ej: 07:00)"
      />

      <TextInput
        style={styles.input}
        value={drainEndTime}
        onChangeText={setDrainEndTime}
        placeholder="Hora fin drenado (ej: 07:15)"
      />

      <TextInput
        style={styles.input}
        value={drainAmount}
        onChangeText={setDrainAmount}
        placeholder="Cantidad que salió (ml)"
        keyboardType="numeric"
      />
      <TextInput
        style={styles.input}
        value={fillAmount}
        onChangeText={setFillAmount}
        placeholder="Cantidad que entra (ml)"
        keyboardType="numeric"
      />

      <Text style={styles.label}>Infusión (Entrada)</Text>

      <TextInput
        style={styles.input}
        value={fillStartTime}
        onChangeText={setFillStartTime}
        placeholder="Hora inicio infusión (ej: 07:15)"
      />

      <TextInput
        style={styles.input}
        value={fillEndTime}
        onChangeText={setFillEndTime}
        placeholder="Hora fin infusión (ej: 07:30)"
      />

      <TextInput
        style={styles.input}
        value={medicationIp}
        onChangeText={setMedicationIp}
        placeholder="Medicamento IP (ej: Heparina 1 ml)"
      />

      <Text style={styles.label}>Aspecto</Text>
      <View style={styles.row}>
        {["Claro", "Amarillo", "Turbio", "Hemático"].map((item) => (
          <Pressable
            key={item}
            style={[
              styles.option,
              appearance === item && styles.optionSelected,
            ]}
            onPress={() => setAppearance(item)}
          >
            <Text
              style={
                appearance === item
                  ? styles.optionTextSelected
                  : styles.optionText
              }
            >
              {item}
            </Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={[styles.input, styles.notes]}
        value={observations}
        onChangeText={setObservations}
        placeholder="Observaciones"
        multiline
      />

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>Base para cálculo</Text>
        <Text>Entrada del baño anterior: {previousFillAmount} ml</Text>
        <Text>Salida registrada ahora: {Number(drainAmount) || 0} ml</Text>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>
          Balance parcial del baño anterior
        </Text>
        <Text style={styles.balance}>{partialBalance} ml</Text>
      </View>

      <Pressable style={styles.button} onPress={saveExchange}>
        <Text style={styles.buttonText}>Guardar baño</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F7FA", padding: 20 },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 20 },
  input: {
    backgroundColor: "white",
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  label: { fontSize: 16, fontWeight: "700", marginBottom: 8, marginTop: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  option: { backgroundColor: "white", padding: 12, borderRadius: 12 },
  optionSelected: { backgroundColor: "#2563EB" },
  optionText: { color: "#333", fontWeight: "600" },
  optionTextSelected: { color: "white", fontWeight: "700" },
  notes: { height: 90, textAlignVertical: "top" },
  summary: {
    backgroundColor: "white",
    padding: 18,
    borderRadius: 16,
    marginBottom: 16,
  },
  summaryTitle: { fontSize: 16, fontWeight: "600", color: "#555" },
  balance: { fontSize: 34, fontWeight: "800", marginTop: 6 },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 40,
  },
  buttonText: { color: "white", fontSize: 17, fontWeight: "700" },
});
