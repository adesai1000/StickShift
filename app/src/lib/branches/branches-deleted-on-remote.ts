import { Branch, BranchType } from '../../models/branch'
import { Repository } from '../../models/repository'
import { WorktreeEntry } from '../../models/worktree'

/**
 * The local branches whose remote branch was deleted, such as after their
 * pull request merged, that can be deleted here too. That leaves out the
 * current branch and any branch another worktree has checked out, since Git
 * refuses to delete those. A worktree whose folder is gone doesn't hold on
 * to its branch: cleaning up has Git forget it first.
 */
export function getBranchesDeletedOnRemote(
  branches: ReadonlyArray<Branch>,
  currentBranch: Branch | null,
  worktrees: ReadonlyArray<WorktreeEntry>
): ReadonlyArray<Branch> {
  const checkedOut = new Set(
    worktrees
      .filter(wt => !wt.isPrunable && wt.branch !== null)
      .map(wt => wt.branch)
  )

  return branches.filter(
    b =>
      b.type === BranchType.Local &&
      b.isUpstreamGone &&
      b.name !== currentBranch?.name &&
      !checkedOut.has(b.ref)
  )
}

/**
 * What to call the place a branch was deleted from: GitHub for a GitHub
 * repository, and otherwise the name of the branch's remote.
 */
export function getRemoteDisplayName(
  repository: Repository,
  branch: Branch | null
) {
  return repository.gitHubRepository !== null
    ? 'GitHub'
    : branch?.upstreamRemoteName ?? 'the remote'
}
