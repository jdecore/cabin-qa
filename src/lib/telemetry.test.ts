import { describe, expect, it } from 'vitest';
import {
  exportReadingsToCsv,
  generateTelemetrySeries,
  summarizeQA,
  validateReading,
} from './telemetry';

describe('CabinQA telemetry validation engine', () => {
  it('passes nominal Bogotá telemetry without failures', () => {
    const series = generateTelemetrySeries('bogota', 'none', 22.0);
    const summary = summarizeQA(series);
    expect(summary.failed).toBe(0);
    expect(summary.overallStatus).toBe('PASS');
    expect(summary.reliabilityPct).toBe(100);
  });

  it('flags QA-01 when sensor bus disconnects (null values)', () => {
    const series = generateTelemetrySeries('quito', 'sensor_disconnect', 18.0);
    const disconnected = series.filter((r) => r.ruleId === 'QA-01');
    expect(disconnected.length).toBe(2);
    expect(disconnected[0].status).toBe('FAIL');
  });

  it('flags QA-02 on physically impossible negative PM2.5 or >100% humidity', () => {
    const result = validateReading({
      timestamp: '08:35',
      minute: 35,
      co2Ppm: 720,
      pm25UgM3: -18.4,
      vocIndex: 120,
      humidityPct: 142,
      ambientPm25: 20,
      hvacRecirculation: false,
    });
    expect(result.status).toBe('FAIL');
    expect(result.ruleId).toBe('QA-02');
  });

  it('flags QA-03 when CO2 exceeds 1500 ppm while HVAC stays in recirculation', () => {
    const series = generateTelemetrySeries('bogota', 'hvac_stuck', 24.5);
    const hvacFails = series.filter((r) => r.ruleId === 'QA-03');
    expect(hvacFails.length).toBeGreaterThan(0);
    expect(summarizeQA(series).overallStatus).toBe('FAIL');
  });

  it('exports valid CSV with headers and NULL markers', () => {
    const series = generateTelemetrySeries('bogota', 'sensor_disconnect', 24.5);
    const csv = exportReadingsToCsv(series);
    expect(csv).toContain('timestamp,co2_ppm,pm25_ug_m3');
    expect(csv).toContain('NULL');
  });
});
