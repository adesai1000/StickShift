import * as React from 'react'

import { Branch } from '../../models/branch'

import { assertNever } from '../../lib/fatal-error'

import { SelectionSource } from '../lib/filter-list'
import { IMatches } from '../../lib/fuzzy-find'
import { Button } from '../lib/button'
import { TextBox } from '../lib/text-box'

import {
  groupBranches,
  IBranchListItem,
  BranchGroupIdentifier,
} from './group-branches'
import { NoBranches } from './no-branches'
import { SelectionDirection, ClickSource } from '../lib/list'
import { generateBranchContextMenuItems } from './branch-list-item-context-menu'
import {
  BranchSortOrder,
  getBranchSortOrder,
  getCollapsedBranchGroups,
  getPinnedBranches,
  toggleCollapsedBranchGroup,
  togglePinnedBranch,
} from '../../lib/branches/branch-preferences'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import { showContextualMenu } from '../../lib/menu-item'
import { SectionFilterList } from '../lib/section-filter-list'
import memoizeOne from 'memoize-one'
import { getAuthors } from '../../lib/git/log'
import { Repository } from '../../models/repository'
import { formatDate } from '../../lib/format-date'
import { RefreshButton } from '../lib/refresh-button'
import { getRemoteDisplayName } from '../../lib/branches/branches-deleted-on-remote'

const RowHeight = 30

interface IBranchListProps {
  readonly repository: Repository

  /**
   * See IBranchesState.defaultBranch
   */
  readonly defaultBranch: Branch | null

  /**
   * The currently checked out branch or null if HEAD is detached
   */
  readonly currentBranch: Branch | null

  /**
   * See IBranchesState.allBranches
   */
  readonly allBranches: ReadonlyArray<Branch>

  /**
   * See IBranchesState.recentBranches
   */
  readonly recentBranches: ReadonlyArray<Branch>

  /**
   * The currently selected branch in the list, see the onSelectionChanged prop.
   */
  readonly selectedBranch: Branch | null

  /**
   * Called when a key down happens in the filter field. Users have a chance to
   * respond or cancel the default behavior by calling `preventDefault`.
   */
  readonly onFilterKeyDown?: (
    event: React.KeyboardEvent<HTMLInputElement>
  ) => void

  /** Called when an item is clicked. */
  readonly onItemClick?: (item: Branch, source: ClickSource) => void

  /**
   * This function will be called when the selection changes as a result of a
   * user keyboard or mouse action (i.e. not when props change). This function
   * will not be invoked when an already selected row is clicked on.
   *
   * @param selectedItem - The Branch that was just selected
   * @param source       - The kind of user action that provoked the change,
   *                       either a pointer device press, or a keyboard event
   *                       (arrow up/down)
   */
  readonly onSelectionChanged?: (
    selectedItem: Branch | null,
    source: SelectionSource
  ) => void

  /** The current filter text to render */
  readonly filterText: string

  /** Callback to fire when the filter text is changed */
  readonly onFilterTextChanged: (filterText: string) => void

  /** Can users create a new branch? */
  readonly canCreateNewBranch: boolean

  /**
   * Called when the user wants to create a new branch. It will be given a name
   * to prepopulate the new branch name field.
   */
  readonly onCreateNewBranch?: (name: string) => void

  readonly textbox?: TextBox

  /** Aria label for a specific row */
  readonly getBranchAriaLabel: (
    item: IBranchListItem,
    authorDate: Date | undefined
  ) => string | undefined

  /**
   * Render function to apply to each branch in the list
   */
  readonly renderBranch: (
    item: IBranchListItem,
    matches: IMatches,
    authorDate: Date | undefined
  ) => JSX.Element

  /**
   * Callback to fire when the items in the filter list are updated
   */
  readonly onFilterListResultsChanged?: (resultCount: number) => void

  /** If true, we do not render the filter. */
  readonly hideFilterRow?: boolean

  /** Called to render content before/above the branches filter and list. */
  readonly renderPreList?: () => JSX.Element | null

  /** Optional: No branches message */
  readonly noBranchesMessage?: string | JSX.Element

  /** Optional: Callback for if rename context menu should exist */
  readonly onRenameBranch?: (branchName: string) => void

  /** Optional: Callback for if delete context menu should exist */
  readonly onDeleteBranch?: (branchName: string) => void

  /** Optional: Callback to checkout a branch in a new worktree */
  readonly onCheckoutInNewWorktree?: (branch: Branch) => void

  /**
   * Called to reload the branches and fetch the remote's. Shows a refresh
   * button next to the filter when given.
   */
  readonly onRefresh?: () => void

  /** Whether the branches are being refreshed */
  readonly isRefreshing?: boolean
}

interface IBranchGroupHeaderProps {
  readonly identifier: BranchGroupIdentifier
  readonly label: string
  readonly isCollapsed: boolean

  /** How many branches the section holds, shown while it's collapsed */
  readonly count: number

  readonly onToggle: (identifier: BranchGroupIdentifier) => void
}

/** A section's header, which collapses or expands the section */
class BranchGroupHeader extends React.Component<IBranchGroupHeaderProps> {
  public render() {
    const { label, isCollapsed, count } = this.props

    return (
      <button
        type="button"
        className="branches-list-content filter-list-group-header branch-group-header"
        aria-expanded={!isCollapsed}
        onClick={this.onClick}
      >
        <Octicon
          className="branch-group-chevron"
          symbol={isCollapsed ? octicons.chevronRight : octicons.chevronDown}
        />
        <span className="branch-group-label">{label}</span>
        {isCollapsed && <span className="branch-group-count">{count}</span>}
      </button>
    )
  }

  private onClick = () => {
    this.props.onToggle(this.props.identifier)
  }
}

interface IBranchListState {
  readonly commitAuthorDates: ReadonlyMap<string, Date>
  /** Names of the branches pinned in this repository */
  readonly pinnedBranchNames: ReadonlySet<string>
  /** The sections of the list the user collapsed */
  readonly collapsedGroups: ReadonlySet<string>
  readonly sortOrder: BranchSortOrder
}

const commitDateCache = new Map<string, Date>()

/** The Branches list component. */
export class BranchList extends React.Component<
  IBranchListProps,
  IBranchListState
> {
  private branchFilterList: SectionFilterList<IBranchListItem> | null = null

  private getBranchGroups = memoizeOne(groupBranches)
  private getGroups = memoizeOne(
    (
      groups: ReturnType<typeof groupBranches>,
      collapsedGroups: ReadonlySet<string>
    ) =>
      groups.map(g => ({
        ...g,
        isCollapsed: collapsedGroups.has(g.identifier),
      }))
  )
  private getSelectedItem = memoizeOne(
    (groups: ReturnType<typeof groupBranches>, selectedBranch: Branch | null) =>
      groups
        .flatMap(g => g.items)
        .find(i => i.branch.name === selectedBranch?.name) ?? null
  )

  /**
   * Generate a new object any time groups or commitAuthorDates changes
   * in order to force the list to re-render.
   *
   * Note, change is determined by reference equality. This opaque object
   * will be passed down to the react-virtualized List component as a prop
   * causing it to re-render whenever either of these inputs change.
   *
   * Note that the return value here can be anything as long as it's not
   * considered equal (reference equality) to the previously returned value.
   * Using a guid which we used to do works but is overkill.
   */
  private getInvalidationProp = memoizeOne(
    (
      _groups: ReturnType<typeof groupBranches>,
      _commitAuthorDates: IBranchListState['commitAuthorDates']
    ) => ({})
  )

  private get invalidationProp() {
    return this.getInvalidationProp(this.groups, this.state.commitAuthorDates)
  }

  private get groups() {
    return this.getGroups(this.branchGroups, this.state.collapsedGroups)
  }

  private get branchGroups() {
    return this.getBranchGroups(
      this.props.defaultBranch,
      this.props.currentBranch,
      this.props.allBranches,
      this.props.recentBranches,
      this.state.pinnedBranchNames,
      this.state.sortOrder,
      this.state.commitAuthorDates
    )
  }

  private get selectedItem() {
    return this.getSelectedItem(this.groups, this.props.selectedBranch)
  }

  public constructor(props: IBranchListProps) {
    super(props)
    this.state = {
      commitAuthorDates: new Map<string, Date>(),
      pinnedBranchNames: getPinnedBranches(props.repository),
      collapsedGroups: getCollapsedBranchGroups(),
      sortOrder: getBranchSortOrder(),
    }
  }

  public selectNextItem(focus: boolean = false, direction: SelectionDirection) {
    if (this.branchFilterList !== null) {
      this.branchFilterList.selectNextItem(focus, direction)
    }
  }

  public componentDidUpdate(prevProps: IBranchListProps) {
    if (prevProps.allBranches !== this.props.allBranches) {
      this.populateCommitDates()
    }
    if (prevProps.repository.id !== this.props.repository.id) {
      this.setState({
        pinnedBranchNames: getPinnedBranches(this.props.repository),
      })
    }
  }

  private onTogglePinned = (branch: Branch) => {
    this.setState({
      pinnedBranchNames: togglePinnedBranch(this.props.repository, branch.name),
    })
  }

  private populateCommitDates = () => {
    const cached = new Map<string, Date>()
    const missing = new Array<string>()
    const uniqShas = new Set(this.props.allBranches.map(b => b.tip.sha))

    for (const sha of uniqShas) {
      const date = commitDateCache.get(sha)
      if (date) {
        cached.set(sha, date)
      } else {
        missing.push(sha)
      }
    }

    // Clean up the cache
    for (const sha of commitDateCache.keys()) {
      if (!uniqShas.has(sha)) {
        commitDateCache.delete(sha)
      }
    }

    this.setState({ commitAuthorDates: cached })

    if (missing.length > 0) {
      getAuthors(this.props.repository, missing)
        .then(x => {
          x.forEach(({ date }, i) => commitDateCache.set(missing[i], date))
          this.populateCommitDates()
        })
        .catch(e => log.error(`Failed to populate commit dates`, e))
    }
  }

  public componentDidMount() {
    this.populateCommitDates()
  }

  public render() {
    return (
      <SectionFilterList<IBranchListItem>
        ref={this.onBranchesFilterListRef}
        className="branches-list"
        rowHeight={RowHeight}
        filterText={this.props.filterText}
        onFilterTextChanged={this.props.onFilterTextChanged}
        onFilterKeyDown={this.props.onFilterKeyDown}
        selectedItem={this.selectedItem}
        renderItem={this.renderItem}
        renderRowFocusTooltip={this.renderRowFocusTooltip}
        renderGroupHeader={this.renderGroupHeader}
        onItemClick={this.onItemClick}
        onSelectionChanged={this.onSelectionChanged}
        onEnterPressedWithoutFilteredItems={this.onCreateNewBranch}
        groups={this.groups}
        invalidationProps={this.invalidationProp}
        renderPostFilter={this.onRenderNewButton}
        renderNoItems={this.onRenderNoItems}
        filterTextBox={this.props.textbox}
        hideFilterRow={this.props.hideFilterRow}
        onFilterListResultsChanged={this.props.onFilterListResultsChanged}
        renderPreList={this.props.renderPreList}
        onItemContextMenu={this.onBranchContextMenu}
        getItemAriaLabel={this.getItemAriaLabel}
        getGroupAriaLabel={this.getGroupAriaLabel}
      />
    )
  }

  private onBranchContextMenu = (
    item: IBranchListItem,
    event: React.MouseEvent<HTMLDivElement>
  ) => {
    event.preventDefault()

    const { onRenameBranch, onDeleteBranch, onCheckoutInNewWorktree } =
      this.props

    const { branch } = item

    const items = generateBranchContextMenuItems({
      branch,
      onRenameBranch,
      onDeleteBranch,
      onCheckoutInNewWorktree,
      isPinned: this.state.pinnedBranchNames.has(branch.name),
      onTogglePinned: this.onTogglePinned,
    })

    showContextualMenu(items)
  }

  private onBranchesFilterListRef = (
    filterList: SectionFilterList<IBranchListItem> | null
  ) => {
    this.branchFilterList = filterList
  }

  private renderItem = (item: IBranchListItem, matches: IMatches) => {
    return this.props.renderBranch(
      item,
      matches,
      this.state.commitAuthorDates.get(item.branch.tip.sha)
    )
  }

  private renderRowFocusTooltip = (
    item: IBranchListItem
  ): JSX.Element | string | null => {
    const { tip, name } = item.branch
    const authorDate = this.state.commitAuthorDates.get(tip.sha)

    const absoluteDate = authorDate
      ? formatDate(authorDate, {
          dateStyle: 'full',
          timeStyle: 'short',
        })
      : null

    return (
      <div className="branches-list-item-tooltip list-item-tooltip">
        <div>
          <div className="label">Full Name: </div>
          {name}
        </div>
        {absoluteDate && (
          <div>
            <div className="label">Last Modified: </div>
            {absoluteDate}
          </div>
        )}
      </div>
    )
  }

  private parseHeader(label: string): BranchGroupIdentifier | null {
    switch (label) {
      case 'default':
      case 'pinned':
      case 'recent':
      case 'other':
        return label
      default:
        return null
    }
  }

  private getItemAriaLabel = (item: IBranchListItem) => {
    return this.props.getBranchAriaLabel(
      item,
      this.state.commitAuthorDates.get(item.branch.tip.sha)
    )
  }

  private getGroupAriaLabel = (group: number) => {
    const identifier = this.groups[group].identifier as BranchGroupIdentifier
    return this.getGroupLabel(identifier)
  }

  private renderGroupHeader = (label: string) => {
    const identifier = this.parseHeader(label)
    if (identifier === null) {
      return null
    }

    const group = this.groups.find(g => g.identifier === identifier)

    return (
      <BranchGroupHeader
        identifier={identifier}
        label={this.getGroupLabel(identifier)}
        // A filter shows every matching branch, collapsed or not
        isCollapsed={
          group?.isCollapsed === true && this.props.filterText.length === 0
        }
        count={group?.items.length ?? 0}
        onToggle={this.onToggleGroup}
      />
    )
  }

  private onToggleGroup = (identifier: BranchGroupIdentifier) => {
    this.setState({ collapsedGroups: toggleCollapsedBranchGroup(identifier) })
  }

  private getGroupLabel(identifier: BranchGroupIdentifier) {
    if (identifier === 'default') {
      return __DARWIN__ ? 'Default Branch' : 'Default branch'
    } else if (identifier === 'pinned') {
      return __DARWIN__ ? 'Pinned Branches' : 'Pinned branches'
    } else if (identifier === 'recent') {
      return __DARWIN__ ? 'Recent Branches' : 'Recent branches'
    } else if (identifier === 'other') {
      return __DARWIN__ ? 'Other Branches' : 'Other branches'
    } else {
      return assertNever(identifier, `Unknown identifier: ${identifier}`)
    }
  }

  private onRenderNoItems = () => {
    return (
      <NoBranches
        onCreateNewBranch={this.onCreateNewBranch}
        canCreateNewBranch={this.props.canCreateNewBranch}
        noBranchesMessage={this.props.noBranchesMessage}
      />
    )
  }

  private onRenderNewButton = () => {
    const { onRefresh, isRefreshing, repository } = this.props
    const remote = getRemoteDisplayName(repository, null)

    return (
      <>
        {onRefresh !== undefined && (
          <RefreshButton
            tooltip={`Refresh branches from ${remote}`}
            isRefreshing={isRefreshing === true}
            onClick={onRefresh}
          />
        )}
        {this.props.canCreateNewBranch ? (
          <Button
            className="new-branch-button"
            onClick={this.onCreateNewBranch}
          >
            {__DARWIN__ ? 'New Branch' : 'New branch'}
          </Button>
        ) : null}
      </>
    )
  }

  private onItemClick = (item: IBranchListItem, source: ClickSource) => {
    if (this.props.onItemClick) {
      this.props.onItemClick(item.branch, source)
    }
  }

  private onSelectionChanged = (
    selectedItem: IBranchListItem | null,
    source: SelectionSource
  ) => {
    if (this.props.onSelectionChanged) {
      this.props.onSelectionChanged(
        selectedItem ? selectedItem.branch : null,
        source
      )
    }
  }

  private onCreateNewBranch = () => {
    if (this.props.onCreateNewBranch) {
      this.props.onCreateNewBranch(this.props.filterText)
    }
  }
}
