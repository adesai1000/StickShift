import assert from 'node:assert'
import { describe, it, type TestContext } from 'node:test'
import { exec } from 'dugite'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit } from '../../helpers/repository-scaffolding'
import { createTempDirectory } from '../../helpers/temp'
import {
  getBranches,
  getCountOfCommitsNotOnRemotes,
} from '../../../src/lib/git'
import { getBranchesDeletedOnRemote } from '../../../src/lib/branches/branches-deleted-on-remote'
import { Branch, BranchType } from '../../../src/models/branch'
import { WorktreeEntry } from '../../../src/models/worktree'

async function git(args: ReadonlyArray<string>, path: string) {
  const result = await exec([...args], path)
  assert.strictEqual(
    result.exitCode,
    0,
    `git ${args.join(' ')}\n${result.stderr}`
  )
  return result
}

async function commitOnBranch(path: string, branch: string, file: string) {
  await git(['checkout', '-q', '-b', branch, 'main'], path)
  await git(['commit', '-q', '--allow-empty', '-m', file], path)
  await git(['checkout', '-q', 'main'], path)
}

/**
 * A repository with a remote, where one pushed branch was deleted on the
 * remote, one was merged and then deleted, one is still there, and one was
 * never pushed. Then a fetch with --prune, as the app's fetch does.
 */
async function setupRepositoryWithRemote(t: TestContext) {
  const repo = await setupEmptyRepository(t, 'main')
  await makeCommit(repo, {
    entries: [{ path: 'README', contents: 'hello' }],
  })

  const remotePath = await createTempDirectory(t)
  await git(['init', '-q', '--bare', remotePath], repo.path)
  await git(['remote', 'add', 'origin', remotePath], repo.path)
  await git(['push', '-q', '-u', 'origin', 'main'], repo.path)

  for (const branch of ['deleted', 'merged', 'kept']) {
    await commitOnBranch(repo.path, branch, branch)
    await git(['push', '-q', '-u', 'origin', branch], repo.path)
  }
  await commitOnBranch(repo.path, 'never-pushed', 'never-pushed')

  await git(['merge', '-q', '--no-ff', '-m', 'Merge', 'merged'], repo.path)
  await git(['push', '-q', 'origin', 'main'], repo.path)
  await git(
    ['push', '-q', 'origin', '--delete', 'deleted', 'merged'],
    repo.path
  )
  await git(['fetch', '-q', '--prune', 'origin'], repo.path)

  return repo
}

function localBranch(name: string, isUpstreamGone: boolean) {
  return new Branch(
    name,
    `origin/${name}`,
    { sha: 'abc' },
    BranchType.Local,
    `refs/heads/${name}`,
    isUpstreamGone
  )
}

function worktree(branch: string, isPrunable: boolean): WorktreeEntry {
  return {
    path: `/worktrees/${branch}`,
    head: 'abc',
    branch: `refs/heads/${branch}`,
    isDetached: false,
    type: 'linked',
    isLocked: false,
    isPrunable,
  }
}

describe('branches deleted on the remote', () => {
  it('marks local branches whose remote branch a fetch pruned', async t => {
    const repo = await setupRepositoryWithRemote(t)

    const local = (await getBranches(repo, 'refs/heads')).filter(
      b => b.type === BranchType.Local
    )
    const gone = Object.fromEntries(local.map(b => [b.name, b.isUpstreamGone]))

    assert.deepStrictEqual(gone, {
      deleted: true,
      kept: false,
      main: false,
      merged: true,
      'never-pushed': false,
    })
  })

  it('counts the commits that would be left on this computer only', async t => {
    const repo = await setupRepositoryWithRemote(t)

    assert.strictEqual(await getCountOfCommitsNotOnRemotes(repo, 'deleted'), 1)
    assert.strictEqual(await getCountOfCommitsNotOnRemotes(repo, 'merged'), 0)
    assert.strictEqual(await getCountOfCommitsNotOnRemotes(repo, 'kept'), 0)
  })

  it('offers only the branches it can delete', () => {
    const current = localBranch('current', true)
    const branches = [
      localBranch('gone', true),
      current,
      localBranch('in-worktree', true),
      localBranch('in-deleted-worktree', true),
      localBranch('still-on-remote', false),
      new Branch(
        'origin/remote',
        null,
        { sha: 'abc' },
        BranchType.Remote,
        'refs/remotes/origin/remote'
      ),
    ]
    const worktrees = [
      worktree('in-worktree', false),
      worktree('in-deleted-worktree', true),
    ]

    const names = getBranchesDeletedOnRemote(branches, current, worktrees).map(
      b => b.name
    )

    assert.deepStrictEqual(names, ['gone', 'in-deleted-worktree'])
  })
})
