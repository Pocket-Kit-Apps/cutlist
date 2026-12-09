export function uid(): string {
  return crypto.randomUUID()
}

export function slug(name: string): string {
  const out = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return out || 'cutlist'
}
