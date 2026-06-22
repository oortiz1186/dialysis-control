export function formatBalance(value: number | null | undefined) {
  const amount = value ?? 0;

  if (amount > 0) return `+${amount} ml`;
  if (amount < 0) return `${amount} ml`;

  return `0 ml`;
}

export function getDayName(dateText: string) {
  const parts = dateText.split("/");

  if (parts.length !== 3) return "";

  const day = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const year = Number(parts[2]);

  const date = new Date(year, month, day);

  const days = [
    "Domingo",
    "Lunes",
    "Martes",
    "Miércoles",
    "Jueves",
    "Viernes",
    "Sábado",
  ];

  return days[date.getDay()];
}

export function getBalanceStatus(balance: number | null | undefined) {
  const value = balance ?? 0;

  if (value > 0) {
    return {
      text: "🔴 Retención de líquido",
      color: "#DC2626",
    };
  }

  if (value < 0) {
    return {
      text: "🟢 Ultrafiltración favorable",
      color: "#16A34A",
    };
  }

  return {
    text: "⚪ Balance neutro",
    color: "#6B7280",
  };
}
