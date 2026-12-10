import assert from 'node:assert'
import { beforeEach, describe, it } from 'node:test'
import {
  addRecentCommand,
  getRecentCommands,
  maxRecentCommands,
  removeRecentCommand,
} from '../../../src/lib/scripts/recent-commands'
import { Repository } from '../../../src/models/repository'

describe('recent commands', () => {
  const repository = new Repository('/repos/app', 7, null, false)
  const worktree = new Repository('/repos/app-feature', 7, null, false)
  const other = new Repository('/repos/other', 8, null, false)

  beforeEach(() => localStorage.clear())

  it('keeps the newest command first', () => {
    addRecentCommand(repository, 'npm version patch')
    addRecentCommand(repository, 'git push --follow-tags')

    assert.deepStrictEqual(getRecentCommands(repository), [
      'git push --follow-tags',
      'npm version patch',
    ])
  })

  it('moves a command run again to the top instead of repeating it', () => {
    addRecentCommand(repository, 'npm version patch')
    addRecentCommand(repository, 'git push --follow-tags')
    addRecentCommand(repository, 'npm version patch')

    assert.deepStrictEqual(getRecentCommands(repository), [
      'npm version patch',
      'git push --follow-tags',
    ])
  })

  it('shares commands between worktrees of one repository only', () => {
    addRecentCommand(repository, 'npm version patch')

    assert.deepStrictEqual(getRecentCommands(worktree), ['npm version patch'])
    assert.deepStrictEqual(getRecentCommands(other), [])
  })

  it('remembers a limited number of commands', () => {
    for (let i = 0; i < maxRecentCommands + 5; i++) {
      addRecentCommand(repository, `echo ${i}`)
    }

    const commands = getRecentCommands(repository)
    assert.strictEqual(commands.length, maxRecentCommands)
    assert.strictEqual(commands[0], `echo ${maxRecentCommands + 4}`)
  })

  it('forgets a removed command', () => {
    addRecentCommand(repository, 'npm version patch')
    addRecentCommand(repository, 'git push --follow-tags')
    removeRecentCommand(repository, 'npm version patch')

    assert.deepStrictEqual(getRecentCommands(repository), [
      'git push --follow-tags',
    ])
  })
})
