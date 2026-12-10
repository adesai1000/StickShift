import * as Path from 'path'
import type { Repository } from '../../models/repository'
import type { WorktreeEntry, WorktreeType } from '../../models/worktree'
import { pathExists } from '../path-exists'
import { git } from './core'

export function parseWorktreePorcelainOutput(
  stdout: string
): ReadonlyArray<WorktreeEntry> {
  if (stdout.trim().length === 0) {
    return []
  }

  // With -z, worktree blocks are separated by double NUL and fields within
  // a block are separated by single NUL
  const blocks = stdout.replace(/\0$/, '').split('\0\0')
  const entries: WorktreeEntry[] = []

  for (let i = 0; i < blocks.length; i++) {
    const lines = blocks[i].split('\0')
    let path = ''
    let head = ''
    let branch: string | null = null
    let isDetached = false
    let isLocked = false
    let isPrunable = false

    for (const line of lines) {
      if (line.startsWith('worktree ')) {
        // Git for Windows will output paths using forward slashes, i.e.
        // c:/Users/niik/... but repositories added in Desktop always pass
        // through getRepositoryType which uses path.resolve to deduce the
        // absolute top level directory and that will normalize paths as well
        // so by normalizing here we can be more confident about comparing paths
        path = Path.normalize(line.substring('worktree '.length))
      } else if (line.startsWith('HEAD ')) {
        head = line.substring('HEAD '.length)
      } else if (line.startsWith('branch ')) {
        branch = line.substring('branch '.length)
      } else if (line === 'detached') {
        isDetached = true
      } else if (line === 'locked' || line.startsWith('locked ')) {
        isLocked = true
      } else if (line === 'prunable' || line.startsWith('prunable ')) {
        isPrunable = true
      }
    }

    const type: WorktreeType = i === 0 ? 'main' : 'linked'
    entries.push({ path, head, branch, isDetached, type, isLocked, isPrunable })
  }

  return entries
}

export async function listWorktrees(
  repositoryOrPath: Repository | string
): Promise<ReadonlyArray<WorktreeEntry>> {
  const result = await git(
    ['worktree', 'list', '--porcelain', '-z'],
    typeof repositoryOrPath === 'string'
      ? repositoryOrPath
      : repositoryOrPath.path,
    'listWorktrees'
  )

  return parseWorktreePorcelainOutput(result.stdout)
}

export async function listWorktreesFromGitDir(
  gitDir: string
): Promise<ReadonlyArray<WorktreeEntry>> {
  const result = await git(
    ['--git-dir', gitDir, 'worktree', 'list', '--porcelain', '-z'],
    gitDir,
    'listWorktreesFromGitDir'
  )

  return parseWorktreePorcelainOutput(result.stdout)
}

/**
 * Resolve the path to the main worktree of the repository the given repository
 * belongs to, or null if it is already the main worktree or cannot be resolved.
 *
 * Prefers the path recorded when Desktop switched onto the worktree, falling
 * back to the worktree's administrative git dir for repositories recorded
 * before that path was persisted. The fallback only works while that metadata
 * exists — `git worktree remove` and `git worktree prune` both delete it.
 */
export async function resolveMainWorktreePath(
  repository: Repository
): Promise<string | null> {
  const { mainWorktreePath, gitDir, path } = repository

  if (mainWorktreePath === path) {
    return null
  }

  // A recorded path can outlive the location it names, so treat it as a hint
  // rather than the answer — otherwise a stale one would suppress the lookup
  // below, which may well still work.
  if (mainWorktreePath !== undefined && (await pathExists(mainWorktreePath))) {
    return mainWorktreePath
  }

  if (gitDir === undefined) {
    return null
  }

  const mainWorktree = (await listWorktreesFromGitDir(gitDir)).find(
    wt => wt.type === 'main'
  )

  return mainWorktree === undefined || mainWorktree.path === path
    ? null
    : mainWorktree.path
}

export async function addWorktree(
  repository: Repository,
  path: string,
  options: {
    /** Branch name used with -b (create new branch) */
    readonly createBranch?: string
    /** Commit-ish to check out (branch name, ref, or SHA) */
    readonly commitish?: string
  } = {}
): Promise<void> {
  const args = ['worktree', 'add']

  if (options.createBranch) {
    args.push('-b', options.createBranch)
  }

  args.push('--', path)

  if (options.commitish) {
    args.push(options.commitish)
  }

  await git(args, repository.path, 'addWorktree')
}

/**
 * Parses `git status --porcelain -z` into the paths it lists. A renamed or
 * copied file counts once, under its new path.
 */
export function parseWorktreeChanges(stdout: string): ReadonlyArray<string> {
  const fields = stdout.split('\0')
  const paths = new Array<string>()

  for (let i = 0; i < fields.length; i++) {
    const field = fields[i]
    if (field.length < 4) {
      continue
    }

    paths.push(field.substring(3))

    // A rename or a copy is followed by the path it came from
    if (field[0] === 'R' || field[0] === 'C') {
      i++
    }
  }

  return paths
}

/**
 * The files that deleting the worktree at the given path would lose:
 * modified, staged, and untracked files. An untracked folder counts once.
 * There are none when the folder is already gone.
 */
export async function getWorktreeChanges(
  worktreePath: string
): Promise<ReadonlyArray<string>> {
  if (!(await pathExists(worktreePath))) {
    return []
  }

  // The same check `git worktree remove` makes before it refuses
  const result = await git(
    ['status', '--porcelain', '-z', '--ignore-submodules=none'],
    worktreePath,
    'getWorktreeChanges'
  )

  return parseWorktreeChanges(result.stdout)
}

/**
 * Has Git forget the linked worktrees whose folders no longer exist, such
 * as ones deleted in Finder. Locked worktrees stay.
 */
export async function pruneWorktrees(repositoryPath: string): Promise<void> {
  await git(['worktree', 'prune'], repositoryPath, 'pruneWorktrees')
}

/** Forcing twice also removes a locked worktree */
async function forceRemoveWorktree(
  repositoryPath: string,
  worktreePath: string
): Promise<void> {
  await git(
    ['worktree', 'remove', '--force', '--force', worktreePath],
    repositoryPath,
    'removeWorktree'
  )
}

/**
 * Deletes a linked worktree and its folder, with any changes in it, even
 * when the worktree is locked or a program is still using the folder.
 *
 * `git worktree remove` can't empty a folder that a program keeps writing
 * to, such as a dev server, or one holding files it may not delete. It gives
 * up after it has already forgotten the worktree, so trying it again only
 * fails with "is not a working tree". When the folder is still there, this
 * hands it to `moveFolderAside`, such as a move to the Trash, which renames
 * the folder instead of emptying it, and then has Git forget the worktree.
 *
 * @param repositoryPath Any worktree of the repository, to run Git in
 */
export async function deleteWorktree(
  repositoryPath: string,
  worktreePath: string,
  moveFolderAside: (path: string) => Promise<void>
): Promise<void> {
  const path = Path.normalize(worktreePath)
  const isListed = async () =>
    (await listWorktrees(repositoryPath)).some(
      wt => wt.type === 'linked' && wt.path === path
    )

  // Only ever move a folder that Git lists as a linked worktree. For any
  // other path, such as the main worktree, Git explains why it can't.
  if (!(await isListed())) {
    return forceRemoveWorktree(repositoryPath, worktreePath)
  }

  let gitError: Error | null = null
  try {
    await forceRemoveWorktree(repositoryPath, worktreePath)
  } catch (e) {
    gitError = e
    log.warn(`Git couldn't delete the worktree '${worktreePath}'`, e)
  }

  if (await pathExists(worktreePath)) {
    try {
      await moveFolderAside(worktreePath)
    } catch (e) {
      throw gitError ?? e
    }
  }

  // Git still lists the worktree when it gave up before forgetting it. Now
  // that the folder is gone, removing it again only forgets it.
  if (await isListed()) {
    await forceRemoveWorktree(repositoryPath, worktreePath)
  }
}

export async function moveWorktree(
  repository: Repository,
  oldPath: string,
  newPath: string
): Promise<void> {
  await git(
    ['worktree', 'move', oldPath, newPath],
    repository.path,
    'moveWorktree'
  )
}
