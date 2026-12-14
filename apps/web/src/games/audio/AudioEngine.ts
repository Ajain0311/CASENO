/**
 * Centralized single-instance Web Audio engine.
 * - Lazily initializes one AudioContext per app instance after user interaction.
 * - Routes output through a soft DynamicsCompressorNode limiter to prevent clipping.
 * - Tracks and caps active audio sources, and handles page visibility/lifecycle cleanly.
 */

export interface AudioDiagnostics {
  state: AudioContextState | 'unavailable' | 'uninitialized';
  activeSources: number;
  maxSources: number;
  unlocked: boolean;
}

const MAX_ACTIVE_SOURCES = 20;

class AudioEngineImpl {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes = new Set<AudioNode>();
  private unlocked = false;
  private lifecycleBound = false;
  private noiseBuffer: AudioBuffer | null = null;
  private diagnosticsListeners = new Set<() => void>();

  private bindLifecycle(): void {
    if (this.lifecycleBound || typeof window === 'undefined' || typeof document === 'undefined') return;
    this.lifecycleBound = true;

    const onVisibility = () => {
      if (!this.ctx) return;
      if (document.visibilityState === 'hidden') {
        if (this.ctx.state === 'running') {
          void this.ctx.suspend().catch(() => {});
        }
      }
      this.notifyDiagnostics();
    };

    const onPageHide = () => {
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
      this.notifyDiagnostics();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
  }

  private notifyDiagnostics(): void {
    this.diagnosticsListeners.forEach((cb) => cb());
  }

  /** Lazily create/resume the shared AudioContext on valid user interaction. */
  ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    this.bindLifecycle();

    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    try {
      if (!this.ctx) {
        this.ctx = new Ctor();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => {
          this.unlocked = true;
          this.notifyDiagnostics();
        }).catch(() => {});
      } else if (this.ctx.state === 'running') {
        this.unlocked = true;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensureContext();
  }

  getOutputNode(): AudioNode | null {
    this.ensureContext();
    return this.compressor;
  }

  getNoiseBuffer(): AudioBuffer | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  canSpawnSource(): boolean {
    return this.activeNodes.size < MAX_ACTIVE_SOURCES;
  }

  trackSource(node: AudioScheduledSourceNode, cleanupNodes: AudioNode[] = []): void {
    this.activeNodes.add(node);
    this.notifyDiagnostics();
    node.onended = () => {
      this.activeNodes.delete(node);
      try {
        node.disconnect();
        for (const extra of cleanupNodes) extra.disconnect();
      } catch {
        // Already disconnected
      }
      this.notifyDiagnostics();
    };
  }

  stopAllSources(): void {
    for (const node of Array.from(this.activeNodes)) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes.clear();
    this.notifyDiagnostics();
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().then(() => this.notifyDiagnostics()).catch(() => {});
    }
  }

  resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().then(() => this.notifyDiagnostics()).catch(() => {});
    }
  }

  getDiagnostics(): AudioDiagnostics {
    if (typeof window === 'undefined') {
      return { state: 'unavailable', activeSources: 0, maxSources: MAX_ACTIVE_SOURCES, unlocked: false };
    }
    return {
      state: this.ctx ? this.ctx.state : 'uninitialized',
      activeSources: this.activeNodes.size,
      maxSources: MAX_ACTIVE_SOURCES,
      unlocked: this.unlocked,
    };
  }

  subscribeDiagnostics(cb: () => void): () => void {
    this.diagnosticsListeners.add(cb);
    return () => {
      this.diagnosticsListeners.delete(cb);
    };
  }
}

export const audioEngine = new AudioEngineImpl();
