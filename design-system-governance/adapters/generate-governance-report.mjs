import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runGovernanceCheck } from './governance-check.mjs';

const root = process.cwd();
const reportPath = path.join(root, 'public', 'governance-report.json');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function runCommand(label, args) {
  const startedAt = new Date();
  const result = spawnSync(npmCommand, args, {
    cwd: root,
    encoding: 'utf8',
    shell: true
  });
  const completedAt = new Date();
  const commandResult = {
    label,
    command: `${npmCommand} ${args.join(' ')}`,
    status: result.status === 0 ? 'PASS' : 'FAIL',
    exitCode: result.status ?? 1,
    startedAt: startedAt.toISOString(),
    completedAt: completedAt.toISOString(),
    durationMs: completedAt.getTime() - startedAt.getTime()
  };
  if (result.error) {
    commandResult.error = result.error.message;
  }
  if (result.stderr?.trim()) {
    commandResult.stderr = result.stderr.trim().slice(0, 1000);
  }
  return commandResult;
}

function readPreviousHistory() {
  if (!fs.existsSync(reportPath)) {
    return [];
  }

  try {
    const previous = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    return Array.isArray(previous.testHistory) ? previous.testHistory : [];
  } catch {
    return [];
  }
}

const generatedAt = new Date();
const governance = runGovernanceCheck({ now: generatedAt });
const verificationRun = {
  id: generatedAt.toISOString(),
  commands: [
    {
      label: 'Design-system governance',
      command: 'internal runGovernanceCheck()',
      status:
        governance.overall === 'PASS' || governance.overall === 'PASS_WITH_APPROVED_EXCEPTIONS' ? 'PASS' : 'FAIL',
      exitCode: governance.exitCode,
      startedAt: generatedAt.toISOString(),
      completedAt: new Date().toISOString(),
      durationMs: 0
    },
    runCommand('Lint', ['run', 'lint']),
    runCommand('Tests', ['test'])
  ]
};

const testHistory = [verificationRun, ...readPreviousHistory()].slice(0, 8);
const report = {
  generatedAt: generatedAt.toISOString(),
  governance,
  testHistory
};

fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

console.log(`Wrote ${path.relative(root, reportPath).replaceAll(path.sep, '/')}`);
console.log(`Overall: ${governance.overall}`);
for (const command of verificationRun.commands) {
  console.log(`${command.label}: ${command.status} (${command.command})`);
}
