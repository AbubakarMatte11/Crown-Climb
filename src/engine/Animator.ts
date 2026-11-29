export interface AnimationClip {
  readonly frames: readonly number[];
  readonly fps: number;
  readonly loop: boolean;
}

export class Animator<T extends string> {
  private currentName: T;
  private frameCursor = 0;
  private elapsed = 0;

  constructor(
    private readonly clips: Record<T, AnimationClip>,
    initialClip: T
  ) {
    this.currentName = initialClip;
  }

  public play(name: T): void {
    if (this.currentName === name) return;
    this.currentName = name;
    this.frameCursor = 0;
    this.elapsed = 0;
  }

  public update(dt: number): void {
    const clip = this.clips[this.currentName];
    if (clip.frames.length <= 1 || clip.fps <= 0) return;

    this.elapsed += dt;
    const frameDuration = 1 / clip.fps;

    while (this.elapsed >= frameDuration) {
      this.elapsed -= frameDuration;
      if (this.frameCursor + 1 < clip.frames.length) {
        this.frameCursor++;
      } else if (clip.loop) {
        this.frameCursor = 0;
      }
    }
  }

  public get currentFrame(): number {
    return this.clips[this.currentName].frames[this.frameCursor];
  }
}