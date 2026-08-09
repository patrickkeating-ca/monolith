import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runContentCheck } from './content-check.mjs';
import { runGovernanceCheck } from './governance-check.mjs';

const tempRoots = [];

function makeFixture(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-content-check-'));
  tempRoots.push(root);

  for (const [relative, content] of Object.entries(files)) {
    const fullPath = path.join(root, relative);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
  }

  return root;
}

function checkFixture(root) {
  return runContentCheck({
    root: process.cwd(),
    scanPaths: [root],
    now: new Date('2026-08-08T00:00:00.000Z')
  });
}

afterEach(() => {
  while (tempRoots.length > 0) {
    fs.rmSync(tempRoots.pop(), { recursive: true, force: true });
  }
});

describe('content governance validator', () => {
  it('passes sentence-case PatternFly Button labels', () => {
    const root = makeFixture({
      'src/Clean.tsx': "import { Button } from '@patternfly/react-core';\nexport function Clean() { return <Button>Reset filters</Button>; }\n"
    });

    expect(checkFixture(root).overall).toBe('PASS');
  });

  it('detects title-case PatternFly Button labels separately from design rules', () => {
    const root = makeFixture({
      'src/BadCase.tsx': "import { Button } from '@patternfly/react-core';\nexport function BadCase() { return <Button>Reset Filters</Button>; }\n"
    });

    const result = checkFixture(root);
    expect(result.violations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rule: 'CONTENT001',
          result: 'FIXABLE',
          suggestedCorrection: 'Reset filters'
        })
      ])
    );
  });

  it('reports dynamic Button labels as UNKNOWN', () => {
    const root = makeFixture({
      'src/Dynamic.tsx': "import { Button } from '@patternfly/react-core';\nexport function Dynamic({ label }) { return <Button>{label}</Button>; }\n"
    });

    expect(checkFixture(root).unknowns).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'CONTENT001' })]));
  });

  it('aggregates content separately from design-system results', () => {
    const root = makeFixture({
      'src/BadCase.tsx': "import { Button } from '@patternfly/react-core';\nexport function BadCase() { return <Button>Reset Filters</Button>; }\n"
    });

    const result = runGovernanceCheck({
      root: process.cwd(),
      scanPaths: [root],
      exceptionsDir: path.join(root, 'exceptions'),
      now: new Date('2026-08-08T00:00:00.000Z')
    });

    expect(result.design.overall).toBe('PASS');
    expect(result.content.overall).toBe('FAIL_FIXABLE');
    expect(result.overall).toBe('FAIL_FIXABLE');
  });
});
