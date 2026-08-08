import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RESULT = {
  PASS: 'PASS',
  FIXABLE: 'FIXABLE',
  EXCEPTION_REQUIRED: 'EXCEPTION_REQUIRED',
  UNKNOWN: 'UNKNOWN'
};

const RULES = [
  'DS001',
  'DS002',
  'DS003',
  'DS004',
  'DS005',
  'DS006',
  'DS007'
];

const RULE_LABELS = {
  DS001: 'Components',
  DS002: 'Colors',
  DS003: 'Spacing',
  DS004: 'Component APIs',
  DS005: 'Overrides',
  DS006: 'Source integrity',
  DS007: 'Exceptions'
};

const VISUAL_PROPS = [
  'background',
  'backgroundColor',
  'border',
  'borderColor',
  'boxShadow',
  'color',
  'fontFamily',
  'fontSize',
  'fontWeight'
];

const VISUAL_CSS_PROPS = [
  'background',
  'background-color',
  'border-color',
  'box-shadow',
  'color',
  'font-family',
  'font-size',
  'font-weight'
];

const SPACING_CSS_PROPS = [
  'gap',
  'margin',
  'margin-block',
  'margin-block-end',
  'margin-block-start',
  'margin-bottom',
  'margin-inline',
  'margin-inline-end',
  'margin-inline-start',
  'margin-left',
  'margin-right',
  'margin-top',
  'padding',
  'padding-block',
  'padding-block-end',
  'padding-block-start',
  'padding-bottom',
  'padding-inline',
  'padding-inline-end',
  'padding-inline-start',
  'padding-left',
  'padding-right',
  'padding-top'
];

const RAW_COLOR_PATTERN = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]+\)|hsla?\([^)]+\)/;
const NAMED_OVERRIDE_COLORS = /\b(hotpink|magenta|fuchsia|pink)\b/i;
const PF_CLASS_PATTERN = /\.pf-v\d+-[A-Za-z0-9_-]+/;
const TOKEN_PATTERN = /var\(--pf-/;
const TSX_EXTENSIONS = new Set(['.ts', '.tsx']);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function walkFiles(dir, predicate = () => true) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', '.git'].includes(entry.name)) {
        files.push(...walkFiles(fullPath, predicate));
      }
    } else if (predicate(fullPath)) {
      files.push(fullPath);
    }
  }
  return files;
}

function toRelative(root, filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, '/');
}

function getLineNumber(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function normalizeSource(source) {
  return source.replaceAll('\\', '/');
}

function getAppFiles(root, scanPaths = ['src']) {
  return scanPaths.flatMap((scanPath) => {
    const absolute = path.isAbsolute(scanPath) ? scanPath : path.join(root, scanPath);
    if (!fs.existsSync(absolute)) {
      return [];
    }
    const stat = fs.statSync(absolute);
    if (stat.isFile()) {
      return [absolute];
    }
    return walkFiles(absolute, (filePath) => /\.(css|ts|tsx)$/.test(filePath));
  });
}

function getContract(root) {
  const contractPath = path.join(root, 'design-system-governance', 'contract.json');
  return fs.existsSync(contractPath) ? readJson(contractPath) : null;
}

function getDesignSystem(root) {
  const contract = getContract(root);
  if (contract?.designSystem) {
    return contract.designSystem;
  }

  const packagePath = path.join(root, 'node_modules', '@patternfly', 'react-core', 'package.json');
  return {
    name: 'PatternFly',
    version: fs.existsSync(packagePath) ? readJson(packagePath).version : 'UNKNOWN'
  };
}

function getAvailableComponents(root) {
  const contract = getContract(root);
  const fromContract = contract?.components?.available;
  if (fromContract) {
    return new Set(Object.values(fromContract).flatMap((entry) => entry.components ?? []));
  }
  return new Set();
}

function getButtonVariants(root) {
  const buttonDts = path.join(
    root,
    'node_modules',
    '@patternfly',
    'react-core',
    'dist',
    'esm',
    'components',
    'Button',
    'Button.d.ts'
  );
  if (!fs.existsSync(buttonDts)) {
    return [];
  }
  const text = readText(buttonDts);
  const variantMatch = text.match(/variant\??:\s*([^;\n]+)/);
  if (!variantMatch) {
    return [];
  }
  return [...variantMatch[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

function getPatternflyImports(text) {
  const imports = new Map();
  const importRegex = /import\s+\{([\s\S]*?)\}\s+from\s+['"](@patternfly\/[^'"]+)['"]/g;
  let match;
  while ((match = importRegex.exec(text))) {
    const source = match[2];
    for (const imported of match[1].split(',').map((item) => item.trim()).filter(Boolean)) {
      const [original, alias] = imported.split(/\s+as\s+/).map((item) => item.trim());
      imports.set(alias ?? original, { original, source });
    }
  }
  return imports;
}

function findDs001(root, files, availableComponents) {
  const findings = [];
  for (const filePath of files.filter((file) => TSX_EXTENSIONS.has(path.extname(file)))) {
    const relative = toRelative(root, filePath);
    const baseName = path.basename(filePath, path.extname(filePath));
    const text = readText(filePath);
    const declared = [
      ...text.matchAll(/(?:export\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\(/g),
      ...text.matchAll(/(?:export\s+)?const\s+([A-Z][A-Za-z0-9_]*)\s*=/g)
    ].map((match) => ({ name: match[1], index: match.index ?? 0 }));

    for (const component of declared) {
      const highConfidence = availableComponents.has(component.name) && baseName === component.name;
      if (!highConfidence) {
        continue;
      }
      findings.push({
        rule: 'DS001',
        result: RESULT.FIXABLE,
        file: relative,
        line: getLineNumber(text, component.index),
        found: `Local component ${component.name}`,
        reason: `Local component shadows exported PatternFly component ${component.name}.`,
        suggestedCorrection: `Import and use ${component.name} from PatternFly instead of defining a local replacement.`
      });
    }
  }
  return findings;
}

function findDs002(root, files) {
  const findings = [];
  for (const filePath of files) {
    const relative = toRelative(root, filePath);
    if (/\b(data|test|fixture|fixtures)\b/i.test(relative)) {
      continue;
    }
    const text = readText(filePath);
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      const colorMatch = line.match(RAW_COLOR_PATTERN);
      if (!colorMatch) {
        return;
      }
      if (/chart|data:/i.test(line)) {
        return;
      }
      findings.push({
        rule: 'DS002',
        result: RESULT.UNKNOWN,
        file: relative,
        line: index + 1,
        found: line.trim(),
        reason: 'Raw visual color bypasses the PatternFly token system, but the intended semantic token cannot be determined mechanically.'
      });
    });
  }
  return findings;
}

function findDs003(root, files) {
  const findings = [];
  for (const filePath of files.filter((file) => file.endsWith('.css'))) {
    const text = readText(filePath);
    const relative = toRelative(root, filePath);
    const lines = text.split(/\r?\n/);
    lines.forEach((line, index) => {
      const declaration = line.match(/^\s*([a-z-]+)\s*:\s*([^;]+);/i);
      if (!declaration) {
        return;
      }
      const [, property, value] = declaration;
      if (!SPACING_CSS_PROPS.includes(property)) {
        return;
      }
      const pxMatch = value.match(/\b([1-9]\d*)px\b/);
      if (!pxMatch) {
        return;
      }
      const px = Number(pxMatch[1]);
      if ([4, 8, 16, 24, 32, 48, 64].includes(px)) {
        findings.push({
          rule: 'DS003',
          result: RESULT.FIXABLE,
          file: relative,
          line: index + 1,
          found: line.trim(),
          reason: 'Spacing bypasses the PatternFly spacing token system.',
          suggestedCorrection: 'Use the corresponding PatternFly spacing token for this standard spacing value.'
        });
      } else {
        findings.push({
          rule: 'DS003',
          result: RESULT.UNKNOWN,
          file: relative,
          line: index + 1,
          found: line.trim(),
          reason: 'Arbitrary spacing value bypasses PatternFly tokens, but the intended nearest token is not mechanically obvious.'
        });
      }
    });
  }
  return findings;
}

function findDs004(root, files) {
  const findings = [];
  const buttonVariants = getButtonVariants(root);
  if (buttonVariants.length === 0) {
    findings.push({
      rule: 'DS004',
      result: RESULT.UNKNOWN,
      file: 'node_modules/@patternfly/react-core/dist/esm/components/Button/Button.d.ts',
      line: 1,
      found: 'Button variant metadata unavailable',
      reason: 'Installed TypeScript definitions could not be parsed for supported Button variants.'
    });
    return findings;
  }

  for (const filePath of files.filter((file) => TSX_EXTENSIONS.has(path.extname(file)))) {
    const text = readText(filePath);
    const relative = toRelative(root, filePath);
    const imports = getPatternflyImports(text);
    for (const [localName, imported] of imports.entries()) {
      if (imported.original !== 'Button' || imported.source !== '@patternfly/react-core') {
        continue;
      }
      const buttonTagRegex = new RegExp(`<${localName}\\b([^>]*)>`, 'g');
      let tagMatch;
      while ((tagMatch = buttonTagRegex.exec(text))) {
        const attrs = tagMatch[1];
        const variantMatch = attrs.match(/\bvariant\s*=\s*["']([^"']+)["']/);
        if (variantMatch && !buttonVariants.includes(variantMatch[1])) {
          findings.push({
            rule: 'DS004',
            result: RESULT.FIXABLE,
            file: relative,
            line: getLineNumber(text, tagMatch.index),
            found: `<${localName} variant="${variantMatch[1]}">`,
            reason: `Button variant "${variantMatch[1]}" is not exported by the installed PatternFly TypeScript definition.`,
            suggestedCorrection: `Use one of: ${buttonVariants.join(', ')}.`
          });
        }
      }
    }
  }
  return findings;
}

function findDs005(root, files) {
  const findings = [];
  for (const filePath of files) {
    const text = readText(filePath);
    const relative = toRelative(root, filePath);
    const lines = text.split(/\r?\n/);

    if (filePath.endsWith('.css')) {
      let selector = '';
      lines.forEach((line, index) => {
        const selectorMatch = /^([^{}]+)\{\s*$/.exec(line.trim());
        if (selectorMatch) {
          selector = selectorMatch[1].trim();
        }
        if (PF_CLASS_PATTERN.test(selector)) {
          findings.push({
            rule: 'DS005',
            result: RESULT.EXCEPTION_REQUIRED,
            file: relative,
            line: index + 1,
            found: selector,
            reason: 'Application CSS targets a PatternFly implementation class directly.'
          });
        }
        if (/^\s*}/.test(line)) {
          selector = '';
        }
      });
      continue;
    }

    if (!TSX_EXTENSIONS.has(path.extname(filePath))) {
      continue;
    }
    const imports = getPatternflyImports(text);
    for (const [localName, imported] of imports.entries()) {
      if (!imported.source.startsWith('@patternfly/')) {
        continue;
      }
      const tagRegex = new RegExp(`<${localName}\\b([^>]*)>`, 'g');
      let tagMatch;
      while ((tagMatch = tagRegex.exec(text))) {
        const attrs = tagMatch[1];
        const styleMatch = attrs.match(/\bstyle\s*=\s*\{\{([\s\S]*?)\}\}/);
        if (!styleMatch) {
          continue;
        }
        const styleText = styleMatch[1];
        const hasVisualProp = VISUAL_PROPS.some((prop) => new RegExp(`\\b${prop}\\s*:`).test(styleText));
        const hasRawColor = RAW_COLOR_PATTERN.test(styleText) || NAMED_OVERRIDE_COLORS.test(styleText);
        if (hasVisualProp && hasRawColor && !TOKEN_PATTERN.test(styleText)) {
          findings.push({
            rule: 'DS005',
            result: RESULT.EXCEPTION_REQUIRED,
            file: relative,
            line: getLineNumber(text, tagMatch.index),
            found: `<${localName} style={{ ${styleText.trim()} }}>`,
            reason: `${imported.original} appearance is being overridden outside the supported PatternFly API.`
          });
        }
      }
    }

    lines.forEach((line, index) => {
      const styleVisual = VISUAL_CSS_PROPS.some((prop) => new RegExp(`\\b${prop}\\s*:`).test(line));
      if (styleVisual && NAMED_OVERRIDE_COLORS.test(line) && !TOKEN_PATTERN.test(line)) {
        findings.push({
          rule: 'DS005',
          result: RESULT.EXCEPTION_REQUIRED,
          file: relative,
          line: index + 1,
          found: line.trim(),
          reason: 'Inline visual styling uses a named arbitrary color outside PatternFly token APIs.'
        });
      }
    });
  }
  return findings;
}

function findDs006(root, files) {
  const findings = [];
  for (const filePath of files) {
    const relative = normalizeSource(toRelative(root, filePath));
    if (
      relative.startsWith('node_modules/@patternfly/') ||
      relative.startsWith('vendor/patternfly/') ||
      relative.startsWith('vendored/patternfly/')
    ) {
      findings.push({
        rule: 'DS006',
        result: RESULT.EXCEPTION_REQUIRED,
        file: relative,
        line: 1,
        found: relative,
        reason: 'Application changes must consume PatternFly, not mutate PatternFly source or generated token files.'
      });
    }
  }
  return findings;
}

function readExceptions(root, exceptionsDir = path.join(root, 'design-system-governance', 'exceptions')) {
  const records = [];
  const malformed = [];
  const files = walkFiles(exceptionsDir, (filePath) => filePath.endsWith('.json'));
  const required = [
    'id',
    'rule',
    'status',
    'project',
    'files',
    'reason',
    'requestedBy',
    'requestedAt',
    'approvedBy',
    'approvedAt',
    'expiresAt'
  ];
  const allowedStatuses = new Set(['REQUESTED', 'APPROVED', 'REJECTED', 'EXPIRED']);

  for (const filePath of files) {
    const relative = toRelative(root, filePath);
    try {
      const record = readJson(filePath);
      const missing = required.filter((key) => record[key] === undefined || record[key] === '');
      if (!record.component && !record.affectedArea) {
        missing.push('component or affectedArea');
      }
      if (!Array.isArray(record.files)) {
        missing.push('files[]');
      }
      if (!allowedStatuses.has(record.status)) {
        missing.push('valid status');
      }
      if (missing.length > 0) {
        malformed.push({
          rule: 'DS007',
          result: RESULT.FIXABLE,
          file: relative,
          line: 1,
          found: record.id ?? relative,
          reason: `Malformed exception record: missing or invalid ${missing.join(', ')}.`
        });
      } else {
        records.push({ ...record, file: relative });
      }
    } catch (error) {
      malformed.push({
        rule: 'DS007',
        result: RESULT.FIXABLE,
        file: relative,
        line: 1,
        found: relative,
        reason: `Malformed exception JSON: ${error.message}`
      });
    }
  }

  return { records, malformed };
}

function isApprovedException(record, violation, now) {
  if (record.status !== 'APPROVED') {
    return false;
  }
  if (record.rule !== violation.rule) {
    return false;
  }
  const expiresAt = Date.parse(record.expiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) {
    return false;
  }
  return record.files.includes(violation.file) || record.files.includes('*');
}

function exceptionMatchesViolation(record, violation) {
  return record.rule === violation.rule && (record.files.includes(violation.file) || record.files.includes('*'));
}

function normalizeExceptionStatus(record, now) {
  if (record.status === 'APPROVED') {
    const expiresAt = Date.parse(record.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= now.getTime()) {
      return 'EXPIRED';
    }
  }
  return record.status;
}

function summarizeException(record, status, violation) {
  return {
    id: record.id,
    rule: record.rule,
    status,
    project: record.project,
    component: record.component ?? null,
    affectedArea: record.affectedArea ?? null,
    files: record.files,
    reason: record.reason,
    requestedBy: record.requestedBy,
    requestedAt: record.requestedAt,
    approvedBy: record.approvedBy,
    approvedAt: record.approvedAt,
    expiresAt: record.expiresAt,
    file: record.file,
    matchedViolation: violation ? `${violation.file}:${violation.line}` : null
  };
}

function applyExceptions(violations, exceptionRecords, now) {
  const approvedExceptions = [];
  const pendingExceptions = [];
  const expiredExceptions = [];
  const activeViolations = [];

  for (const violation of violations) {
    const matching = exceptionRecords.find((record) => isApprovedException(record, violation, now));
    if (matching && violation.result === RESULT.EXCEPTION_REQUIRED) {
      approvedExceptions.push(summarizeException(matching, 'APPROVED', violation));
    } else {
      for (const record of exceptionRecords.filter((item) => exceptionMatchesViolation(item, violation))) {
        const status = normalizeExceptionStatus(record, now);
        if (status === 'REQUESTED') {
          pendingExceptions.push(summarizeException(record, status, violation));
        } else if (status === 'EXPIRED') {
          expiredExceptions.push(summarizeException(record, status, violation));
        }
      }
      activeViolations.push(violation);
    }
  }

  return {
    activeViolations,
    approvedExceptions,
    pendingExceptions: dedupeExceptions(pendingExceptions),
    expiredExceptions: dedupeExceptions(expiredExceptions)
  };
}

function dedupeExceptions(exceptions) {
  const seen = new Set();
  return exceptions.filter((exception) => {
    const key = `${exception.id}:${exception.matchedViolation}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function summarizeRule(rule, findings, approvedExceptions) {
  const active = findings.filter((finding) => !finding.exceptionApplied);
  if (active.some((finding) => finding.result === RESULT.EXCEPTION_REQUIRED)) {
    return RESULT.EXCEPTION_REQUIRED;
  }
  if (active.some((finding) => finding.result === RESULT.FIXABLE)) {
    return RESULT.FIXABLE;
  }
  if (active.some((finding) => finding.result === RESULT.UNKNOWN)) {
    return RESULT.UNKNOWN;
  }
  if (approvedExceptions.some((exception) => exception.rule === rule)) {
    return 'EXCEPTION';
  }
  return RESULT.PASS;
}

function getOverall(ruleResults, violations, unknowns, approvedExceptions) {
  if (violations.some((finding) => finding.result === RESULT.EXCEPTION_REQUIRED)) {
    return 'FAIL_EXCEPTION_REQUIRED';
  }
  if (violations.some((finding) => finding.result === RESULT.FIXABLE)) {
    return 'FAIL_FIXABLE';
  }
  if (unknowns.length > 0 || Object.values(ruleResults).includes(RESULT.UNKNOWN)) {
    return 'UNKNOWN';
  }
  if (approvedExceptions.length > 0) {
    return 'PASS_WITH_APPROVED_EXCEPTIONS';
  }
  return RESULT.PASS;
}

export function getExitCode(result) {
  if (result.overall === RESULT.PASS || result.overall === 'PASS_WITH_APPROVED_EXCEPTIONS') {
    return 0;
  }
  if (result.overall === 'FAIL_EXCEPTION_REQUIRED') {
    return 2;
  }
  return 1;
}

export function runDesignSystemCheck(options = {}) {
  const root = options.root ?? process.cwd();
  const scanPaths = options.scanPaths ?? ['src'];
  const now = options.now ?? new Date();
  const files = getAppFiles(root, scanPaths);
  const availableComponents = getAvailableComponents(root);
  const designSystem = getDesignSystem(root);

  const exceptionData = readExceptions(root, options.exceptionsDir);
  const findings = [
    ...findDs001(root, files, availableComponents),
    ...findDs002(root, files),
    ...findDs003(root, files),
    ...findDs004(root, files),
    ...findDs005(root, files),
    ...findDs006(root, files),
    ...exceptionData.malformed
  ];

  const { activeViolations, approvedExceptions, pendingExceptions, expiredExceptions } = applyExceptions(
    findings,
    exceptionData.records,
    now
  );
  const unknowns = activeViolations.filter((finding) => finding.result === RESULT.UNKNOWN);
  const ruleResults = {};
  for (const rule of RULES) {
    ruleResults[rule] = summarizeRule(
      rule,
      activeViolations.filter((finding) => finding.rule === rule),
      approvedExceptions
    );
  }

  const overall = getOverall(ruleResults, activeViolations, unknowns, approvedExceptions);

  return {
    designSystem: designSystem.name,
    designSystemVersion: designSystem.version,
    timestamp: now.toISOString(),
    overall,
    ruleResults,
    violations: activeViolations.filter((finding) => finding.result !== RESULT.UNKNOWN),
    unknowns,
    approvedExceptions,
    pendingExceptions,
    expiredExceptions,
    exitCode: 0
  };
}

function pad(label) {
  return `${label} ${'.'.repeat(Math.max(1, 26 - label.length))}`;
}

export function formatHumanReport(result) {
  const lines = [
    'DESIGN SYSTEM REVIEW',
    '',
    `Design system: ${result.designSystem} ${result.designSystemVersion}`,
    ''
  ];

  for (const rule of RULES) {
    lines.push(`${pad(RULE_LABELS[rule])} ${result.ruleResults[rule]}`);
  }

  lines.push('');
  lines.push(`Violations: ${result.violations.length}`);
  lines.push(`Unknown: ${result.unknowns.length}`);
  lines.push(`Approved exceptions: ${result.approvedExceptions.length}`);
  if (result.pendingExceptions.length > 0) {
    lines.push(`Pending exceptions: ${result.pendingExceptions.length}`);
  }
  if (result.expiredExceptions.length > 0) {
    lines.push(`Expired exceptions: ${result.expiredExceptions.length}`);
  }

  const details = [...result.violations, ...result.unknowns];
  if (details.length > 0) {
    lines.push('');
  }

  for (const finding of details) {
    lines.push(finding.rule);
    lines.push(`${finding.file}:${finding.line}`);
    lines.push('');
    lines.push('Found:');
    lines.push(finding.found);
    lines.push('');
    lines.push('Reason:');
    lines.push(finding.reason);
    if (finding.suggestedCorrection) {
      lines.push('');
      lines.push('Suggested correction:');
      lines.push(finding.suggestedCorrection);
    }
    lines.push('');
    lines.push('Result:');
    lines.push(finding.result);
    lines.push('');
  }

  for (const exception of [...result.pendingExceptions, ...result.expiredExceptions]) {
    lines.push(exception.id);
    lines.push(`Rule: ${exception.rule}`);
    lines.push(`Status: ${exception.status}`);
    lines.push(`Component: ${exception.component}`);
    lines.push(`Area: ${exception.affectedArea}`);
    lines.push(`Reason: ${exception.reason}`);
    lines.push(`Expires: ${exception.expiresAt}`);
    lines.push('Result: violation remains blocking');
    lines.push('');
  }

  for (const exception of result.approvedExceptions) {
    lines.push(exception.id);
    lines.push(`Rule: ${exception.rule}`);
    lines.push(`Component: ${exception.component}`);
    lines.push(`Area: ${exception.affectedArea}`);
    lines.push(`Reason: ${exception.reason}`);
    lines.push(`Expires: ${exception.expiresAt}`);
    lines.push('');
  }

  lines.push(`Overall: ${result.overall}`);
  if (result.overall === RESULT.UNKNOWN) {
    lines.push('Exit code: 1. UNKNOWN is not treated as compliance in this proof of concept.');
  }
  return lines.join('\n');
}

function main() {
  const jsonMode = process.argv.includes('--json');
  const result = runDesignSystemCheck();
  result.exitCode = getExitCode(result);
  console.log(jsonMode ? JSON.stringify(result, null, 2) : formatHumanReport(result));
  process.exitCode = result.exitCode;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main();
}
