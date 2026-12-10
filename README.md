# CabinQA — Validación de Telemetría Ambiental Vehicular

Plataforma frontend-only (sin backend) para validar confiabilidad de sensores de calidad del aire en cabina vehicular (CO₂, PM2.5, VOC ISO 12219-1 y respuesta HVAC) contrastados con estaciones ambientales de **Bogotá** y **Quito**.

## Capacidades de QA demostradas
- **QA Fault Injector:** Inyección determinista de fallos de telemetría (`QA-01` señal nula, `QA-02` valores imposibles, `QA-03` fallo HVAC, `QA-04` deriva PM2.5).
- **Testing automatizado:** Unit tests con **Vitest** + E2E con **Playwright** + CI en **GitHub Actions**.
- **QA Manual documentado:** Plan de pruebas, matriz de casos y ejemplo de bug report en [`docs/qa/QA_PLAN.md`](docs/qa/QA_PLAN.md).
- **API pública + Persistencia local:** Consumo de Open-Meteo Air Quality API con fallback determinista offline y guardado de auditorías en `localStorage` + exportación CSV.

## Comandos
```bash
npm install
npm run dev
npm test        # Vitest (unit)
npm run build   # TypeScript + Vite
npm run test:e2e # Playwright E2E
```
