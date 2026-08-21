import { db } from "@/lib/database/db";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  Alert,
  Image,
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

type Stage = "capture" | "review";

type SessionPhoto = {
  id: string;
  uri: string;
};

function toNullableNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

export default function AutomaticDialysisScreen() {
  const today = useMemo(() => new Date().toLocaleDateString("es-MX"), []);
  const [stage, setStage] = useState<Stage>("capture");
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);

  const [date, setDate] = useState(today);
  const [machineModel] = useState("Pacifica");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [tpEst, setTpEst] = useState("");
  const [cycles, setCycles] = useState("5");
  const [initialDrainMl, setInitialDrainMl] = useState("");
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
  const [cycleUf, setCycleUf] = useState<string[]>(["", "", "", "", ""]);

  const cycleCount = Math.max(0, Math.min(20, Number(cycles) || 0));

  const updateCycles = (value: string) => {
    setCycles(value);
    const nextCount = Math.max(0, Math.min(20, Number(value) || 0));
    setCycleUf((current) =>
      Array.from({ length: nextCount }, (_, index) => current[index] ?? ""),
    );
  };

  const addPhoto = (uri: string) => {
    setPhotos((current) => [
      ...current,
      { id: `${Date.now()}-${current.length}`, uri },
    ]);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permiso de cámara",
        "Necesitamos permiso para fotografiar las pantallas de resultados de la cicladora.",
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.9,
      exif: false,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      addPhoto(result.assets[0].uri);
    }
  };

  const pickPhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permiso de fotos",
        "Necesitamos permiso para seleccionar fotografías de los resultados.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.9,
    });

    if (!result.canceled) {
      const newPhotos = result.assets
        .filter((asset) => Boolean(asset.uri))
        .map((asset, index) => ({
          id: `${Date.now()}-${index}`,
          uri: asset.uri,
        }));
      setPhotos((current) => [...current, ...newPhotos].slice(0, 10));
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  };

  const continueToReview = () => {
    if (!date.trim()) {
      Alert.alert("Falta la fecha", "Captura la fecha del tratamiento.");
      return;
    }
    setStage("review");
  };

  const persistPhotos = async (sessionId: string) => {
    if (!photos.length) return [] as string[];

    if (!FileSystem.documentDirectory) {
      return photos.map((photo) => photo.uri);
    }

    const directory = `${FileSystem.documentDirectory}automatic-sessions/${sessionId}/`;
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });

    const savedUris: string[] = [];
    for (let index = 0; index < photos.length; index += 1) {
      const source = photos[index].uri;
      const destination = `${directory}result-${index + 1}.jpg`;
      try {
        await FileSystem.copyAsync({ from: source, to: destination });
        savedUris.push(destination);
      } catch {
        savedUris.push(source);
      }
    }

    return savedUris;
  };

  const save = async () => {
    if (!date.trim()) {
      Alert.alert("Falta la fecha", "Captura la fecha del tratamiento.");
      return;
    }

    const sessionId = Date.now().toString();
    const createdAt = new Date().toISOString();

    try {
      const savedPhotoUris = await persistPhotos(sessionId);
      const source = savedPhotoUris.length ? "photo_review" : "manual";

      db.withTransactionSync(() => {
        db.runSync(
          `INSERT INTO automatic_sessions (
            id, date, machineModel, startTime, endTime, tpEst, cycles,
            initialDrainMl, totalFillMl, totalDrainMl, ultrafiltrationMl,
            lastFillMl, concentration, weightKg, systolic, diastolic, urineMl,
            observations, source, imageUri, createdAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sessionId,
            date.trim(),
            machineModel,
            startTime.trim() || null,
            endTime.trim() || null,
            tpEst.trim() || null,
            cycleCount || null,
            toNullableNumber(initialDrainMl),
            toNullableNumber(totalFillMl),
            toNullableNumber(totalDrainMl),
            toNullableNumber(ultrafiltrationMl),
            toNullableNumber(lastFillMl),
            concentration,
            toNullableNumber(weightKg),
            toNullableNumber(systolic),
            toNullableNumber(diastolic),
            toNullableNumber(urineMl),
            observations.trim() || null,
            source,
            savedPhotoUris[0] ?? null,
            createdAt,
          ],
        );

        cycleUf.forEach((value, index) => {
          db.runSync(
            `INSERT INTO automatic_session_cycles (
              id, sessionId, cycleNumber, ufMl, createdAt
            ) VALUES (?, ?, ?, ?, ?)`,
            [
              `${sessionId}-cycle-${index + 1}`,
              sessionId,
              index + 1,
              toNullableNumber(value),
              createdAt,
            ],
          );
        });

        savedPhotoUris.forEach((uri, index) => {
          db.runSync(
            `INSERT INTO automatic_session_photos (
              id, sessionId, uri, createdAt
            ) VALUES (?, ?, ?, ?)`,
            [`${sessionId}-photo-${index + 1}`, sessionId, uri, createdAt],
          );
        });
      });

      Alert.alert(
        "Guardado",
        "Sesión de diálisis automática registrada correctamente.",
        [{ text: "Aceptar", onPress: () => router.back() }],
      );
    } catch (error) {
      console.error(error);
      Alert.alert(
        "No se pudo guardar",
        "Revisa los datos e inténtalo nuevamente. Las fotografías no se eliminan al fallar el guardado.",
      );
    }
  };

  const Photos = () => (
    <View style={styles.photoGrid}>
      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.photoItem}>
          <Image source={{ uri: photo.uri }} style={styles.photo} />
          <Text style={styles.photoNumber}>Pantalla {index + 1}</Text>
          {stage === "capture" && (
            <Pressable style={styles.removeButton} onPress={() => removePhoto(photo.id)}>
              <Text style={styles.removeButtonText}>Quitar</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );

  if (stage === "review") {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.title}>Revisar resultados</Text>
        <Text style={styles.subtitle}>
          Compara estos campos con las fotos antes de guardar. El reconocimiento automático se conectará a esta misma pantalla para rellenarlos sin guardar nada por su cuenta.
        </Text>

        {photos.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Fotos de la sesión ({photos.length})</Text>
            <Photos />
          </View>
        )}

        <Text style={styles.sectionTitle}>Resultados Pacifica</Text>
        <Text style={styles.fieldLabel}>Fecha</Text>
        <TextInput {...inputProps} style={styles.input} value={date} onChangeText={setDate} placeholder="Fecha" />

        <View style={styles.row}>
          <View style={styles.halfWrap}>
            <Text style={styles.fieldLabel}>Inicio</Text>
            <TextInput {...inputProps} style={styles.input} value={startTime} onChangeText={setStartTime} placeholder="22:42" />
          </View>
          <View style={styles.halfWrap}>
            <Text style={styles.fieldLabel}>Término</Text>
            <TextInput {...inputProps} style={styles.input} value={endTime} onChangeText={setEndTime} placeholder="08:02" />
          </View>
        </View>

        <Text style={styles.fieldLabel}>TP EST (tal como aparece en la máquina)</Text>
        <TextInput {...inputProps} style={styles.input} value={tpEst} onChangeText={setTpEst} placeholder="06:45" />

        <Text style={styles.fieldLabel}>Número de baños / ciclos</Text>
        <TextInput {...inputProps} style={styles.input} value={cycles} onChangeText={updateCycles} placeholder="5" keyboardType="numeric" />

        <Text style={styles.fieldLabel}>Drenaje inicial DREN (0) (ml)</Text>
        <TextInput {...inputProps} style={styles.input} value={initialDrainMl} onChangeText={setInitialDrainMl} placeholder="280" keyboardType="numeric" />

        <Text style={styles.fieldLabel}>Drenaje total DREN TOT (ml)</Text>
        <TextInput {...inputProps} style={styles.input} value={totalDrainMl} onChangeText={setTotalDrainMl} placeholder="7540" keyboardType="numeric" />

        <Text style={styles.fieldLabel}>UF total (ml)</Text>
        <TextInput {...inputProps} style={styles.input} value={ultrafiltrationMl} onChangeText={setUltrafiltrationMl} placeholder="180" />

        <Text style={styles.sectionTitle}>UF por ciclo</Text>
        {Array.from({ length: cycleCount }, (_, index) => (
          <View key={index} style={styles.cycleRow}>
            <Text style={styles.cycleLabel}>UF ({index + 1})</Text>
            <TextInput
              {...inputProps}
              style={[styles.input, styles.cycleInput]}
              value={cycleUf[index] ?? ""}
              onChangeText={(value) =>
                setCycleUf((current) => {
                  const next = [...current];
                  next[index] = value;
                  return next;
                })
              }
              placeholder={index === 0 ? "Ej. -300" : "ml"}
            />
          </View>
        ))}

        <Text style={styles.sectionTitle}>Otros datos</Text>
        <TextInput {...inputProps} style={styles.input} value={totalFillMl} onChangeText={setTotalFillMl} placeholder="Volumen total infundido (ml), si la máquina lo muestra" keyboardType="numeric" />
        <TextInput {...inputProps} style={styles.input} value={lastFillMl} onChangeText={setLastFillMl} placeholder="Último llenado que queda en cavidad (ml)" keyboardType="numeric" />

        <Text style={styles.label}>Concentración</Text>
        <View style={styles.options}>
          {["1.5", "2.5", "4.25"].map((item) => (
            <Pressable key={item} style={[styles.option, concentration === item && styles.optionSelected]} onPress={() => setConcentration(item)}>
              <Text style={[styles.optionText, concentration === item && styles.optionTextSelected]}>{item}%</Text>
            </Pressable>
          ))}
        </View>

        <TextInput {...inputProps} style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="Peso (kg)" keyboardType="decimal-pad" />
        <View style={styles.row}>
          <TextInput {...inputProps} style={[styles.input, styles.half]} value={systolic} onChangeText={setSystolic} placeholder="Sistólica" keyboardType="numeric" />
          <TextInput {...inputProps} style={[styles.input, styles.half]} value={diastolic} onChangeText={setDiastolic} placeholder="Diastólica" keyboardType="numeric" />
        </View>
        <TextInput {...inputProps} style={styles.input} value={urineMl} onChangeText={setUrineMl} placeholder="Orina del día (ml)" keyboardType="numeric" />
        <TextInput {...inputProps} style={[styles.input, styles.notes]} value={observations} onChangeText={setObservations} placeholder="Observaciones" multiline />

        <View style={styles.reviewWarning}>
          <Text style={styles.reviewWarningTitle}>Confirmación obligatoria</Text>
          <Text style={styles.reviewWarningText}>
            Verifica especialmente UF total, drenaje total y cada UF por ciclo. La app no interpreta estos valores como indicación médica.
          </Text>
        </View>

        <Pressable style={styles.button} onPress={save}>
          <Text style={styles.buttonText}>Confirmar y guardar</Text>
        </Pressable>
        <Pressable style={styles.secondaryButton} onPress={() => setStage("capture")}>
          <Text style={styles.secondaryButtonText}>Volver a fotos</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Diálisis automática</Text>
      <Text style={styles.subtitle}>
        Registra una sesión de la cicladora Pacifica manualmente o agrega varias fotos de sus pantallas de resultados.
      </Text>

      <View style={styles.photoCard}>
        <Text style={styles.photoTitle}>Fotos de resultados</Text>
        <Text style={styles.photoText}>
          Puedes fotografiar cada pantalla de resultados o seleccionar fotos que ya tengas. Se aceptan hasta 10 imágenes por sesión.
        </Text>
        <View style={styles.photoActions}>
          <Pressable style={styles.photoButton} onPress={takePhoto}>
            <Text style={styles.photoButtonText}>Tomar foto</Text>
          </Pressable>
          <Pressable style={styles.photoButtonSecondary} onPress={pickPhotos}>
            <Text style={styles.photoButtonSecondaryText}>Elegir fotos</Text>
          </Pressable>
        </View>
        {photos.length > 0 && <Photos />}
      </View>

      <Text style={styles.sectionTitle}>Datos básicos</Text>
      <TextInput {...inputProps} style={styles.input} value={date} onChangeText={setDate} placeholder="Fecha" />
      <View style={styles.row}>
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={startTime} onChangeText={setStartTime} placeholder="Inicio" />
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={endTime} onChangeText={setEndTime} placeholder="Término" />
      </View>
      <TextInput {...inputProps} style={styles.input} value={cycles} onChangeText={updateCycles} placeholder="Número de baños / ciclos" keyboardType="numeric" />

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Siguiente etapa: reconocimiento automático</Text>
        <Text style={styles.infoText}>
          Las fotos ya quedan asociadas a la sesión y la pantalla de revisión está preparada. El reconocimiento rellenará estos mismos campos y siempre requerirá tu confirmación antes de guardar.
        </Text>
      </View>

      <Pressable style={styles.button} onPress={continueToReview}>
        <Text style={styles.buttonText}>{photos.length ? "Revisar fotos y resultados" : "Capturar resultados manualmente"}</Text>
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
  fieldLabel: { color: "#374151", fontSize: 14, fontWeight: "700", marginBottom: 6 },
  label: { color: "#111827", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  input: { backgroundColor: "#FFFFFF", color: "#111827", borderWidth: 1, borderColor: "#D1D5DB", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 12, fontSize: 16 },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  halfWrap: { flex: 1 },
  options: { flexDirection: "row", gap: 8, marginBottom: 14 },
  option: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D1D5DB", paddingVertical: 11, paddingHorizontal: 16, borderRadius: 12 },
  optionSelected: { backgroundColor: "#2563EB", borderColor: "#2563EB" },
  optionText: { color: "#374151", fontWeight: "700" },
  optionTextSelected: { color: "#FFFFFF" },
  notes: { minHeight: 90, textAlignVertical: "top" },
  photoCard: { backgroundColor: "#EFF6FF", borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: "#BFDBFE" },
  photoTitle: { color: "#1E3A8A", fontSize: 17, fontWeight: "800", marginBottom: 6 },
  photoText: { color: "#1F2937", lineHeight: 20, marginBottom: 12 },
  photoActions: { flexDirection: "row", gap: 10, marginBottom: 12 },
  photoButton: { flex: 1, backgroundColor: "#2563EB", padding: 13, borderRadius: 12, alignItems: "center" },
  photoButtonText: { color: "#FFFFFF", fontWeight: "800" },
  photoButtonSecondary: { flex: 1, backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#93C5FD", padding: 13, borderRadius: 12, alignItems: "center" },
  photoButtonSecondaryText: { color: "#1D4ED8", fontWeight: "800" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 8 },
  photoItem: { width: "47%", backgroundColor: "#FFFFFF", borderRadius: 12, padding: 8, borderWidth: 1, borderColor: "#D1D5DB" },
  photo: { width: "100%", height: 120, borderRadius: 8, resizeMode: "cover" },
  photoNumber: { color: "#374151", fontWeight: "700", marginTop: 6 },
  removeButton: { marginTop: 6, paddingVertical: 7, alignItems: "center", borderRadius: 8, backgroundColor: "#FEE2E2" },
  removeButtonText: { color: "#B91C1C", fontWeight: "700" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: "#E5E7EB" },
  cardTitle: { color: "#111827", fontSize: 16, fontWeight: "800" },
  cycleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  cycleLabel: { width: 64, color: "#111827", fontWeight: "800" },
  cycleInput: { flex: 1 },
  infoCard: { backgroundColor: "#ECFDF5", borderColor: "#A7F3D0", borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
  infoTitle: { color: "#065F46", fontSize: 16, fontWeight: "800", marginBottom: 5 },
  infoText: { color: "#1F2937", lineHeight: 20 },
  reviewWarning: { backgroundColor: "#FFF7ED", borderColor: "#FED7AA", borderWidth: 1, borderRadius: 14, padding: 14, marginVertical: 10 },
  reviewWarningTitle: { color: "#9A3412", fontWeight: "800", marginBottom: 4 },
  reviewWarningText: { color: "#7C2D12", lineHeight: 20 },
  button: { backgroundColor: "#2563EB", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D1D5DB", padding: 15, borderRadius: 14, alignItems: "center", marginTop: 10 },
  secondaryButtonText: { color: "#374151", fontSize: 16, fontWeight: "800" },
});
