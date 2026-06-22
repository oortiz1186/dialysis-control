import { db } from "@/lib/database/db";
import { useState } from "react";
import {
    Alert,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function NewDayScreen() {
  const [date, setDate] = useState("10/06/2026");
  const [weightKg, setWeightKg] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [urineMl, setUrineMl] = useState("");
  //const [temperature, setTemperature] = useState("");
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
    <View style={styles.container}>
      <Text style={styles.title}>Nuevo Día</Text>

      <TextInput
        style={styles.input}
        value={date}
        onChangeText={setDate}
        placeholder="Fecha"
      />
      <TextInput
        style={styles.input}
        value={weightKg}
        onChangeText={setWeightKg}
        placeholder="Peso kg"
        keyboardType="numeric"
      />
      <TextInput
        style={styles.input}
        value={systolic}
        onChangeText={setSystolic}
        placeholder="Presión sistólica"
        keyboardType="numeric"
      />
      <TextInput
        style={styles.input}
        value={diastolic}
        onChangeText={setDiastolic}
        placeholder="Presión diastólica"
        keyboardType="numeric"
      />

      <TextInput
        style={styles.input}
        value={urineMl}
        onChangeText={setUrineMl}
        placeholder="Orina total del día (ml)"
        keyboardType="numeric"
      />

      <TextInput
        style={styles.input}
        value={plannedExchanges}
        onChangeText={setPlannedExchanges}
        placeholder="Intercambios programados"
        keyboardType="numeric"
      />

      <Pressable style={styles.button} onPress={saveDailyRecord}>
        <Text style={styles.buttonText}>Guardar día</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: "#F5F7FA",
    justifyContent: "center",
  },
  title: { fontSize: 28, fontWeight: "700", marginBottom: 20 },
  input: {
    backgroundColor: "white",
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  buttonText: { color: "white", fontSize: 17, fontWeight: "700" },
});
