/** YYYY-MM-DD in local time, for <input type="date"> and API query values. */
export function formatDateForInput(date: Date | null | undefined) {
  if (!date) {
    return null;
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return year + "-" + month + "-" + String(date.getDate()).padStart(2, "0");
}
