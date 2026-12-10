import { getFloatNumber, setNumber } from './local-storage'

/**
 * Pane widths, such as the sidebar's and the Claude Code panel's, are kept as
 * a share of the window's width. Moving the window to a smaller or larger
 * screen then keeps the panes in the same proportion to each other, instead
 * of keeping their pixel widths and squeezing the diff between them.
 */

/**
 * The share of the window a pane takes. Before one was saved, it's worked out
 * from the pane's width in pixels, and saved so it holds from then on.
 */
export function loadWidthFraction(
  key: string,
  widthInPixels: number,
  windowWidth: number
): number {
  const stored = getFloatNumber(key)
  if (stored !== undefined && stored > 0 && stored < 1) {
    return stored
  }

  if (windowWidth <= 0) {
    return 0
  }

  const fraction = widthInPixels / windowWidth
  setNumber(key, fraction)
  return fraction
}

/** Saves the share of the window a pane takes, and returns it */
export function saveWidthFraction(
  key: string,
  widthInPixels: number,
  windowWidth: number
): number {
  if (windowWidth <= 0) {
    return 0
  }

  const fraction = widthInPixels / windowWidth
  setNumber(key, fraction)
  return fraction
}

/** A pane's width in pixels for the window's current width */
export function widthFromFraction(fraction: number, windowWidth: number) {
  return Math.round(fraction * windowWidth)
}
