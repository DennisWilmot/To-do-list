export function glow(hex: string): string {
  return hex + "66";
}

export function statusOf(onTrack: boolean, behind: boolean) {
  if (onTrack)
    return { label: "On track", bg: "rgba(122,138,94,.2)", fg: "#9caf7a" };
  if (behind)
    return { label: "Behind", bg: "rgba(224,90,58,.2)", fg: "#e88a72" };
  return { label: "At risk", bg: "rgba(207,150,72,.2)", fg: "#e0b46a" };
}

export function unColor(): string {
  return "#e05a3a";
}
