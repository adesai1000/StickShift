import * as React from 'react'
import { Account, isDotComAccount } from '../../models/account'
import { PreferencesTab } from '../../models/preferences'
import { Dispatcher } from '../dispatcher'
import { TabBar, TabBarType } from '../tab-bar'
import { Accounts } from './accounts'
import { Advanced } from './advanced'
import { Git } from './git'
import { assertNever } from '../../lib/fatal-error'
import { Dialog, DialogFooter, DialogError } from '../dialog'
import {
  getGlobalConfigValue,
  setGlobalConfigValue,
} from '../../lib/git/config'
import { lookupPreferredEmail } from '../../lib/email'
import { Shell, getAvailableShells } from '../../lib/shells'
import { getAvailableEditors } from '../../lib/editors/lookup'
import {
  gitAuthorNameIsValid,
  InvalidGitAuthorNameMessage,
} from '../lib/identifier-rules'
import { Appearance } from './appearance'
import { ApplicationTheme } from '../lib/application-theme'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { Integrations } from './integrations'
import {
  UncommittedChangesStrategy,
  defaultUncommittedChangesStrategy,
} from '../../models/uncommitted-changes-strategy'
import { Octicon } from '../octicons'
import * as octicons from '../octicons/octicons.generated'
import {
  isConfigFileLockError,
  parseConfigLockFilePathFromError,
} from '../../lib/git'
import { ConfigLockFileExists } from '../lib/config-lock-file-exists'
import {
  setDefaultBranch,
  getDefaultBranch,
} from '../../lib/helpers/default-branch'
import { Prompts } from './prompts'
import { Repository } from '../../models/repository'
import { CloningRepository } from '../../models/cloning-repository'
import { Scripts } from './scripts'
import { ClaudeCodePreferences } from './claude-code'
import {
  getClaudeCodeConfigDirectory,
  getClaudeCodeExecutable,
  getClaudeCodeToolbarButtonVisible,
  getClaudeCodeWorkingDirectory,
  setClaudeCodeConfigDirectory,
  setClaudeCodeExecutable,
  setClaudeCodeToolbarButtonVisible,
  setClaudeCodeWorkingDirectory,
} from '../../lib/claude-code/claude-code-settings'
import {
  appIconFileExtensions,
  getBuiltInAppIcons,
  IAppIcon,
} from '../../lib/app-icons'
import { showOpenDialog } from '../main-process-proxy'
import {
  BranchSortOrder,
  getBranchSortOrder,
  setBranchSortOrder,
} from '../../lib/branches/branch-preferences'
import {
  discoverRepositoryScripts,
  getAlwaysConfirmScripts,
  getPreferredPackageManager,
  getRepositoryScriptsConfig,
  getScriptsToolbarButtonVisible,
  getCommandToolbarButtonVisible,
  IRepositoryScripts,
  IRepositoryScriptsConfig,
  PackageManager,
  setAlwaysConfirmScripts,
  setPreferredPackageManager,
  setRepositoryScriptsConfig,
  setScriptsToolbarButtonVisible,
  setCommandToolbarButtonVisible,
} from '../../lib/scripts/repository-scripts'
import { Notifications } from './notifications'
import { Accessibility } from './accessibility'
import { CopilotPreferences } from './copilot'
import type {
  CopilotFeature,
  CopilotModelsByAccount,
  CopilotModelSelectionsByAccount,
  CopilotQuotaSnapshotsByAccount,
} from '../../lib/stores/copilot-store'
import { getCopilotAccountCacheKey } from '../../lib/stores/copilot-store'
import type { IBYOKProvider } from '../../lib/copilot/byok'
import { PopupType } from '../../models/popup'
import {
  ICustomIntegration,
  TargetPathArgument,
  isValidCustomIntegration,
} from '../../lib/custom-integration'
import {
  defaultGitHookEnvShell,
  defaultHooksEnvEnabledValue,
  getCacheHooksEnv,
  getGitHookEnvShell,
  getHooksEnvEnabled,
  setCacheHooksEnv,
  setGitHookEnvShell,
  setHooksEnvEnabled,
} from '../../lib/hooks/config'
import { enableCopilotSdkCommitMessageGeneration } from '../../lib/feature-flag'
import {
  DateFormat,
  TimeFormat,
  INumberFormat,
  getPreferAbsoluteDates,
  getDateFormatPreference,
  getTimeFormatPreference,
  getNumberFormatPreference,
  setDateFormatPreference,
  setTimeFormatPreference,
  setNumberFormatPreference,
} from '../../models/formatting-preferences'
import { enableFormattingPreferences } from '../../lib/feature-flag'

interface IPreferencesProps {
  readonly dispatcher: Dispatcher
  readonly accounts: ReadonlyArray<Account>
  readonly repository: Repository | null
  readonly onDismissed: () => void
  readonly useWindowsOpenSSH: boolean
  readonly showCommitLengthWarning: boolean
  readonly notificationsEnabled: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly initialSelectedTab?: PreferencesTab
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmCommitMessageOverride: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
  readonly selectedExternalEditor: string | null
  readonly selectedShell: Shell
  readonly selectedTheme: ApplicationTheme
  readonly selectedAppIconId: string
  readonly installedAppIcons: ReadonlyArray<IAppIcon>
  readonly selectedTabSize: number
  readonly selectedTextSize: number
  readonly diffWrapLines: boolean
  readonly alwaysShowWorktreeList: boolean
  readonly expandWholeFileByDefault: boolean
  readonly repositories: ReadonlyArray<Repository | CloningRepository>
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration | null
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration | null
  readonly repositoryIndicatorsEnabled: boolean
  readonly onEditGlobalGitConfig: () => void
  readonly underlineLinks: boolean
  readonly showDiffCheckMarks: boolean
  readonly selectedCopilotModelsByAccount: CopilotModelSelectionsByAccount
  readonly copilotModelsByAccount: CopilotModelsByAccount
  readonly copilotQuotaSnapshotsByAccount: CopilotQuotaSnapshotsByAccount
  readonly byokProviders: ReadonlyArray<IBYOKProvider>
  readonly alwaysUseCopilotForConflictResolution: boolean
}

interface IPreferencesState {
  readonly selectedIndex: PreferencesTab
  readonly committerName: string
  readonly committerEmail: string
  readonly defaultBranch: string
  readonly initialCommitterName: string | null
  readonly initialCommitterEmail: string | null
  readonly initialDefaultBranch: string | null
  readonly disallowedCharactersMessage: string | null
  readonly useWindowsOpenSSH: boolean
  readonly showCommitLengthWarning: boolean
  readonly notificationsEnabled: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly confirmRepositoryRemoval: boolean
  readonly confirmDiscardChanges: boolean
  readonly confirmDiscardChangesPermanently: boolean
  readonly confirmDiscardStash: boolean
  readonly confirmCheckoutCommit: boolean
  readonly confirmForcePush: boolean
  readonly confirmUndoCommit: boolean
  readonly askForConfirmationOnCommitFilteredChanges: boolean
  readonly confirmCommitMessageOverride: boolean
  readonly confirmWorktreeRemoval: boolean
  readonly uncommittedChangesStrategy: UncommittedChangesStrategy
  readonly availableEditors: ReadonlyArray<string>
  readonly useCustomEditor: boolean
  readonly customEditor: ICustomIntegration
  readonly useCustomShell: boolean
  readonly customShell: ICustomIntegration
  readonly selectedExternalEditor: string | null
  readonly availableShells: ReadonlyArray<Shell>
  readonly selectedShell: Shell

  /**
   * If unable to save Git configuration values (name, email)
   * due to an existing configuration lock file this property
   * will contain the (fully qualified) path to said lock file
   * such that an error may be presented and the user given a
   * choice to delete the lock file.
   */
  readonly existingLockFilePath?: string
  readonly repositoryIndicatorsEnabled: boolean

  readonly initiallySelectedTheme: ApplicationTheme
  readonly initiallySelectedAppIconId: string
  readonly initiallySelectedTabSize: number
  readonly initiallySelectedTextSize: number
  readonly initiallyDiffWrapLines: boolean
  readonly branchSortOrder: BranchSortOrder
  readonly alwaysShowWorktreeList: boolean
  readonly expandWholeFileByDefault: boolean

  readonly scriptsToolbarButtonVisible: boolean
  readonly commandToolbarButtonVisible: boolean
  readonly claudeCodeToolbarButtonVisible: boolean
  readonly claudeCodeExecutable: string | null
  readonly claudeCodeConfigDirectory: string | null
  readonly claudeCodeWorkingDirectory: string | null
  readonly scriptsAlwaysConfirm: boolean
  readonly scriptsPreferredPackageManager: PackageManager | undefined
  /** The repository whose scripts are being edited in the Scripts tab */
  readonly scriptsRepository: Repository | null
  readonly scriptsForRepository: IRepositoryScripts | null | undefined
  readonly scriptsConfig: IRepositoryScriptsConfig
  /** Per-repository script configs edited but not yet saved */
  readonly scriptsDirtyConfigs: ReadonlyMap<number, IRepositoryScriptsConfig>

  readonly isLoadingGitConfig: boolean

  readonly underlineLinks: boolean

  readonly showDiffCheckMarks: boolean

  readonly selectedGitTabIndex?: number
  readonly enableGitHookEnv: boolean | undefined
  readonly cacheGitHookEnv: boolean | undefined
  readonly selectedGitHookEnvShell: string | undefined
  // Whether the preferences related to Git hooks environment have been changed
  readonly hooksPreferencesDirty: boolean

  readonly selectedCopilotModelsByAccount: CopilotModelSelectionsByAccount
  readonly alwaysUseCopilotForConflictResolution: boolean
  readonly selectedDateFormat?: DateFormat
  readonly selectedTimeFormat?: TimeFormat
  readonly selectedNumberFormat?: INumberFormat
  readonly preferAbsoluteDates?: boolean
}

/**
 * Default custom integration values to coalesce with. We can't make up a path
 * nor a bundle ID, but we can at least provide a default argument.
 */
const DefaultCustomIntegration: ICustomIntegration = {
  path: '',
  bundleID: undefined,
  arguments: TargetPathArgument,
}

/** The app-level preferences component. */
export class Preferences extends React.Component<
  IPreferencesProps,
  IPreferencesState
> {
  public constructor(props: IPreferencesProps) {
    super(props)

    const initialScriptsRepository =
      props.repository instanceof Repository
        ? props.repository
        : props.repositories.find(
            (r): r is Repository => r instanceof Repository
          ) ?? null

    this.state = {
      selectedIndex: this.props.initialSelectedTab || PreferencesTab.Accounts,
      committerName: '',
      committerEmail: '',
      defaultBranch: '',
      initialCommitterName: null,
      initialCommitterEmail: null,
      initialDefaultBranch: null,
      disallowedCharactersMessage: null,
      availableEditors: [],
      useCustomEditor: this.props.useCustomEditor,
      customEditor: this.props.customEditor ?? DefaultCustomIntegration,
      useCustomShell: this.props.useCustomShell,
      customShell: this.props.customShell ?? DefaultCustomIntegration,
      useWindowsOpenSSH: false,
      showCommitLengthWarning: false,
      notificationsEnabled: true,
      optOutOfUsageTracking: false,
      useExternalCredentialHelper: false,
      confirmRepositoryRemoval: false,
      confirmDiscardChanges: false,
      confirmDiscardChangesPermanently: false,
      confirmDiscardStash: false,
      confirmCheckoutCommit: false,
      confirmForcePush: false,
      confirmUndoCommit: false,
      askForConfirmationOnCommitFilteredChanges: false,
      confirmCommitMessageOverride: true,
      confirmWorktreeRemoval: true,
      uncommittedChangesStrategy: defaultUncommittedChangesStrategy,
      selectedExternalEditor: this.props.selectedExternalEditor,
      availableShells: [],
      selectedShell: this.props.selectedShell,
      repositoryIndicatorsEnabled: this.props.repositoryIndicatorsEnabled,
      initiallySelectedTheme: this.props.selectedTheme,
      initiallySelectedAppIconId: this.props.selectedAppIconId,
      initiallySelectedTabSize: this.props.selectedTabSize,
      initiallySelectedTextSize: this.props.selectedTextSize,
      initiallyDiffWrapLines: this.props.diffWrapLines,
      branchSortOrder: getBranchSortOrder(),
      alwaysShowWorktreeList: this.props.alwaysShowWorktreeList,
      expandWholeFileByDefault: this.props.expandWholeFileByDefault,
      scriptsToolbarButtonVisible: getScriptsToolbarButtonVisible(),
      commandToolbarButtonVisible: getCommandToolbarButtonVisible(),
      claudeCodeToolbarButtonVisible: getClaudeCodeToolbarButtonVisible(),
      claudeCodeExecutable: getClaudeCodeExecutable(),
      claudeCodeConfigDirectory: getClaudeCodeConfigDirectory(),
      claudeCodeWorkingDirectory: getClaudeCodeWorkingDirectory(),
      scriptsAlwaysConfirm: getAlwaysConfirmScripts(),
      scriptsPreferredPackageManager: getPreferredPackageManager(),
      scriptsRepository: initialScriptsRepository,
      scriptsForRepository: undefined,
      scriptsConfig:
        initialScriptsRepository !== null
          ? getRepositoryScriptsConfig(initialScriptsRepository)
          : { enabled: [], confirm: [] },
      scriptsDirtyConfigs: new Map(),
      isLoadingGitConfig: true,
      underlineLinks: this.props.underlineLinks,
      showDiffCheckMarks: this.props.showDiffCheckMarks,
      enableGitHookEnv: getHooksEnvEnabled(),
      cacheGitHookEnv: getCacheHooksEnv(),
      selectedGitHookEnvShell: getGitHookEnvShell(),
      hooksPreferencesDirty: false,
      selectedCopilotModelsByAccount: this.props.selectedCopilotModelsByAccount,
      alwaysUseCopilotForConflictResolution:
        this.props.alwaysUseCopilotForConflictResolution,
      selectedDateFormat: getDateFormatPreference(),
      selectedTimeFormat: getTimeFormatPreference(),
      selectedNumberFormat: getNumberFormatPreference(),
      preferAbsoluteDates: getPreferAbsoluteDates(),
    }
  }

  public async componentWillMount() {
    const initialCommitterName = await getGlobalConfigValue('user.name')
    const initialCommitterEmail = await getGlobalConfigValue('user.email')
    const initialDefaultBranch = await getDefaultBranch()

    let committerName = initialCommitterName
    let committerEmail = initialCommitterEmail

    if (!committerName || !committerEmail) {
      const { accounts } = this.props
      const account = accounts.find(isDotComAccount) ?? accounts.at(0)

      if (account) {
        if (!committerName) {
          committerName = account.login
        }

        if (!committerEmail) {
          committerEmail = lookupPreferredEmail(account)
        }
      }
    }

    committerName = committerName || ''
    committerEmail = committerEmail || ''

    const [editors, shells] = await Promise.all([
      getAvailableEditors(),
      getAvailableShells(),
    ])

    // Kick off Copilot model list fetch (non-blocking)
    if (this.isCopilotSdkEnabled) {
      this.props.dispatcher.fetchCopilotModels()
      this.props.dispatcher.fetchCopilotQuotaSnapshots()
    }

    const availableEditors = editors.map(e => e.editor) ?? null
    const availableShells = shells.map(e => e.shell) ?? null

    this.setState({
      committerName,
      committerEmail,
      defaultBranch: initialDefaultBranch,
      initialCommitterName,
      initialCommitterEmail,
      initialDefaultBranch,
      useWindowsOpenSSH: this.props.useWindowsOpenSSH,
      showCommitLengthWarning: this.props.showCommitLengthWarning,
      notificationsEnabled: this.props.notificationsEnabled,
      optOutOfUsageTracking: this.props.optOutOfUsageTracking,
      useExternalCredentialHelper: this.props.useExternalCredentialHelper,
      confirmRepositoryRemoval: this.props.confirmRepositoryRemoval,
      confirmDiscardChanges: this.props.confirmDiscardChanges,
      confirmDiscardChangesPermanently:
        this.props.confirmDiscardChangesPermanently,
      confirmDiscardStash: this.props.confirmDiscardStash,
      confirmCheckoutCommit: this.props.confirmCheckoutCommit,
      confirmForcePush: this.props.confirmForcePush,
      confirmUndoCommit: this.props.confirmUndoCommit,
      askForConfirmationOnCommitFilteredChanges:
        this.props.askForConfirmationOnCommitFilteredChanges,
      confirmCommitMessageOverride: this.props.confirmCommitMessageOverride,
      confirmWorktreeRemoval: this.props.confirmWorktreeRemoval,
      uncommittedChangesStrategy: this.props.uncommittedChangesStrategy,
      availableShells,
      availableEditors,
      useCustomEditor: this.props.useCustomEditor,
      customEditor: this.props.customEditor ?? DefaultCustomIntegration,
      useCustomShell: this.props.useCustomShell,
      customShell: this.props.customShell ?? DefaultCustomIntegration,
      isLoadingGitConfig: false,
    })
  }

  public componentDidUpdate(prevProps: IPreferencesProps) {
    if (
      prevProps.selectedCopilotModelsByAccount !==
      this.props.selectedCopilotModelsByAccount
    ) {
      this.setState({
        selectedCopilotModelsByAccount:
          this.props.selectedCopilotModelsByAccount,
      })
    }

    if (
      prevProps.alwaysUseCopilotForConflictResolution !==
      this.props.alwaysUseCopilotForConflictResolution
    ) {
      this.setState({
        alwaysUseCopilotForConflictResolution:
          this.props.alwaysUseCopilotForConflictResolution,
      })
    }
  }

  private onCancel = () => {
    if (this.state.initiallySelectedTheme !== this.props.selectedTheme) {
      this.onSelectedThemeChanged(this.state.initiallySelectedTheme)
    }
    if (
      this.state.initiallySelectedAppIconId !== this.props.selectedAppIconId &&
      this.getAllAppIcons().some(
        i => i.id === this.state.initiallySelectedAppIconId
      )
    ) {
      this.onSelectedAppIconChanged(this.state.initiallySelectedAppIconId)
    }
    if (this.state.initiallySelectedTabSize !== this.props.selectedTabSize) {
      this.onSelectedTabSizeChanged(this.state.initiallySelectedTabSize)
    }
    if (this.state.initiallySelectedTextSize !== this.props.selectedTextSize) {
      this.onSelectedTextSizeChanged(this.state.initiallySelectedTextSize)
    }
    if (this.state.initiallyDiffWrapLines !== this.props.diffWrapLines) {
      this.onDiffWrapLinesChanged(this.state.initiallyDiffWrapLines)
    }

    this.props.onDismissed()
  }

  public render() {
    return (
      <Dialog
        id="preferences"
        className={
          this.state.selectedIndex === PreferencesTab.Scripts
            ? 'scripts-tab-active'
            : undefined
        }
        title={__DARWIN__ ? 'Settings' : 'Options'}
        onDismissed={this.onCancel}
        onSubmit={this.onSave}
      >
        {this.renderDisallowedCharactersError()}
        <div className="preferences-container">
          <TabBar
            onTabClicked={this.onTabClicked}
            selectedIndex={this.tabToVisualIndex(this.state.selectedIndex)}
            type={TabBarType.Vertical}
          >
            <span id={this.getTabId(PreferencesTab.Accounts)}>
              <Octicon className="icon" symbol={octicons.home} />
              Accounts
            </span>
            <span id={this.getTabId(PreferencesTab.Integrations)}>
              <Octicon className="icon" symbol={octicons.person} />
              Integrations
            </span>
            {this.isCopilotSdkEnabled && (
              <span id={this.getTabId(PreferencesTab.Copilot)}>
                <Octicon className="icon" symbol={octicons.copilot} />
                Copilot
              </span>
            )}
            <span id={this.getTabId(PreferencesTab.Git)}>
              <Octicon className="icon" symbol={octicons.gitCommit} />
              Git
            </span>
            <span id={this.getTabId(PreferencesTab.Scripts)}>
              <Octicon className="icon" symbol={octicons.play} />
              Scripts
            </span>
            <span id={this.getTabId(PreferencesTab.ClaudeCode)}>
              <Octicon className="icon" symbol={octicons.sparkle} />
              Claude Code
            </span>
            <span id={this.getTabId(PreferencesTab.Appearance)}>
              <Octicon className="icon" symbol={octicons.paintbrush} />
              Appearance
            </span>
            <span id={this.getTabId(PreferencesTab.Notifications)}>
              <Octicon className="icon" symbol={octicons.bell} />
              Notifications
            </span>
            <span id={this.getTabId(PreferencesTab.Prompts)}>
              <Octicon className="icon" symbol={octicons.question} />
              Prompts
            </span>
            <span id={this.getTabId(PreferencesTab.Advanced)}>
              <Octicon className="icon" symbol={octicons.gear} />
              Advanced
            </span>
            <span id={this.getTabId(PreferencesTab.Accessibility)}>
              <Octicon className="icon" symbol={octicons.accessibility} />
              Accessibility
            </span>
          </TabBar>

          {this.renderActiveTab()}
        </div>
        {this.renderFooter()}
      </Dialog>
    )
  }

  private getTabId = (tab: PreferencesTab) => {
    let suffix
    switch (tab) {
      case PreferencesTab.Accounts:
        suffix = 'accounts'
        break
      case PreferencesTab.Integrations:
        suffix = 'integrations'
        break
      case PreferencesTab.Copilot:
        suffix = 'copilot'
        break
      case PreferencesTab.Git:
        suffix = 'git'
        break
      case PreferencesTab.Scripts:
        suffix = 'scripts'
        break
      case PreferencesTab.ClaudeCode:
        suffix = 'claude-code'
        break
      case PreferencesTab.Appearance:
        suffix = 'appearance'
        break
      case PreferencesTab.Notifications:
        suffix = 'notifications'
        break
      case PreferencesTab.Prompts:
        suffix = 'prompts'
        break
      case PreferencesTab.Advanced:
        suffix = 'advanced'
        break
      case PreferencesTab.Accessibility:
        suffix = 'accessibility'
        break
      default:
        return assertNever(tab, `Unknown tab type: ${tab}`)
    }

    return `preferences-tab-${suffix}`
  }

  private onDotComSignIn = () => {
    this.props.onDismissed()
    this.props.dispatcher.showDotComSignInDialog()
  }

  private onEnterpriseSignIn = () => {
    this.props.onDismissed()
    this.props.dispatcher.showEnterpriseSignInDialog()
  }

  private onCopilotSignIn = () => {
    this.setState({ selectedIndex: PreferencesTab.Accounts })
  }

  private onOpenCopilotPlans = () => {
    this.props.dispatcher.openInBrowser(
      'https://github.com/features/copilot/plans'
    )
  }

  private onOpenCopilotFeatureSettings = () => {
    this.props.dispatcher.openInBrowser(
      'https://github.com/settings/copilot/features'
    )
  }

  private onLogout = (account: Account) => {
    this.props.dispatcher.removeAccount(account)
  }

  private renderDisallowedCharactersError() {
    const message = this.state.disallowedCharactersMessage
    if (message != null) {
      return <DialogError>{message}</DialogError>
    } else {
      return null
    }
  }

  private onSelectedGitTabIndexChanged = (index: number) => {
    this.setState({ selectedGitTabIndex: index })
  }

  private onEnableGitHookEnvChanged = (enableGitHookEnv: boolean) => {
    this.setState({ enableGitHookEnv, hooksPreferencesDirty: true })
  }

  private onCacheGitHookEnvChanged = (cacheGitHookEnv: boolean) => {
    this.setState({ cacheGitHookEnv, hooksPreferencesDirty: true })
  }

  private onSelectedGitHookEnvShellChanged = (selectedShell: string) => {
    this.setState({
      selectedGitHookEnvShell: selectedShell,
      hooksPreferencesDirty: true,
    })
  }

  private renderActiveTab() {
    const index = this.state.selectedIndex
    let View
    switch (index) {
      case PreferencesTab.Accounts:
        View = (
          <Accounts
            accounts={this.props.accounts}
            onDotComSignIn={this.onDotComSignIn}
            onEnterpriseSignIn={this.onEnterpriseSignIn}
            onLogout={this.onLogout}
          />
        )
        break
      case PreferencesTab.Integrations: {
        View = (
          <Integrations
            availableEditors={this.state.availableEditors}
            selectedExternalEditor={this.state.selectedExternalEditor}
            onSelectedEditorChanged={this.onSelectedEditorChanged}
            availableShells={this.state.availableShells}
            selectedShell={this.state.selectedShell}
            useCustomEditor={this.state.useCustomEditor}
            customEditor={this.state.customEditor}
            useCustomShell={this.state.useCustomShell}
            customShell={this.state.customShell}
            onSelectedShellChanged={this.onSelectedShellChanged}
            onUseCustomEditorChanged={this.onUseCustomEditorChanged}
            onCustomEditorChanged={this.onCustomEditorChanged}
            onUseCustomShellChanged={this.onUseCustomShellChanged}
            onCustomShellChanged={this.onCustomShellChanged}
          />
        )
        break
      }
      case PreferencesTab.Copilot:
        View = (
          <CopilotPreferences
            selectedCopilotModelsByAccount={
              this.state.selectedCopilotModelsByAccount
            }
            copilotModelsByAccount={this.props.copilotModelsByAccount}
            copilotQuotaSnapshotsByAccount={
              this.props.copilotQuotaSnapshotsByAccount
            }
            accounts={this.props.accounts}
            byokProviders={this.props.byokProviders}
            showBYOKSettings={this.shouldShowBYOKSettings()}
            onSignIn={this.onCopilotSignIn}
            onOpenCopilotPlans={this.onOpenCopilotPlans}
            onOpenCopilotFeatureSettings={this.onOpenCopilotFeatureSettings}
            alwaysUseCopilotForConflictResolution={
              this.state.alwaysUseCopilotForConflictResolution
            }
            onSelectedCopilotModelChanged={this.onSelectedCopilotModelChanged}
            onAlwaysUseCopilotForConflictResolutionChanged={
              this.onAlwaysUseCopilotForConflictResolutionChanged
            }
            onConfigureCustomProviders={this.onConfigureCustomProviders}
            onConfigureModels={this.onConfigureCopilotModels}
          />
        )
        break
      case PreferencesTab.Git: {
        const { existingLockFilePath } = this.state
        const error =
          existingLockFilePath !== undefined ? (
            <DialogError>
              <ConfigLockFileExists
                lockFilePath={existingLockFilePath}
                onLockFileDeleted={this.onLockFileDeleted}
                onError={this.onLockFileDeleteError}
              />
            </DialogError>
          ) : null

        View = (
          <>
            {error}
            <Git
              name={this.state.committerName}
              email={this.state.committerEmail}
              accounts={this.props.accounts}
              defaultBranch={this.state.defaultBranch}
              onNameChanged={this.onCommitterNameChanged}
              onEmailChanged={this.onCommitterEmailChanged}
              onDefaultBranchChanged={this.onDefaultBranchChanged}
              isLoadingGitConfig={this.state.isLoadingGitConfig}
              onEditGlobalGitConfig={this.props.onEditGlobalGitConfig}
              selectedTabIndex={this.state.selectedGitTabIndex}
              onSelectedTabIndexChanged={this.onSelectedGitTabIndexChanged}
              onEnableGitHookEnvChanged={this.onEnableGitHookEnvChanged}
              onCacheGitHookEnvChanged={this.onCacheGitHookEnvChanged}
              onSelectedShellChanged={this.onSelectedGitHookEnvShellChanged}
              enableGitHookEnv={
                this.state.enableGitHookEnv ?? defaultHooksEnvEnabledValue
              }
              cacheGitHookEnv={this.state.cacheGitHookEnv ?? true}
              selectedShell={
                this.state.selectedGitHookEnvShell ?? defaultGitHookEnvShell
              }
            />
          </>
        )
        break
      }
      case PreferencesTab.Appearance:
        View = (
          <Appearance
            selectedTheme={this.props.selectedTheme}
            onSelectedThemeChanged={this.onSelectedThemeChanged}
            appIcons={this.getAllAppIcons()}
            selectedAppIconId={this.props.selectedAppIconId}
            onSelectedAppIconChanged={this.onSelectedAppIconChanged}
            onInstallAppIcon={this.onInstallAppIcon}
            onRemoveAppIcon={this.onRemoveAppIcon}
            selectedTabSize={this.props.selectedTabSize}
            onSelectedTabSizeChanged={this.onSelectedTabSizeChanged}
            selectedTextSize={this.props.selectedTextSize}
            onSelectedTextSizeChanged={this.onSelectedTextSizeChanged}
            diffWrapLines={this.props.diffWrapLines}
            onDiffWrapLinesChanged={this.onDiffWrapLinesChanged}
            branchSortOrder={this.state.branchSortOrder}
            onBranchSortOrderChanged={this.onBranchSortOrderChanged}
            alwaysShowWorktreeList={this.state.alwaysShowWorktreeList}
            onAlwaysShowWorktreeListChanged={
              this.onAlwaysShowWorktreeListChanged
            }
            expandWholeFileByDefault={this.state.expandWholeFileByDefault}
            onExpandWholeFileByDefaultChanged={
              this.onExpandWholeFileByDefaultChanged
            }
            selectedDateFormat={
              this.state.selectedDateFormat ?? getDateFormatPreference()
            }
            onSelectedDateFormatChanged={this.onSelectedDateFormatChanged}
            selectedTimeFormat={
              this.state.selectedTimeFormat ?? getTimeFormatPreference()
            }
            onSelectedTimeFormatChanged={this.onSelectedTimeFormatChanged}
            selectedNumberFormat={
              this.state.selectedNumberFormat ?? getNumberFormatPreference()
            }
            onSelectedNumberFormatChanged={this.onSelectedNumberFormatChanged}
            preferAbsoluteDates={
              this.state.preferAbsoluteDates ?? getPreferAbsoluteDates()
            }
            onPreferAbsoluteDatesChanged={this.onPreferAbsoluteDatesChanged}
          />
        )
        break
      case PreferencesTab.Notifications:
        View = (
          <Notifications
            notificationsEnabled={this.state.notificationsEnabled}
            onNotificationsEnabledChanged={this.onNotificationsEnabledChanged}
          />
        )
        break
      case PreferencesTab.Prompts: {
        View = (
          <Prompts
            confirmRepositoryRemoval={this.state.confirmRepositoryRemoval}
            confirmDiscardChanges={this.state.confirmDiscardChanges}
            confirmDiscardChangesPermanently={
              this.state.confirmDiscardChangesPermanently
            }
            confirmDiscardStash={this.state.confirmDiscardStash}
            confirmCheckoutCommit={this.state.confirmCheckoutCommit}
            confirmForcePush={this.state.confirmForcePush}
            confirmUndoCommit={this.state.confirmUndoCommit}
            askForConfirmationOnCommitFilteredChanges={
              this.state.askForConfirmationOnCommitFilteredChanges
            }
            confirmCommitMessageOverride={
              this.state.confirmCommitMessageOverride
            }
            confirmWorktreeRemoval={this.state.confirmWorktreeRemoval}
            onConfirmRepositoryRemovalChanged={
              this.onConfirmRepositoryRemovalChanged
            }
            onConfirmDiscardChangesChanged={this.onConfirmDiscardChangesChanged}
            onConfirmDiscardStashChanged={this.onConfirmDiscardStashChanged}
            onConfirmCheckoutCommitChanged={this.onConfirmCheckoutCommitChanged}
            onConfirmForcePushChanged={this.onConfirmForcePushChanged}
            onConfirmDiscardChangesPermanentlyChanged={
              this.onConfirmDiscardChangesPermanentlyChanged
            }
            onConfirmUndoCommitChanged={this.onConfirmUndoCommitChanged}
            onAskForConfirmationOnCommitFilteredChanges={
              this.onAskForConfirmationOnCommitFilteredChanges
            }
            onConfirmCommitMessageOverrideChanged={
              this.onConfirmCommitMessageOverrideChanged
            }
            onConfirmWorktreeRemovalChanged={
              this.onConfirmWorktreeRemovalChanged
            }
            uncommittedChangesStrategy={this.state.uncommittedChangesStrategy}
            onUncommittedChangesStrategyChanged={
              this.onUncommittedChangesStrategyChanged
            }
            showCommitLengthWarning={this.state.showCommitLengthWarning}
            onShowCommitLengthWarningChanged={
              this.onShowCommitLengthWarningChanged
            }
          />
        )
        break
      }
      case PreferencesTab.Scripts: {
        View = (
          <Scripts
            toolbarButtonVisible={this.state.scriptsToolbarButtonVisible}
            onToolbarButtonVisibleChanged={
              this.onScriptsToolbarButtonVisibleChanged
            }
            commandButtonVisible={this.state.commandToolbarButtonVisible}
            onCommandButtonVisibleChanged={
              this.onCommandToolbarButtonVisibleChanged
            }
            alwaysConfirm={this.state.scriptsAlwaysConfirm}
            onAlwaysConfirmChanged={this.onScriptsAlwaysConfirmChanged}
            preferredPackageManager={this.state.scriptsPreferredPackageManager}
            onPreferredPackageManagerChanged={
              this.onScriptsPreferredPackageManagerChanged
            }
            repositories={this.getScriptableRepositories()}
            selectedRepository={this.state.scriptsRepository}
            onSelectedRepositoryChanged={this.onScriptsRepositoryChanged}
            scripts={this.state.scriptsForRepository}
            config={this.state.scriptsConfig}
            onConfigChanged={this.onScriptsConfigChanged}
          />
        )
        break
      }
      case PreferencesTab.ClaudeCode: {
        View = (
          <ClaudeCodePreferences
            toolbarButtonVisible={this.state.claudeCodeToolbarButtonVisible}
            onToolbarButtonVisibleChanged={
              this.onClaudeCodeToolbarButtonVisibleChanged
            }
            executable={this.state.claudeCodeExecutable}
            onExecutableChanged={this.onClaudeCodeExecutableChanged}
            configDirectory={this.state.claudeCodeConfigDirectory}
            onConfigDirectoryChanged={this.onClaudeCodeConfigDirectoryChanged}
            workingDirectory={this.state.claudeCodeWorkingDirectory}
            onWorkingDirectoryChanged={this.onClaudeCodeWorkingDirectoryChanged}
          />
        )
        break
      }
      case PreferencesTab.Advanced: {
        View = (
          <Advanced
            useWindowsOpenSSH={this.state.useWindowsOpenSSH}
            optOutOfUsageTracking={this.state.optOutOfUsageTracking}
            useExternalCredentialHelper={this.state.useExternalCredentialHelper}
            repositoryIndicatorsEnabled={this.state.repositoryIndicatorsEnabled}
            onUseWindowsOpenSSHChanged={this.onUseWindowsOpenSSHChanged}
            onOptOutofReportingChanged={this.onOptOutofReportingChanged}
            onUseExternalCredentialHelperChanged={
              this.onUseExternalCredentialHelperChanged
            }
            onRepositoryIndicatorsEnabledChanged={
              this.onRepositoryIndicatorsEnabledChanged
            }
          />
        )
        break
      }
      case PreferencesTab.Accessibility:
        View = (
          <Accessibility
            underlineLinks={this.state.underlineLinks}
            showDiffCheckMarks={this.state.showDiffCheckMarks}
            onShowDiffCheckMarksChanged={this.onShowDiffCheckMarksChanged}
            onUnderlineLinksChanged={this.onUnderlineLinksChanged}
          />
        )
        break
      default:
        return assertNever(index, `Unknown tab index: ${index}`)
    }

    return (
      <div
        className="tab-container"
        role="tabpanel"
        aria-labelledby={this.getTabId(index)}
      >
        {View}
      </div>
    )
  }

  private onRepositoryIndicatorsEnabledChanged = (
    repositoryIndicatorsEnabled: boolean
  ) => {
    this.setState({ repositoryIndicatorsEnabled })
  }

  private onLockFileDeleted = () => {
    this.setState({ existingLockFilePath: undefined })
  }

  private onLockFileDeleteError = (e: Error) => {
    this.props.dispatcher.postError(e)
  }

  private onUseWindowsOpenSSHChanged = (useWindowsOpenSSH: boolean) => {
    this.setState({ useWindowsOpenSSH })
  }

  private onShowCommitLengthWarningChanged = (
    showCommitLengthWarning: boolean
  ) => {
    this.setState({ showCommitLengthWarning })
  }

  private onNotificationsEnabledChanged = (notificationsEnabled: boolean) => {
    this.setState({ notificationsEnabled })
  }

  private onOptOutofReportingChanged = (value: boolean) => {
    this.setState({ optOutOfUsageTracking: value })
  }

  private onUseExternalCredentialHelperChanged = (value: boolean) => {
    this.setState({ useExternalCredentialHelper: value })
  }

  private onConfirmRepositoryRemovalChanged = (value: boolean) => {
    this.setState({ confirmRepositoryRemoval: value })
  }

  private onConfirmDiscardChangesChanged = (value: boolean) => {
    this.setState({ confirmDiscardChanges: value })
  }

  private onConfirmDiscardStashChanged = (value: boolean) => {
    this.setState({ confirmDiscardStash: value })
  }

  private onConfirmCheckoutCommitChanged = (value: boolean) => {
    this.setState({ confirmCheckoutCommit: value })
  }

  private onConfirmDiscardChangesPermanentlyChanged = (value: boolean) => {
    this.setState({ confirmDiscardChangesPermanently: value })
  }

  private onConfirmForcePushChanged = (value: boolean) => {
    this.setState({ confirmForcePush: value })
  }

  private onConfirmUndoCommitChanged = (value: boolean) => {
    this.setState({ confirmUndoCommit: value })
  }

  private onAskForConfirmationOnCommitFilteredChanges = (value: boolean) => {
    this.setState({ askForConfirmationOnCommitFilteredChanges: value })
  }

  private onConfirmCommitMessageOverrideChanged = (value: boolean) => {
    this.setState({ confirmCommitMessageOverride: value })
  }

  private onConfirmWorktreeRemovalChanged = (value: boolean) => {
    this.setState({ confirmWorktreeRemoval: value })
  }

  private onUncommittedChangesStrategyChanged = (
    uncommittedChangesStrategy: UncommittedChangesStrategy
  ) => {
    this.setState({ uncommittedChangesStrategy })
  }

  private onCommitterNameChanged = (committerName: string) => {
    this.setState({
      committerName,
      disallowedCharactersMessage: gitAuthorNameIsValid(committerName)
        ? null
        : InvalidGitAuthorNameMessage,
    })
  }

  private onCommitterEmailChanged = (committerEmail: string) => {
    this.setState({ committerEmail })
  }

  private onDefaultBranchChanged = (defaultBranch: string) => {
    this.setState({ defaultBranch })
  }

  private onSelectedEditorChanged = (editor: string) => {
    this.setState({ selectedExternalEditor: editor })
  }

  private onSelectedShellChanged = (shell: Shell) => {
    this.setState({ selectedShell: shell })
  }

  private onSelectedDateFormatChanged = (selectedDateFormat: DateFormat) => {
    this.setState({ selectedDateFormat })
  }

  private onSelectedTimeFormatChanged = (selectedTimeFormat: TimeFormat) => {
    this.setState({ selectedTimeFormat })
  }

  private onSelectedNumberFormatChanged = (
    selectedNumberFormat: INumberFormat
  ) => {
    this.setState({ selectedNumberFormat })
  }

  private onPreferAbsoluteDatesChanged = (preferAbsoluteDates: boolean) => {
    this.setState({ preferAbsoluteDates })
  }

  private onUseCustomEditorChanged = (useCustomEditor: boolean) => {
    this.setState({ useCustomEditor })
  }

  private onCustomEditorChanged = (customEditor: ICustomIntegration) => {
    this.setState({ customEditor })
  }

  private onUseCustomShellChanged = (useCustomShell: boolean) => {
    this.setState({ useCustomShell })
  }

  private onCustomShellChanged = (customShell: ICustomIntegration) => {
    this.setState({ customShell })
  }

  private getAllAppIcons(): ReadonlyArray<IAppIcon> {
    return [...getBuiltInAppIcons(__dirname), ...this.props.installedAppIcons]
  }

  private onSelectedAppIconChanged = (id: string) => {
    this.props.dispatcher.setSelectedAppIcon(id)
  }

  private onInstallAppIcon = async () => {
    const path = await showOpenDialog({
      title: __DARWIN__ ? 'Choose an Icon' : 'Choose an icon',
      properties: ['openFile'],
      filters: [{ name: 'Icons', extensions: [...appIconFileExtensions] }],
    })
    if (path !== null) {
      await this.props.dispatcher.installAppIcon(path)
    }
  }

  private onRemoveAppIcon = (id: string) => {
    this.props.dispatcher.removeAppIcon(id)
  }

  private onSelectedThemeChanged = (theme: ApplicationTheme) => {
    this.props.dispatcher.setSelectedTheme(theme)
  }

  private onUnderlineLinksChanged = (underlineLinks: boolean) => {
    this.setState({ underlineLinks })
  }

  private onShowDiffCheckMarksChanged = (showDiffCheckMarks: boolean) => {
    this.setState({ showDiffCheckMarks })
  }

  private onSelectedCopilotModelChanged = (
    account: Account,
    feature: CopilotFeature,
    model: string | null
  ) => {
    this.setState(state => {
      const accountKey = getCopilotAccountCacheKey(account)
      const selections = {
        ...state.selectedCopilotModelsByAccount.get(accountKey),
      }
      if (model === null) {
        delete selections[feature]
      } else {
        selections[feature] = model
      }

      const selectedCopilotModelsByAccount = new Map(
        state.selectedCopilotModelsByAccount
      )
      if (Object.keys(selections).length === 0) {
        selectedCopilotModelsByAccount.delete(accountKey)
      } else {
        selectedCopilotModelsByAccount.set(accountKey, selections)
      }

      return { selectedCopilotModelsByAccount }
    })
  }

  private onAlwaysUseCopilotForConflictResolutionChanged = (
    checked: boolean
  ) => {
    this.setState({ alwaysUseCopilotForConflictResolution: checked })
  }

  private shouldShowBYOKSettings(): boolean {
    return this.props.accounts.some(enableCopilotSdkCommitMessageGeneration)
  }

  private onConfigureCustomProviders = () => {
    this.props.dispatcher.showPopup({
      type: PopupType.CopilotCustomProviders,
    })
  }

  private onConfigureCopilotModels = (account: Account) => {
    this.props.dispatcher.showPopup({
      type: PopupType.CopilotUserSettings,
      account,
    })
  }

  private onSelectedTabSizeChanged = (tabSize: number) => {
    this.props.dispatcher.setSelectedTabSize(tabSize)
  }

  private onSelectedTextSizeChanged = (textSize: number) => {
    this.props.dispatcher.setSelectedTextSize(textSize)
  }

  private onDiffWrapLinesChanged = (wrap: boolean) => {
    this.props.dispatcher.setDiffWrapLines(wrap)
  }

  private onBranchSortOrderChanged = (branchSortOrder: BranchSortOrder) => {
    this.setState({ branchSortOrder })
  }

  private onAlwaysShowWorktreeListChanged = (
    alwaysShowWorktreeList: boolean
  ) => {
    this.setState({ alwaysShowWorktreeList })
  }

  private onExpandWholeFileByDefaultChanged = (
    expandWholeFileByDefault: boolean
  ) => {
    this.setState({ expandWholeFileByDefault })
  }

  public componentDidMount() {
    if (this.state.scriptsRepository !== null) {
      this.loadScriptsForRepository(this.state.scriptsRepository)
    }
  }

  private getScriptableRepositories(): ReadonlyArray<Repository> {
    return this.props.repositories
      .filter((r): r is Repository => r instanceof Repository)
      .sort((a, b) => a.name.localeCompare(b.name))
  }

  private onClaudeCodeToolbarButtonVisibleChanged = (visible: boolean) => {
    this.setState({ claudeCodeToolbarButtonVisible: visible })
  }

  private onClaudeCodeExecutableChanged = (executable: string | null) => {
    this.setState({ claudeCodeExecutable: executable })
  }

  private onClaudeCodeConfigDirectoryChanged = (directory: string | null) => {
    this.setState({ claudeCodeConfigDirectory: directory })
  }

  private onClaudeCodeWorkingDirectoryChanged = (directory: string | null) => {
    this.setState({ claudeCodeWorkingDirectory: directory })
  }

  private onScriptsToolbarButtonVisibleChanged = (visible: boolean) => {
    this.setState({ scriptsToolbarButtonVisible: visible })
  }

  private onCommandToolbarButtonVisibleChanged = (visible: boolean) => {
    this.setState({ commandToolbarButtonVisible: visible })
  }

  private onScriptsAlwaysConfirmChanged = (confirm: boolean) => {
    this.setState({ scriptsAlwaysConfirm: confirm })
  }

  private onScriptsPreferredPackageManagerChanged = (
    pm: PackageManager | undefined
  ) => {
    this.setState({ scriptsPreferredPackageManager: pm })
  }

  private onScriptsRepositoryChanged = (repository: Repository) => {
    const dirty = this.state.scriptsDirtyConfigs.get(repository.id)
    this.setState({
      scriptsRepository: repository,
      scriptsForRepository: undefined,
      scriptsConfig: dirty ?? getRepositoryScriptsConfig(repository),
    })
    this.loadScriptsForRepository(repository)
  }

  private async loadScriptsForRepository(repository: Repository) {
    const scripts = await discoverRepositoryScripts(repository.path)
    if (this.state.scriptsRepository?.id === repository.id) {
      this.setState({ scriptsForRepository: scripts })
    }
  }

  private onScriptsConfigChanged = (config: IRepositoryScriptsConfig) => {
    const repository = this.state.scriptsRepository
    if (repository === null) {
      return
    }
    const scriptsDirtyConfigs = new Map(this.state.scriptsDirtyConfigs)
    scriptsDirtyConfigs.set(repository.id, config)
    this.setState({ scriptsConfig: config, scriptsDirtyConfigs })
  }

  private renderFooter() {
    const hasDisabledError = this.state.disallowedCharactersMessage != null

    return (
      <DialogFooter>
        <OkCancelButtonGroup
          okButtonText="Save"
          okButtonDisabled={hasDisabledError}
        />
      </DialogFooter>
    )
  }

  private onSave = async () => {
    const { dispatcher } = this.props

    try {
      let shouldRefreshAuthor = false

      if (this.state.committerName !== this.state.initialCommitterName) {
        await setGlobalConfigValue('user.name', this.state.committerName)
        shouldRefreshAuthor = true
      }

      if (this.state.committerEmail !== this.state.initialCommitterEmail) {
        await setGlobalConfigValue('user.email', this.state.committerEmail)
        shouldRefreshAuthor = true
      }

      if (this.props.repository !== null && shouldRefreshAuthor) {
        dispatcher.refreshAuthor(this.props.repository)
      }

      // If the entered default branch is empty, we don't store it and keep
      // the previous value.
      // We do this because the preferences dialog doesn't have error states,
      // and since the preferences dialog have a global "Save" button (that will
      // save all the changes performed in every single tab), we cannot
      // block the user from clicking "Save" because the entered branch is not valid
      // (they will not be able to know the issue if they are in a different tab).
      if (
        this.state.defaultBranch.length > 0 &&
        this.state.defaultBranch !== this.state.initialDefaultBranch
      ) {
        await setDefaultBranch(this.state.defaultBranch)
      }

      if (
        this.props.repositoryIndicatorsEnabled !==
        this.state.repositoryIndicatorsEnabled
      ) {
        dispatcher.setRepositoryIndicatorsEnabled(
          this.state.repositoryIndicatorsEnabled
        )
      }

      if (this.state.hooksPreferencesDirty) {
        if (this.state.enableGitHookEnv !== undefined) {
          setHooksEnvEnabled(this.state.enableGitHookEnv)
        }

        if (this.state.cacheGitHookEnv !== undefined) {
          setCacheHooksEnv(this.state.cacheGitHookEnv)
        }

        if (this.state.selectedGitHookEnvShell !== undefined) {
          setGitHookEnvShell(this.state.selectedGitHookEnvShell)
        }
      }
    } catch (e) {
      if (isConfigFileLockError(e)) {
        const lockFilePath = parseConfigLockFilePathFromError(e.result)

        if (lockFilePath !== null) {
          this.setState({
            existingLockFilePath: lockFilePath,
            selectedIndex: PreferencesTab.Git,
          })
          return
        }
      }

      this.props.onDismissed()
      dispatcher.postError(e)
      return
    }

    dispatcher.setUseWindowsOpenSSH(this.state.useWindowsOpenSSH)
    dispatcher.setShowCommitLengthWarning(this.state.showCommitLengthWarning)
    dispatcher.setNotificationsEnabled(this.state.notificationsEnabled)

    await dispatcher.setStatsOptOut(this.state.optOutOfUsageTracking, false)

    const { useCustomEditor, customEditor, useCustomShell, customShell } =
      this.state

    const isValidCustomEditor =
      customEditor && (await isValidCustomIntegration(customEditor))
    dispatcher.setUseCustomEditor(useCustomEditor && isValidCustomEditor)
    if (isValidCustomEditor) {
      dispatcher.setCustomEditor(customEditor)
    }

    const isValidCustomShell =
      customShell && (await isValidCustomIntegration(customShell))
    dispatcher.setUseCustomShell(useCustomShell && isValidCustomShell)
    if (isValidCustomShell) {
      dispatcher.setCustomShell(customShell)
    }

    if (
      this.props.useExternalCredentialHelper !==
      this.state.useExternalCredentialHelper
    ) {
      dispatcher.setUseExternalCredentialHelper(
        this.state.useExternalCredentialHelper
      )
    }

    await dispatcher.setConfirmRepoRemovalSetting(
      this.state.confirmRepositoryRemoval
    )

    await dispatcher.setConfirmForcePushSetting(this.state.confirmForcePush)

    await dispatcher.setConfirmDiscardStashSetting(
      this.state.confirmDiscardStash
    )

    await dispatcher.setConfirmCheckoutCommitSetting(
      this.state.confirmCheckoutCommit
    )

    await dispatcher.setConfirmUndoCommitSetting(this.state.confirmUndoCommit)
    await dispatcher.setConfirmCommitFilteredChanges(
      this.state.askForConfirmationOnCommitFilteredChanges
    )
    await dispatcher.setConfirmCommitMessageOverrideSetting(
      this.state.confirmCommitMessageOverride
    )
    await dispatcher.setConfirmWorktreeRemovalSetting(
      this.state.confirmWorktreeRemoval
    )

    if (this.state.selectedExternalEditor) {
      await dispatcher.setExternalEditor(this.state.selectedExternalEditor)
    }
    await dispatcher.setShell(this.state.selectedShell)
    await dispatcher.setConfirmDiscardChangesSetting(
      this.state.confirmDiscardChanges
    )
    await dispatcher.setConfirmDiscardChangesPermanentlySetting(
      this.state.confirmDiscardChangesPermanently
    )

    await dispatcher.setUncommittedChangesStrategySetting(
      this.state.uncommittedChangesStrategy
    )

    dispatcher.setUnderlineLinksSetting(this.state.underlineLinks)

    dispatcher.setDiffCheckMarksSetting(this.state.showDiffCheckMarks)
    dispatcher.setAlwaysShowWorktreeList(this.state.alwaysShowWorktreeList)
    dispatcher.setExpandWholeFileByDefault(this.state.expandWholeFileByDefault)

    setBranchSortOrder(this.state.branchSortOrder)

    setScriptsToolbarButtonVisible(this.state.scriptsToolbarButtonVisible)
    setCommandToolbarButtonVisible(this.state.commandToolbarButtonVisible)
    setClaudeCodeToolbarButtonVisible(this.state.claudeCodeToolbarButtonVisible)
    setClaudeCodeExecutable(this.state.claudeCodeExecutable)
    setClaudeCodeConfigDirectory(this.state.claudeCodeConfigDirectory)
    setClaudeCodeWorkingDirectory(this.state.claudeCodeWorkingDirectory)
    setAlwaysConfirmScripts(this.state.scriptsAlwaysConfirm)
    setPreferredPackageManager(this.state.scriptsPreferredPackageManager)
    for (const [id, config] of this.state.scriptsDirtyConfigs) {
      const repository = this.getScriptableRepositories().find(r => r.id === id)
      if (repository !== undefined) {
        setRepositoryScriptsConfig(repository, config)
      }
    }

    dispatcher.setSelectedCopilotModelsByAccount(
      this.state.selectedCopilotModelsByAccount
    )

    dispatcher.setAlwaysUseCopilotForConflictResolution(
      this.state.alwaysUseCopilotForConflictResolution
    )

    if (enableFormattingPreferences()) {
      if (this.state.selectedDateFormat !== undefined) {
        setDateFormatPreference(this.state.selectedDateFormat)
      }

      if (this.state.selectedTimeFormat !== undefined) {
        setTimeFormatPreference(this.state.selectedTimeFormat)
      }

      if (this.state.selectedNumberFormat !== undefined) {
        setNumberFormatPreference(this.state.selectedNumberFormat)
      }

      if (this.state.preferAbsoluteDates !== undefined) {
        dispatcher.setPreferAbsoluteDates(this.state.preferAbsoluteDates)
      }
    }

    this.props.onDismissed()
  }

  private onTabClicked = (visualIndex: number) => {
    this.setState({ selectedIndex: this.visualIndexToTab(visualIndex) })
  }

  private get isCopilotSdkEnabled(): boolean {
    return this.props.accounts.some(enableCopilotSdkCommitMessageGeneration)
  }

  private tabToVisualIndex(tab: PreferencesTab): number {
    if (!this.isCopilotSdkEnabled && tab > PreferencesTab.Copilot) {
      return tab - 1
    }
    return tab
  }

  private visualIndexToTab(index: number): PreferencesTab {
    if (!this.isCopilotSdkEnabled && index >= PreferencesTab.Copilot) {
      return index + 1
    }
    return index
  }
}
