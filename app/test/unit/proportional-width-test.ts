import assert from 'node:assert'
import { beforeEach, describe, it } from 'node:test'
import {
  loadWidthFraction,
  saveWidthFraction,
  widthFromFraction,
} from '../../src/lib/proportional-width'

describe('proportional pane widths', () => {
  beforeEach(() => localStorage.clear())

  it('keeps the panes in proportion on a smaller screen', () => {
    // On a 2000 px wide window, a 400 px sidebar and a 600 px Claude Code panel
    const sidebar = saveWidthFraction('sidebar', 400, 2000)
    const panel = saveWidthFraction('panel', 600, 2000)

    // The same window on a 1000 px wide screen
    assert.strictEqual(widthFromFraction(sidebar, 1000), 200)
    assert.strictEqual(widthFromFraction(panel, 1000), 300)
  })

  it('works out the share from the saved pixel width the first time', () => {
    assert.strictEqual(loadWidthFraction('sidebar', 250, 1000), 0.25)

    // Saved, so a different window width later doesn't change it
    assert.strictEqual(loadWidthFraction('sidebar', 250, 500), 0.25)
  })

  it('ignores a saved share that cannot be right', () => {
    localStorage.setItem('sidebar', '3')

    assert.strictEqual(loadWidthFraction('sidebar', 300, 1200), 0.25)
  })
})
