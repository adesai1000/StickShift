import * as React from 'react'

import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { Checkbox, CheckboxValue } from '../lib/checkbox'
import { Dispatcher } from '../dispatcher'
import { Repository } from '../../models/repository'
import { Branch } from '../../models/branch'
import { getCountOfCommitsNotOnRemotes } from '../../lib/git'

interface ICleanUpBranchesDialogProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository

  /** Local branches deleted on the remote that can be deleted here */
  readonly branches: ReadonlyArray<Branch>

  /** What to call the remote, such as "GitHub" */
  readonly remoteDisplayName: string

  readonly onDismissed: () => void
}

interface ICleanUpBranchItemProps {
  readonly name: string
  readonly isSelected: boolean
  readonly disabled: boolean

  /** How many of the branch's commits aren't on the remote */
  readonly commitsNotOnRemote: number

  readonly remoteDisplayName: string
  readonly onToggle: (name: string, isSelected: boolean) => void
}

/** One branch in the list, with a checkbox to keep or delete it */
class CleanUpBranchItem extends React.Component<ICleanUpBranchItemProps> {
  public render() {
    const { name, isSelected, disabled, commitsNotOnRemote } = this.props
    const commits =
      commitsNotOnRemote === 1 ? '1 commit' : `${commitsNotOnRemote} commits`
    const verb = commitsNotOnRemote === 1 ? "isn't" : "aren't"

    return (
      <li>
        <Checkbox
          label={name}
          value={isSelected ? CheckboxValue.On : CheckboxValue.Off}
          disabled={disabled}
          onChange={this.onChange}
        />
        {commitsNotOnRemote > 0 && (
          <span className="not-on-remote">
            Has {commits} that {verb} on {this.props.remoteDisplayName}
          </span>
        )}
      </li>
    )
  }

  private onChange = (event: React.FormEvent<HTMLInputElement>) => {
    this.props.onToggle(this.props.name, event.currentTarget.checked)
  }
}

interface ICleanUpBranchesDialogState {
  /**
   * How many commits each branch has that no remote branch has, by branch
   * name. Empty until counted.
   */
  readonly commitsNotOnRemote: ReadonlyMap<string, number>

  /** The names of the branches to delete */
  readonly selected: ReadonlySet<string>

  readonly isCounting: boolean
  readonly isDeleting: boolean
}

/**
 * Lists the local branches whose remote branch was deleted, such as after
 * their pull requests merged, and deletes the ones the user keeps ticked.
 * A branch with commits that aren't on the remote starts unticked, since
 * deleting it leaves those commits nowhere else.
 */
export class CleanUpBranchesDialog extends React.Component<
  ICleanUpBranchesDialogProps,
  ICleanUpBranchesDialogState
> {
  private isUnmounted = false

  public constructor(props: ICleanUpBranchesDialogProps) {
    super(props)

    this.state = {
      commitsNotOnRemote: new Map(),
      selected: new Set(),
      isCounting: true,
      isDeleting: false,
    }
  }

  public async componentDidMount() {
    const { repository, branches } = this.props

    const counts = await Promise.all(
      branches.map(b =>
        getCountOfCommitsNotOnRemotes(repository, b.name).catch(e => {
          log.error(`Could not count the commits on ${b.name}`, e)
          // Unknown counts as unsafe, so the branch starts unticked
          return 1
        })
      )
    )

    if (this.isUnmounted) {
      return
    }

    const commitsNotOnRemote = new Map(
      branches.map((b, i) => [b.name, counts[i]])
    )

    this.setState({
      commitsNotOnRemote,
      selected: new Set(
        branches.filter((_, i) => counts[i] === 0).map(b => b.name)
      ),
      isCounting: false,
    })
  }

  public componentWillUnmount() {
    this.isUnmounted = true
  }

  public render() {
    const { branches, remoteDisplayName } = this.props
    const { selected, isCounting, isDeleting } = this.state
    const count = selected.size
    const branchWord = __DARWIN__
      ? count === 1
        ? 'Branch'
        : 'Branches'
      : count === 1
      ? 'branch'
      : 'branches'

    return (
      <Dialog
        id="clean-up-branches"
        title={__DARWIN__ ? 'Clean Up Branches' : 'Clean up branches'}
        type="warning"
        onSubmit={this.onSubmit}
        onDismissed={this.props.onDismissed}
        disabled={isDeleting}
        loading={isCounting || isDeleting}
        role="alertdialog"
        ariaDescribedBy="clean-up-branches-description"
      >
        <DialogContent>
          <p id="clean-up-branches-description">
            {branches.length === 1
              ? `This branch was deleted on ${remoteDisplayName}. Delete it here too?`
              : `These branches were deleted on ${remoteDisplayName}. Delete them here too?`}
          </p>
          <ul className="clean-up-branches-list">
            {branches.map(this.renderBranch)}
          </ul>
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup
            destructive={true}
            okButtonText={`Delete ${count} ${branchWord}`}
            okButtonDisabled={count === 0 || isCounting}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private renderBranch = (branch: Branch) => {
    const { commitsNotOnRemote, selected, isCounting, isDeleting } = this.state

    return (
      <CleanUpBranchItem
        key={branch.name}
        name={branch.name}
        isSelected={selected.has(branch.name)}
        disabled={isCounting || isDeleting}
        commitsNotOnRemote={commitsNotOnRemote.get(branch.name) ?? 0}
        remoteDisplayName={this.props.remoteDisplayName}
        onToggle={this.onBranchToggled}
      />
    )
  }

  private onBranchToggled = (name: string, isSelected: boolean) => {
    const selected = new Set(this.state.selected)
    if (isSelected) {
      selected.add(name)
    } else {
      selected.delete(name)
    }
    this.setState({ selected })
  }

  private onSubmit = async () => {
    const { dispatcher, repository, branches } = this.props
    const names = branches
      .map(b => b.name)
      .filter(name => this.state.selected.has(name))

    this.setState({ isDeleting: true })
    await dispatcher.deleteBranchesDeletedOnRemote(repository, names)
    this.props.onDismissed()
  }
}
