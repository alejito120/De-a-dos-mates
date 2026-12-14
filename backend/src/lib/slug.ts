export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 140);
}

export async function ensureUniqueSlug(
  baseValue: string,
  existsFn: (candidate: string) => Promise<boolean>
): Promise<string> {
  const base = slugify(baseValue) || "item";
  let candidate = base;
  let suffix = 2;

  while (await existsFn(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}
