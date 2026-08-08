import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runDesignSystemCheck } from './patternfly-check.mjs';

const projectRoot = process.cwd();
const tempRoots = [];

function makeFixture(files, exceptions = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-ds-check-'));
  tempRoots.push(root);

  for (const [relative, content] of Object.entries(files)) {
    const fullPath = path.join(root, relative);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, content);
  }

  for (const [relative, content] of Object.entries(exceptions)) {
    const fullPath = path.join(root, 'exceptions', relative);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }

  return root;
}

function checkFixture(root) {
  return runDesignSystemCheck({
    root: projectRoot,
    scanPaths: [root],
    exceptionsDir: path.join(root, 'exceptions'),
    now: new Date('2026-08-08T00:00:00.000Z')
  });
}

afterEach(() => {
  while (tempRoots.length > 0) {
    fs.rmSync(tempRoots.pop(), { recursive: true, force: true });
  }
});

describe('PatternFly design-system validator', () => {
  it('clean PatternFly Button usage passes', () => {
    const root = makeFixture({
      'src/Clean.tsx': "import { Button } from '@patternfly/react-core';\nexport function Clean() { return <Button variant=\"primary\">Save</Button>; }\n"
    });

    expect(checkFixture(root).overall).toBe('PASS');
  });

  it('detects hardcoded arbitrary colors', () => {
    const root = makeFixture({
      'src/styles.css': '.example {\n  color: #ff0000;\n}\n'
    });

    const result = checkFixture(root);
    expect(result.unknowns).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS002' })]));
  });

  it('detects unsupported PatternFly Button variants', () => {
    const root = makeFixture({
      'src/BadVariant.tsx': "import { Button } from '@patternfly/react-core';\nexport function BadVariant() { return <Button variant=\"sparkle\">Save</Button>; }\n"
    });

    const result = checkFixture(root);
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS004' })]));
  });

  it('detects direct .pf-v6-* overrides', () => {
    const root = makeFixture({
      'src/styles.css': '.pf-v6-c-button {\n  background: hotpink;\n}\n'
    });

    const result = checkFixture(root);
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS005' })]));
  });

  it('classifies inline hot-pink Button overrides as exception required', () => {
    const root = makeFixture({
      'src/Pink.tsx': "import { Button } from '@patternfly/react-core';\nexport function Pink() { return <Button style={{ backgroundColor: 'hotpink' }}>Save</Button>; }\n"
    });

    const result = checkFixture(root);
    expect(result.violations).toEqual(
      expect.arrayContaining([expect.objectContaining({ rule: 'DS005', result: 'EXCEPTION_REQUIRED' })])
    );
  });

  it('detects high-confidence local Button recreation', () => {
    const root = makeFixture({
      'src/Button.tsx': 'export function Button() { return <button className="button">Save</button>; }\n'
    });

    const result = checkFixture(root);
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS001' })]));
  });

  it('does not flag domain components such as PortfolioOverview as local substitutes', () => {
    const root = makeFixture({
      'src/PortfolioOverview.tsx': "import { Card } from '@patternfly/react-core';\nexport function PortfolioOverview() { return <Card />; }\n"
    });

    const result = checkFixture(root);
    expect(result.violations.some((violation) => violation.rule === 'DS001')).toBe(false);
  });

  it('allows a valid approved exception to produce PASS_WITH_APPROVED_EXCEPTIONS', () => {
    const root = makeFixture(
      {
        'src/Pink.tsx': "import { Button } from '@patternfly/react-core';\nexport function Pink() { return <Button style={{ backgroundColor: 'hotpink' }}>Save</Button>; }\n"
      },
      {
        'pink-button.json': {
          id: 'EX-001',
          rule: 'DS005',
          status: 'APPROVED',
          project: 'patternfly-investing-dashboard-poc',
          component: 'Pink',
          files: ['*'],
          reason: 'Approved visual exception fixture.',
          requestedBy: 'test',
          requestedAt: '2026-08-01T00:00:00.000Z',
          approvedBy: 'test-approver',
          approvedAt: '2026-08-01T00:00:00.000Z',
          expiresAt: '2026-12-31T00:00:00.000Z'
        }
      }
    );

    expect(checkFixture(root).overall).toBe('PASS_WITH_APPROVED_EXCEPTIONS');
  });

  it('does not apply expired exceptions', () => {
    const root = makeFixture(
      {
        'src/Pink.tsx': "import { Button } from '@patternfly/react-core';\nexport function Pink() { return <Button style={{ backgroundColor: 'hotpink' }}>Save</Button>; }\n"
      },
      {
        'expired.json': {
          id: 'EX-002',
          rule: 'DS005',
          status: 'APPROVED',
          project: 'patternfly-investing-dashboard-poc',
          component: 'Pink',
          files: ['*'],
          reason: 'Expired fixture.',
          requestedBy: 'test',
          requestedAt: '2026-01-01T00:00:00.000Z',
          approvedBy: 'test-approver',
          approvedAt: '2026-01-01T00:00:00.000Z',
          expiresAt: '2026-08-01T00:00:00.000Z'
        }
      }
    );

    const result = checkFixture(root);
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS005' })]));
    expect(result.expiredExceptions).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: 'EX-002', status: 'EXPIRED' })])
    );
    expect(result.overall).toBe('FAIL_EXCEPTION_REQUIRED');
  });

  it('does not apply REQUESTED exceptions', () => {
    const root = makeFixture(
      {
        'src/Pink.tsx': "import { Button } from '@patternfly/react-core';\nexport function Pink() { return <Button style={{ backgroundColor: 'hotpink' }}>Save</Button>; }\n"
      },
      {
        'requested.json': {
          id: 'EX-003',
          rule: 'DS005',
          status: 'REQUESTED',
          project: 'patternfly-investing-dashboard-poc',
          component: 'Pink',
          files: ['*'],
          reason: 'Requested fixture.',
          requestedBy: 'test',
          requestedAt: '2026-01-01T00:00:00.000Z',
          approvedBy: 'not-approved',
          approvedAt: 'not-approved',
          expiresAt: '2026-12-31T00:00:00.000Z'
        }
      }
    );

    expect(checkFixture(root).violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS005' })]));
  });

  it('does not apply malformed exceptions', () => {
    const root = makeFixture(
      {
        'src/Pink.tsx': "import { Button } from '@patternfly/react-core';\nexport function Pink() { return <Button style={{ backgroundColor: 'hotpink' }}>Save</Button>; }\n"
      },
      {
        'malformed.json': {
          id: 'EX-004',
          rule: 'DS005',
          status: 'APPROVED'
        }
      }
    );

    const result = checkFixture(root);
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS005' })]));
    expect(result.violations).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS007' })]));
  });

  it('reports UNKNOWN cases explicitly', () => {
    const root = makeFixture({
      'src/styles.css': '.example {\n  gap: 13px;\n}\n'
    });

    const result = checkFixture(root);
    expect(result.unknowns).toEqual(expect.arrayContaining([expect.objectContaining({ rule: 'DS003' })]));
    expect(result.overall).toBe('UNKNOWN');
  });
});
