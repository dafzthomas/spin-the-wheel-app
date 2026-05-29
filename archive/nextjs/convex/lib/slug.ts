const CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateSlug(): string {
  let slug = "";
  for (let i = 0; i < 8; i++) {
    slug += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return slug;
}
