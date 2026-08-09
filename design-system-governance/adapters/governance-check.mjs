import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { formatContentReport, getContentExitCode, runContentCheck } from './content-check.mjs';
import { formatHumanReport, getExitCode, runDesignSystemCheck } from './patternfly-check.mjs';

function getOverall(designResult, contentResult) {
  if (designResult.overall === 'FAIL_EXCEPTION_REQUIRED') {
    return 'FAIL_EXCEPTION_REQUIRED';
  }
  if (designResult.overall === 'FAIL_FIXABLE' || contentResult.overall === 'FAIL_FIXABLE') {
    return 'FAIL_FIXABLE';
  }
  if (designResult.overall === 'UNKNOWN' || contentResult.overall === 'UNKNOWN') {
    return 'UNKNOWN';
  }
  if (designResult.overall === 'PASS_WITH_APPROVED_EXCEPTIONS') {
    return 'PASS_WITH_APPROVED_EXCEPTIONS';
  }
  return 'PASS';
}

function getAggregateExitCode(result) {
  if (result.overall === 'PASS' || result.overall === 'PASS_WITH_APPROVED_EXCEPTIONS') {
    return 0;
  }
  if (result.overall === 'FAIL_EXCEPTION_REQUIRED') {
    return 2;
  }
  return 1;
}

export function runGovernanceCheck(options = {}) {
  const design = runDesignSystemCheck(options);
  design.exitCode = getExitCode(design);
  const content = runContentCheck(options);
  content.exitCode = getContentExitCode(content);
  const overall = getOverall(design, content);

  return {
    timestamp: (options.now ?? new Date()).toISOString(),
    overall,
    design,
    content,
    exitCode: getAggregateExitCode({ overall })
  };
}

export function formatGovernanceReport(result) {
  return [
    'GOVERNANCE REVIEW',
    '',
    `Visual/components ........ ${result.design.overall}`,
    `Content .................. ${result.content.overall}`,
    '',
    `Design violations: ${result.design.violations.length}`,
    `Content violations: ${result.content.violations.length}`,
    `Unknown: ${result.design.unknowns.length + result.content.unknowns.length}`,
    `Approved exceptions: ${result.design.approvedExceptions.length}`,
    '',
    formatHumanReport(result.design),
    '',
    formatContentReport(result.content),
    '',
    `Overall: ${result.overall}`
  ].join('\n');
}

function main() {
  const jsonMode = process.argv.includes('--json');
  const result = runGovernanceCheck();
  console.log(jsonMode ? JSON.stringify(result, null, 2) : formatGovernanceReport(result));
  process.exitCode = result.exitCode;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main();
}
