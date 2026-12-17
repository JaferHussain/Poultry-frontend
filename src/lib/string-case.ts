/** "Fuel cost" -> "FUEL_COST" */
export function toConstantCase(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "_");
}

/** "FUEL_COST" -> "Fuel Cost" */
export function toTitleCase(value: string) {
  return value
    .split("_")
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}
