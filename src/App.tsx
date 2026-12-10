import { useEffect, useMemo, useState } from 'react';
import { TelemetryChart } from './components/TelemetryChart';
import {
  CITIES,
  FAULT_LABELS,
  exportReadingsToCsv,
  fetchAmbientPm25,
  generateTelemetrySeries,
  summarizeQA,
  validateReading,
  type CityId,
  type FaultMode,
  type QAStatus,
  type SavedAuditRun,
  type TelemetryReading,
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

function formatBugMarkdown(r: TelemetryReading, cityName: string, faultLabel: string): string {
  return [
    `### [BUG-AIRE-${r.ruleId}] ${r.diagnostic}`,
    `- **Severidad:** Alta | **Prioridad:** Alta`,
    `- **Entorno:** AireQA · ${cityName} · Escenario: ${faultLabel}`,
    `- **Pasos para reproducir:**`,
    `  1. Seleccionar ciudad ${cityName}.`,
    `  2. Activar escenario "${faultLabel}" en el QA Fault Injector.`,
    `  3. ${r.timestamp === 'AHORA' ? 'Inspeccionar la trama en vivo (AHORA) del Sandbox BVA.' : `Inspeccionar la trama de las ${r.timestamp}.`}`,
    `- **Esperado:** Lectura dentro de límites físicos e ISO 12219-1 con respuesta HVAC consistente.`,
    `- **Actual:** Regla \`${r.ruleId}\` disparó \`${r.status}\` (${r.diagnostic}).`,
    `- **Payload JSON:**`,
    '```json',
    JSON.stringify(r, null, 2),
    '```',
  ].join('\n');
}

export default function App() {
  const [city, setCity] = useState<CityId>('bogota');
  const [faultMode, setFaultMode] = useState<FaultMode>('none');
  const [ambientPm25, setAmbientPm25] = useState<number>(CITIES.bogota.baselineAmbientPm25);
  const [source, setSource] = useState<'open-meteo' | 'deterministic-fallback'>('deterministic-fallback');
  const [savedRuns, setSavedRuns] = useState<SavedAuditRun[]>(() => loadSavedRuns());
  const [selectedBug, setSelectedBug] = useState<TelemetryReading | null>(null);
  const [copiedBug, setCopiedBug] = useState(false);
  const [viewMode, setViewMode] = useState<'human' | 'agent'>('human');
  const [copiedAgent, setCopiedAgent] = useState(false);
  const [apiOutageSim, setApiOutageSim] = useState(false);
  const [lastExecutedTc, setLastExecutedTc] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('--:--:--');
  const [isSyncingApi, setIsSyncingApi] = useState(false);

  // Interactive Boundary Value Analysis (BVA) Sandbox state
  const [bvaCo2, setBvaCo2] = useState<number>(1501);
  const [bvaPm25, setBvaPm25] = useState<number>(18);
  const [bvaHumidity, setBvaHumidity] = useState<number>(58);
  const [bvaRecirc, setBvaRecirc] = useState<boolean>(true);

  async function syncAmbientStation(targetCity: CityId) {
    setIsSyncingApi(true);
    const res = await fetchAmbientPm25(targetCity);
    setAmbientPm25(res.pm25);
    setSource(res.source);
    setLastSyncedAt(new Date().toLocaleTimeString('es-CO', { hour12: false }));
    setIsSyncingApi(false);
  }

  useEffect(() => {
    let active = true;
    fetchAmbientPm25(city).then((res) => {
      if (!active) return;
      setAmbientPm25(res.pm25);
      setSource(res.source);
      setLastSyncedAt(new Date().toLocaleTimeString('es-CO', { hour12: false }));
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

  const bvaResult = useMemo(
    () =>
      validateReading({
        timestamp: 'BVA',
        minute: 0,
        co2Ppm: bvaCo2,
        pm25UgM3: bvaPm25,
        vocIndex: 130,
        humidityPct: bvaHumidity,
        ambientPm25,
        hvacRecirculation: bvaRecirc,
      }),
    [bvaCo2, bvaPm25, bvaHumidity, bvaRecirc, ambientPm25]
  );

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
    const csv = exportReadingsToCsv([{ ...bvaResult, timestamp: 'AHORA' }, ...readings]);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabinqa-${city}-${faultMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyBug() {
    if (!selectedBug) return;
    navigator.clipboard.writeText(
      formatBugMarkdown(selectedBug, cityProfile.name, FAULT_LABELS[faultMode].label)
    );
    setCopiedBug(true);
    setTimeout(() => setCopiedBug(false), 2000);
  }

  const agentMarkdown = useMemo(
    () =>
      [
        '---',
        'title: "AireQA | Validación de Telemetría Ambiental Vehicular"',
        'url: https://cabin-qa.vercel.app/',
        'format: agent view (live telemetry & QA state as Markdown)',
        `city: ${cityProfile.name} (${cityProfile.elevationM} m)`,
        `ambient_source: ${source} (${ambientPm25} ug/m3)`,
        `fault_scenario: ${faultMode}`,
        '---',
        '',
        '# AireQA — Sin sensores validados, la cabina miente.',
        '',
        `## Estado Global QA: ${summary.overallStatus} (${summary.reliabilityPct}% confiabilidad · ${summary.failed}/${summary.total} fallos)`,
        '',
        '## Lectura en Vivo (Sandbox BVA · AHORA)',
        `- CO2: ${bvaResult.co2Ppm} ppm | PM2.5: ${bvaResult.pm25UgM3} ug/m3 | Humedad: ${bvaResult.humidityPct}% | HVAC: ${bvaResult.hvacRecirculation ? 'RECIRC' : 'EXTERIOR'}`,
        `- Veredicto: **${bvaResult.status}** (${bvaResult.ruleId}) — ${bvaResult.diagnostic}`,
        '',
        '## Reglas QA Activas',
        '- QA-01: Pérdida de señal CAN/I2C (tramas NULL)',
        '- QA-02: Valores físicamente imposibles (PM2.5 < 0 o Humedad > 100%)',
        '- QA-03: Fallo de compuerta HVAC (CO2 > 1500 ppm en RECIRC)',
        '- QA-04: Deriva progresiva de sensor PM2.5 frente a estación exterior',
        '- QA-05: Índice VOC elevado (ISO 12219-1)',
        '',
        '## Enlaces para Agentes',
        '- llms.txt: https://cabin-qa.vercel.app/llms.txt',
        '- GitHub: https://github.com/jdecore/cabin-qa',
        '- CI: https://github.com/jdecore/cabin-qa/actions',
      ].join('\n'),
    [cityProfile, source, ambientPm25, faultMode, summary, bvaResult]
  );

  if (viewMode === 'agent') {
    return (
      <div className="min-h-screen bg-tile-dark px-6 py-12 text-ink-light">
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-dark pb-6">
            <div>
              <h1 className="text-2xl font-bold text-ink-light">AireQA — Agent View</h1>
              <p className="mt-1 text-base text-ink-light-muted">
                Vista estructurada en Markdown en tiempo real para agentes de IA y WebMCP.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(agentMarkdown);
                setCopiedAgent(true);
                setTimeout(() => setCopiedAgent(false), 2000);
              }}
              className="rounded-full bg-brand px-5 py-2 text-base font-semibold text-gutter hover:bg-brand-hover"
            >
              {copiedAgent ? 'Copiado' : 'Copiar Markdown'}
            </button>
          </div>
          <pre className="font-mono-tabular mt-6 overflow-x-auto whitespace-pre-wrap text-sm leading-relaxed text-ink-light-muted">
            {agentMarkdown}
          </pre>
        </div>
        <div className="fixed right-5 bottom-5 z-50 flex rounded-full border border-line-dark bg-tile-dark p-1 shadow-lg">
          <button
            type="button"
            onClick={() => setViewMode('human')}
            className="rounded-full px-4 py-1.5 text-sm font-semibold text-ink-light-muted hover:text-ink-light"
          >
            HUMAN
          </button>
          <button
            type="button"
            onClick={() => setViewMode('agent')}
            className="rounded-full bg-ink-light px-4 py-1.5 text-sm font-semibold text-tile-dark"
          >
            AGENT
          </button>
        </div>
      </div>
    );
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
            <a href="#bva" className="hover:text-ink">
              Valores Límite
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
        {/* ACTO 1: HERO EN BLOQUE DE COLOR SÓLIDO */}
        <section className="bg-brand-hero px-6 py-24 text-center sm:py-32">
          <h1 className="font-heavy-native mx-auto max-w-4xl text-5xl text-ink-light sm:text-7xl">
            Sin sensores validados, la cabina miente.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-xl text-ink-light/90 sm:text-2xl">
            Aseguramiento de calidad para telemetría ambiental vehicular en Bogotá y Quito.
          </p>
        </section>

        {/* ACTO 2: EL PROBLEMA (IZQUIERDA) + IMAGEN DEL PRODUCTO (DERECHA) */}
        <section className="bg-gutter px-6 py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div>
              <h2 className="font-heavy-native text-4xl text-ink sm:text-5xl">
                Un sensor roto parece un dato normal.
              </h2>
              <p className="mt-6 text-xl leading-relaxed text-ink-muted">
                Los vehículos conectados miden CO₂, PM2.5 y compuestos volátiles cada segundo. Pero cuando un bus CAN
                pierde señal, un sensor deriva o la compuerta HVAC queda bloqueada,{' '}
                <strong className="font-semibold text-ink">
                  el software muestra cifras falsas sin alertar al conductor ni a la flota.
                </strong>{' '}
                AireQA contrasta cada lectura con estaciones ambientales reales y valida 5 reglas críticas de
                integridad antes de que el error llegue a producción.
              </p>
            </div>
            <div>
              <img
                src="/hero-aire.webp"
                alt="Sensor ambiental automotriz con flujo de aire y filtro de cabina"
                width="960"
                height="540"
                className="w-full"
              />
            </div>
          </div>
        </section>

        {/* ACTO 3: SIMULADOR + VEREDICTO QA EN VIVO */}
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
                  Fuente:{' '}
                  <span className="font-mono-tabular font-semibold text-ink">
                    {apiOutageSim ? 'deterministic-fallback (HTTP 500)' : source}
                  </span>{' '}
                  (PM2.5 exterior:{' '}
                  <span className="font-mono-tabular font-semibold text-ink">
                    {apiOutageSim ? cityProfile.baselineAmbientPm25 : ambientPm25} µg/m³
                  </span>{' '}
                  · Sincronizado: <span className="font-mono-tabular text-ink">{lastSyncedAt}</span>)
                </p>
                <p className="mt-1.5 text-base text-ink-muted">
                  Contraste en vivo:{' '}
                  <strong className="font-mono-tabular text-ink">
                    Cabina {bvaPm25} µg/m³ vs. Exterior {apiOutageSim ? cityProfile.baselineAmbientPm25 : ambientPm25}{' '}
                    µg/m³ (
                    {bvaPm25 < 0
                      ? 'N/A · valor inválido'
                      : `${(
                          bvaPm25 / Math.max(apiOutageSim ? cityProfile.baselineAmbientPm25 : ambientPm25, 0.1)
                        ).toFixed(1)}×`}
                    )
                  </strong>
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    disabled={isSyncingApi}
                    onClick={() => syncAmbientStation(city)}
                    className="rounded-full border border-ink px-4 py-1.5 text-sm font-semibold text-ink hover:bg-ink hover:text-gutter"
                  >
                    {isSyncingApi ? 'Consultando...' : 'Consultar estación ahora'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApiOutageSim((v) => !v)}
                    className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                      apiOutageSim
                        ? 'bg-fail text-gutter'
                        : 'border border-fail text-fail hover:bg-fail hover:text-gutter'
                    }`}
                  >
                    {apiOutageSim ? 'Restaurar API Open-Meteo' : 'Simular caída HTTP 500 API'}
                  </button>
                </div>
                {apiOutageSim && (
                  <div
                    role="alert"
                    className="mt-3 border-l-4 border-fail bg-gutter px-4 py-3 text-sm font-medium text-ink"
                  >
                    <strong className="font-mono-tabular text-fail">ALERTA QA-API (HTTP 500):</strong> Open-Meteo sin
                    respuesta. Fallback determinista activado ({cityProfile.baselineAmbientPm25} µg/m³) sin interrumpir
                    la validación.
                  </div>
                )}
              </div>

              <div>
                <span id="fault-group-label" className="block text-base font-semibold text-ink">
                  QA Fault Injector (un clic para inyectar fallo)
                </span>
                <div role="group" aria-labelledby="fault-group-label" className="mt-3 flex flex-wrap gap-2.5">
                  {(Object.keys(FAULT_LABELS) as FaultMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setFaultMode(mode);
                        setSelectedBug(null);
                        setLastExecutedTc(null);
                      }}
                      aria-pressed={faultMode === mode}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        faultMode === mode
                          ? 'bg-brand text-gutter'
                          : 'border border-line-light bg-gutter text-ink hover:border-ink'
                      }`}
                    >
                      {FAULT_LABELS[mode].label}
                    </button>
                  ))}
                </div>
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

        {/* SANDBOX BVA (IZQUIERDA) CONECTADO A LA GRÁFICA EN VIVO (DERECHA) */}
        <section id="bva" className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="bg-tile-light px-8 py-12 lg:col-span-5 sm:px-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink">Prueba Valores Límite</h2>
            <p className="mt-2 text-base text-ink-muted">
              Cambia cualquier número y mira cómo se mueve el punto <strong className="text-ink">AHORA</strong> en la
              gráfica derecha.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="bva-co2" className="block text-base font-semibold text-ink">
                  CO₂ (ppm)
                </label>
                <input
                  id="bva-co2"
                  type="number"
                  value={bvaCo2}
                  onChange={(e) => setBvaCo2(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="bva-pm25" className="block text-base font-semibold text-ink">
                  PM2.5 (µg/m³)
                </label>
                <input
                  id="bva-pm25"
                  type="number"
                  step="0.5"
                  value={bvaPm25}
                  onChange={(e) => setBvaPm25(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div>
                <label htmlFor="bva-hum" className="block text-base font-semibold text-ink">
                  Humedad (%)
                </label>
                <input
                  id="bva-hum"
                  type="number"
                  value={bvaHumidity}
                  onChange={(e) => setBvaHumidity(Number(e.target.value))}
                  className="font-mono-tabular mt-1.5 w-full border border-line-light bg-gutter px-3 py-2 text-base text-ink"
                />
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex cursor-pointer items-center gap-2 border border-line-light bg-gutter px-3 py-2 text-base font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={bvaRecirc}
                    onChange={(e) => setBvaRecirc(e.target.checked)}
                    className="h-4 w-4"
                  />
                  RECIRC
                </label>
              </div>
            </div>
            <div className="mt-6 border-t border-line-light pt-5 text-base text-ink">
              <div className={`font-mono-tabular text-2xl font-bold ${statusClass(bvaResult.status)}`}>
                {bvaResult.status} ({bvaResult.ruleId})
              </div>
              <p className="mt-1 text-ink-muted">{bvaResult.diagnostic}</p>
            </div>
          </div>

          <div id="telemetria" className="bg-tile-light px-8 py-12 lg:col-span-7 sm:px-10">
            <h2 className="text-3xl font-bold tracking-tight text-ink">
              Telemetría en vivo ({cityProfile.name})
            </h2>
            <p className="mt-2 text-base text-ink-muted">
              El punto final <strong className="text-ink">AHORA</strong> refleja tus valores del sandbox en tiempo
              real.
            </p>
            <div className="mt-6">
              <TelemetryChart readings={[...readings, { ...bvaResult, timestamp: 'AHORA' }]} />
            </div>
          </div>
        </section>

        {/* MATRIZ + GENERADOR DE BUG REPORTS */}
        <section className="bg-tile-light px-8 py-14 sm:px-12">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Matriz de validación en tiempo real
            </h2>
            <p className="mt-2 text-lg text-ink-muted">
              La primera fila (<strong className="text-ink">AHORA</strong>) se actualiza en vivo con tus cambios del
              sandbox; las 12 siguientes muestran el escenario activo. Pulsa “Reportar Bug” en cualquier fallo.
            </p>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-collapse text-left text-base">
                <thead>
                  <tr className="border-b-2 border-ink font-semibold text-ink">
                    <th className="py-3 pr-4">Hora</th>
                    <th className="py-3 pr-4">CO₂</th>
                    <th className="py-3 pr-4">PM2.5</th>
                    <th className="py-3 pr-4">HVAC</th>
                    <th className="py-3 pr-4">Regla</th>
                    <th className="py-3 pr-4">Estado</th>
                    <th className="py-3 pr-4">Diagnóstico</th>
                    <th className="py-3">Bug</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-light">
                  {[{ ...bvaResult, timestamp: 'AHORA' }, ...readings].map((r) => (
                    <tr key={r.timestamp} className={r.timestamp === 'AHORA' ? 'bg-gutter font-semibold' : ''}>
                      <td className="font-mono-tabular py-3 pr-4 text-ink">{r.timestamp}</td>
                      <td className="font-mono-tabular py-3 pr-4">{r.co2Ppm ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4">{r.pm25UgM3 ?? 'NULL'}</td>
                      <td className="font-mono-tabular py-3 pr-4 text-ink-muted">
                        {r.hvacRecirculation ? 'RECIRC' : 'EXTERIOR'}
                      </td>
                      <td className="font-mono-tabular py-3 pr-4 font-semibold text-ink">{r.ruleId}</td>
                      <td className={`font-mono-tabular py-3 pr-4 font-bold ${statusClass(r.status)}`}>
                        {r.status}
                      </td>
                      <td className="py-3 pr-4 text-ink-muted">{r.diagnostic}</td>
                      <td className="py-3">
                        {r.status !== 'PASS' && (
                          <button
                            type="button"
                            onClick={() => setSelectedBug(r)}
                            className="shrink-0 whitespace-nowrap rounded-full border border-fail px-3 py-1 text-sm font-semibold text-fail hover:bg-fail hover:text-gutter"
                          >
                            Reportar Bug
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedBug && (
              <div className="mt-8 bg-tile-dark p-8 text-ink-light">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <h3 className="text-2xl font-bold text-ink-light">
                    Bug Report Generado (BUG-AIRE-{selectedBug.ruleId})
                  </h3>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={handleCopyBug}
                      className="rounded-full bg-brand px-5 py-2 text-base font-semibold text-gutter hover:bg-brand-hover"
                    >
                      {copiedBug ? 'Copiado' : 'Copiar Markdown / Jira'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedBug(null)}
                      className="rounded-full border border-ink-light px-4 py-2 text-base text-ink-light"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
                <pre className="font-mono-tabular mt-6 overflow-x-auto border-t border-line-dark pt-6 text-sm text-ink-light-muted">
                  {formatBugMarkdown(selectedBug, cityProfile.name, FAULT_LABELS[faultMode].label)}
                </pre>
              </div>
            )}
          </div>
        </section>

        {/* ACTO 4: CASOS QA (DARK) + HISTORIAL Y EXPORTAR CSV (LIGHT) */}
        <section id="casos-qa" className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <div className="bg-tile-dark px-8 py-14 text-ink-light sm:px-12">
            <h2 className="text-3xl font-bold tracking-tight text-ink-light sm:text-4xl">
              Casos de QA Manual (TC-01 a TC-05).
            </h2>
            <p className="mt-3 text-lg text-ink-light-muted">
              Ejecuta un caso formal y comprueba el veredicto en vivo.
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
                {
                  id: 'TC-05',
                  title: 'Deriva progresiva de sensor (Drift)',
                  cityId: 'quito' as CityId,
                  fault: 'sensor_drift' as FaultMode,
                  expected: 'WARN por regla QA-04',
                },
              ].map((tc) => (
                <div key={tc.id} className="flex items-center justify-between gap-4 py-4">
                  <div className="min-w-0">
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
                      setLastExecutedTc(tc.id);
                    }}
                    className="shrink-0 rounded-full border border-ink-light px-4 py-1.5 text-base font-medium text-ink-light hover:bg-ink-light hover:text-tile-dark"
                  >
                    {lastExecutedTc === tc.id ? 'Ejecutado' : 'Ejecutar'}
                  </button>
                </div>
              ))}
            </div>
            {lastExecutedTc && (
              <div
                role="status"
                className="mt-6 border-l-4 border-brand-bright bg-gutter/10 px-4 py-3 text-base text-ink-light"
              >
                <strong className="font-mono-tabular text-brand-bright">{lastExecutedTc} EJECUTADO:</strong> Estado{' '}
                <strong className={`font-mono-tabular ${statusClass(summary.overallStatus)}`}>
                  {summary.overallStatus}
                </strong>{' '}
                ({summary.failed}/{summary.total} fallos en {cityProfile.name}).{' '}
                <a href="#simulador" className="underline">
                  Ver detalle arriba ↑
                </a>
              </div>
            )}
          </div>

          <div id="historial" className="flex flex-col justify-between bg-tile-light px-8 py-14 sm:px-12">
            <div>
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
                      className="flex items-center justify-between gap-4 py-4"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tabular text-base font-semibold text-ink">
                          {run.id} ({run.createdAt})
                        </div>
                        <div className="mt-1 text-base text-ink-muted">
                          {CITIES[run.city].name}: {FAULT_LABELS[run.faultMode].label}
                        </div>
                      </div>
                      <div
                        className={`font-mono-tabular shrink-0 text-xl font-bold ${statusClass(run.overallStatus)}`}
                      >
                        {run.overallStatus} ({run.reliabilityPct}%)
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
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

        {/* FOOTER DE EVIDENCIA QA & CI */}
        <footer className="bg-tile-dark px-8 py-10 text-ink-light sm:px-12">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6">
            <div>
              <div className="text-lg font-bold text-ink-light">Evidencia de Ingeniería QA y CI</div>
              <p className="mt-1 text-base text-ink-light-muted">
                5 pruebas unitarias (Vitest), 3 pruebas E2E (Playwright) y plan de QA manual en GitHub Actions.
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-base font-medium">
              <a
                href="https://github.com/jdecore/cabin-qa"
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-ink-light px-5 py-2 text-ink-light hover:bg-ink-light hover:text-tile-dark"
              >
                Repositorio GitHub
              </a>
              <a
                href="https://github.com/jdecore/cabin-qa/actions"
                target="_blank"
                rel="noreferrer"
                className="rounded-full bg-brand px-5 py-2 text-gutter hover:bg-brand-hover"
              >
                Ver GitHub Actions CI
              </a>
            </div>
          </div>
        </footer>
      </main>
      <div className="fixed right-5 bottom-5 z-50 flex rounded-full border border-line-light bg-gutter p-1 shadow-md">
        <button
          type="button"
          onClick={() => setViewMode('human')}
          className="rounded-full bg-ink px-4 py-1.5 text-sm font-semibold text-gutter"
        >
          HUMAN
        </button>
        <button
          type="button"
          onClick={() => setViewMode('agent')}
          className="rounded-full px-4 py-1.5 text-sm font-semibold text-ink-muted hover:text-ink"
        >
          AGENT
        </button>
      </div>
    </div>
  );
}
