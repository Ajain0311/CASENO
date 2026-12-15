import { useEffect, useState } from 'react';
import { AdaptiveQualityMonitor, resolveEffectiveDpr } from './AdaptiveQuality';
import {
  getGraphicsPreferences,
  setGraphicsPreferences,
  type GraphicsQualityMode,
} from './GraphicsPreferences';

export function DevPerfMonitor() {
  const [stats, setStats] = useState({ fps: 60, avgMs: 16.7, p95Ms: 16.7, longFrames: 0 });
  const [quality, setQuality] = useState<GraphicsQualityMode>(() => getGraphicsPreferences().quality);
  const [heapMb, setHeapMb] = useState<string>('n/a');

  useEffect(() => {
    const monitor = new AdaptiveQualityMonitor();
    let last = performance.now();
    let raf = 0;
    let tick = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const delta = now - last;
      last = now;
      monitor.recordFrame(delta, getGraphicsPreferences());
      tick += 1;
      if (tick % 30 === 0) {
        setStats(monitor.getStats());
        const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
        if (mem?.usedJSHeapSize) {
          setHeapMb(`${Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10} MB`);
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const prefs = getGraphicsPreferences();
  const tier = prefs.powerSaving ? 'low' : prefs.quality === 'auto' ? 'high' : prefs.quality;
  const dpr = resolveEffectiveDpr(tier);

  return (
    <div
      data-testid="dev-perf-monitor"
      className="fixed bottom-2 left-2 z-50 rounded-lg border border-white/15 bg-black/85 px-3 py-2 font-mono text-[11px] text-white/90 shadow-lg backdrop-blur-sm"
    >
      <div className="flex items-center gap-3">
        <span>FPS: {stats.fps}</span>
        <span>Avg: {stats.avgMs}ms</span>
        <span>P95: {stats.p95Ms}ms</span>
        <span>Long: {stats.longFrames}</span>
        <span>DPR: {dpr}</span>
        <span>Heap: {heapMb}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="text-white/60">Quality:</span>
        {(['auto', 'high', 'medium', 'low'] as GraphicsQualityMode[]).map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setGraphicsPreferences({ quality: q });
              setQuality(q);
            }}
            className={`rounded px-1.5 py-0.5 capitalize ${
              quality === q ? 'bg-violet-600 text-white' : 'bg-white/10 text-white/70'
            }`}
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}
