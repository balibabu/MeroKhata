export function getInitials(name: string, email: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  const localPart = email.split('@')[0] ?? '';
  return localPart.slice(0, 2).toUpperCase() || '?';
}
