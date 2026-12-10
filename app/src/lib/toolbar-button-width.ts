import { getNumber, setNumber } from './local-storage'

/**
 * The widths of toolbar buttons that keep their own width rather than one
 * the app works out, such as Run Command and Claude Code
 */
export interface IToolbarButtonWidth {
  readonly key: string
  readonly default: number
  readonly minimum: number
  readonly maximum: number
}

export const runCommandButtonWidth: IToolbarButtonWidth = {
  key: 'run-command-button-width',
  default: 200,
  minimum: 140,
  maximum: 400,
}

export const claudeCodeButtonWidth: IToolbarButtonWidth = {
  key: 'claude-code-button-width',
  default: 230,
  minimum: 140,
  maximum: 400,
}

export function getToolbarButtonWidth(button: IToolbarButtonWidth): number {
  const width = getNumber(button.key, button.default)
  return Math.min(button.maximum, Math.max(button.minimum, width))
}

export function setToolbarButtonWidth(
  button: IToolbarButtonWidth,
  width: number
) {
  setNumber(button.key, Math.round(width))
}

export function resetToolbarButtonWidth(button: IToolbarButtonWidth) {
  localStorage.removeItem(button.key)
}
