export class SpriteSheet {
  constructor(
    private readonly source: CanvasImageSource,
    public readonly frameWidth: number,
    public readonly frameHeight: number
  ) {}

  /** Use this later to load your own Aseprite / Piskel PNG from public/assets/ */
  public static load(
    url: string,
    frameWidth: number,
    frameHeight: number
  ): Promise<SpriteSheet> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(new SpriteSheet(img, frameWidth, frameHeight));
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
    const sx = frameIndex * this.frameWidth;
    const drawX = Math.round(x);
    const drawY = Math.round(y);

    if (!flipX) {
      ctx.drawImage(
        this.source,
        sx,
        0,
        this.frameWidth,
        this.frameHeight,
        drawX,
        drawY,
        this.frameWidth,
        this.frameHeight
      );
      return;
    }

    ctx.save();
    ctx.translate(drawX + this.frameWidth, drawY);
    ctx.scale(-1, 1);
    ctx.drawImage(
      this.source,
      sx,
      0,
      this.frameWidth,
      this.frameHeight,
      0,
      0,
      this.frameWidth,
      this.frameHeight
    );
    ctx.restore();
  }
}