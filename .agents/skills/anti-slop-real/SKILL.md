---
name: anti-slop-real
description: "Sistema de diseño anti-slop real (Editorial 2020 / Instrumentación Técnica, inspirado en Apple WWDC20): erradica el exceso de cards, gradientes de IA y layouts repetitivos, reemplazándolos por bandas full-bleed, divisores de 1px, tablas densas y un solo foco por pantalla."
allowed-tools: Read Write Edit Glob Grep
---
# anti-slop-real — Diseño Editorial 2020 & Instrumentación Técnica (Cero Card Soup)

> Reglas estrictas y no negociables para construir interfaces que parezcan **diseñadas por humanos** (referencia: Apple WWDC20, software de ingeniería y diseño editorial limpio), eliminando de raíz el *AI slop*.

---

## 1. Ley #1: Prohibido el "Card Soup" (Reemplazos Obligatorios)

El mayor delator de una interfaz generada por IA es encerrar cada dato, bloque o función dentro de una tarjeta (`rounded-xl border shadow bg-card`) repetida en grids de 3 o 4 columnas.

* **PROHIBIDO:**
  - Grids de 3–4 tarjetas idénticas con ícono en cajita redondeada + título + 2 líneas de texto.
  - Tarjetas anidadas dentro de otras tarjetas (*card inside a card*).
  - Bento grids decorativos sin necesidad funcional.
  - Envolver cada KPI en una caja individual con fondo y borde.
* **SUSTITUTOS OBLIGATORIOS (elige según el contenido):**
  1. **Bandas Full-Bleed:** Secciones de ancho completo separadas por espacio negativo generoso (`py-16` a `py-24`) o un único divisor horizontal de `1px` (`border-t border-white/10` en oscuro o `border-neutral-200` en claro).
  2. **Barra Horizontal de Métricas:** KPIs en una sola franja horizontal separados por divisores verticales finos (`divide-x`), sin cajas ni sombras.
  3. **Tablas Técnicas / Editoriales:** Para datos, telemetría o QA, usa tablas limpias con divisores horizontales de `1px`, alineación tabular (`tabular-nums`) y tipografía monoespaciada para cifras y estados (`PASS / WARN / FAIL`).
  4. **Split Asimétrico (2 columnas):** Controles o texto limpio a un lado, gráfica o visual protagonista al otro, sobre el mismo lienzo base.

---

## 2. Ley #2: Un Solo Foco por Pantalla (Patrón WWDC20)

Inspirado en las landings editoriales de 2020:
* **Barra superior (Header):** 1 sola fila limpia con divisor inferior sutil (`1px`), marca a la izquierda, enlaces de texto plano a la derecha y **máximo 1 botón CTA primario**.
* **Hero:** Un titular rotundo y breve, un subtítulo honesto de 1–2 líneas, un dato contextual opcional (fecha/versión) y **un solo visual protagonista** a sangre completa. Sin badges brillantes flotando encima del título.
* **Ritmo vertical:** Cada pantalla (viewport `1440×900` / `1280×800`) comunica una sola idea principal.

---

## 3. Ley #3: Lista Negra de Clichés de IA (Rechazo Inmediato)

Antes de entregar cualquier vista, rechaza y elimina:
- **Gradientes morado/índigo/neón** (`purple-to-indigo`, glows difusos detrás de títulos o botones).
- **Eyebrows / cejas decorativas** encima de los títulos (`// AI-POWERED`, `01 · FEATURES`, píldoras con puntito verde parpadeante).
- **Glassmorphism masivo** (`backdrop-blur` aplicado a todo en lugar de fondos sólidos de alto contraste).
- **Fiebre de píldoras:** `rounded-full` se reserva solo para el CTA principal o un control segmentado puntual; inputs, tablas y paneles usan radios sobrios (`0px` a `8px`).
- **Animaciones innecesarias:** Cero `fade-in` al hacer scroll en cada sección y cero `transition-all`. Usa transiciones puntuales de `120ms–160ms` solo en `opacity`, `color` o `border-color`.
- **Micro-textos ilegibles:** Nada por debajo de `13px` para lectura humana.

---

## 4. Ley #4: Paleta y Tipografía de Ingeniería

* **Fondos sólidos y honestos:**
  - *Modo Oscuro Editorial (WWDC20):* Fondo `#000000` o `#0A0A0B`, texto principal `#F5F5F7`, texto secundario `#A1A1AA`, divisores `rgba(255,255,255,0.12)`.
  - *Modo Claro Técnico (Laboratorio):* Fondo `#FFFFFF` o `#FAFAFA`, texto principal `#09090B`, texto secundario `#52525B`, divisores `#E4E4E7`.
* **Color con propósito:** Un único color de acento para acciones primarias (ej. azul `#0071E3` o equivalente sobrio) + colores semánticos **únicamente** para estados reales (`PASS`, `WARN`, `FAIL`).
* **Tipografía:** Sans-serif nítida para interfaz (`IBM Plex Sans`, `SF Pro` / `system-ui`) + Monoespaciada (`IBM Plex Mono` o `JetBrains Mono`) para métricas, timestamps, logs y resultados de QA.

---

## 5. Checklist Obligatorio Pre-Entrega

1. [ ] ¿Se eliminaron los grids repetitivos de 3–4 cards y cualquier card anidada?
2. [ ] ¿La estructura usa bandas full-bleed, divisores de `1px`, barras de métricas o tablas en lugar de cajas flotantes?
3. [ ] ¿Hay cero gradientes morados/neón y cero eyebrows/cejas decorativas sobre los títulos?
4. [ ] ¿El header tiene 1 sola fila limpia y máximo 1 CTA primario?
5. [ ] ¿Las cifras y estados técnicos usan tipografía monoespaciada con `tabular-nums`?
6. [ ] ¿Todo texto legible mide al menos `13px` con contraste AA/AAA?
