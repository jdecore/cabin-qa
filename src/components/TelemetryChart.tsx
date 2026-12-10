import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { LineChart } from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { TelemetryReading } from '../lib/telemetry';

echarts.use([LineChart, GridComponent, LegendComponent, MarkLineComponent, TooltipComponent, CanvasRenderer]);

interface TelemetryChartProps {
  readings: TelemetryReading[];
}

export function TelemetryChart({ readings }: TelemetryChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current);

    chart.setOption({
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#111113',
        borderColor: 'rgba(255,255,255,0.16)',
        textStyle: { color: '#F5F5F7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
      },
      legend: {
        top: 0,
        right: 0,
        textStyle: { color: '#A1A1AA', fontFamily: 'IBM Plex Sans, sans-serif', fontSize: 12 },
      },
      grid: { left: 48, right: 56, top: 36, bottom: 28 },
      xAxis: {
        type: 'category',
        data: readings.map((r) => r.timestamp),
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.16)' } },
        axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'CO₂ (ppm)',
          nameTextStyle: { color: '#A1A1AA', fontSize: 11 },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,0.08)' } },
          axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        },
        {
          type: 'value',
          name: 'PM2.5 (µg/m³)',
          nameTextStyle: { color: '#A1A1AA', fontSize: 11 },
          splitLine: { show: false },
          axisLabel: { color: '#A1A1AA', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        },
      ],
      series: [
        {
          name: 'CO₂ Cabina (ppm)',
          type: 'line',
          yAxisIndex: 0,
          data: readings.map((r) => r.co2Ppm),
          smooth: false,
          symbolSize: 6,
          lineStyle: { color: '#0071E3', width: 2 },
          itemStyle: { color: '#0071E3' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#EF4444', type: 'dashed', width: 1 },
            label: { color: '#EF4444', formatter: 'Umbral HVAC 1500 ppm', fontSize: 11 },
            data: [{ yAxis: 1500 }],
          },
        },
        {
          name: 'PM2.5 Cabina (µg/m³)',
          type: 'line',
          yAxisIndex: 1,
          data: readings.map((r) => r.pm25UgM3),
          smooth: false,
          symbolSize: 6,
          lineStyle: { color: '#F5F5F7', width: 2 },
          itemStyle: { color: '#F5F5F7' },
        },
        {
          name: 'PM2.5 Exterior',
          type: 'line',
          yAxisIndex: 1,
          data: readings.map((r) => r.ambientPm25),
          smooth: false,
          symbol: 'none',
          lineStyle: { color: '#71717A', width: 1.5, type: 'dotted' },
        },
      ],
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
    };
  }, [readings]);

  return <div ref={containerRef} className="h-[320px] w-full" aria-label="Gráfica de telemetría CO2 y PM2.5" />;
}
