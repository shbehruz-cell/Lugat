export function nullable(value: string): string | null {
  return value.trim() || null
}

export function optionalNumber(value: string): number | undefined {
  return value === "" ? undefined : Number(value)
}

export function pickById<T extends {id: number}>(items: T[], id: string | null): T | undefined {
  return items.find((item) => String(item.id) === id) || items[0]
}

export function formatNumber(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, " ")
}
