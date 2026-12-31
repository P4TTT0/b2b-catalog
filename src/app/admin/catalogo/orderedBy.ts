// A list in the order of `ids`, for what the screen shows before the server answers: what `ids` leaves out goes last
// and ids that are not in the list are ignored.
export function orderedBy<T extends { id: string }>(list: T[], ids: string[]) {
  const first = ids.flatMap((id) => list.find((item) => item.id === id) ?? []);
  return [...first, ...list.filter((item) => !ids.includes(item.id))];
}
