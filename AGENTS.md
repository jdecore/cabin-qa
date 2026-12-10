# AGENTS.md — Playbook de QA con Agentes (AireQA)

Guía reproducible para que cualquier agente de IA (Antigravity, Claude Code, Codex) ejecute QA funcional, de regresión y de accesibilidad sobre **AireQA** usando **Playwright MCP** y **Chrome DevTools MCP**.

## 1. Suite Automatizada Local y en CI
```bash
npm test          # 5 pruebas unitarias (Vitest) sobre reglas QA-01..QA-05
npm run build     # Verificación estricta de TypeScript + bundle Vite
npm run test:e2e  # 3 pruebas E2E en Chromium real (Playwright)
```
En cada `push` a `main`, `.github/workflows/ci.yml` ejecuta las 3 fases automáticamente y sube el reporte HTML de Playwright como artefacto.

## 2. Checklist de QA Exploratorio con Playwright MCP (`@playwright/mcp`)
1. Navegar a `https://cabin-qa.vercel.app/` (o `http://127.0.0.1:4173`).
2. Confirmar que el estado inicial es `PASS` (`0 / 12` fallos).
3. Hacer clic en **Fallo de respuesta HVAC** → verificar que `Estado Global` cambie a `FAIL` y la matriz muestre `QA-03`.
4. En el **Sandbox de Valores Límite (BVA)**, escribir `CO₂ = 1500` (debe ser `PASS`) y luego `1501` con `RECIRC` activo (debe cambiar a `FAIL · QA-03` en la fila `AHORA`).
5. Hacer clic en **Reportar Bug** en la fila `AHORA` y verificar que el ticket Markdown/Jira incluya el payload JSON.
6. Cambiar al modo **`AGENT`** (botón inferior derecho) y verificar que el Markdown refleje el estado en vivo.

## 3. Auditoría Técnica con Chrome DevTools MCP (`chrome-devtools-mcp`)
- `list_console_messages`: debe devolver **0 errores**.
- `list_network_requests`: verificar HTTP `200` en assets y `/llms.txt`; probar bloqueo de `air-quality-api.open-meteo.com` para validar `deterministic-fallback`.
- `lighthouse_audit`: mantener **≥ 95** en Rendimiento, Accesibilidad y SEO.
