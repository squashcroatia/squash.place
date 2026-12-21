const files = import.meta.glob("./assets/*.{webp,png}", { eager: true, import: "default" });

export function imageFor(photo) {
  if (!photo.illustration) return photo.src;
  const image = files[`./assets/${photo.illustration}.webp`] ?? files[`./assets/${photo.illustration}.png`];
  if (!image) throw new Error(`Nedostaje ilustracija ${photo.illustration}`);
  return image;
}
