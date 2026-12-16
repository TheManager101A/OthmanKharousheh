/** Whole days from b to a (YYYY-MM-DD strings). */
export const diffDays = (a: string, b: string) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 864e5);
