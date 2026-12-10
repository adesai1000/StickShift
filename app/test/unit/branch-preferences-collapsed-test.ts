import assert from 'node:assert'
import { beforeEach, describe, it } from 'node:test'
import {
  getCollapsedBranchGroups,
  toggleCollapsedBranchGroup,
} from '../../src/lib/branches/branch-preferences'

describe('collapsed branch list sections', () => {
  beforeEach(() => localStorage.clear())

  it('starts with every section open', () => {
    assert.deepStrictEqual([...getCollapsedBranchGroups()], [])
  })

  it('remembers a collapsed section, and opens it again', () => {
    toggleCollapsedBranchGroup('other')
    assert.deepStrictEqual([...getCollapsedBranchGroups()], ['other'])

    toggleCollapsedBranchGroup('other')
    assert.deepStrictEqual([...getCollapsedBranchGroups()], [])
  })
})
