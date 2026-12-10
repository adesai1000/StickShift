import assert from 'node:assert'
import { describe, it } from 'node:test'
import * as React from 'react'

import { Resizable } from '../../../src/ui/resizable'
import { fireEvent, render } from '../../helpers/ui/render'

/** Two resizables side by side, the first sharing its edge with the second */
function renderPair(resizesNeighbor: boolean) {
  const widths = { first: 200, second: 200 }
  const onFirst = (w: number) => (widths.first = w)
  const onSecond = (w: number) => (widths.second = w)
  const view = render(
    <div>
      <Resizable
        width={200}
        minimumWidth={150}
        maximumWidth={400}
        onResize={onFirst}
        onReset={() => {}}
        description="first"
        resizesNeighbor={resizesNeighbor}
      >
        <span>first</span>
      </Resizable>
      <Resizable
        width={200}
        minimumWidth={150}
        maximumWidth={400}
        onResize={onSecond}
        onReset={() => {}}
        description="second"
      >
        <span>second</span>
      </Resizable>
    </div>
  )

  const drag = (from: number, to: number) => {
    const handle = view.container.querySelectorAll('.resize-handle')[0]
    fireEvent.mouseDown(handle, { clientX: from })
    fireEvent.mouseMove(document, { clientX: to })
    fireEvent.mouseUp(document, { clientX: to })
  }

  return { widths, drag }
}

describe('Resizable shared edge', () => {
  it('grows one neighbor by what the other gives up', () => {
    const { widths, drag } = renderPair(true)

    drag(200, 230)

    assert.deepStrictEqual(widths, { first: 230, second: 170 })
  })

  it('moves the edge the other way, growing the second', () => {
    const { widths, drag } = renderPair(true)

    drag(200, 160)

    assert.deepStrictEqual(widths, { first: 160, second: 240 })
  })

  it('keeps following the pointer once the neighbor is at its smallest', () => {
    const { widths, drag } = renderPair(true)

    drag(200, 350)

    assert.deepStrictEqual(widths, { first: 350, second: 150 })
  })

  it('resizes only itself without the shared edge', () => {
    const { widths, drag } = renderPair(false)

    drag(200, 230)

    assert.deepStrictEqual(widths, { first: 230, second: 200 })
  })
})
