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

const inputProps = { placeholderTextColor: "#6B7280" };

type Stage = "capture" | "review";
type DateSource = "exif" | "file" | "camera" | "manual";

type SessionPhoto = {
  id: string;
  uri: string;
  takenAt: string | null;
  dateSource: DateSource;
};

function toNullableNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(date);
}

function parseExifDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = value.trim().replace(
    /^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2}).*$/,
    "$1-$2-$3T$4:$5:$6",
  );
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getExifDate(exif: Record<string, unknown> | null | undefined) {
  if (!exif) return null;
  const candidates = [
    exif.DateTimeOriginal,
    exif.DateTimeDigitized,
    exif.DateTime,
    exif.CreationDate,
    exif.OffsetTimeOriginal,
  ];
  for (const candidate of candidates) {
    const parsed = parseExifDate(candidate);
    if (parsed) return parsed;
  }
  return null;
}

async function buildSessionPhoto(
  asset: ImagePicker.ImagePickerAsset,
  index: number,
  source: "camera" | "library",
): Promise<SessionPhoto> {
  const exifDate = getExifDate(asset.exif as Record<string, unknown> | null | undefined);
  if (exifDate) {
    return {
      id: `${Date.now()}-${index}`,
      uri: asset.uri,
      takenAt: exifDate.toISOString(),
      dateSource: "exif",
    };
  }

  if (source === "camera") {
    const now = new Date();
    return {
      id: `${Date.now()}-${index}`,
      uri: asset.uri,
      takenAt: now.toISOString(),
      dateSource: "camera",
    };
  }

  try {
    const info = await FileSystem.getInfoAsync(asset.uri);
    if (info.exists && typeof info.modificationTime === "number") {
      const fileDate = new Date(info.modificationTime * 1000);
      if (!Number.isNaN(fileDate.getTime())) {
        return {
          id: `${Date.now()}-${index}`,
          uri: asset.uri,
          takenAt: fileDate.toISOString(),
          dateSource: "file",
        };
      }
    }
  } catch {
    // Si el archivo no expone fecha, el usuario la confirmará manualmente.
  }

  return {
    id: `${Date.now()}-${index}`,
    uri: asset.uri,
    takenAt: null,
    dateSource: "manual",
  };
}

function parseDisplayDate(value: string): Date | null {
  const parts = value.trim().split(/[\/-]/).map(Number);
  if (parts.length !== 3) return null;
  const [day, month, year] = parts;
  if (!day || !month || !year) return null;
  const parsed = new Date(year, month - 1, day);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function previousDay(value: string) {
  const parsed = parseDisplayDate(value);
  if (!parsed) return value;
  parsed.setDate(parsed.getDate() - 1);
  return formatDate(parsed);
}

function timeToMinutes(value: string) {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function sourceLabel(source: DateSource) {
  switch (source) {
    case "exif":
      return "Fecha original de la foto (EXIF)";
    case "file":
      return "Fecha del archivo";
    case "camera":
      return "Foto tomada ahora";
    default:
      return "Fecha manual";
  }
}

export default function AutomaticDialysisScreen() {
  const today = useMemo(() => formatDate(new Date()), []);
  const [stage, setStage] = useState<Stage>("capture");
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [dateSource, setDateSource] = useState<DateSource>("manual");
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

  const applyDetectedDate = (newPhotos: SessionPhoto[]) => {
    const dated = newPhotos
      .filter((photo) => photo.takenAt)
      .sort((a, b) =>
        String(a.takenAt).localeCompare(String(b.takenAt)),
      );

    if (!dated.length) return;

    const latest = dated[dated.length - 1];
    const detected = new Date(latest.takenAt!);
    const formatted = formatDate(detected);
    setEndDate(formatted);
    setStartDate(formatted);
    setDateSource(latest.dateSource);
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
      exif: true,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      const photo = await buildSessionPhoto(result.assets[0], 0, "camera");
      setPhotos((current) => [...current, photo].slice(0, 10));
      applyDetectedDate([photo]);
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
      exif: true,
    });

    if (!result.canceled) {
      const newPhotos = await Promise.all(
        result.assets
          .filter((asset) => Boolean(asset.uri))
          .map((asset, index) => buildSessionPhoto(asset, index, "library")),
      );
      setPhotos((current) => [...current, ...newPhotos].slice(0, 10));
      applyDetectedDate(newPhotos);
    }
  };

  const removePhoto = (id: string) => {
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  };

  const normalizeOvernightDates = () => {
    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);
    if (
      startMinutes !== null &&
      endMinutes !== null &&
      startMinutes > endMinutes &&
      startDate === endDate
    ) {
      return { finalStartDate: previousDay(endDate), finalEndDate: endDate };
    }
    return { finalStartDate: startDate, finalEndDate: endDate };
  };

  const continueToReview = () => {
    if (!startDate.trim() || !endDate.trim()) {
      Alert.alert("Falta la fecha", "Captura las fechas del tratamiento.");
      return;
    }
    const { finalStartDate, finalEndDate } = normalizeOvernightDates();
    setStartDate(finalStartDate);
    setEndDate(finalEndDate);
    setStage("review");
  };

  const persistPhotos = async (sessionId: string) => {
    if (!photos.length) return [] as string[];
    if (!FileSystem.documentDirectory) return photos.map((photo) => photo.uri);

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
    if (!startDate.trim() || !endDate.trim()) {
      Alert.alert("Falta la fecha", "Captura las fechas del tratamiento.");
      return;
    }

    const { finalStartDate, finalEndDate } = normalizeOvernightDates();
    const sessionId = Date.now().toString();
    const createdAt = new Date().toISOString();

    try {
      const savedPhotoUris = await persistPhotos(sessionId);
      const source = savedPhotoUris.length ? "photo_review" : "manual";

      db.withTransactionSync(() => {
        db.runSync(
          `INSERT INTO automatic_sessions (
            id, date, startDate, endDate, dateSource, machineModel,
            startTime, endTime, tpEst, cycles, initialDrainMl, totalFillMl,
            totalDrainMl, ultrafiltrationMl, lastFillMl, concentration,
            weightKg, systolic, diastolic, urineMl, observations, source,
            imageUri, createdAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            sessionId,
            finalStartDate,
            finalStartDate,
            finalEndDate,
            dateSource,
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
          const original = photos[index];
          db.runSync(
            `INSERT INTO automatic_session_photos (
              id, sessionId, uri, takenAt, dateSource, createdAt
            ) VALUES (?, ?, ?, ?, ?, ?)`,
            [
              `${sessionId}-photo-${index + 1}`,
              sessionId,
              uri,
              original?.takenAt ?? null,
              original?.dateSource ?? "manual",
              createdAt,
            ],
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
        "Revisa los datos e inténtalo nuevamente.",
      );
    }
  };

  const Photos = () => (
    <View style={styles.photoGrid}>
      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.photoItem}>
          <Image source={{ uri: photo.uri }} style={styles.photo} />
          <Text style={styles.photoNumber}>Pantalla {index + 1}</Text>
          <Text style={styles.photoMeta}>
            {photo.takenAt
              ? `${formatDate(new Date(photo.takenAt))} · ${sourceLabel(photo.dateSource)}`
              : "Sin fecha detectable"}
          </Text>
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
          Revisa fechas y valores antes de guardar. Si el tratamiento cruzó medianoche, la app separa fecha de inicio y fecha de término.
        </Text>

        {photos.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Fotos de la sesión ({photos.length})</Text>
            <Photos />
          </View>
        )}

        <View style={styles.detectedCard}>
          <Text style={styles.detectedTitle}>Fecha sugerida</Text>
          <Text style={styles.detectedText}>{sourceLabel(dateSource)}</Text>
          <Text style={styles.detectedHint}>
            Si la foto perdió sus metadatos (por ejemplo al enviarse por mensajería), corrige la fecha manualmente.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Fechas del tratamiento</Text>
        <Text style={styles.fieldLabel}>Fecha de inicio</Text>
        <TextInput {...inputProps} style={styles.input} value={startDate} onChangeText={(value) => { setStartDate(value); setDateSource("manual"); }} placeholder="20/08/2026" />
        <Text style={styles.fieldLabel}>Fecha de término</Text>
        <TextInput {...inputProps} style={styles.input} value={endDate} onChangeText={(value) => { setEndDate(value); setDateSource("manual"); }} placeholder="21/08/2026" />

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

        <Text style={styles.fieldLabel}>TP EST</Text>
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
        <TextInput {...inputProps} style={styles.input} value={totalFillMl} onChangeText={setTotalFillMl} placeholder="Volumen total infundido (ml)" keyboardType="numeric" />
        <TextInput {...inputProps} style={styles.input} value={lastFillMl} onChangeText={setLastFillMl} placeholder="Último llenado en cavidad (ml)" keyboardType="numeric" />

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
            Verifica fecha, UF total, drenaje total y cada UF por ciclo antes de guardar.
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
        Toma fotos ahora o selecciona fotos antiguas. La app intentará recuperar la fecha original para registrar sesiones atrasadas.
      </Text>

      <View style={styles.photoCard}>
        <Text style={styles.photoTitle}>Fotos de resultados</Text>
        <Text style={styles.photoText}>
          Al elegir fotos antiguas se intenta leer primero EXIF; si no existe, se usa la fecha disponible del archivo y siempre puedes corregirla.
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

      <Text style={styles.sectionTitle}>Fecha sugerida</Text>
      <View style={styles.detectedCard}>
        <Text style={styles.detectedTitle}>{startDate}</Text>
        <Text style={styles.detectedText}>{sourceLabel(dateSource)}</Text>
      </View>

      <Text style={styles.sectionTitle}>Datos básicos</Text>
      <TextInput {...inputProps} style={styles.input} value={startDate} onChangeText={(value) => { setStartDate(value); setDateSource("manual"); }} placeholder="Fecha inicio" />
      <TextInput {...inputProps} style={styles.input} value={endDate} onChangeText={(value) => { setEndDate(value); setDateSource("manual"); }} placeholder="Fecha término" />
      <View style={styles.row}>
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={startTime} onChangeText={setStartTime} placeholder="Inicio" />
        <TextInput {...inputProps} style={[styles.input, styles.half]} value={endTime} onChangeText={setEndTime} placeholder="Término" />
      </View>
      <TextInput {...inputProps} style={styles.input} value={cycles} onChangeText={updateCycles} placeholder="Número de baños / ciclos" keyboardType="numeric" />

      <View style={styles.infoCard}>
        <Text style={styles.infoTitle}>Sesiones nocturnas</Text>
        <Text style={styles.infoText}>
          Si inicio es posterior a término (por ejemplo 22:42 → 08:02) y ambas fechas son iguales, la app asignará automáticamente el inicio al día anterior.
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
  photoMeta: { color: "#6B7280", fontSize: 12, lineHeight: 16, marginTop: 3 },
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
  detectedCard: { backgroundColor: "#F0FDF4", borderColor: "#BBF7D0", borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
  detectedTitle: { color: "#166534", fontSize: 18, fontWeight: "800", marginBottom: 4 },
  detectedText: { color: "#166534", fontWeight: "700" },
  detectedHint: { color: "#4B5563", lineHeight: 18, marginTop: 6 },
  reviewWarning: { backgroundColor: "#FFF7ED", borderColor: "#FED7AA", borderWidth: 1, borderRadius: 14, padding: 14, marginVertical: 10 },
  reviewWarningTitle: { color: "#9A3412", fontWeight: "800", marginBottom: 4 },
  reviewWarningText: { color: "#7C2D12", lineHeight: 20 },
  button: { backgroundColor: "#2563EB", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  secondaryButton: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#D1D5DB", padding: 15, borderRadius: 14, alignItems: "center", marginTop: 10 },
  secondaryButtonText: { color: "#374151", fontSize: 16, fontWeight: "800" },
});
