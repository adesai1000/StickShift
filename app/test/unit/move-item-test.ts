import { describe, it } from 'node:test'
import assert from 'node:assert'
import { moveItemBefore } from '../../src/lib/move-item'

describe('moveItemBefore', () => {
  const tabs = ['a', 'b', 'c', 'd']

  it('moves an item to the right, in front of a later item', () => {
    assert.deepEqual(moveItemBefore(tabs, 'a', 3), ['b', 'c', 'a', 'd'])
  })

  it('moves an item to the left, in front of an earlier item', () => {
    assert.deepEqual(moveItemBefore(tabs, 'd', 1), ['a', 'd', 'b', 'c'])
  })

  it('moves an item to the start', () => {
    assert.deepEqual(moveItemBefore(tabs, 'c', 0), ['c', 'a', 'b', 'd'])
  })

  it('moves an item to the end', () => {
    assert.deepEqual(moveItemBefore(tabs, 'b', 4), ['a', 'c', 'd', 'b'])
  })

  it('returns the same list when the item would land where it is', () => {
    assert.equal(moveItemBefore(tabs, 'b', 1), tabs)
    assert.equal(moveItemBefore(tabs, 'b', 2), tabs)
  })

  it('returns the same list for an item that is not in it', () => {
    assert.equal(moveItemBefore(tabs, 'z', 0), tabs)
  })

  it('keeps an index past the end at the end', () => {
    assert.deepEqual(moveItemBefore(tabs, 'a', 10), ['b', 'c', 'd', 'a'])
  })
})
