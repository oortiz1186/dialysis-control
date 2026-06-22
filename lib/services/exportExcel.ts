import { db } from "@/lib/database/db";
import { formatBalance, getDayName } from "@/lib/utils/formatters";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";

type DailyRecord = {
  id: string;
  date: string;
  weightKg: number | null;
  systolic: number | null;
  diastolic: number | null;
  urineMl: number | null;
  globalBalance: number;
};

type Exchange = {
  exchangeNumber: number;
  concentration: string | null;
  medicationIp: string | null;
  drainStartTime: string | null;
  drainEndTime: string | null;
  drainAmount: number | null;
  fillStartTime: string | null;
  fillEndTime: string | null;
  fillAmount: number | null;
  appearance: string | null;
  observations: string | null;
  partialBalance: number | null;
};

export async function exportDialysisExcel() {
  try {
    const rows: any[][] = [];

    rows.push(["REGISTRO DE DIÁLISIS PERITONEAL"]);
    rows.push([]);
    rows.push([
      "Fecha",
      "N° Baño",
      "TA",
      "%",
      "Med IP",
      "Entrada",
      "Cantidad",
      "Salida",
      "Cantidad",
      "Balance parcial",
      "Balance global",
      "Obs",
      "Orina",
    ]);

    const days = db.getAllSync<DailyRecord>(`
      SELECT *
      FROM daily_records
      ORDER BY id ASC
    `);

    days.forEach((day) => {
      const exchanges = db.getAllSync<Exchange>(
        `SELECT *
         FROM exchanges
         WHERE dailyRecordId = ?
         ORDER BY exchangeNumber ASC`,
        [day.id],
      );

      exchanges.forEach((exchange, index) => {
        rows.push([
          index === 0 ? `${day.date} ${getDayName(day.date)}` : "",
          exchange.exchangeNumber,
          index === 0 ? `${day.systolic ?? "-"}/${day.diastolic ?? "-"}` : "",
          exchange.concentration ?? "-",
          exchange.medicationIp ?? "",
          `${exchange.fillStartTime ?? "--:--"} - ${exchange.fillEndTime ?? "--:--"}`,
          exchange.fillAmount ?? 0,
          `${exchange.drainStartTime ?? "--:--"} - ${exchange.drainEndTime ?? "--:--"}`,
          exchange.drainAmount ?? 0,
          formatBalance(exchange.partialBalance),
          index === exchanges.length - 1
            ? formatBalance(day.globalBalance)
            : "",
          exchange.observations || exchange.appearance || "",
          index === 0 ? `${day.urineMl ?? "-"} ml` : "",
        ]);
      });

      rows.push([]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    worksheet["!cols"] = [
      { wch: 18 },
      { wch: 10 },
      { wch: 12 },
      { wch: 8 },
      { wch: 18 },
      { wch: 18 },
      { wch: 12 },
      { wch: 18 },
      { wch: 12 },
      { wch: 18 },
      { wch: 18 },
      { wch: 22 },
      { wch: 12 },
    ];

    worksheet["!merges"] = [
      {
        s: { r: 0, c: 0 },
        e: { r: 0, c: 12 },
      },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Registro DP");

    const base64 = XLSX.write(workbook, {
      type: "base64",
      bookType: "xlsx",
    });

    const fileUri =
      FileSystem.documentDirectory + `Reporte_Dialisis_${Date.now()}.xlsx`;

    await FileSystem.writeAsStringAsync(fileUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    await Sharing.shareAsync(fileUri, {
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      dialogTitle: "Compartir reporte de diálisis",
    });
  } catch (error) {
    console.log("Error exportando Excel:", error);
  }
}
