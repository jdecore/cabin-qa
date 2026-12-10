import { useEffect, useMemo, useState } from 'react';
import { TelemetryChart } from './components/TelemetryChart';
import {
  CITIES,
  FAULT_LABELS,
  exportReadingsToCsv,
  fetchAmbientPm25,
  generateTelemetrySeries,
  summarizeQA,
  type CityId,
  type FaultMode,
  type QAStatus,
  type SavedAuditRun,
} from './lib/telemetry';

const STORAGE_KEY = 'cabinqa.auditRuns.v1';

function loadSavedRuns(): SavedAuditRun[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedAuditRun[]) : [];
  } catch {
    return [];
  }
}

function statusClass(status: QAStatus): string {
  if (status === 'PASS') return 'text-emerald-400';
  if (status === 'WARN') return 'text-amber-400';
  return 'text-red-400';
}

export default function App() {
  const [city, setCity] = useState<CityId>('bogota');
  const [faultMode, setFaultMode] = useState<FaultMode>('none');
  const [ambientPm25, setAmbientPm25] = useState<number>(CITIES.bogota.baselineAmbientPm25);
  const [source, setSource] = useState<'open-meteo' | 'deterministic-fallback'>('deterministic-fallback');
  const [savedRuns, setSavedRuns] = useState<SavedAuditRun[]>(() => loadSavedRuns());

  useEffect(() => {
    let active = true;
    fetchAmbientPm25(city).then((res) => {
      if (!active) return;
      setAmbientPm25(res.pm25);
      setSource(res.source);
    });
    return () => {
      active = false;
    };
  }, [city]);

  const readings = useMemo(
    () => generateTelemetrySeries(city, faultMode, ambientPm25),
    [city, faultMode, ambientPm25]
  );

  const summary = useMemo(() => summarizeQA(readings), [readings]);

  function handleSaveAudit() {
    const run: SavedAuditRun = {
      id: `RUN-${Date.now().toString(36).toUpperCase()}`,
      createdAt: new Date().toLocaleTimeString('es-CO', { hour12: false }),
      city,
      faultMode,
      source,
      reliabilityPct: summary.reliabilityPct,
      failedCount: summary.failed,
      overallStatus: summary.overallStatus,
    };
    const next = [run, ...savedRuns].slice(0, 8);
    setSavedRuns(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  function handleExportCsv() {
    const csv = exportReadingsToCsv(readings);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabinqa-${city}-${faultMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const cityProfile = CITIES[city];

  return (
    <div className="min-h-screen bg-[#000000] text-[#F5F5F7]">
      <header className="border-b border-white/15">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="text-base font-semibold tracking-tight text-white">CabinQA</span>
            <span className="font-mono-tabular text-xs text-zinc-400">ISO 12219-1 · Telemetry QA</span>
          </div>
          <nav className="flex items-center gap-6 text-sm text-zinc-300">
            <a href="#telemetria" className="hover:text-white">
              Telemetría
            </a>
            <a href="#matriz" className="hover:text-white">
              Matriz QA
            </a>
            <a href="#historial" className="hover:text-white">
              Auditorías
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full bg-[#0071E3] px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#0077ED]"
            >
              Exportar CSV
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Validación de calidad del aire en cabina vehicular.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400">
            Contrasta sensores ambientales automotrices (CO₂, PM2.5, VOC y respuesta HVAC) frente a estaciones
            exteriores de Bogotá y Quito, inyecta fallos reales de telemetría y audita reglas de integridad sin
            backend.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-white/15 pt-8 md:grid-cols-2">
            <div>
              <label htmlFor="city-select" className="block text-sm font-medium text-zinc-300">
                Ciudad de referencia ambiental
              </label>
              <div className="mt-3 flex gap-3">
                {(['bogota', 'quito'] as CityId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCity(id)}
                    aria-pressed={city === id}
                    className={`border px-4 py-2 text-sm font-medium transition-colors ${
                      city === id
                        ? 'border-white bg-white text-black'
                        : 'border-white/20 bg-transparent text-zinc-300 hover:border-white/50'
                    }`}
                  >
                    {CITIES[id].name} ({CITIES[id].elevationM} m)
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-zinc-500">
                Fuente exterior: <span className="font-mono-tabular text-zinc-300">{source}</span> · PM2.5 base:{' '}
                <span className="font-mono-tabular text-zinc-300">{ambientPm25} µg/m³</span>
              </p>
            </div>

            <div>
              <label htmlFor="fault-select" className="block text-sm font-medium text-zinc-300">
                QA Fault Injector (Simulador de fallos)
              </label>
              <select
                id="fault-select"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as FaultMode)}
                className="mt-3 w-full border border-white/20 bg-[#0A0A0B] px-3 py-2 text-sm text-white focus:border-[#0071E3] focus:outline-none"
              >
                {(Object.keys(FAULT_LABELS) as FaultMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {FAULT_LABELS[mode].label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-zinc-400">{FAULT_LABELS[faultMode].description}</p>
            </div>
          </div>
        </section>

        <section className="border-y border-white/15 bg-[#050506]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-white/15 px-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <div className="text-xs text-zinc-400">Estado Global QA</div>
              <div
                data-testid="overall-status"
                className={`font-mono-tabular mt-1 text-2xl font-semibold ${statusClass(summary.overallStatus)}`}
              >
                {summary.overallStatus}
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-xs text-zinc-400">Confiabilidad de Tramas</div>
              <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {summary.reliabilityPct}%
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-xs text-zinc-400">Fallos Críticos (FAIL)</div>
              <div data-testid="failed-count" className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {summary.failed} / {summary.total}
              </div>
            </div>
            <div className="py-6 sm:pl-6">
              <div className="text-xs text-zinc-400">Altitud / Referencia</div>
              <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                {cityProfile.elevationM} m
              </div>
            </div>
          </div>
        </section>

        <section id="telemetria" className="mx-auto max-w-6xl px-6 py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Serie temporal de cabina — {cityProfile.name}
              </h2>
              <p className="mt-1 text-sm text-zinc-400">
                Ventana de 60 minutos con umbral de apertura HVAC en 1500 ppm de CO₂.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveAudit}
              className="border border-white/25 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:border-white"
            >
              Guardar auditoría local
            </button>
          </div>
          <div className="mt-8 border-t border-white/10 pt-6">
            <TelemetryChart readings={readings} />
          </div>
        </section>

        <section id="matriz" className="border-t border-white/15">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Matriz de validación por trama</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Reglas activas: QA-01 (señal nula), QA-02 (rango físico), QA-03 (HVAC), QA-04 (deriva PM2.5), QA-05
              (VOC ISO 12219-1).
            </p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/20 text-xs text-zinc-400">
                    <th className="py-3 pr-4 font-medium">Hora</th>
                    <th className="py-3 pr-4 font-medium">CO₂ (ppm)</th>
                    <th className="py-3 pr-4 font-medium">PM2.5 (µg/m³)</th>
                    <th className="py-3 pr-4 font-medium">VOC</th>
                    <th className="py-3 pr-4 font-medium">Humedad</th>
                    <th className="py-3 pr-4 font-medium">HVAC</th>
                    <th className="py-3 pr-4 font-medium">Regla</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {readings.map((r) => (
                    <tr key={r.timestamp} className="hover:bg-white/[0.02]">
                      <td className="font-mono-tabular py-2.5 pr-4 text-zinc-300">{r.timestamp}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.co2Ppm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.pm25UgM3 ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.vocIndex ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {r.humidityPct !== null ? `${r.humidityPct}%` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-zinc-400">
                        {r.hvacRecirculation ? 'RECIRC' : 'EXTERIOR'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-zinc-300">{r.ruleId}</td>
                      <td className={`font-mono-tabular py-2.5 pr-4 font-semibold ${statusClass(r.status)}`}>
                        {r.status}
                      </td>
                      <td className="py-2.5 text-zinc-400">{r.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="historial" className="border-t border-white/15">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-semibold tracking-tight text-white">Historial de auditorías (localStorage)</h2>
            {savedRuns.length === 0 ? (
              <p className="mt-3 text-sm text-zinc-500">
                Aún no has guardado auditorías. Usa “Guardar auditoría local” para registrar esta ejecución en el
                navegador.
              </p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/20 text-xs text-zinc-400">
                      <th className="py-2.5 pr-4 font-medium">ID</th>
                      <th className="py-2.5 pr-4 font-medium">Hora</th>
                      <th className="py-2.5 pr-4 font-medium">Ciudad</th>
                      <th className="py-2.5 pr-4 font-medium">Escenario</th>
                      <th className="py-2.5 pr-4 font-medium">Confiabilidad</th>
                      <th className="py-2.5 font-medium">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {savedRuns.map((run) => (
                      <tr key={run.id}>
                        <td className="font-mono-tabular py-2.5 pr-4 text-zinc-300">{run.id}</td>
                        <td className="font-mono-tabular py-2.5 pr-4 text-zinc-400">{run.createdAt}</td>
                        <td className="py-2.5 pr-4">{CITIES[run.city].name}</td>
                        <td className="py-2.5 pr-4 text-zinc-300">{FAULT_LABELS[run.faultMode].label}</td>
                        <td className="font-mono-tabular py-2.5 pr-4">{run.reliabilityPct}%</td>
                        <td className={`font-mono-tabular py-2.5 font-semibold ${statusClass(run.overallStatus)}`}>
                          {run.overallStatus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
