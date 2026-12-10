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
  if (status === 'PASS') return 'text-pass';
  if (status === 'WARN') return 'text-warn';
  return 'text-fail';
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
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <span className="text-lg font-bold tracking-tight text-ink">CabinQA</span>
          <nav className="flex items-center gap-6 text-sm font-medium text-muted">
            <a href="#telemetria" className="hover:text-ink">
              Telemetría
            </a>
            <a href="#matriz" className="hover:text-ink">
              Matriz QA
            </a>
            <a href="#casos-qa" className="hover:text-ink">
              Casos y Bugs
            </a>
            <a href="#historial" className="hover:text-ink">
              Auditorías
            </a>
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full bg-accent px-4 py-1.5 text-sm font-semibold text-canvas transition-colors hover:bg-accent-hover"
            >
              Exportar CSV
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 py-16">
          <h1 className="font-display-editorial max-w-4xl text-5xl text-ink sm:text-7xl">
            Sin sensores validados,{' '}
            <span className="text-accent">la cabina miente.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
            Inyecta fallos de aire vehicular y valida qué regla QA los detecta.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 border-t border-line pt-6 text-sm text-ink sm:grid-cols-3">
            <div>
              <strong className="font-semibold">1. Elige ciudad:</strong> carga PM2.5 exterior real de Bogotá o Quito.
            </div>
            <div>
              <strong className="font-semibold">2. Inyecta un fallo:</strong> rompe sensores o compuerta HVAC.
            </div>
            <div>
              <strong className="font-semibold">3. Audita el resultado:</strong> verifica qué regla QA dispara FAIL.
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-line pt-8 md:grid-cols-2">
            <div>
              <span id="city-group-label" className="block text-sm font-semibold text-ink">
                Ciudad de referencia ambiental
              </span>
              <div role="group" aria-labelledby="city-group-label" className="mt-3 flex gap-3">
                {(['bogota', 'quito'] as CityId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCity(id)}
                    aria-pressed={city === id}
                    className={`border px-4 py-2 text-sm font-semibold transition-colors ${
                      city === id
                        ? 'border-ink bg-ink text-canvas'
                        : 'border-line bg-transparent text-ink hover:border-ink'
                    }`}
                  >
                    {CITIES[id].name} ({CITIES[id].elevationM} m)
                  </button>
                ))}
              </div>
              <p className="mt-3 text-sm text-muted">
                Fuente exterior: <span className="font-mono-tabular font-medium text-ink">{source}</span> (PM2.5 base:{' '}
                <span className="font-mono-tabular font-medium text-ink">{ambientPm25} µg/m³</span>)
              </p>
            </div>

            <div>
              <label htmlFor="fault-select" className="block text-sm font-semibold text-ink">
                QA Fault Injector (Simulador de fallos)
              </label>
              <select
                id="fault-select"
                value={faultMode}
                onChange={(e) => setFaultMode(e.target.value as FaultMode)}
                className="mt-3 w-full border border-ink bg-canvas px-3 py-2 text-sm font-medium text-ink focus:border-accent focus:outline-none"
              >
                {(Object.keys(FAULT_LABELS) as FaultMode[]).map((mode) => (
                  <option key={mode} value={mode}>
                    {FAULT_LABELS[mode].label}
                  </option>
                ))}
              </select>
              <p className="mt-3 text-sm text-muted">{FAULT_LABELS[faultMode].description}</p>
            </div>
          </div>
        </section>

        <section className="border-y border-line bg-surface">
          <div className="mx-auto grid max-w-6xl grid-cols-2 divide-y divide-line px-6 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <div className="text-sm font-medium text-muted">Estado Global QA</div>
              <div
                data-testid="overall-status"
                className={`font-mono-tabular mt-1 text-3xl font-bold ${statusClass(summary.overallStatus)}`}
              >
                {summary.overallStatus}
              </div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-sm font-medium text-muted">Confiabilidad</div>
              <div className="font-mono-tabular mt-1 text-3xl font-bold text-ink">{summary.reliabilityPct}%</div>
            </div>
            <div className="py-6 sm:px-6">
              <div className="text-sm font-medium text-muted">Fallos Críticos</div>
              <div data-testid="failed-count" className="font-mono-tabular mt-1 text-3xl font-bold text-ink">
                {summary.failed} / {summary.total}
              </div>
            </div>
            <div className="py-6 sm:pl-6">
              <div className="text-sm font-medium text-muted">Altitud</div>
              <div className="font-mono-tabular mt-1 text-3xl font-bold text-ink">{cityProfile.elevationM} m</div>
            </div>
          </div>
        </section>

        <section id="telemetria" className="mx-auto max-w-6xl px-6 py-14">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-ink">
                Serie temporal en cabina ({cityProfile.name})
              </h2>
              <p className="mt-1 text-sm text-muted">
                Si la línea negra de CO₂ cruza el límite rojo de 1500 ppm con recirculación cerrada, QA marca fallo
                crítico.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveAudit}
              className="border border-ink px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-ink hover:text-canvas"
            >
              Guardar auditoría local
            </button>
          </div>
          <div className="mt-6 border-t border-line pt-6">
            <TelemetryChart readings={readings} />
          </div>
        </section>

        <section id="matriz" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Matriz de validación por trama</h2>
            <p className="mt-1 text-sm text-muted">
              Reglas activas: QA-01 (señal nula), QA-02 (rango físico), QA-03 (HVAC), QA-04 (deriva PM2.5) y QA-05
              (VOC ISO 12219-1).
            </p>
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-ink text-sm font-semibold text-ink">
                    <th className="py-3 pr-4">Hora</th>
                    <th className="py-3 pr-4">CO₂ (ppm)</th>
                    <th className="py-3 pr-4">PM2.5</th>
                    <th className="py-3 pr-4">VOC</th>
                    <th className="py-3 pr-4">Humedad</th>
                    <th className="py-3 pr-4">HVAC</th>
                    <th className="py-3 pr-4">Regla</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {readings.map((r) => (
                    <tr key={r.timestamp} className="hover:bg-surface">
                      <td className="font-mono-tabular py-2.5 pr-4 text-ink">{r.timestamp}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.co2Ppm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.pm25UgM3 ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">{r.vocIndex ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-2.5 pr-4">
                        {r.humidityPct !== null ? `${r.humidityPct}%` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-muted">
                        {r.hvacRecirculation ? 'RECIRC' : 'EXTERIOR'}
                      </td>
                      <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{r.ruleId}</td>
                      <td className={`font-mono-tabular py-2.5 pr-4 font-bold ${statusClass(r.status)}`}>
                        {r.status}
                      </td>
                      <td className="py-2.5 text-muted">{r.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="casos-qa" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-ink">Suite de QA Manual y Reportes de Bugs</h2>
                <p className="mt-1 text-sm text-muted">
                  Haz clic en “Ejecutar” en cualquier caso para comprobar el resultado esperado en vivo.
                </p>
              </div>
              <span className="font-mono-tabular text-sm font-medium text-muted">
                Vitest (5 unit), Playwright (3 E2E), GitHub Actions CI
              </span>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-ink text-sm font-semibold text-ink">
                    <th className="py-2.5 pr-4">Caso</th>
                    <th className="py-2.5 pr-4">Técnica QA</th>
                    <th className="py-2.5 pr-4">Escenario</th>
                    <th className="py-2.5 pr-4">Resultado Esperado</th>
                    <th className="py-2.5">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {[
                    {
                      id: 'TC-01',
                      tech: 'Partición válida',
                      cityId: 'bogota' as CityId,
                      fault: 'none' as FaultMode,
                      expected: 'Estado PASS, 0/12 fallos, 100% confiabilidad',
                    },
                    {
                      id: 'TC-02',
                      tech: 'Valor nulo (Bus CAN)',
                      cityId: 'quito' as CityId,
                      fault: 'sensor_disconnect' as FaultMode,
                      expected: 'Regla QA-01, 2 tramas NULL, estado FAIL',
                    },
                    {
                      id: 'TC-03',
                      tech: 'Valores límite',
                      cityId: 'bogota' as CityId,
                      fault: 'impossible_spike' as FaultMode,
                      expected: 'Regla QA-02, PM2.5 negativo, estado FAIL',
                    },
                    {
                      id: 'TC-04',
                      tech: 'Transición de estado',
                      cityId: 'bogota' as CityId,
                      fault: 'hvac_stuck' as FaultMode,
                      expected: 'Regla QA-03, CO₂ > 1500 ppm en RECIRC, FAIL',
                    },
                  ].map((tc) => (
                    <tr key={tc.id}>
                      <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{tc.id}</td>
                      <td className="py-2.5 pr-4 text-ink">{tc.tech}</td>
                      <td className="py-2.5 pr-4 text-muted">{FAULT_LABELS[tc.fault].label}</td>
                      <td className="font-mono-tabular py-2.5 pr-4 text-sm text-ink">{tc.expected}</td>
                      <td className="py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCity(tc.cityId);
                            setFaultMode(tc.fault);
                          }}
                          className="border border-ink px-3 py-1 text-sm font-semibold text-ink hover:bg-ink hover:text-canvas"
                        >
                          Ejecutar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-10 border-t border-line pt-8">
              <h3 className="text-lg font-bold text-ink">Bug Report Documentado (Formato Estándar)</h3>
              <div className="mt-4 grid grid-cols-1 gap-6 text-sm text-muted md:grid-cols-3">
                <div>
                  <span className="font-mono-tabular font-semibold text-fail">BUG-CAB-004 (Severidad Alta)</span>
                  <p className="mt-1 text-ink">
                    Compuerta HVAC permanece en RECIRC cuando CO₂ supera 1500 ppm.
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-ink">Pasos para reproducir</span>
                  <p className="mt-1">
                    1. Seleccionar Bogotá. 2. Activar “Fallo de respuesta HVAC”. 3. Revisar tramas desde 08:30.
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-ink">Esperado vs. Actual</span>
                  <p className="mt-1">
                    Esperado: apertura a EXTERIOR. Actual: permanece en RECIRC y motor dispara regla QA-03 (FAIL).
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="historial" className="border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-14">
            <h2 className="text-2xl font-bold tracking-tight text-ink">Historial de auditorías (localStorage)</h2>
            {savedRuns.length === 0 ? (
              <p className="mt-3 text-sm text-muted">
                Aún no has guardado auditorías. Usa “Guardar auditoría local” para registrar esta ejecución en el
                navegador.
              </p>
            ) : (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink text-sm font-semibold text-ink">
                      <th className="py-2.5 pr-4">ID</th>
                      <th className="py-2.5 pr-4">Hora</th>
                      <th className="py-2.5 pr-4">Ciudad</th>
                      <th className="py-2.5 pr-4">Escenario</th>
                      <th className="py-2.5 pr-4">Confiabilidad</th>
                      <th className="py-2.5">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {savedRuns.map((run) => (
                      <tr key={run.id} data-testid="audit-row">
                        <td className="font-mono-tabular py-2.5 pr-4 font-semibold text-ink">{run.id}</td>
                        <td className="font-mono-tabular py-2.5 pr-4 text-muted">{run.createdAt}</td>
                        <td className="py-2.5 pr-4">{CITIES[run.city].name}</td>
                        <td className="py-2.5 pr-4 text-muted">{FAULT_LABELS[run.faultMode].label}</td>
                        <td className="font-mono-tabular py-2.5 pr-4">{run.reliabilityPct}%</td>
                        <td className={`font-mono-tabular py-2.5 font-bold ${statusClass(run.overallStatus)}`}>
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
