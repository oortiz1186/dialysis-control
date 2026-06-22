export interface Exchange {
  id: string;

  exchangeNumber: number;

  concentration: string;

  medicationIp?: string;

  drainStartTime: string;
  drainEndTime: string;
  drainAmount: number;

  fillStartTime: string;
  fillEndTime: string;
  fillAmount: number;

  appearance?: string;

  urineMl?: number;

  observations?: string;

  partialBalance: number;
}

export interface DailyRecord {
  id: string;

  date: string;

  weightKg?: number;

  systolic?: number;
  diastolic?: number;

  globalBalance: number;

  exchanges: Exchange[];
}
