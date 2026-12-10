import { Repository } from '../../models/repository'
import { getStringArray, setStringArray } from '../local-storage'

/** How many typed commands to remember per repository */
export const maxRecentCommands = 15

/**
 * The key is the repository's id, which all of its worktrees share, so a
 * command such as a version bump is remembered in every worktree
 */
const recentCommandsKey = (repository: Repository) =>
  `run-command-recent-${repository.id}`

/** The commands the user ran in the repository, newest first */
export function getRecentCommands(
  repository: Repository
): ReadonlyArray<string> {
  return getStringArray(recentCommandsKey(repository))
}

/**
 * Remembers a command the user ran in the repository, moving it to the top
 * when it's already there. Returns the updated list, newest first.
 */
export function addRecentCommand(
  repository: Repository,
  command: string
): ReadonlyArray<string> {
  const commands = [
    command,
    ...getRecentCommands(repository).filter(c => c !== command),
  ].slice(0, maxRecentCommands)

  setStringArray(recentCommandsKey(repository), commands)
  return commands
}

/** Forgets a command from the repository's recent commands */
export function removeRecentCommand(
  repository: Repository,
  command: string
): ReadonlyArray<string> {
  const commands = getRecentCommands(repository).filter(c => c !== command)
  setStringArray(recentCommandsKey(repository), commands)
  return commands
}
