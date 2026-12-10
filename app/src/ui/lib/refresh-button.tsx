import * as React from 'react'
import classNames from 'classnames'
import { Button } from './button'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'

interface IRefreshButtonProps {
  /** What clicking does, shown as the tooltip */
  readonly tooltip: string

  /** Whether a refresh is under way, which spins the icon */
  readonly isRefreshing: boolean

  readonly onClick: () => void
}

/**
 * A button with only a refresh icon, for the filter row of a list such as
 * the branches. It spins, and can't be clicked, while the list reloads.
 */
export class RefreshButton extends React.Component<IRefreshButtonProps> {
  public render() {
    const { tooltip, isRefreshing, onClick } = this.props

    return (
      <Button
        className="refresh-list-button"
        onClick={onClick}
        disabled={isRefreshing}
        tooltip={tooltip}
        ariaLabel={tooltip}
      >
        <Octicon
          symbol={octicons.sync}
          className={classNames({ spin: isRefreshing })}
        />
      </Button>
    )
  }
}
