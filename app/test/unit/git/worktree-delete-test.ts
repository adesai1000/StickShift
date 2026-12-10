import assert from 'node:assert'
import * as Path from 'path'
import { chmod, mkdir, realpath, rename, rm, writeFile } from 'fs/promises'
import { describe, it, type TestContext } from 'node:test'
import { exec } from 'dugite'
import { setupEmptyRepository } from '../../helpers/repositories'
import { makeCommit } from '../../helpers/repository-scaffolding'
import {
  deleteWorktree,
  getWorktreeChanges,
  listWorktrees,
  parseWorktreeChanges,
  pruneWorktrees,
} from '../../../src/lib/git'
import { pathExists } from '../../../src/lib/path-exists'

/**
 * A repository with a linked worktree for `feature-a` next to it. Paths are
 * real paths, the way Git lists them, since the app always deletes a
 * worktree by the path Git gave it.
 */
async function setupLinkedWorktree(t: TestContext) {
  const repo = await setupEmptyRepository(t, 'main')
  await makeCommit(repo, {
    entries: [{ path: 'README', contents: 'hello' }],
  })
  await exec(['branch', 'feature-a'], repo.path)

  const mainPath = await realpath(repo.path)
  const worktreePath = `${mainPath}-wt-delete`
  await exec(['worktree', 'add', worktreePath, 'feature-a'], repo.path)

  // Make anything left behind writable again so it can be cleaned up
  t.after(async () => {
    await chmod(Path.join(worktreePath, 'cache'), 0o755).catch(() => {})
    await rm(worktreePath, { recursive: true, force: true })
  })

  return { repo, mainPath, worktreePath }
}

async function isListed(repositoryPath: string, worktreePath: string) {
  const worktrees = await listWorktrees(repositoryPath)
  return worktrees.some(wt => wt.path === worktreePath)
}

/** Stands in for the Trash: moves the folder next to where it was */
function moveAsideTo(t: TestContext, moved: Array<string>) {
  return async (path: string) => {
    const destination = `${path}-in-trash`
    await rename(path, destination)
    moved.push(path)
    t.after(async () => {
      await chmod(Path.join(destination, 'cache'), 0o755).catch(() => {})
      await rm(destination, { recursive: true, force: true })
    })
  }
}

describe('git/worktree deletion', () => {
  describe('parseWorktreeChanges', () => {
    it('lists modified and untracked paths, and a rename once', () => {
      const output = [
        ' M README',
        '?? notes.txt',
        'R  renamed.txt',
        'original.txt',
        '',
      ].join('\0')

      assert.deepStrictEqual(parseWorktreeChanges(output), [
        'README',
        'notes.txt',
        'renamed.txt',
      ])
    })

    it('returns nothing for a clean worktree', () => {
      assert.deepStrictEqual(parseWorktreeChanges(''), [])
    })
  })

  describe('getWorktreeChanges', () => {
    it('lists the files deleting the worktree would lose', async t => {
      const { worktreePath } = await setupLinkedWorktree(t)
      await writeFile(Path.join(worktreePath, 'README'), 'changed')
      await writeFile(Path.join(worktreePath, 'notes.txt'), 'new')

      const changes = await getWorktreeChanges(worktreePath)

      assert.deepStrictEqual([...changes].sort(), ['README', 'notes.txt'])
    })

    it('returns nothing when the folder is already gone', async t => {
      const { worktreePath } = await setupLinkedWorktree(t)
      await rm(worktreePath, { recursive: true, force: true })

      assert.deepStrictEqual(await getWorktreeChanges(worktreePath), [])
    })
  })

  describe('deleteWorktree', () => {
    it('deletes a worktree with uncommitted and untracked files', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)
      await writeFile(Path.join(worktreePath, 'README'), 'changed')
      await writeFile(Path.join(worktreePath, 'notes.txt'), 'new')
      const moved = new Array<string>()

      await deleteWorktree(mainPath, worktreePath, moveAsideTo(t, moved))

      assert.strictEqual(await pathExists(worktreePath), false)
      assert.strictEqual(await isListed(mainPath, worktreePath), false)
      assert.deepStrictEqual(moved, [])
    })

    it('deletes a locked worktree', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)
      await exec(['worktree', 'lock', worktreePath], mainPath)
      const moved = new Array<string>()

      await deleteWorktree(mainPath, worktreePath, moveAsideTo(t, moved))

      assert.strictEqual(await pathExists(worktreePath), false)
      assert.strictEqual(await isListed(mainPath, worktreePath), false)
    })

    it('moves aside a folder Git cannot empty, and forgets the worktree', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)

      // A folder Git may not delete files from, like Go's module cache. Git
      // forgets the worktree, then fails to empty its folder.
      const cache = Path.join(worktreePath, 'cache')
      await mkdir(cache)
      await writeFile(Path.join(cache, 'module'), 'data')
      await chmod(cache, 0o555)
      const moved = new Array<string>()

      await deleteWorktree(mainPath, worktreePath, moveAsideTo(t, moved))

      assert.deepStrictEqual(moved, [worktreePath])
      assert.strictEqual(await pathExists(worktreePath), false)
      assert.strictEqual(await isListed(mainPath, worktreePath), false)
    })

    it('forgets a worktree whose folder was deleted outside the app', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)
      await rm(worktreePath, { recursive: true, force: true })
      const moved = new Array<string>()

      await deleteWorktree(mainPath, worktreePath, moveAsideTo(t, moved))

      assert.strictEqual(await isListed(mainPath, worktreePath), false)
      assert.deepStrictEqual(moved, [])
    })

    it('refuses to delete the main worktree and leaves its folder alone', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)
      const moved = new Array<string>()

      await assert.rejects(
        deleteWorktree(worktreePath, mainPath, moveAsideTo(t, moved))
      )

      assert.deepStrictEqual(moved, [])
      assert.strictEqual(await pathExists(Path.join(mainPath, 'README')), true)
    })
  })

  describe('pruneWorktrees', () => {
    it('forgets worktrees whose folders were deleted', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)
      await rm(worktreePath, { recursive: true, force: true })
      assert.strictEqual(await isListed(mainPath, worktreePath), true)

      await pruneWorktrees(mainPath)

      assert.strictEqual(await isListed(mainPath, worktreePath), false)
    })

    it('keeps worktrees whose folders still exist', async t => {
      const { mainPath, worktreePath } = await setupLinkedWorktree(t)

      await pruneWorktrees(mainPath)

      assert.strictEqual(await isListed(mainPath, worktreePath), true)
    })
  })
})
