/**
 * A delivery's `invoiceNumber` (its numbers joined with ", ") split for a table
 * cell: the first `max` numbers and how many more there are. A number never has
 * spaces (cleanInvoice), so splitting at ", " is safe.
 */
export function invoiceList(value: string, max = 2) {
  const all = value.split(", ").filter(Boolean);
  // "+1 más" would take the room of the number it hides: show that one instead.
  const shown = all.length > max + 1 ? all.slice(0, max) : all;
  return { all, shown, hidden: all.length - shown.length };
}
