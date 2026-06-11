/** Date ISO (YYYY-MM-DD) in ora LOCALE — mai toISOString(), che usa UTC. */
export function localIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function todayIso(): string {
  return localIso(new Date());
}
