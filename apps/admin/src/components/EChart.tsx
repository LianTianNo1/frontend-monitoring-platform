import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

type EChartProps = {
  option: echarts.EChartsOption;
  height?: number;
};

export function EChart({ option, height = 320 }: EChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) {
      return;
    }

    const chart = echarts.init(node);
    chart.setOption(option);

    const resizeObserver = new ResizeObserver(() => {
      chart.resize();
    });

    resizeObserver.observe(node);

    return () => {
      resizeObserver.disconnect();
      chart.dispose();
    };
  }, [option]);

  return <div className="echart-shell" ref={containerRef} style={{ height }} />;
}
