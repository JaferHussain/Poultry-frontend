/** First day of the current month to today, as YYYY-MM-DD strings (local time). */
export function getCurrentMonthRange() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  const fromDate = year + "-" + String(month + 1).padStart(2, "0") + "-01";
  const toDate = year + "-" + String(month + 1).padStart(2, "0") + "-" + String(day).padStart(2, "0");
  return { fromDate, toDate };
}
