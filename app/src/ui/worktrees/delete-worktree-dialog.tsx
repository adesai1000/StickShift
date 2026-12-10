import * as React from 'react'
import * as Path from 'path'

import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { Ref } from '../lib/ref'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { Repository } from '../../models/repository'
import { Checkbox, CheckboxValue } from '../lib/checkbox'

/** How many of the uncommitted files to name before summing up the rest */
const maximumListedChanges = 8

interface IDeleteWorktreeDialogProps {
  readonly repository: Repository
  readonly worktreePath: string

  /** The uncommitted files that deleting the worktree loses */
  readonly changes: ReadonlyArray<string>

  /** Whether Git has the worktree locked */
  readonly isLocked: boolean

  readonly askForConfirmationOnWorktreeRemoval: boolean
  readonly onDeleteWorktree: (
    repository: Repository,
    worktreePath: string,
    discardChanges: boolean
  ) => Promise<void>
  readonly onConfirmWorktreeRemovalChanged: (value: boolean) => void
  readonly onDismissed: () => void
}

interface IDeleteWorktreeDialogState {
  readonly isDeleting: boolean
  readonly confirmWorktreeRemoval: boolean
}

/**
 * Asks before deleting a worktree. When the worktree has uncommitted files,
 * it names them, since deleting the worktree deletes them too.
 */
export class DeleteWorktreeDialog extends React.Component<
  IDeleteWorktreeDialogProps,
  IDeleteWorktreeDialogState
> {
  public constructor(props: IDeleteWorktreeDialogProps) {
    super(props)

    this.state = {
      isDeleting: false,
      confirmWorktreeRemoval: props.askForConfirmationOnWorktreeRemoval,
    }
  }

  /**
   * Whether this is the plain question the "Do not show this message again"
   * setting turns off, rather than a warning that always shows
   */
  private get isPlainQuestion() {
    return this.props.changes.length === 0 && !this.props.isLocked
  }

  public render() {
    const name = Path.basename(this.props.worktreePath)

    return (
      <Dialog
        id="delete-worktree"
        title={__DARWIN__ ? 'Delete Worktree' : 'Delete worktree'}
        type="warning"
        onSubmit={this.onSubmit}
        onDismissed={this.props.onDismissed}
        disabled={this.state.isDeleting}
        loading={this.state.isDeleting}
        role="alertdialog"
        ariaDescribedBy="delete-worktree-confirmation"
      >
        <DialogContent>
          <div id="delete-worktree-confirmation">
            {this.renderQuestion(name)}
            {this.renderChanges()}
            {this.props.isLocked && (
              <p>
                Git has this worktree locked. Deleting it removes the lock too.
              </p>
            )}
          </div>
          {this.isPlainQuestion && (
            <Checkbox
              label="Do not show this message again"
              value={
                this.state.confirmWorktreeRemoval
                  ? CheckboxValue.Off
                  : CheckboxValue.On
              }
              onChange={this.onConfirmWorktreeRemovalChanged}
            />
          )}
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup destructive={true} okButtonText="Delete" />
        </DialogFooter>
      </Dialog>
    )
  }

  private renderQuestion(name: string) {
    const count = this.props.changes.length

    if (count === 0) {
      return (
        <p>
          Are you sure you want to delete the worktree <Ref>{name}</Ref>?
        </p>
      )
    }

    const files =
      count === 1 ? "1 file that isn't" : `${count} files that aren't`

    return (
      <p>
        The worktree <Ref>{name}</Ref> has {files} committed. Deleting the
        worktree deletes {count === 1 ? 'it' : 'them'} too.
      </p>
    )
  }

  private renderChanges() {
    const { changes } = this.props
    if (changes.length === 0) {
      return null
    }

    const listed = changes.slice(0, maximumListedChanges)
    const rest = changes.length - listed.length

    return (
      <ul className="delete-worktree-changes">
        {listed.map(path => (
          <li key={path}>
            <Ref>{path}</Ref>
          </li>
        ))}
        {rest > 0 && <li>and {rest} more</li>}
      </ul>
    )
  }

  private onConfirmWorktreeRemovalChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    const value = !event.currentTarget.checked
    this.setState({ confirmWorktreeRemoval: value })
  }

  private onSubmit = async () => {
    this.setState({ isDeleting: true })

    if (this.isPlainQuestion) {
      this.props.onConfirmWorktreeRemovalChanged(
        this.state.confirmWorktreeRemoval
      )
    }

    await this.props.onDeleteWorktree(
      this.props.repository,
      this.props.worktreePath,
      this.props.changes.length > 0
    )
    this.props.onDismissed()
  }
}
