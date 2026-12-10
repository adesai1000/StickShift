import * as React from 'react'
import * as Path from 'path'
import classNames from 'classnames'
import { Dispatcher } from '../dispatcher'
import * as octicons from '../octicons/octicons.generated'
import { Octicon } from '../octicons'
import { Repository } from '../../models/repository'
import { ToolbarDropdown, DropdownState } from './dropdown'
import { FoldoutType } from '../../lib/app-state'
import { PopupType } from '../../models/popup'
import { getScriptRunLabel, IScriptRun } from '../../lib/scripts/script-runner'
import {
  getRecentCommands,
  removeRecentCommand,
} from '../../lib/scripts/recent-commands'
import { Button } from '../lib/button'
import { LinkButton } from '../lib/link-button'
import { TextBox } from '../lib/text-box'
import { showContextualMenu } from '../../lib/menu-item'
import { TooltippedContent } from '../lib/tooltipped-content'
import { Resizable } from '../resizable'
import {
  getToolbarButtonWidth,
  resetToolbarButtonWidth,
  runCommandButtonWidth,
  setToolbarButtonWidth,
} from '../../lib/toolbar-button-width'

/** The foldout's width, which fits a typical command and its folder */
const foldoutWidth = 420

interface IRunCommandDropdownProps {
  readonly dispatcher: Dispatcher
  readonly repository: Repository

  /** The branch checked out in the repository's folder, if any */
  readonly branchName: string | null

  /** Runs of typed commands for this repository, newest first */
  readonly runs: ReadonlyArray<IScriptRun>

  readonly isOpen: boolean
  readonly onDropDownStateChanged: (state: DropdownState) => void
  readonly enableFocusTrap: boolean
}

interface IRunCommandDropdownState {
  /** What's typed in the command box */
  readonly command: string

  /** The commands run in this repository before, newest first */
  readonly recentCommands: ReadonlyArray<string>

  /**
   * Which recent command the Up and Down keys put in the box, or null while
   * the box holds what the user typed
   */
  readonly recentIndex: number | null

  /** The button's width, which the user can drag to change */
  readonly width: number
}

interface IRecentCommandItemProps {
  readonly command: string
  readonly disabled: boolean
  readonly onSelect: (command: string) => void
  readonly onRun: (command: string) => void
  readonly onRemove: (command: string) => void
}

/** A command run before: click it to edit it, or the play button to run it */
class RecentCommandItem extends React.Component<IRecentCommandItemProps> {
  public render() {
    const { command, disabled } = this.props

    return (
      <li className="recent-command" onContextMenu={this.onContextMenu}>
        <Button
          className="recent-command-text"
          onClick={this.onSelect}
          tooltip="Put this command in the box"
        >
          <code>{command}</code>
        </Button>
        <Button
          className="recent-command-run"
          onClick={this.onRun}
          disabled={disabled}
          tooltip="Run this command"
          ariaLabel={`Run ${command}`}
        >
          <Octicon symbol={octicons.play} />
        </Button>
      </li>
    )
  }

  private onSelect = () => {
    this.props.onSelect(this.props.command)
  }

  private onRun = () => {
    this.props.onRun(this.props.command)
  }

  private onContextMenu = (event: React.MouseEvent) => {
    event.preventDefault()
    showContextualMenu([
      {
        label: __DARWIN__ ? 'Remove from Recent' : 'Remove from recent',
        action: () => this.props.onRemove(this.props.command),
      },
    ])
  }
}

/**
 * A toolbar button that runs a typed command in the selected repository's
 * folder. For a worktree that's the worktree's own folder, so the command
 * runs on its checked out branch. Meant for one-off commands such as a
 * version bump that commits and tags: type it, press Enter, and a banner
 * says how it went.
 */
export class RunCommandDropdown extends React.Component<
  IRunCommandDropdownProps,
  IRunCommandDropdownState
> {
  private readonly rootRef = React.createRef<HTMLDivElement>()
  private textBox: TextBox | null = null

  public constructor(props: IRunCommandDropdownProps) {
    super(props)
    this.state = {
      command: '',
      recentCommands: getRecentCommands(props.repository),
      recentIndex: null,
      width: getToolbarButtonWidth(runCommandButtonWidth),
    }
  }

  private onResize = (width: number) => {
    setToolbarButtonWidth(runCommandButtonWidth, width)
    this.setState({ width })
  }

  private onResetWidth = () => {
    resetToolbarButtonWidth(runCommandButtonWidth)
    this.setState({ width: runCommandButtonWidth.default })
  }

  public componentDidUpdate(prevProps: IRunCommandDropdownProps) {
    // Pick up commands run since, such as from another worktree
    if (
      prevProps.repository.id !== this.props.repository.id ||
      (this.props.isOpen && !prevProps.isOpen)
    ) {
      this.setState({
        recentCommands: getRecentCommands(this.props.repository),
        recentIndex: null,
      })
    }
  }

  private get runningRun() {
    return this.props.runs.find(r => r.status === 'running')
  }

  private get folderName() {
    return Path.basename(this.props.repository.path)
  }

  private onTextBoxRef = (textBox: TextBox | null) => {
    this.textBox = textBox
  }

  private onCommandChanged = (command: string) => {
    this.setState({ command, recentIndex: null })
  }

  /** Up and Down walk through the recent commands, like a shell's history */
  private onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const { recentCommands, recentIndex } = this.state
    if (
      (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') ||
      recentCommands.length === 0
    ) {
      return
    }

    event.preventDefault()

    if (event.key === 'ArrowUp') {
      const index =
        recentIndex === null
          ? 0
          : Math.min(recentIndex + 1, recentCommands.length - 1)
      this.setState({ command: recentCommands[index], recentIndex: index })
    } else if (recentIndex !== null) {
      const index = recentIndex - 1
      this.setState({
        command: index < 0 ? '' : recentCommands[index],
        recentIndex: index < 0 ? null : index,
      })
    }
  }

  /** Enter in the box, or the Run button, runs what's typed */
  private onRunTyped = () => {
    this.run(this.state.command)
  }

  private onSelectRecent = (command: string) => {
    this.setState({ command, recentIndex: null })
    this.textBox?.focus()
  }

  private onRemoveRecent = (command: string) => {
    this.setState({
      recentCommands: removeRecentCommand(this.props.repository, command),
      recentIndex: null,
    })
  }

  private run = (command: string) => {
    if (command.trim() === '' || this.runningRun !== undefined) {
      return
    }

    this.props.dispatcher.closeFoldout(FoldoutType.RunCommand)
    this.props.dispatcher.runRepositoryCommand(this.props.repository, command)
    this.setState({ command: '', recentIndex: null })
  }

  private onViewOutput = () => {
    const run = this.runningRun ?? this.props.runs[0]
    if (run === undefined) {
      return
    }

    this.props.dispatcher.closeFoldout(FoldoutType.RunCommand)
    this.props.dispatcher.showPopup({
      type: PopupType.ScriptOutput,
      repository: this.props.repository,
      runId: run.id,
    })
  }

  private onStop = () => {
    const running = this.runningRun
    if (running !== undefined) {
      this.props.dispatcher.stopRepositoryScript(
        this.props.repository,
        running.id
      )
    }
  }

  /** Where the command runs: the folder, and the branch checked out there */
  private renderLocation() {
    const { repository, branchName } = this.props

    return (
      <TooltippedContent
        className="run-command-location"
        tooltip={repository.path}
        tagName="div"
      >
        <Octicon symbol={octicons.fileDirectory} />
        <span>
          Runs in <strong>{this.folderName}</strong>
          {branchName !== null && (
            <>
              {' '}
              on <strong>{branchName}</strong>
            </>
          )}
        </span>
      </TooltippedContent>
    )
  }

  /** The running command, or how the last one went */
  private renderLastRun() {
    const running = this.runningRun
    const last = running ?? this.props.runs[0]
    if (last === undefined) {
      return null
    }

    const status =
      last.status === 'running'
        ? 'Running'
        : last.status === 'succeeded'
        ? 'Succeeded'
        : last.status === 'stopped'
        ? 'Stopped'
        : last.exitCode !== null
        ? `Failed with exit code ${last.exitCode}`
        : 'Failed'

    const icon =
      last.status === 'running'
        ? octicons.sync
        : last.status === 'succeeded'
        ? octicons.checkCircle
        : last.status === 'stopped'
        ? octicons.circleSlash
        : octicons.xCircle

    return (
      <div className={classNames('run-command-last-run', last.status)}>
        <Octicon
          symbol={icon}
          className={classNames({ spin: last.status === 'running' })}
        />
        <span className="run-command-last-run-text">
          <code>{getScriptRunLabel(last)}</code> {status.toLowerCase()}
        </span>
        <LinkButton onClick={this.onViewOutput}>View output</LinkButton>
        {running !== undefined && (
          <LinkButton onClick={this.onStop}>Stop</LinkButton>
        )}
      </div>
    )
  }

  private renderRecentCommands() {
    const { recentCommands } = this.state
    if (recentCommands.length === 0) {
      return null
    }

    return (
      <>
        <div className="run-command-section-header">Recent</div>
        <ul className="run-command-recent">
          {recentCommands.map(command => (
            <RecentCommandItem
              key={command}
              command={command}
              disabled={this.runningRun !== undefined}
              onSelect={this.onSelectRecent}
              onRun={this.run}
              onRemove={this.onRemoveRecent}
            />
          ))}
        </ul>
      </>
    )
  }

  private renderFoldout = (): JSX.Element | null => {
    const isRunning = this.runningRun !== undefined

    return (
      <div className="run-command-foldout">
        <div className="run-command-form">
          <TextBox
            ref={this.onTextBoxRef}
            className="run-command-input"
            value={this.state.command}
            onValueChanged={this.onCommandChanged}
            onKeyDown={this.onKeyDown}
            onEnterPressed={this.onRunTyped}
            placeholder="npm version patch"
            autoFocus={true}
            spellcheck={false}
            ariaLabel="Command to run"
          />
          <Button
            onClick={this.onRunTyped}
            disabled={this.state.command.trim() === '' || isRunning}
          >
            Run
          </Button>
        </div>
        {this.renderLocation()}
        {this.renderLastRun()}
        {this.renderRecentCommands()}
      </div>
    )
  }

  /**
   * Lines the foldout up with the button, but keeps it inside the window,
   * since the button sits near the toolbar's right end
   */
  private getFoldoutStyle(): React.CSSProperties {
    const style: React.CSSProperties = {
      width: foldoutWidth,
      height: 'auto',
      maxHeight: '100%',
    }

    const button = this.rootRef.current?.firstElementChild
    if (button instanceof HTMLElement) {
      const { left } = button.getBoundingClientRect()
      style.marginLeft = Math.max(
        0,
        Math.min(left, window.innerWidth - foldoutWidth)
      )
    }

    return style
  }

  public render() {
    const { isOpen, enableFocusTrap } = this.props
    const running = this.runningRun
    const title = __DARWIN__ ? 'Run Command' : 'Run command'

    return (
      <Resizable
        width={this.state.width}
        minimumWidth={runCommandButtonWidth.minimum}
        maximumWidth={runCommandButtonWidth.maximum}
        onResize={this.onResize}
        onReset={this.onResetWidth}
        description="Run command button"
        id="run-command-button-resizable"
        resizesNeighbor={true}
      >
        <div className="run-command-dropdown" ref={this.rootRef}>
          <ToolbarDropdown
            className={classNames('run-command-button', {
              running: running !== undefined,
            })}
            icon={running !== undefined ? octicons.sync : octicons.terminal}
            iconClassName={running !== undefined ? 'spin' : undefined}
            title={title}
            description={
              running !== undefined ? 'Running…' : `In ${this.folderName}`
            }
            tooltip={
              isOpen
                ? undefined
                : `Run a command in ${this.props.repository.path}`
            }
            onDropdownStateChanged={this.props.onDropDownStateChanged}
            dropdownContentRenderer={this.renderFoldout}
            dropdownState={isOpen ? 'open' : 'closed'}
            showDisclosureArrow={true}
            enableFocusTrap={enableFocusTrap}
            foldoutStyleOverrides={this.getFoldoutStyle()}
          />
        </div>
      </Resizable>
    )
  }
}
