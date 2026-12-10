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
  const cityProfile = CITIES[city];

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

  return (
    <div className="min-h-screen bg-gutter text-ink">
      <header className="sticky top-0 z-10 bg-gutter/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="AireQA" width="28" height="28" className="h-7 w-7" />
            <span className="text-xl font-black tracking-tight text-ink">AireQA</span>
          </div>
          <nav className="flex items-center gap-7 text-base font-medium text-ink-muted">
            <a href="#simulador" className="hover:text-ink">
              Simulador
            </a>
            <a href="#telemetria" className="hover:text-ink">
              Telemetría
            </a>
            <a href="#casos-qa" className="hover:text-ink">
              Casos QA
            </a>
            <a href="#historial" className="hover:text-ink">
              Auditorías
            </a>
          </nav>
        </div>
      </header>

      <main className="space-y-3 px-3 pb-3">
        {/* ACTO 1: HERO PURO DE UN SOLO PRODUCTO (SIN BOTONES) */}
        <section className="bg-tile-light px-6 py-20 text-center sm:py-28">
          <div className="text-xl font-semibold text-ink">AireQA</div>
          <h1 className="font-heavy-native mx-auto mt-3 max-w-4xl text-5xl text-ink sm:text-7xl">
            Sin sensores validados, la cabina miente.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl text-ink-muted sm:text-2xl">
            Aseguramiento de calidad para telemetría ambiental vehicular en Bogotá y Quito.
          </p>
        </section>

        {/* ACTO 2: EL PROBLEMA Y QUÉ SOLUCIONA (STORYTELLING CENTRADO) */}
        <section className="bg-gutter px-6 py-20 text-center sm:py-24">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-heavy-native text-4xl text-ink sm:text-5xl">
              Un sensor roto parece un dato normal.
            </h2>
            <p className="mt-6 text-xl leading-relaxed text-ink-muted">
              Los vehículos conectados miden CO₂, PM2.5 y compuestos volátiles cada segundo. Pero cuando un bus CAN
              pierde señal, un sensor deriva o la compuerta HVAC queda bloqueada,{' '}
              <strong className="font-semibold text-ink">
                el software muestra cifras falsas sin alertar al conductor ni a la flota.
              </strong>{' '}
              AireQA contrasta cada lectura con estaciones ambientales reales y valida 5 reglas críticas de integridad
              antes de que el error llegue a producción.
            </p>
          </div>
        </section>

        {/* 2-COLUMN APPLE PROMO GRID: LIGHT CONTROLS + DARK LIVE QA STATUS */}
        <section id="simulador" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-light px-8 py-14 sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Configura la prueba.</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Elige la ciudad de referencia ambiental e inyecta un fallo real de telemetría.
            </p>

            <div className="mt-8 space-y-6">
              <div>
                <span id="city-group-label" className="block text-base font-semibold text-ink">
                  Ciudad de referencia
                </span>
                <div role="group" aria-labelledby="city-group-label" className="mt-3 flex flex-wrap gap-3">
                  {(['bogota', 'quito'] as CityId[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCity(id)}
                      aria-pressed={city === id}
                      className={`rounded-full px-5 py-2.5 text-base font-medium transition-colors ${
                        city === id
                          ? 'bg-ink text-gutter'
                          : 'border border-line-light bg-gutter text-ink hover:border-ink'
                      }`}
                    >
                      {CITIES[id].name} ({CITIES[id].elevationM} m)
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-base text-ink-muted">
                  Fuente: <span className="font-mono-tabular font-semibold text-ink">{source}</span> (PM2.5 exterior:{' '}
                  <span className="font-mono-tabular font-semibold text-ink">{ambientPm25} µg/m³</span>)
                </p>
              </div>

              <div>
                <label htmlFor="fault-select" className="block text-base font-semibold text-ink">
                  QA Fault Injector
                </label>
                <select
                  id="fault-select"
                  value={faultMode}
                  onChange={(e) => setFaultMode(e.target.value as FaultMode)}
                  className="mt-3 w-full border border-line-light bg-gutter px-4 py-3 text-base font-medium text-ink focus:border-brand focus:outline-none"
                >
                  {(Object.keys(FAULT_LABELS) as FaultMode[]).map((mode) => (
                    <option key={mode} value={mode}>
                      {FAULT_LABELS[mode].label}
                    </option>
                  ))}
                </select>
                <p className="mt-3 text-base text-ink-muted">{FAULT_LABELS[faultMode].description}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
                Veredicto QA en vivo.
              </h2>
              <p className="mt-3 text-lg text-ink-light-muted">
                Evaluación automática de las 12 tramas de {cityProfile.name} bajo reglas QA-01 a QA-05.
              </p>
            </div>

            <div className="my-10 grid grid-cols-2 gap-8">
              <div>
                <div className="text-base text-ink-light-muted">Estado Global</div>
                <div
                  data-testid="overall-status"
                  className={`font-mono-tabular mt-1 text-5xl font-bold ${statusClass(summary.overallStatus)}`}
                >
                  {summary.overallStatus}
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">Confiabilidad</div>
                <div className="font-mono-tabular mt-1 text-5xl font-bold text-ink-light">
                  {summary.reliabilityPct}%
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">Fallos Críticos</div>
                <div data-testid="failed-count" className="font-mono-tabular mt-1 text-4xl font-bold text-ink-light">
                  {summary.failed} / {summary.total}
                </div>
              </div>
              <div>
                <div className="text-base text-ink-light-muted">Altitud</div>
                <div className="font-mono-tabular mt-1 text-4xl font-bold text-ink-light">
                  {cityProfile.elevationM} m
                </div>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={handleSaveAudit}
                className="rounded-full bg-brand px-6 py-3 text-base font-semibold text-gutter transition-colors hover:bg-brand-hover"
              >
                Guardar auditoría local
              </button>
            </div>
          </div>
        </section>

        {/* FULL-WIDTH CHART PANEL */}
        <section id="telemetria" className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Telemetría de cabina ({cityProfile.name})
            </h2>
            <p className="mt-2 text-lg text-ink-muted">
              Si la línea negra de CO₂ supera el límite rojo de 1500 ppm con recirculación cerrada, se marca FAIL.
            </p>
            <div className="mt-8">
              <TelemetryChart readings={readings} />
            </div>
          </div>
        </section>

        {/* FULL-WIDTH VALIDATION TABLE PANEL */}
        <section className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Matriz de validación por trama</h2>
            <p className="mt-2 text-lg text-ink-muted">
              Cada fila muestra la lectura del sensor, la regla evaluada y el diagnóstico exacto.
            </p>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-base">
                <thead>
                  <tr className="border-b-2 border-ink font-semibold text-ink">
                    <th className="py-3 pr-4">Hora</th>
                    <th className="py-3 pr-4">CO₂</th>
                    <th className="py-3 pr-4">PM2.5</th>
                    <th className="py-3 pr-4">Humedad</th>
                    <th className="py-3 pr-4">HVAC</th>
                    <th className="py-3 pr-4">Regla</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3">Diagnóstico</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  {readings.map((r) => (
                    <tr key={r.timestamp}>
                      <td className="font-mono-tabular py-3 pr-4 text-ink">{r.timestamp}</td>
                      <td className="font-mono-tabular py-3 pr-4">{r.co2Ppm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4">{r.pm25UgM3 ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4">
                        {r.humidityPct !== null ? `${r.humidityPct}%` : 'NULL'}
                      </td>
                      <td className="font-mono-tabular py-3 pr-4 text-ink-muted">
                        {r.hvacRecirculation ? 'RECIRC' : 'EXTERIOR'}
                      </td>
                      <td className="font-mono-tabular py-3 pr-4 font-semibold text-ink">{r.ruleId}</td>
                      <td className={`font-mono-tabular py-3 pr-4 font-bold ${statusClass(r.status)}`}>
                        {r.status}
                      </td>
                      <td className="py-3 text-ink-muted">{r.diagnostic}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 2-COLUMN QA SUITE (DARK) + AUDIT HISTORY (LIGHT) */}
        <section id="casos-qa" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
              Casos de QA Manual y Bugs.
            </h2>
            <p className="mt-3 text-lg text-ink-light-muted">
              Ejecuta un caso de prueba diseñado con técnicas formales y verifica el resultado arriba.
            </p>
            <div className="mt-8 divide-y divide-line-dark">
              {[
                {
                  id: 'TC-01',
                  title: 'Partición válida (Bogotá nominal)',
                  cityId: 'bogota' as CityId,
                  fault: 'none' as FaultMode,
                  expected: 'PASS con 0/12 fallos',
                },
                {
                  id: 'TC-02',
                  title: 'Valor nulo (Desconexión bus CAN)',
                  cityId: 'quito' as CityId,
                  fault: 'sensor_disconnect' as FaultMode,
                  expected: 'FAIL por regla QA-01',
                },
                {
                  id: 'TC-03',
                  title: 'Valores límite (PM2.5 negativo)',
                  cityId: 'bogota' as CityId,
                  fault: 'impossible_spike' as FaultMode,
                  expected: 'FAIL por regla QA-02',
                },
                {
                  id: 'TC-04',
                  title: 'Transición de estado (HVAC bloqueado)',
                  cityId: 'bogota' as CityId,
                  fault: 'hvac_stuck' as FaultMode,
                  expected: 'FAIL por regla QA-03',
                },
              ].map((tc) => (
                <div key={tc.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                  <div>
                    <div className="text-base font-semibold text-ink-light">
                      <span className="font-mono-tabular mr-2 text-brand-bright">{tc.id}</span>
                      {tc.title}
                    </div>
                    <div className="mt-1 text-base text-ink-light-muted">Esperado: {tc.expected}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCity(tc.cityId);
                      setFaultMode(tc.fault);
                    }}
                    className="rounded-full border border-ink-light px-4 py-1.5 text-base font-medium text-ink-light hover:bg-ink-light hover:text-tile-dark"
                  >
                    Ejecutar
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div id="historial" className="bg-tile-light px-8 py-14 sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">Historial de auditorías.</h2>
            <p className="mt-3 text-lg text-ink-muted">
              Guardado localmente en el navegador (localStorage) para trazabilidad sin backend.
            </p>
            {savedRuns.length === 0 ? (
              <p className="mt-8 text-lg text-ink-muted">
                Aún no hay auditorías guardadas. Pulsa “Guardar auditoría local” en el panel negro.
              </p>
            ) : (
              <div className="mt-8 divide-y divide-line-light">
                {savedRuns.map((run) => (
                  <div
                    key={run.id}
                    data-testid="audit-row"
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div>
                      <div className="font-mono-tabular text-base font-semibold text-ink">
                        {run.id} ({run.createdAt})
                      </div>
                      <div className="mt-1 text-base text-ink-muted">
                        {CITIES[run.city].name}: {FAULT_LABELS[run.faultMode].label}
                      </div>
                    </div>
                    <div className={`font-mono-tabular text-xl font-bold ${statusClass(run.overallStatus)}`}>
                      {run.overallStatus} ({run.reliabilityPct}%)
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-10 border-t border-line-light pt-8">
              <button
                type="button"
                onClick={handleExportCsv}
                className="rounded-full bg-brand px-6 py-3 text-base font-semibold text-gutter transition-colors hover:bg-brand-hover"
              >
                Exportar reporte CSV
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
