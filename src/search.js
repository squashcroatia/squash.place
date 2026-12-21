export function normalize(value) {
  return value.toLocaleLowerCase("hr").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ|dj/g, "d");
}

export function fragment(value) {
  return normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
