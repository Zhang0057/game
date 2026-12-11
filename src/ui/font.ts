export async function loadPixelFont(): Promise<void> {
  const font = new FontFace('FusionPixel', `url("${import.meta.env.BASE_URL}fonts/fusion-pixel-12px-zh-hans.woff2") format("woff2")`, { display: 'swap' });
  document.fonts.add(font);
  try {
    await font.load();
    await document.fonts.ready;
  } catch {
    document.documentElement.classList.add('font-fallback');
  }
}
