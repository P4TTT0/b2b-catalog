// The order a list should take: the wanted ids that still exist, then the rows the list did not know about (made while
// the admin was reordering) in their saved order. Reordering never waits for the saves before it, so the list the admin
// saw can be a little behind the database.
export function completeOrder(
  wanted: string[],
  current: { id: string; position: number }[],
) {
  const exists = new Set(current.map((row) => row.id));
  const kept = [...new Set(wanted)].filter((id) => exists.has(id));
  const added = current
    .filter((row) => !kept.includes(row.id))
    .sort((a, b) => a.position - b.position)
    .map((row) => row.id);
  return [...kept, ...added];
}

// A list in the order of `ids`, for what the screen shows before the server answers: what `ids` leaves out goes last
// and ids that are not in the list are ignored.
export function orderedBy<T extends { id: string }>(list: T[], ids: string[]) {
  const first = ids.flatMap((id) => list.find((item) => item.id === id) ?? []);
  return [...first, ...list.filter((item) => !ids.includes(item.id))];
}
