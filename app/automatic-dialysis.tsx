import { Ionicons } from "@expo/vector-icons";
import { db } from "@/lib/database/db";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

const inputProps = { placeholderTextColor: "#94A3B8" };
type Stage = "capture" | "review";
type DateSource = "exif" | "file" | "camera" | "manual";
type SessionPhoto = { id: string; uri: string; takenAt: string | null; dateSource: DateSource };

function toNullableNumber(value: string) {
  const valueClean = value.trim();
  if (!valueClean) return null;
  const parsed = Number(valueClean.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
}

function parseExifDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const normalized = value.trim().replace(/^(\d{4}):(\d{2}):(\d{2})\s+(\d{2}):(\d{2}):(\d{2}).*$/, "$1-$2-$3T$4:$5:$6");
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getExifDate(exif: Record<string, unknown> | null | undefined) {
  if (!exif) return null;
  for (const candidate of [exif.DateTimeOriginal, exif.DateTimeDigitized, exif.DateTime, exif.CreationDate]) {
    const parsed = parseExifDate(candidate);
    if (parsed) return parsed;
  }
  return null;
}

async function buildSessionPhoto(asset: ImagePicker.ImagePickerAsset, index: number, source: "camera" | "library"): Promise<SessionPhoto> {
  const exifDate = getExifDate(asset.exif as Record<string, unknown> | null | undefined);
  if (exifDate) return { id: `${Date.now()}-${index}`, uri: asset.uri, takenAt: exifDate.toISOString(), dateSource: "exif" };
  if (source === "camera") {
    const now = new Date();
    return { id: `${Date.now()}-${index}`, uri: asset.uri, takenAt: now.toISOString(), dateSource: "camera" };
  }
  try {
    const info = await FileSystem.getInfoAsync(asset.uri);
    if (info.exists && typeof info.modificationTime === "number") {
      const fileDate = new Date(info.modificationTime * 1000);
      if (!Number.isNaN(fileDate.getTime())) return { id: `${Date.now()}-${index}`, uri: asset.uri, takenAt: fileDate.toISOString(), dateSource: "file" };
    }
  } catch {}
  return { id: `${Date.now()}-${index}`, uri: asset.uri, takenAt: null, dateSource: "manual" };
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
  if (source === "exif") return "Fecha original de la foto";
  if (source === "file") return "Fecha disponible del archivo";
  if (source === "camera") return "Foto tomada ahora";
  return "Fecha capturada manualmente";
}

export default function AutomaticDialysisScreen() {
  const today = useMemo(() => formatDate(new Date()), []);
  const [stage, setStage] = useState<Stage>("capture");
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [showDetails, setShowDetails] = useState(false);
  const [showCycles, setShowCycles] = useState(false);

  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [dateSource, setDateSource] = useState<DateSource>("manual");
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
    const count = Math.max(0, Math.min(20, Number(value) || 0));
    setCycleUf((current) => Array.from({ length: count }, (_, index) => current[index] ?? ""));
  };

  const applyDetectedDate = (newPhotos: SessionPhoto[]) => {
    const dated = newPhotos.filter((photo) => photo.takenAt).sort((a, b) => String(a.takenAt).localeCompare(String(b.takenAt)));
    if (!dated.length) return;
    const latest = dated[dated.length - 1];
    const formatted = formatDate(new Date(latest.takenAt!));
    setStartDate(formatted);
    setEndDate(formatted);
    setDateSource(latest.dateSource);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permiso de cámara", "Permite el acceso a la cámara para fotografiar los resultados.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9, exif: true });
    if (!result.canceled && result.assets[0]?.uri) {
      const photo = await buildSessionPhoto(result.assets[0], 0, "camera");
      setPhotos((current) => [...current, photo].slice(0, 10));
      applyDetectedDate([photo]);
    }
  };

  const pickPhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permiso de fotos", "Permite el acceso a tus fotos para seleccionar resultados anteriores.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 10, quality: 0.9, exif: true });
    if (!result.canceled) {
      const newPhotos = await Promise.all(result.assets.filter((asset) => Boolean(asset.uri)).map((asset, index) => buildSessionPhoto(asset, index, "library")));
      setPhotos((current) => [...current, ...newPhotos].slice(0, 10));
      applyDetectedDate(newPhotos);
    }
  };

  const normalizeOvernightDates = () => {
    const startMinutes = timeToMinutes(startTime);
    const endMinutes = timeToMinutes(endTime);
    if (startMinutes !== null && endMinutes !== null && startMinutes > endMinutes && startDate === endDate) {
      return { finalStartDate: previousDay(endDate), finalEndDate: endDate };
    }
    return { finalStartDate: startDate, finalEndDate: endDate };
  };

  const continueToReview = () => {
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
      const destination = `${directory}result-${index + 1}.jpg`;
      try {
        await FileSystem.copyAsync({ from: photos[index].uri, to: destination });
        savedUris.push(destination);
      } catch {
        savedUris.push(photos[index].uri);
      }
    }
    return savedUris;
  };

  const save = async () => {
    const { finalStartDate, finalEndDate } = normalizeOvernightDates();
    const sessionId = Date.now().toString();
    const createdAt = new Date().toISOString();
    try {
      const savedPhotoUris = await persistPhotos(sessionId);
      const source = savedPhotoUris.length ? "photo_review" : "manual";
      db.withTransactionSync(() => {
        db.runSync(
          `INSERT INTO automatic_sessions (
            id, date, startDate, endDate, dateSource, machineModel, startTime, endTime,
            tpEst, cycles, initialDrainMl, totalFillMl, totalDrainMl, ultrafiltrationMl,
            lastFillMl, concentration, weightKg, systolic, diastolic, urineMl, observations,
            source, imageUri, createdAt
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [sessionId, finalStartDate, finalStartDate, finalEndDate, dateSource, "Pacifica", startTime.trim() || null, endTime.trim() || null, tpEst.trim() || null, cycleCount || null, toNullableNumber(initialDrainMl), toNullableNumber(totalFillMl), toNullableNumber(totalDrainMl), toNullableNumber(ultrafiltrationMl), toNullableNumber(lastFillMl), concentration, toNullableNumber(weightKg), toNullableNumber(systolic), toNullableNumber(diastolic), toNullableNumber(urineMl), observations.trim() || null, source, savedPhotoUris[0] ?? null, createdAt],
        );
        cycleUf.forEach((value, index) => db.runSync(
          `INSERT INTO automatic_session_cycles (id, sessionId, cycleNumber, ufMl, createdAt) VALUES (?, ?, ?, ?, ?)`,
          [`${sessionId}-cycle-${index + 1}`, sessionId, index + 1, toNullableNumber(value), createdAt],
        ));
        savedPhotoUris.forEach((uri, index) => {
          const original = photos[index];
          db.runSync(
            `INSERT INTO automatic_session_photos (id, sessionId, uri, takenAt, dateSource, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
            [`${sessionId}-photo-${index + 1}`, sessionId, uri, original?.takenAt ?? null, original?.dateSource ?? "manual", createdAt],
          );
        });
      });
      Alert.alert("Guardado", "La sesión se guardó correctamente.", [{ text: "Aceptar", onPress: () => router.replace("/(tabs)") }]);
    } catch (error) {
      console.error(error);
      Alert.alert("No se pudo guardar", "Revisa los datos e inténtalo nuevamente.");
    }
  };

  const PhotoStrip = () => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photoStrip}>
      {photos.map((photo, index) => (
        <View key={photo.id} style={styles.photoItem}>
          <Image source={{ uri: photo.uri }} style={styles.photo} />
          <View style={styles.photoBadge}><Text style={styles.photoBadgeText}>{index + 1}</Text></View>
          {stage === "capture" && (
            <Pressable style={styles.removePhoto} onPress={() => setPhotos((current) => current.filter((item) => item.id !== photo.id))}>
              <Ionicons name="close" size={15} color="#FFFFFF" />
            </Pressable>
          )}
        </View>
      ))}
    </ScrollView>
  );

  if (stage === "capture") {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable style={styles.backButton} onPress={() => router.back()}><Ionicons name="chevron-back" size={23} color="#0F172A" /></Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>Diálisis automática</Text>
            <Text style={styles.subtitle}>Agrega las fotos y deja que la app prepare el registro</Text>
          </View>
        </View>

        <View style={styles.steps}><View style={styles.stepActive}><Text style={styles.stepActiveText}>1</Text></View><View style={styles.stepLine} /><View style={styles.step}><Text style={styles.stepText}>2</Text></View><View style={styles.stepLine} /><View style={styles.step}><Text style={styles.stepText}>3</Text></View></View>
        <Text style={styles.stepCaption}>Fotos · Revisar · Guardar</Text>

        <View style={styles.heroCard}>
          <View style={styles.heroIcon}><Ionicons name="camera" size={30} color="#2563EB" /></View>
          <Text style={styles.heroTitle}>Fotos de resultados</Text>
          <Text style={styles.heroText}>Toma las pantallas de Pacifica o elige fotos anteriores. Puedes agregar varias.</Text>
          <Pressable style={styles.primaryButton} onPress={takePhoto}><Ionicons name="camera-outline" size={20} color="#FFFFFF" /><Text style={styles.primaryButtonText}>Tomar foto</Text></Pressable>
          <Pressable style={styles.outlineButton} onPress={pickPhotos}><Ionicons name="images-outline" size={20} color="#2563EB" /><Text style={styles.outlineButtonText}>Elegir fotos anteriores</Text></Pressable>
        </View>

        {photos.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}><Text style={styles.cardTitle}>{photos.length} foto{photos.length === 1 ? "" : "s"} agregada{photos.length === 1 ? "" : "s"}</Text><Text style={styles.detectedDate}>{startDate}</Text></View>
            <Text style={styles.metaText}>{sourceLabel(dateSource)}</Text>
            <PhotoStrip />
          </View>
        )}

        <Pressable style={[styles.continueButton, !photos.length && styles.continueButtonSecondary]} onPress={continueToReview}>
          <Text style={[styles.continueButtonText, !photos.length && styles.continueButtonTextSecondary]}>{photos.length ? "Continuar a revisar" : "Capturar manualmente"}</Text>
          <Ionicons name="arrow-forward" size={20} color={photos.length ? "#FFFFFF" : "#2563EB"} />
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable style={styles.backButton} onPress={() => setStage("capture")}><Ionicons name="chevron-back" size={23} color="#0F172A" /></Pressable>
        <View style={styles.headerText}><Text style={styles.title}>Revisar resultados</Text><Text style={styles.subtitle}>Confirma los datos antes de guardarlos</Text></View>
      </View>

      <View style={styles.steps}><View style={styles.stepDone}><Ionicons name="checkmark" size={16} color="#FFFFFF" /></View><View style={styles.stepLineActive} /><View style={styles.stepActive}><Text style={styles.stepActiveText}>2</Text></View><View style={styles.stepLine} /><View style={styles.step}><Text style={styles.stepText}>3</Text></View></View>
      <Text style={styles.stepCaption}>Fotos · Revisar · Guardar</Text>

      {photos.length > 0 && <PhotoStrip />}

      <View style={styles.summaryCard}>
        <View style={styles.dateTop}><View><Text style={styles.smallLabel}>Sesión</Text><Text style={styles.sessionDate}>{startDate === endDate ? startDate : `${startDate} → ${endDate}`}</Text></View><Ionicons name="calendar-outline" size={23} color="#2563EB" /></View>
        <Text style={styles.metaText}>{sourceLabel(dateSource)}</Text>
        <Pressable style={styles.editDates} onPress={() => setShowDetails(true)}><Text style={styles.editDatesText}>Editar fecha u horario</Text></Pressable>
      </View>

      <Text style={styles.sectionLabel}>RESULTADOS PRINCIPALES</Text>
      <View style={styles.card}>
        <Text style={styles.label}>UF total</Text>
        <View style={styles.unitInput}><TextInput {...inputProps} style={styles.unitTextInput} value={ultrafiltrationMl} onChangeText={setUltrafiltrationMl} placeholder="180" keyboardType="numbers-and-punctuation" /><Text style={styles.unit}>ml</Text></View>
        <Text style={styles.label}>Drenaje total</Text>
        <View style={styles.unitInput}><TextInput {...inputProps} style={styles.unitTextInput} value={totalDrainMl} onChangeText={setTotalDrainMl} placeholder="7540" keyboardType="numeric" /><Text style={styles.unit}>ml</Text></View>
        <View style={styles.row}>
          <View style={styles.halfWrap}><Text style={styles.label}>Drenaje inicial</Text><TextInput {...inputProps} style={styles.input} value={initialDrainMl} onChangeText={setInitialDrainMl} placeholder="280" keyboardType="numeric" /></View>
          <View style={styles.halfWrap}><Text style={styles.label}>Ciclos</Text><TextInput {...inputProps} style={styles.input} value={cycles} onChangeText={updateCycles} placeholder="5" keyboardType="numeric" /></View>
        </View>
      </View>

      <Pressable style={styles.disclosure} onPress={() => setShowCycles((value) => !value)}><View style={styles.disclosureLeft}><Ionicons name="repeat-outline" size={20} color="#475569" /><Text style={styles.disclosureText}>UF por ciclo</Text></View><Ionicons name={showCycles ? "chevron-up" : "chevron-down"} size={20} color="#64748B" /></Pressable>
      {showCycles && (
        <View style={styles.card}>
          {Array.from({ length: cycleCount }, (_, index) => (
            <View key={index} style={styles.cycleRow}><Text style={styles.cycleLabel}>Ciclo {index + 1}</Text><View style={styles.cycleInputWrap}><TextInput {...inputProps} style={styles.cycleInput} value={cycleUf[index] ?? ""} onChangeText={(value) => setCycleUf((current) => { const next = [...current]; next[index] = value; return next; })} placeholder="UF" keyboardType="numbers-and-punctuation" /><Text style={styles.unit}>ml</Text></View></View>
          ))}
        </View>
      )}

      <Pressable style={styles.disclosure} onPress={() => setShowDetails((value) => !value)}><View style={styles.disclosureLeft}><Ionicons name="options-outline" size={20} color="#475569" /><Text style={styles.disclosureText}>Datos adicionales</Text></View><Ionicons name={showDetails ? "chevron-up" : "chevron-down"} size={20} color="#64748B" /></Pressable>
      {showDetails && (
        <View style={styles.card}>
          <Text style={styles.label}>Fecha de inicio</Text><TextInput {...inputProps} style={styles.input} value={startDate} onChangeText={(value) => { setStartDate(value); setDateSource("manual"); }} />
          <Text style={styles.label}>Fecha de término</Text><TextInput {...inputProps} style={styles.input} value={endDate} onChangeText={(value) => { setEndDate(value); setDateSource("manual"); }} />
          <View style={styles.row}><TextInput {...inputProps} style={[styles.input, styles.half]} value={startTime} onChangeText={setStartTime} placeholder="Inicio 22:42" /><TextInput {...inputProps} style={[styles.input, styles.half]} value={endTime} onChangeText={setEndTime} placeholder="Fin 08:02" /></View>
          <TextInput {...inputProps} style={styles.input} value={tpEst} onChangeText={setTpEst} placeholder="TP EST" />
          <TextInput {...inputProps} style={styles.input} value={totalFillMl} onChangeText={setTotalFillMl} placeholder="Volumen total infundido (ml)" keyboardType="numeric" />
          <TextInput {...inputProps} style={styles.input} value={lastFillMl} onChangeText={setLastFillMl} placeholder="Último llenado en cavidad (ml)" keyboardType="numeric" />
          <Text style={styles.label}>Concentración</Text><View style={styles.options}>{["1.5", "2.5", "4.25"].map((item) => <Pressable key={item} style={[styles.option, concentration === item && styles.optionSelected]} onPress={() => setConcentration(item)}><Text style={[styles.optionText, concentration === item && styles.optionTextSelected]}>{item}%</Text></Pressable>)}</View>
          <TextInput {...inputProps} style={styles.input} value={weightKg} onChangeText={setWeightKg} placeholder="Peso (kg)" keyboardType="decimal-pad" />
          <View style={styles.row}><TextInput {...inputProps} style={[styles.input, styles.half]} value={systolic} onChangeText={setSystolic} placeholder="Sistólica" keyboardType="numeric" /><TextInput {...inputProps} style={[styles.input, styles.half]} value={diastolic} onChangeText={setDiastolic} placeholder="Diastólica" keyboardType="numeric" /></View>
          <TextInput {...inputProps} style={styles.input} value={urineMl} onChangeText={setUrineMl} placeholder="Orina del día (ml)" keyboardType="numeric" />
          <TextInput {...inputProps} style={[styles.input, styles.notes]} value={observations} onChangeText={setObservations} placeholder="Observaciones" multiline />
        </View>
      )}

      <View style={styles.confirmNote}><Ionicons name="checkmark-circle-outline" size={22} color="#047857" /><Text style={styles.confirmNoteText}>Revisa los valores principales. Nada se guarda hasta que pulses Confirmar.</Text></View>
      <Pressable style={styles.saveButton} onPress={save}><Text style={styles.saveButtonText}>Confirmar y guardar</Text><Ionicons name="checkmark" size={20} color="#FFFFFF" /></Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  content: { padding: 20, paddingBottom: 46 },
  headerRow: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  backButton: { width: 42, height: 42, borderRadius: 13, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "#E2E8F0", marginRight: 12 },
  headerText: { flex: 1 },
  title: { color: "#0F172A", fontSize: 26, fontWeight: "900" },
  subtitle: { color: "#64748B", fontSize: 13, marginTop: 2, lineHeight: 18 },
  steps: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 4 },
  step: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#E2E8F0", alignItems: "center", justifyContent: "center" },
  stepActive: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#2563EB", alignItems: "center", justifyContent: "center" },
  stepDone: { width: 28, height: 28, borderRadius: 14, backgroundColor: "#10B981", alignItems: "center", justifyContent: "center" },
  stepText: { color: "#64748B", fontSize: 12, fontWeight: "900" },
  stepActiveText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  stepLine: { width: 48, height: 2, backgroundColor: "#E2E8F0" },
  stepLineActive: { width: 48, height: 2, backgroundColor: "#10B981" },
  stepCaption: { textAlign: "center", color: "#64748B", fontSize: 11, fontWeight: "700", marginTop: 6, marginBottom: 20 },
  heroCard: { backgroundColor: "#FFFFFF", borderRadius: 22, padding: 20, borderWidth: 1, borderColor: "#E2E8F0", alignItems: "center", marginBottom: 14 },
  heroIcon: { width: 62, height: 62, borderRadius: 20, backgroundColor: "#EFF6FF", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  heroTitle: { color: "#0F172A", fontSize: 20, fontWeight: "900" },
  heroText: { color: "#64748B", textAlign: "center", lineHeight: 20, marginTop: 5, marginBottom: 16 },
  primaryButton: { width: "100%", backgroundColor: "#2563EB", borderRadius: 14, padding: 14, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8, marginBottom: 9 },
  primaryButtonText: { color: "#FFFFFF", fontSize: 15, fontWeight: "900" },
  outlineButton: { width: "100%", backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14, borderWidth: 1, borderColor: "#BFDBFE", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  outlineButtonText: { color: "#2563EB", fontSize: 15, fontWeight: "900" },
  card: { backgroundColor: "#FFFFFF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#E2E8F0", marginBottom: 12 },
  cardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { color: "#0F172A", fontSize: 15, fontWeight: "900" },
  detectedDate: { color: "#2563EB", fontSize: 14, fontWeight: "900" },
  metaText: { color: "#64748B", fontSize: 12, marginTop: 4 },
  photoStrip: { gap: 10, paddingTop: 12, paddingBottom: 2 },
  photoItem: { width: 110, height: 110, borderRadius: 14, overflow: "hidden", backgroundColor: "#E2E8F0" },
  photo: { width: "100%", height: "100%", resizeMode: "cover" },
  photoBadge: { position: "absolute", left: 7, bottom: 7, width: 24, height: 24, borderRadius: 12, backgroundColor: "rgba(15,23,42,0.78)", alignItems: "center", justifyContent: "center" },
  photoBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "900" },
  removePhoto: { position: "absolute", right: 6, top: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: "rgba(15,23,42,0.78)", alignItems: "center", justifyContent: "center" },
  continueButton: { backgroundColor: "#2563EB", borderRadius: 16, padding: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  continueButtonSecondary: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#BFDBFE" },
  continueButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
  continueButtonTextSecondary: { color: "#2563EB" },
  summaryCard: { backgroundColor: "#EFF6FF", borderRadius: 18, padding: 16, borderWidth: 1, borderColor: "#BFDBFE", marginBottom: 18, marginTop: 10 },
  dateTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  smallLabel: { color: "#64748B", fontSize: 11, fontWeight: "800", textTransform: "uppercase" },
  sessionDate: { color: "#0F172A", fontSize: 18, fontWeight: "900", marginTop: 2 },
  editDates: { marginTop: 10 },
  editDatesText: { color: "#2563EB", fontSize: 13, fontWeight: "800" },
  sectionLabel: { color: "#64748B", fontSize: 11, fontWeight: "900", letterSpacing: 1, marginBottom: 8 },
  label: { color: "#334155", fontSize: 13, fontWeight: "800", marginBottom: 6 },
  input: { backgroundColor: "#F8FAFC", color: "#0F172A", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 13, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, marginBottom: 12 },
  unitInput: { flexDirection: "row", alignItems: "center", backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 13, paddingHorizontal: 13, marginBottom: 14 },
  unitTextInput: { flex: 1, color: "#0F172A", paddingVertical: 12, fontSize: 18, fontWeight: "800" },
  unit: { color: "#64748B", fontSize: 13, fontWeight: "800" },
  row: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  halfWrap: { flex: 1 },
  disclosure: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 15, borderWidth: 1, borderColor: "#E2E8F0", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  disclosureLeft: { flexDirection: "row", alignItems: "center", gap: 9 },
  disclosureText: { color: "#475569", fontSize: 14, fontWeight: "900" },
  cycleRow: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  cycleLabel: { width: 70, color: "#475569", fontSize: 13, fontWeight: "800" },
  cycleInputWrap: { flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 12, paddingHorizontal: 11 },
  cycleInput: { flex: 1, color: "#0F172A", paddingVertical: 10, fontSize: 15 },
  options: { flexDirection: "row", gap: 8, marginBottom: 14 },
  option: { flex: 1, backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 12, paddingVertical: 11, alignItems: "center" },
  optionSelected: { backgroundColor: "#EFF6FF", borderColor: "#2563EB" },
  optionText: { color: "#475569", fontWeight: "800" },
  optionTextSelected: { color: "#1D4ED8" },
  notes: { minHeight: 86, textAlignVertical: "top" },
  confirmNote: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "#ECFDF5", borderRadius: 15, padding: 14, marginTop: 4, marginBottom: 12, borderWidth: 1, borderColor: "#A7F3D0" },
  confirmNoteText: { color: "#065F46", flex: 1, fontSize: 13, lineHeight: 18, fontWeight: "700" },
  saveButton: { backgroundColor: "#2563EB", borderRadius: 16, padding: 16, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8 },
  saveButtonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "900" },
});
