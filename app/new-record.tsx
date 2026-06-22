import { useState } from "react";
import {
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

export default function NewRecordScreen() {
  const [entryAmount, setEntryAmount] = useState("");
  const [exitAmount, setExitAmount] = useState("");

  const entry = Number(entryAmount) || 0;
  const exit = Number(exitAmount) || 0;
  const partialBalance = entry - exit;

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>Registro de baño</Text>

      <Text style={styles.sectionTitle}>Datos generales</Text>

      <TextInput style={styles.input} placeholder="Fecha: 10/06/2026" />
      <TextInput
        style={styles.input}
        placeholder="N° de baño: 1, 2, 3, 4"
        keyboardType="numeric"
      />
      <TextInput style={styles.input} placeholder="TA / Presión: 120/80" />
      <TextInput
        style={styles.input}
        placeholder="Concentración: 1.5, 2.5 o 4.25"
      />
      <TextInput
        style={styles.input}
        placeholder="Medicamento IP: ejemplo 1 ml heparina"
      />

      <Text style={styles.sectionTitle}>Salida del baño anterior</Text>

      <TextInput
        style={styles.input}
        placeholder="Hora de salida inicio: 7:00"
      />
      <TextInput style={styles.input} placeholder="Hora de salida fin: 7:15" />
      <TextInput
        style={styles.input}
        placeholder="Cantidad que salió (ml)"
        keyboardType="numeric"
        value={exitAmount}
        onChangeText={setExitAmount}
      />

      <Text style={styles.sectionTitle}>Entrada del nuevo baño</Text>

      <TextInput
        style={styles.input}
        placeholder="Hora de entrada inicio: 7:15"
      />
      <TextInput style={styles.input} placeholder="Hora de entrada fin: 7:30" />
      <TextInput
        style={styles.input}
        placeholder="Cantidad que entra (ml)"
        keyboardType="numeric"
        value={entryAmount}
        onChangeText={setEntryAmount}
      />

      <Text style={styles.sectionTitle}>Datos adicionales</Text>

      <TextInput
        style={styles.input}
        placeholder="Observaciones: claro, turbio, amarillo, hemático"
      />
      <TextInput
        style={styles.input}
        placeholder="Orina del día (ml)"
        keyboardType="numeric"
      />
      <TextInput
        style={[styles.input, styles.notes]}
        placeholder="Notas adicionales"
        multiline
      />

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Balance parcial</Text>
        <Text style={styles.balanceText}>{partialBalance} ml</Text>
        <Text style={styles.helpText}>
          Positivo: líquido retenido. Negativo: líquido eliminado.
        </Text>
      </View>

      <Pressable
        style={styles.button}
        onPress={() =>
          Alert.alert("Registro listo", "Después lo guardaremos en SQLite.")
        }
      >
        <Text style={styles.buttonText}>Guardar registro</Text>
      </Pressable>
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
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 10,
  },
  input: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    fontSize: 16,
  },
  notes: {
    height: 90,
    textAlignVertical: "top",
  },
  summaryCard: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 18,
    marginTop: 16,
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#555",
  },
  balanceText: {
    fontSize: 36,
    fontWeight: "800",
    marginVertical: 6,
  },
  helpText: {
    color: "#666",
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 40,
  },
  buttonText: {
    color: "white",
    fontSize: 17,
    fontWeight: "700",
  },
});
