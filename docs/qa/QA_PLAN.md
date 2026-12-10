# Plan de Pruebas Manuales — CabinQA

## 1. Alcance
Validar la integridad de datos de sensores ambientales vehiculares (CO₂, PM2.5, VOC, humedad y estado HVAC) en comparación con referencias ambientales de Bogotá y Quito, garantizando que el motor detecte fallos críticos sin falsos negativos.

## 2. Matriz de Casos de Prueba (Partición de Equivalencia y Valores Límite)

| ID | Caso de Prueba | Técnica | Entrada / Acción | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Operación nominal Bogotá | Partición válida | Ciudad `Bogotá`, Fault `Operación nominal` | Estado global `PASS`, `0 / 12` fallos, confiabilidad `100%`. |
| TC-02 | Pérdida de señal CAN/I2C | Valor nulo | Fault `Desconexión de sensor` | Tramas `08:25` y `08:30` muestran `NULL`, regla `QA-01`, estado `FAIL`. |
| TC-03 | Valores físicamente imposibles | Valor límite | PM2.5 `-18.4`, Humedad `142%` | Regla `QA-02`, estado `FAIL`. |
| TC-04 | Fallo de compuerta HVAC | Transición de estado | CO₂ > `1500 ppm` con `RECIRC` | Regla `QA-03`, estado `FAIL`. |
| TC-05 | Fallback offline de API | Resiliencia de red | Bloquear `air-quality-api.open-meteo.com` en DevTools | Usa `deterministic-fallback` sin errores en consola. |

## 3. Ejemplo de Reporte de Bug (Formato Estándar)
- **ID:** BUG-CAB-004
- **Título:** Compuerta HVAC permanece en recirculación cuando CO₂ supera 1500 ppm
- **Severidad:** Alta · **Prioridad:** Alta
- **Pasos para reproducir:**
  1. Abrir CabinQA en modo Bogotá.
  2. Seleccionar `Fallo de respuesta HVAC` en el QA Fault Injector.
  3. Observar la tabla a partir de las `08:30`.
- **Resultado esperado:** Al superar 1500 ppm, el sistema debe abrir entrada de aire exterior (`EXTERIOR`) o disparar alerta `QA-03`.
- **Resultado actual (verificado):** La regla `QA-03` marca `FAIL` en todas las tramas >= 1580 ppm.
