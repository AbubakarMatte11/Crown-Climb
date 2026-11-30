export class SpriteSheet {
  constructor(
    private readonly source: CanvasImageSource,
    /** Logical frame width in virtual world units */
    public readonly frameWidth: number,
    /** Logical frame height in virtual world units */
    public readonly frameHeight: number,
    /** Resolution multiplier of the source bitmap (e.g., 4 for 96x96 drawn at 24x24) */
    public readonly sourceScale = 1
  ) {}

  public static load(
    url: string,
    frameWidth: number,
    frameHeight: number,
    sourceScale = 1
  ): Promise<SpriteSheet> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () =>
        resolve(new SpriteSheet(img, frameWidth, frameHeight, sourceScale));
      img.onerror = () => reject(new Error(`Failed to load spritesheet: ${url}`));
      img.src = url;
    });
  }

  public drawFrame(
    ctx: CanvasRenderingContext2D,
    frameIndex: number,
    x: number,
    y: number,
    flipX = false
  ): void {
    const srcW = this.frameWidth * this.sourceScale;
    const srcH = this.frameHeight * this.sourceScale;
    const sx = frameIndex * srcW;

    if (!flipX) {
      ctx.drawImage(
        this.source,
        sx,
        0,
        srcW,
        srcH,
        x,
        y,
        this.frameWidth,
        this.frameHeight
      );
      return;
    }

    ctx.save();
    ctx.translate(x + this.frameWidth, y);
    ctx.scale(-1, 1);
    ctx.drawImage(
      this.source,
      sx,
      0,
      srcW,
      srcH,
      0,
      0,
      this.frameWidth,
      this.frameHeight
    );
    ctx.restore();
  }
}