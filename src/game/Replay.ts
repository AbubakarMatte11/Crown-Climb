/**
 * Replays are the resolved per-tick input masks (5 bits) of a run, run-length encoded:
 * each run is `<mask base32 digit><count base36>.` e.g. "0a.4z." — tiny and deterministic.
 */
export class InputRecorder {
  private runs: [number, number][] = [];
  private total = 0;

  public push(mask: number): void {
    const last = this.runs[this.runs.length - 1];
    if (last && last[0] === mask) last[1]++;
    else this.runs.push([mask, 1]);
    this.total++;
  }

  public get length(): number {
    return this.total;
  }

  public clear(): void {
    this.runs = [];
    this.total = 0;
  }

  public encode(): string {
    return this.runs.map(([m, c]) => `${m.toString(32)}${c.toString(36)}.`).join('');
  }

  public static decode(text: string): InputRecorder | null {
    const rec = new InputRecorder();
    if (!text) return rec;
    if (!/^([0-9a-v][0-9a-z]+\.)*$/.test(text)) return null;
    for (const part of text.split('.')) {
      if (!part) continue;
      const mask = parseInt(part[0], 32);
      const count = parseInt(part.slice(1), 36);
      if (!Number.isFinite(mask) || !Number.isFinite(count) || count <= 0 || mask > 31) return null;
      rec.runs.push([mask, count]);
      rec.total += count;
      if (rec.total > 60 * 60 * 60 * 6) return null; // 6 hours cap
    }
    return rec;
  }

  /** Expands into a flat per-tick mask array */
  public toMasks(): Uint8Array {
    const out = new Uint8Array(this.total);
    let i = 0;
    for (const [m, c] of this.runs) {
      out.fill(m, i, i + c);
      i += c;
    }
    return out;
  }
}
