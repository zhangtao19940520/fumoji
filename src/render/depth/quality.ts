// Use the shorter side so a phone keeps the same GPU budget on rotation.
export function quality(
  width: number,
  height: number,
  dpr: number,
  coarse: boolean,
) {
  const compact = coarse || Math.min(width, height) <= 600;
  return {
    ratio: Math.min(dpr, compact ? 1.4 : 1.65),
    shadow: compact ? 512 : 1024,
    reflection: compact ? 256 : 512,
    petals: compact ? 32 : 60,
    interval: compact ? 32 : 16,
  };
}
export function deviceQuality() {
  return quality(
    innerWidth,
    innerHeight,
    devicePixelRatio,
    matchMedia("(pointer: coarse)").matches,
  );
}
