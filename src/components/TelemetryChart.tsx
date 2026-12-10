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
        backgroundColor: '#121212',
        borderColor: '#121212',
        textStyle: { color: '#F7F5F0', fontFamily: 'IBM Plex Mono, monospace', fontSize: 13 },
      },
      legend: {
        bottom: 0,
        left: 'center',
        itemGap: 24,
        textStyle: { color: '#121212', fontFamily: 'IBM Plex Sans, sans-serif', fontSize: 13 },
      },
      grid: { left: 64, right: 72, top: 36, bottom: 56 },
      xAxis: {
        type: 'category',
        data: readings.map((r) => r.timestamp),
        axisLine: { lineStyle: { color: '#121212' } },
        axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'CO₂ (ppm)',
          nameGap: 14,
          nameTextStyle: { color: '#121212', fontSize: 12, fontWeight: 600 },
          splitLine: { lineStyle: { color: '#D4D0C7' } },
          axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
        },
        {
          type: 'value',
          name: 'PM2.5 (µg/m³)',
          nameGap: 14,
          nameTextStyle: { color: '#121212', fontSize: 12, fontWeight: 600 },
          splitLine: { show: false },
          axisLabel: { color: '#454545', fontFamily: 'IBM Plex Mono, monospace', fontSize: 12 },
        },
      ],
      series: [
        {
          name: 'CO₂ Cabina (ppm)',
          type: 'line',
          yAxisIndex: 0,
          data: readings.map((r) => r.co2Ppm),
          smooth: false,
          symbolSize: 7,
          lineStyle: { color: '#121212', width: 2.5 },
          itemStyle: { color: '#121212' },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#B91C1C', type: 'dashed', width: 1.5 },
            label: {
              color: '#B91C1C',
              position: 'insideEndTop',
              formatter: 'Límite HVAC: 1500 ppm',
              fontSize: 12,
              fontWeight: 600,
            },
            data: [{ yAxis: 1500 }],
          },
        },
        {
          name: 'PM2.5 Cabina (µg/m³)',
          type: 'line',
          yAxisIndex: 1,
          data: readings.map((r) => r.pm25UgM3),
          smooth: false,
          symbolSize: 7,
          lineStyle: { color: '#1D4ED8', width: 2 },
          itemStyle: { color: '#1D4ED8' },
        },
        {
          name: 'PM2.5 Exterior',
          type: 'line',
          yAxisIndex: 1,
          data: readings.map((r) => r.ambientPm25),
          smooth: false,
          symbol: 'none',
          lineStyle: { color: '#6B7280', width: 1.5, type: 'dotted' },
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

  return (
    <div
      ref={containerRef}
      role="img"
      className="h-[340px] w-full"
      aria-label="Gráfica de telemetría CO2 y PM2.5"
    />
  );
}
