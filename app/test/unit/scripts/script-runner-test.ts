import assert from 'node:assert'
import { describe, it, mock, type TestContext } from 'node:test'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { Repository } from '../../../src/models/repository'
import type {
  IScriptRun,
  ScriptRunner as ScriptRunnerType,
} from '../../../src/lib/scripts/script-runner'

// Use this process's environment rather than starting a login shell
mock.module('../../../src/lib/hooks/get-shell-env', {
  namedExports: {
    getShellEnv: async () => ({ kind: 'failure' }),
  },
})

async function setup(t: TestContext) {
  const { ScriptRunner } = await import(
    '../../../src/lib/scripts/script-runner'
  )
  const path = await mkdtemp(join(tmpdir(), 'stickshift-runner-'))
  const repository = new Repository(path, 3, null, false)
  const runner: ScriptRunnerType = new ScriptRunner(() => {})

  t.after(async () => {
    for (const run of runner.getRuns(repository)) {
      runner.stop(repository, run.id)
    }
    await rm(path, { recursive: true, force: true })
  })

  return { runner, repository }
}

async function waitForFinish(
  runner: ScriptRunnerType,
  repository: Repository,
  id: number
): Promise<IScriptRun> {
  for (let i = 0; i < 200; i++) {
    const run = runner.getRun(repository, id)
    if (run !== undefined && run.finishedAt !== null) {
      return run
    }
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  throw new Error(`Run ${id} didn't finish`)
}

describe('ScriptRunner', () => {
  it('runs a command while a script keeps running', async t => {
    const { runner, repository } = await setup(t)

    const script = await runner.start(repository, 'dev', 'sleep 30', 'script')
    const command = await runner.start(
      repository,
      'echo bumped',
      'echo bumped',
      'command'
    )

    const finished = await waitForFinish(runner, repository, command)
    assert.strictEqual(finished.status, 'succeeded')
    assert.match(finished.output.join(''), /bumped/)
    assert.strictEqual(runner.getRun(repository, script)?.status, 'running')
  })

  it('refuses a second command while one is running', async t => {
    const { runner, repository } = await setup(t)

    const first = runner.start(repository, 'sleep', 'sleep 30', 'command')
    await assert.rejects(
      runner.start(repository, 'echo', 'echo again', 'command'),
      /already running/
    )
    await first
  })

  it('stops the run it is given and leaves the other one running', async t => {
    const { runner, repository } = await setup(t)

    const script = await runner.start(repository, 'dev', 'sleep 30', 'script')
    const command = await runner.start(
      repository,
      'sleep 30',
      'sleep 30',
      'command'
    )

    runner.stop(repository, command)

    assert.strictEqual(runner.getRun(repository, command)?.status, 'stopped')
    assert.strictEqual(runner.isRunning(repository, 'command'), false)
    assert.strictEqual(runner.getRun(repository, script)?.status, 'running')
  })

  it('keeps a running script in the history while many commands run', async t => {
    const { runner, repository } = await setup(t)

    const script = await runner.start(repository, 'dev', 'sleep 30', 'script')
    for (let i = 0; i < 25; i++) {
      const id = await runner.start(repository, 'true', 'true', 'command')
      await waitForFinish(runner, repository, id)
    }

    assert.strictEqual(runner.getRun(repository, script)?.status, 'running')
    assert.strictEqual(runner.isRunning(repository, 'script'), true)
  })
})
