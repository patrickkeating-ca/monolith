import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RESULT = {
  PASS: 'PASS',
  FIXABLE: 'FIXABLE',
  UNKNOWN: 'UNKNOWN'
};

const RULES = ['CONTENT001'];
const RULE_LABELS = {
  CONTENT001: 'Button label case'
};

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

function getAppFiles(root, scanPaths = ['src']) {
  return scanPaths.flatMap((scanPath) => {
    const absolute = path.isAbsolute(scanPath) ? scanPath : path.join(root, scanPath);
    if (!fs.existsSync(absolute)) {
      return [];
    }
    const stat = fs.statSync(absolute);
    return stat.isFile() ? [absolute] : walkFiles(absolute, (filePath) => /\.(ts|tsx)$/.test(filePath));
  });
}

function getPatternflyButtonAliases(text) {
  const aliases = new Set();
  const importRegex = /import\s+\{([\s\S]*?)\}\s+from\s+['"]@patternfly\/react-core['"]/g;
  let match;
  while ((match = importRegex.exec(text))) {
    for (const imported of match[1].split(',').map((item) => item.trim()).filter(Boolean)) {
      const [original, alias] = imported.split(/\s+as\s+/).map((item) => item.trim());
      if (original === 'Button') {
        aliases.add(alias ?? original);
      }
    }
  }
  return aliases;
}

function findJsxElements(text, tagName) {
  const elements = [];
  let searchIndex = 0;
  const openNeedle = `<${tagName}`;
  const closeNeedle = `</${tagName}>`;

  while (searchIndex < text.length) {
    const openStart = text.indexOf(openNeedle, searchIndex);
    if (openStart === -1) {
      break;
    }

    const afterName = text[openStart + openNeedle.length];
    if (afterName && !/[\s>/]/.test(afterName)) {
      searchIndex = openStart + openNeedle.length;
      continue;
    }

    let quote = null;
    let braceDepth = 0;
    let openEnd = -1;
    for (let index = openStart + openNeedle.length; index < text.length; index += 1) {
      const char = text[index];
      if (quote) {
        if (char === quote && text[index - 1] !== '\\') {
          quote = null;
        }
        continue;
      }
      if (char === '"' || char === "'") {
        quote = char;
        continue;
      }
      if (char === '{') {
        braceDepth += 1;
        continue;
      }
      if (char === '}') {
        braceDepth = Math.max(0, braceDepth - 1);
        continue;
      }
      if (char === '>' && braceDepth === 0) {
        openEnd = index;
        break;
      }
    }

    if (openEnd === -1) {
      break;
    }

    const openingText = text.slice(openStart, openEnd + 1);
    if (/\/\s*>$/.test(openingText)) {
      searchIndex = openEnd + 1;
      continue;
    }

    const closeStart = text.indexOf(closeNeedle, openEnd + 1);
    if (closeStart === -1) {
      break;
    }

    elements.push({
      start: openStart,
      openingText,
      children: text.slice(openEnd + 1, closeStart)
    });
    searchIndex = closeStart + closeNeedle.length;
  }

  return elements;
}

function normalizeLabel(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function isStaticTextOnly(children) {
  const withoutComments = children.replace(/\{\/\*[\s\S]*?\*\/\}/g, '');
  return !/[<>{}]/.test(withoutComments);
}

function isAllCapsWord(word) {
  return /[A-Z]/.test(word) && word === word.toUpperCase() && /[A-Z]{2,}/.test(word);
}

function isLikelyTitleCaseWord(word) {
  return /^[A-Z][a-z]+[,:;!?)]?$/.test(word);
}

function sentenceCase(label) {
  const words = label.split(' ');
  return words
    .map((word, index) => {
      const normalized = word.toLowerCase();
      if (index === 0) {
        return normalized.charAt(0).toUpperCase() + normalized.slice(1);
      }
      return normalized;
    })
    .join(' ');
}

function inspectButtonLabels(root, files) {
  const findings = [];

  for (const filePath of files) {
    const text = fs.readFileSync(filePath, 'utf8');
    const aliases = getPatternflyButtonAliases(text);
    if (aliases.size === 0) {
      continue;
    }

    for (const alias of aliases) {
      for (const element of findJsxElements(text, alias)) {
        const children = element.children;
        const label = normalizeLabel(children);
        if (!label) {
          continue;
        }
        if (!isStaticTextOnly(children)) {
          findings.push({
            rule: 'CONTENT001',
            result: RESULT.UNKNOWN,
            file: toRelative(root, filePath),
            line: getLineNumber(text, element.start),
            found: `<${alias}>${label}</${alias}>`,
            reason: 'Button label contains dynamic or nested content, so static sentence-case validation cannot determine visible copy.'
          });
          continue;
        }

        const words = label.split(' ');
        if (words.length <= 1) {
          continue;
        }

        const wordsAfterFirst = words.slice(1);
        const hasIncorrectCase = wordsAfterFirst.some((word) => isAllCapsWord(word) || isLikelyTitleCaseWord(word));
        if (!hasIncorrectCase) {
          continue;
        }

        findings.push({
          rule: 'CONTENT001',
          result: RESULT.FIXABLE,
          file: toRelative(root, filePath),
          line: getLineNumber(text, element.start),
          found: label,
          reason: 'Button labels must use sentence case.',
          suggestedCorrection: sentenceCase(label)
        });
      }
    }
  }

  return findings;
}

function summarizeRule(rule, findings) {
  const active = findings.filter((finding) => finding.rule === rule);
  if (active.some((finding) => finding.result === RESULT.FIXABLE)) {
    return RESULT.FIXABLE;
  }
  if (active.some((finding) => finding.result === RESULT.UNKNOWN)) {
    return RESULT.UNKNOWN;
  }
  return RESULT.PASS;
}

function getOverall(ruleResults) {
  if (Object.values(ruleResults).includes(RESULT.FIXABLE)) {
    return 'FAIL_FIXABLE';
  }
  if (Object.values(ruleResults).includes(RESULT.UNKNOWN)) {
    return RESULT.UNKNOWN;
  }
  return RESULT.PASS;
}

export function getContentExitCode(result) {
  return result.overall === RESULT.PASS ? 0 : 1;
}

export function runContentCheck(options = {}) {
  const root = options.root ?? process.cwd();
  const scanPaths = options.scanPaths ?? ['src'];
  const files = getAppFiles(root, scanPaths);
  const findings = inspectButtonLabels(root, files);
  const ruleResults = Object.fromEntries(RULES.map((rule) => [rule, summarizeRule(rule, findings)]));
  const overall = getOverall(ruleResults);

  return {
    domain: 'Content',
    guideline: 'Application content guidelines',
    timestamp: (options.now ?? new Date()).toISOString(),
    overall,
    ruleResults,
    violations: findings.filter((finding) => finding.result === RESULT.FIXABLE),
    unknowns: findings.filter((finding) => finding.result === RESULT.UNKNOWN),
    exitCode: 0
  };
}

function pad(label) {
  return `${label} ${'.'.repeat(Math.max(1, 26 - label.length))}`;
}

export function formatContentReport(result) {
  const lines = ['CONTENT REVIEW', ''];
  for (const rule of RULES) {
    lines.push(`${pad(RULE_LABELS[rule])} ${result.ruleResults[rule]}`);
  }

  lines.push('');
  lines.push(`Violations: ${result.violations.length}`);
  lines.push(`Unknown: ${result.unknowns.length}`);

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

  lines.push(`Overall: ${result.overall}`);
  return lines.join('\n');
}

function main() {
  const jsonMode = process.argv.includes('--json');
  const result = runContentCheck();
  result.exitCode = getContentExitCode(result);
  console.log(jsonMode ? JSON.stringify(result, null, 2) : formatContentReport(result));
  process.exitCode = result.exitCode;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  main();
}
