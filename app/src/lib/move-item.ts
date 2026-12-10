/**
 * Moves an item so that it lands in front of the item now at `beforeIndex`,
 * or at the end when `beforeIndex` is the list's length. This is the position
 * a drag and drop shows: the gap between two items, counted before the move.
 *
 * Returns the list itself when the item isn't in it or wouldn't move.
 */
export function moveItemBefore<T>(
  items: ReadonlyArray<T>,
  item: T,
  beforeIndex: number
): ReadonlyArray<T> {
  const from = items.indexOf(item)
  if (from === -1 || beforeIndex === from || beforeIndex === from + 1) {
    return items
  }

  const rest = items.filter((_, i) => i !== from)
  // Taking the item out shifts everything after it one place to the left
  const to = beforeIndex > from ? beforeIndex - 1 : beforeIndex
  const index = Math.max(0, Math.min(to, rest.length))

  return [...rest.slice(0, index), item, ...rest.slice(index)]
}
