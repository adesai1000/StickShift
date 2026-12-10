import * as React from 'react'
import { Disposable } from 'event-kit'
import { ToolbarButton, ToolbarButtonStyle } from '../toolbar/button'
import * as octicons from '../octicons/octicons.generated'
import {
  getClaudeCodeSessions,
  onDidChangeClaudeCodeSessions,
} from './claude-code-session'
import { Resizable } from '../resizable'
import {
  claudeCodeButtonWidth,
  getToolbarButtonWidth,
  resetToolbarButtonWidth,
  setToolbarButtonWidth,
} from '../../lib/toolbar-button-width'

interface IClaudeCodeToolbarButtonProps {
  readonly onClick: () => void
}

/**
 * The toolbar button that shows or hides the Claude Code panel, with how
 * many sessions are running.
 */
interface IClaudeCodeToolbarButtonState {
  /** The button's width, which the user can drag to change */
  readonly width: number
}

export class ClaudeCodeToolbarButton extends React.Component<
  IClaudeCodeToolbarButtonProps,
  IClaudeCodeToolbarButtonState
> {
  private subscription: Disposable | null = null

  public constructor(props: IClaudeCodeToolbarButtonProps) {
    super(props)
    this.state = { width: getToolbarButtonWidth(claudeCodeButtonWidth) }
  }

  public componentDidMount() {
    this.subscription = onDidChangeClaudeCodeSessions(() => this.forceUpdate())
  }

  public componentWillUnmount() {
    this.subscription?.dispose()
  }

  public render() {
    const { runningCount } = getClaudeCodeSessions()
    const shortcut = __DARWIN__ ? '⌘Esc' : 'Ctrl+Esc'
    const description =
      runningCount === 0 ? 'Not running' : `${runningCount} running`

    return (
      <Resizable
        width={this.state.width}
        minimumWidth={claudeCodeButtonWidth.minimum}
        maximumWidth={claudeCodeButtonWidth.maximum}
        onResize={this.onResize}
        onReset={this.onResetWidth}
        description="Claude Code button"
        id="claude-code-button-resizable"
      >
        <ToolbarButton
          className="claude-code-button"
          title="Claude Code"
          description={description}
          tooltip={`Show or hide Claude Code (${shortcut})`}
          icon={octicons.sparkle}
          style={ToolbarButtonStyle.Subtitle}
          onClick={this.props.onClick}
        />
      </Resizable>
    )
  }

  private onResize = (width: number) => {
    setToolbarButtonWidth(claudeCodeButtonWidth, width)
    this.setState({ width })
  }

  private onResetWidth = () => {
    resetToolbarButtonWidth(claudeCodeButtonWidth)
    this.setState({ width: claudeCodeButtonWidth.default })
  }
}
