import assert from 'node:assert'
import { afterEach, beforeEach, describe, it } from 'node:test'
import * as React from 'react'

import { DeleteWorktreeDialog } from '../../../src/ui/worktrees/delete-worktree-dialog'
import { Repository } from '../../../src/models/repository'
import { render, screen } from '../../helpers/ui/render'

const repository = new Repository('/repos/app', 1, null, false)

function renderDialog(changes: ReadonlyArray<string>, isLocked = false) {
  return render(
    <DeleteWorktreeDialog
      repository={repository}
      worktreePath="/repos/app-feature"
      changes={changes}
      isLocked={isLocked}
      askForConfirmationOnWorktreeRemoval={true}
      onDeleteWorktree={async () => {}}
      onConfirmWorktreeRemovalChanged={() => {}}
      onDismissed={() => {}}
    />
  )
}

describe('DeleteWorktreeDialog', () => {
  let restoreIpcSend: (() => void) | null = null

  // Dialogs tell the main process when they open
  beforeEach(async () => {
    const electron = await import('electron')
    const previousSend = electron.ipcRenderer.send
    electron.ipcRenderer.send = () => {}
    restoreIpcSend = () => {
      electron.ipcRenderer.send = previousSend
    }
  })

  afterEach(() => {
    restoreIpcSend?.()
    restoreIpcSend = null
  })

  it('asks the plain question for a clean worktree', () => {
    renderDialog([])

    assert.ok(screen.getByText(/Are you sure you want to delete the worktree/))
    assert.ok(screen.getByLabelText('Do not show this message again'))
  })

  it('names the uncommitted files that deleting loses', () => {
    const view = renderDialog(['README', 'notes.txt'])

    assert.ok(screen.getByText(/files that aren't/))
    const items = view.container.querySelectorAll('.delete-worktree-changes li')
    assert.deepEqual(
      Array.from(items, li => li.textContent),
      ['README', 'notes.txt']
    )
    assert.equal(
      screen.queryByLabelText('Do not show this message again'),
      null
    )
  })

  it('sums up the files past the first eight', () => {
    const changes = Array.from({ length: 11 }, (_, i) => `file-${i}.txt`)
    renderDialog(changes)

    assert.ok(screen.getByText('and 3 more'))
  })

  it('says when the worktree is locked', () => {
    renderDialog([], true)

    assert.ok(screen.getByText(/Git has this worktree locked/))
  })
})
