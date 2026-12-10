export type CityId = 'bogota' | 'quito';

export type FaultMode =
  | 'none'
  | 'sensor_disconnect'
  | 'impossible_spike'
  | 'hvac_stuck'
  | 'sensor_drift';

export type QAStatus = 'PASS' | 'WARN' | 'FAIL';

export interface CityProfile {
  id: CityId;
  name: string;
  country: string;
  elevationM: number;
  lat: number;
  lon: number;
  baselineAmbientPm25: number;
  baselineHumidity: number;
}

export interface TelemetryReading {
  timestamp: string;
  minute: number;
  co2Ppm: number | null;
  pm25UgM3: number | null;
  vocIndex: number | null;
  humidityPct: number | null;
  ambientPm25: number;
  hvacRecirculation: boolean;
  status: QAStatus;
  ruleId: string;
  diagnostic: string;
}

export interface QASummary {
  total: number;
  passed: number;
  warned: number;
  failed: number;
  reliabilityPct: number;
  overallStatus: QAStatus;
}

export interface SavedAuditRun {
  id: string;
  createdAt: string;
  city: CityId;
  faultMode: FaultMode;
  source: 'open-meteo' | 'deterministic-fallback';
  reliabilityPct: number;
  failedCount: number;
  overallStatus: QAStatus;
}

export const CITIES: Record<CityId, CityProfile> = {
  bogota: {
    id: 'bogota',
    name: 'Bogotá',
    country: 'Colombia',
    elevationM: 2640,
    lat: 4.711,
    lon: -74.0721,
    baselineAmbientPm25: 24.5,
    baselineHumidity: 68,
  },
  quito: {
    id: 'quito',
    name: 'Quito',
    country: 'Ecuador',
    elevationM: 2850,
    lat: -0.1807,
    lon: -78.4678,
    baselineAmbientPm25: 19.8,
    baselineHumidity: 64,
  },
};

export const FAULT_LABELS: Record<FaultMode, { label: string; description: string }> = {
  none: {
    label: 'Operación nominal',
    description: 'Sensores Sensirion CO₂/PM2.5/VOC operando dentro de especificación ISO 12219-1.',
  },
  sensor_disconnect: {
    label: 'Desconexión de sensor (null/timeout)',
    description: 'Simula pérdida de bus CAN/I2C con tramas nulas en CO₂ y PM2.5.',
  },
  impossible_spike: {
    label: 'Pico físicamente imposible',
    description: 'Inyecta PM2.5 negativo (-18 µg/m³) y humedad 142% fuera de rango físico.',
  },
  hvac_stuck: {
    label: 'Fallo de respuesta HVAC',
    description: 'CO₂ supera 1500 ppm pero la compuerta permanece en recirculación cerrada.',
  },
  sensor_drift: {
    label: 'Deriva progresiva (drift)',
    description: 'Desviación acumulada de +14 µg/m³ por muestra respecto a la referencia exterior.',
  },
};

export function validateReading(
  input: Omit<TelemetryReading, 'status' | 'ruleId' | 'diagnostic'>
): TelemetryReading {
  if (
    input.co2Ppm === null ||
    input.pm25UgM3 === null ||
    input.vocIndex === null ||
    input.humidityPct === null
  ) {
    return {
      ...input,
      status: 'FAIL',
      ruleId: 'QA-01',
      diagnostic: 'Trama incompleta: pérdida de señal en bus de sensor ambiental.',
    };
  }

  if (
    input.pm25UgM3 < 0 ||
    input.pm25UgM3 > 1000 ||
    input.humidityPct < 0 ||
    input.humidityPct > 100 ||
    input.co2Ppm < 300 ||
    input.co2Ppm > 10000
  ) {
    return {
      ...input,
      status: 'FAIL',
      ruleId: 'QA-02',
      diagnostic: 'Valor físicamente imposible fuera de los límites del sensor.',
    };
  }

  if (input.co2Ppm > 1500 && input.hvacRecirculation) {
    return {
      ...input,
      status: 'FAIL',
      ruleId: 'QA-03',
      diagnostic: 'Fallo HVAC: CO₂ > 1500 ppm sin apertura de entrada de aire exterior.',
    };
  }

  if (input.pm25UgM3 > input.ambientPm25 * 2.4 && input.pm25UgM3 > 60) {
    return {
      ...input,
      status: 'WARN',
      ruleId: 'QA-04',
      diagnostic: 'Posible deriva de sensor PM2.5 respecto a estación ambiental exterior.',
    };
  }

  if (input.vocIndex > 250) {
    return {
      ...input,
      status: 'WARN',
      ruleId: 'QA-05',
      diagnostic: 'Índice VOC elevado (revisar umbral ISO 12219-1 / ventilación).',
    };
  }

  return {
    ...input,
    status: 'PASS',
    ruleId: 'OK',
    diagnostic: 'Telemetría válida y respuesta HVAC consistente.',
  };
}

export function generateTelemetrySeries(
  cityId: CityId,
  faultMode: FaultMode,
  ambientPm25Override?: number
): TelemetryReading[] {
  const city = CITIES[cityId];
  const ambientBase = ambientPm25Override ?? city.baselineAmbientPm25;
  const rows: TelemetryReading[] = [];

  for (let i = 0; i < 12; i++) {
    const minute = i * 5;
    const timestamp = `08:${String(minute).padStart(2, '0')}`;
    const wave = Math.sin(i * 0.65);

    let co2Ppm: number | null = Math.round(620 + i * 42 + wave * 35);
    let pm25UgM3: number | null = Number((ambientBase * 0.52 + wave * 2.4 + i * 0.35).toFixed(1));
    let vocIndex: number | null = Math.round(115 + i * 6 + wave * 12);
    let humidityPct: number | null = Math.round(city.baselineHumidity - 12 + wave * 3);
    let hvacRecirculation = pm25UgM3 > 16;

    if (faultMode === 'sensor_disconnect' && (i === 5 || i === 6)) {
      co2Ppm = null;
      pm25UgM3 = null;
    } else if (faultMode === 'impossible_spike' && i === 7) {
      pm25UgM3 = -18.4;
      humidityPct = 142;
    } else if (faultMode === 'hvac_stuck' && i >= 6) {
      co2Ppm = 1580 + (i - 6) * 95;
      hvacRecirculation = true;
    } else if (faultMode === 'sensor_drift' && i >= 4) {
      pm25UgM3 = Number((pm25UgM3 + (i - 3) * 14.5).toFixed(1));
    }

    rows.push(
      validateReading({
        timestamp,
        minute,
        co2Ppm,
        pm25UgM3,
        vocIndex,
        humidityPct,
        ambientPm25: Number(ambientBase.toFixed(1)),
        hvacRecirculation,
      })
    );
  }

  return rows;
}

export function summarizeQA(readings: TelemetryReading[]): QASummary {
  const total = readings.length;
  const passed = readings.filter((r) => r.status === 'PASS').length;
  const warned = readings.filter((r) => r.status === 'WARN').length;
  const failed = readings.filter((r) => r.status === 'FAIL').length;
  const reliabilityPct = total === 0 ? 0 : Math.round(((passed + warned * 0.5) / total) * 100);
  const overallStatus: QAStatus = failed > 0 ? 'FAIL' : warned > 0 ? 'WARN' : 'PASS';
  return { total, passed, warned, failed, reliabilityPct, overallStatus };
}

export async function fetchAmbientPm25(
  cityId: CityId
): Promise<{ pm25: number; source: 'open-meteo' | 'deterministic-fallback' }> {
  const city = CITIES[cityId];
  try {
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${city.lat}&longitude=${city.lon}&current=pm2_5`;
    const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = (await res.json()) as { current?: { pm2_5?: number } };
    const value = data?.current?.pm2_5;
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      return { pm25: Number(value.toFixed(1)), source: 'open-meteo' };
    }
  } catch {
    // Fallback determinista para offline y CI
  }
  return { pm25: city.baselineAmbientPm25, source: 'deterministic-fallback' };
}

export function exportReadingsToCsv(readings: TelemetryReading[]): string {
  const header = 'timestamp,co2_ppm,pm25_ug_m3,voc_index,humidity_pct,ambient_pm25,hvac_recirc,status,rule_id,diagnostic';
  const lines = readings.map((r) =>
    [
      r.timestamp,
      r.co2Ppm ?? 'NULL',
      r.pm25UgM3 ?? 'NULL',
      r.vocIndex ?? 'NULL',
      r.humidityPct ?? 'NULL',
      r.ambientPm25,
      r.hvacRecirculation,
      r.status,
      r.ruleId,
      `"${r.diagnostic.replace(/"/g, '""')}"`,
    ].join(',')
  );
  return [header, ...lines].join('\n');
}
