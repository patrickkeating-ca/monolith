import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const governanceDir = path.join(root, 'design-system-governance');
const contractPath = path.join(governanceDir, 'contract.json');
const reportsDir = path.join(governanceDir, 'reports');
const srcDir = path.join(root, 'src');
const patternflyScopeDir = path.join(root, 'node_modules', '@patternfly');

const resultTypes = ['PASS', 'FIXABLE', 'EXCEPTION_REQUIRED', 'UNKNOWN'];
const patternflyPackages = [
  '@patternfly/patternfly',
  '@patternfly/react-charts',
  '@patternfly/react-core',
  '@patternfly/react-icons',
  '@patternfly/react-styles',
  '@patternfly/react-table',
  '@patternfly/react-tokens'
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function readTextIfExists(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, 'utf8') : '';
}

function walkFiles(dir, predicate = () => true) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath, predicate));
    } else if (predicate(fullPath)) {
      files.push(fullPath);
    }
  }

  return files;
}

function toRelative(filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, '/');
}

function getPackageInfo(packageName) {
  const packageJsonPath = path.join(root, 'node_modules', ...packageName.split('/'), 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    return {
      name: packageName,
      version: 'UNKNOWN',
      status: 'UNKNOWN',
      source: toRelative(packageJsonPath)
    };
  }

  const packageJson = readJson(packageJsonPath);
  return {
    name: packageName,
    version: packageJson.version ?? 'UNKNOWN',
    status: 'PASS',
    source: toRelative(packageJsonPath)
  };
}

function getDesignSystemVersion(packages) {
  const core = packages.find((pkg) => pkg.name === '@patternfly/react-core');
  const css = packages.find((pkg) => pkg.name === '@patternfly/patternfly');
  return core?.version ?? css?.version ?? 'UNKNOWN';
}

function getComponentDirs(packageName, subdir = 'components') {
  const componentsPath = path.join(root, 'node_modules', ...packageName.split('/'), 'dist', 'esm', subdir);
  if (!fs.existsSync(componentsPath)) {
    return {
      source: toRelative(componentsPath),
      status: 'UNKNOWN',
      components: []
    };
  }

  return {
    source: toRelative(componentsPath),
    status: 'PASS',
    components: fs
      .readdirSync(componentsPath, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && /^[A-Z]/.test(entry.name))
      .map((entry) => entry.name)
      .sort()
  };
}

function getChartComponents() {
  const componentsPath = path.join(
    root,
    'node_modules',
    '@patternfly',
    'react-charts',
    'dist',
    'esm',
    'victory',
    'components'
  );

  return {
    source: toRelative(componentsPath),
    status: fs.existsSync(componentsPath) ? 'PASS' : 'UNKNOWN',
    components: fs.existsSync(componentsPath)
      ? fs
          .readdirSync(componentsPath, { withFileTypes: true })
          .filter((entry) => entry.isDirectory() && /^Chart/.test(entry.name))
          .map((entry) => entry.name)
          .sort()
      : []
  };
}

function extractPatternflyImports() {
  const files = walkFiles(srcDir, (filePath) => /\.(ts|tsx|css)$/.test(filePath));
  const imports = [];
  const importRegex = /import\s+(?:([\w*{}\s,\n]+)\s+from\s+)?['"](@patternfly\/[^'"]+)['"];?/g;

  for (const filePath of files.filter((file) => /\.(ts|tsx)$/.test(file))) {
    const text = readTextIfExists(filePath);
    let match;
    while ((match = importRegex.exec(text)) !== null) {
      const importClause = match[1]?.trim() ?? '';
      const source = match[2];
      const named = [];
      const namedMatch = /\{([\s\S]*?)\}/.exec(importClause);

      if (namedMatch) {
        named.push(
          ...namedMatch[1]
            .split(',')
            .map((name) => name.trim().split(/\s+as\s+/)[0])
            .filter(Boolean)
        );
      } else if (importClause) {
        named.push(importClause.split(',')[0].trim());
      }

      imports.push({
        file: toRelative(filePath),
        source,
        imports: named
      });
    }
  }

  return imports;
}

function extractCssPatternflyBaseImports() {
  return walkFiles(srcDir, (filePath) => /\.(ts|tsx)$/.test(filePath)).flatMap((filePath) => {
    const text = readTextIfExists(filePath);
    return [...text.matchAll(/import\s+['"](@patternfly\/[^'"]+\.css)['"];?/g)].map((match) => ({
      file: toRelative(filePath),
      source: match[1],
      imports: []
    }));
  });
}

function groupUsedComponents(imports) {
  const grouped = {};
  for (const item of imports) {
    if (!item.source.startsWith('@patternfly/')) {
      continue;
    }
    grouped[item.source] ??= {
      components: [],
      files: []
    };
    grouped[item.source].components = [...new Set([...grouped[item.source].components, ...item.imports])].sort();
    grouped[item.source].files = [...new Set([...grouped[item.source].files, item.file])].sort();
  }
  return grouped;
}

function isComponentImportSource(source) {
  return (
    source === '@patternfly/react-core' ||
    source === '@patternfly/react-table' ||
    source === '@patternfly/react-charts/victory' ||
    source.startsWith('@patternfly/react-icons/')
  );
}

function extractTokenFiles() {
  const tokenDir = path.join(root, 'node_modules', '@patternfly', 'react-tokens', 'dist', 'esm');
  const tokenFiles = walkFiles(tokenDir, (filePath) => filePath.endsWith('.js'));

  return {
    source: toRelative(tokenDir),
    status: fs.existsSync(tokenDir) ? 'PASS' : 'UNKNOWN',
    count: tokenFiles.length,
    sample: tokenFiles
      .slice(0, 25)
      .map((filePath) => path.basename(filePath, '.js'))
      .sort()
  };
}

function extractCssVariables() {
  const cssFiles = walkFiles(path.join(root, 'node_modules', '@patternfly', 'patternfly'), (filePath) =>
    filePath.endsWith('.css')
  );
  const variables = new Set();

  for (const filePath of cssFiles) {
    const text = readTextIfExists(filePath);
    for (const match of text.matchAll(/--pf-[\w-]+/g)) {
      variables.add(match[0]);
    }
  }

  return {
    source: 'node_modules/@patternfly/patternfly/**/*.css',
    status: cssFiles.length > 0 ? 'PASS' : 'UNKNOWN',
    count: variables.size,
    sample: [...variables].sort().slice(0, 25)
  };
}

function extractUsedCssVariables() {
  const files = walkFiles(srcDir, (filePath) => /\.(css|tsx|ts)$/.test(filePath));
  const used = new Set();

  for (const filePath of files) {
    const text = readTextIfExists(filePath);
    for (const match of text.matchAll(/--pf-[\w-]+/g)) {
      used.add(match[0]);
    }
  }

  return [...used].sort();
}

function extractPropMetadataForUsedComponents(used) {
  const metadata = {};
  const candidateFilesBySource = {
    '@patternfly/react-core': walkFiles(
      path.join(patternflyScopeDir, 'react-core', 'dist', 'esm', 'components'),
      (filePath) => filePath.endsWith('.d.ts')
    ),
    '@patternfly/react-table': walkFiles(
      path.join(patternflyScopeDir, 'react-table', 'dist', 'esm', 'components'),
      (filePath) => filePath.endsWith('.d.ts')
    ),
    '@patternfly/react-charts/victory': walkFiles(
      path.join(patternflyScopeDir, 'react-charts', 'dist', 'esm', 'victory', 'components'),
      (filePath) => filePath.endsWith('.d.ts')
    )
  };

  for (const [source, entry] of Object.entries(used)) {
    if (source === '@patternfly/react-tokens' || source.endsWith('.css')) {
      continue;
    }

    for (const componentName of entry.components) {
      const iconDtsPath = source.startsWith('@patternfly/react-icons/')
        ? `${path.join(root, 'node_modules', ...source.split('/'))}.d.ts`
        : null;
      const candidateDtsFiles = candidateFilesBySource[source] ?? [];
      const matchingFiles = candidateDtsFiles.filter((filePath) => path.basename(filePath) === `${componentName}.d.ts`);
      const filePath = iconDtsPath && fs.existsSync(iconDtsPath) ? iconDtsPath : matchingFiles[0];

      if (!filePath) {
        metadata[componentName] = {
          status: 'UNKNOWN',
          source: 'UNKNOWN',
          propsDerived: false,
          variantLikeProps: {}
        };
        continue;
      }

      const text = readTextIfExists(filePath);
      const props = new Set();
      const variantLikeProps = {};

      for (const match of text.matchAll(/^\s{4}([\w'”-]+)\??:\s*([^;\n]+);/gm)) {
        const propName = match[1].replaceAll("'", '');
        const typeText = match[2].trim();
        props.add(propName);

        const literalValues = [...typeText.matchAll(/'([^']+)'/g)].map((literal) => literal[1]);
        if (literalValues.length > 0 && /variant|color|size|orientation|position|validated|type/i.test(propName)) {
          variantLikeProps[propName] = literalValues;
        }
      }

      metadata[componentName] = {
        status: props.size > 0 ? 'PASS' : 'UNKNOWN',
        source: toRelative(filePath),
        propsDerived: props.size > 0,
        propCount: props.size,
        sampleProps: [...props].sort().slice(0, 20),
        variantLikeProps
      };
    }
  }

  return metadata;
}

function extractLocalApplicationComponents() {
  const components = [];
  for (const filePath of walkFiles(srcDir, (file) => /\.(tsx|ts)$/.test(file))) {
    const text = readTextIfExists(filePath);
    for (const match of text.matchAll(/(?:export\s+)?function\s+([A-Z][A-Za-z0-9_]*)\s*\(/g)) {
      components.push({
        name: match[1],
        file: toRelative(filePath)
      });
    }
  }
  return components;
}

function findPotentialLocalSubstitutes(localComponents, availableComponents) {
  const available = new Set(Object.values(availableComponents).flatMap((entry) => entry.components));
  return localComponents
    .filter((component) => available.has(component.name))
    .map((component) => ({
      ...component,
      classification: 'FIXABLE',
      reason: 'Local component has the same name as an exported PatternFly component.'
    }));
}

function inspectVisualOverrides() {
  const cssFiles = walkFiles(srcDir, (filePath) => filePath.endsWith('.css'));
  const findings = [];

  for (const filePath of cssFiles) {
    const text = readTextIfExists(filePath);
    const lines = text.split(/\r?\n/);
    let currentSelector = '';

    lines.forEach((line, index) => {
      const selectorMatch = /^([^{}]+)\{\s*$/.exec(line.trim());
      if (selectorMatch) {
        currentSelector = selectorMatch[1].trim();
      }

      if (/^\s*}/.test(line)) {
        currentSelector = '';
      }

      if (/\.pf-v\d+-/.test(currentSelector)) {
        findings.push({
          file: toRelative(filePath),
          line: index + 1,
          selector: currentSelector,
          classification: 'FIXABLE',
          reason: 'Application CSS targets a PatternFly generated class directly.'
        });
      }

      if (/\b(color|background|background-color|border-color|box-shadow|font-size|font-weight)\s*:/.test(line)) {
        const usesPatternflyToken = /var\(--pf-/.test(line);
        const usesHardcodedColor = /#[0-9a-fA-F]{3,8}\b|rgb\(|hsl\(/.test(line);

        if (usesHardcodedColor) {
          findings.push({
            file: toRelative(filePath),
            line: index + 1,
            selector: currentSelector,
            classification: 'FIXABLE',
            reason: 'Hardcoded visual value found where PatternFly token usage is expected.'
          });
        } else if (!usesPatternflyToken) {
          findings.push({
            file: toRelative(filePath),
            line: index + 1,
            selector: currentSelector,
            classification: 'UNKNOWN',
            reason: 'Visual styling property found without a PatternFly token; intent cannot be determined mechanically.'
          });
        }
      }
    });
  }

  return findings;
}

function inspectUnknowns(propMetadata, localComponents, visualOverrides) {
  const unknowns = [];
  const unknownPropComponents = Object.entries(propMetadata)
    .filter(([, value]) => value.status === 'UNKNOWN')
    .map(([name]) => name);

  if (unknownPropComponents.length > 0) {
    unknowns.push({
      classification: 'UNKNOWN',
      area: 'component-props',
      reason: 'Some used imports do not map to a single local TypeScript declaration with mechanically extractable props.',
      items: unknownPropComponents
    });
  }

  if (localComponents.length > 0) {
    unknowns.push({
      classification: 'UNKNOWN',
      area: 'domain-composites',
      reason: 'Local React components may be legitimate domain compositions or local substitutes; semantic intent requires a later rule.',
      items: localComponents.map((component) => `${component.file}:${component.name}`)
    });
  }

  const unknownVisuals = visualOverrides.filter((finding) => finding.classification === 'UNKNOWN');
  if (unknownVisuals.length > 0) {
    unknowns.push({
      classification: 'UNKNOWN',
      area: 'visual-overrides',
      reason: 'Some custom CSS uses non-color visual properties that may be layout composition rather than design-system override.',
      count: unknownVisuals.length
    });
  }

  return unknowns;
}

function buildContract() {
  const packages = patternflyPackages.map(getPackageInfo);
  const imports = [...extractPatternflyImports(), ...extractCssPatternflyBaseImports()];
  const usedComponents = groupUsedComponents(imports);
  const availableComponents = {
    '@patternfly/react-core': getComponentDirs('@patternfly/react-core'),
    '@patternfly/react-table': getComponentDirs('@patternfly/react-table'),
    '@patternfly/react-charts/victory': getChartComponents()
  };
  const tokenFiles = extractTokenFiles();
  const cssVariables = extractCssVariables();
  const usedTokens = extractUsedCssVariables();
  const propMetadata = extractPropMetadataForUsedComponents(usedComponents);
  const localComponents = extractLocalApplicationComponents();
  const localSubstitutes = findPotentialLocalSubstitutes(localComponents, availableComponents);
  const visualOverrides = inspectVisualOverrides();
  const unknowns = inspectUnknowns(propMetadata, localComponents, visualOverrides);

  return {
    designSystem: {
      name: 'PatternFly',
      version: getDesignSystemVersion(packages),
      packages,
      sources: [
        'package.json',
        'package-lock.json',
        'node_modules/@patternfly/*/package.json'
      ]
    },
    components: {
      used: usedComponents,
      available: availableComponents,
      propMetadata,
      localApplicationComponents: localComponents,
      patternflyImportFiles: [...new Set(imports.map((item) => item.file))].sort(),
      sources: [
        'src/**/*.{ts,tsx}',
        'node_modules/@patternfly/react-core/dist/esm/components',
        'node_modules/@patternfly/react-table/dist/esm/components',
        'node_modules/@patternfly/react-charts/dist/esm/victory/components'
      ]
    },
    tokens: {
      available: {
        reactTokens: tokenFiles,
        cssVariables
      },
      used: usedTokens,
      sources: [
        'node_modules/@patternfly/react-tokens/dist/esm',
        'node_modules/@patternfly/patternfly/**/*.css',
        'src/**/*.{ts,tsx,css}'
      ]
    },
    rules: {
      resultTypes,
      deterministic: {
        patternflyPackageVersionsInstalled: {
          classification: packages.every((pkg) => pkg.status === 'PASS') ? 'PASS' : 'UNKNOWN',
          source: 'node_modules/@patternfly/*/package.json'
        },
        directPatternflySourceModification: {
          classification: 'UNKNOWN',
          reason: 'No validator exists yet to compare node_modules contents with the package lock integrity metadata.'
        },
        localComponentNameMatchesPatternflyExport: {
          classification: localSubstitutes.length === 0 ? 'PASS' : 'FIXABLE',
          findings: localSubstitutes
        },
        directPatternflyClassOverride: {
          classification: visualOverrides.some((finding) => finding.reason.includes('generated class'))
            ? 'FIXABLE'
            : 'PASS',
          findings: visualOverrides.filter((finding) => finding.reason.includes('generated class'))
        },
        hardcodedVisualValues: {
          classification: visualOverrides.some((finding) => finding.classification === 'FIXABLE')
            ? 'FIXABLE'
            : 'PASS',
          findings: visualOverrides.filter((finding) => finding.classification === 'FIXABLE')
        }
      },
      heuristic: {
        potentialVisualOverrides: visualOverrides,
        potentialLocalSubstitutes: localSubstitutes
      },
      unknowns
    },
    exceptions: []
  };
}

function buildSummary(contract) {
  const packageCount = contract.designSystem.packages.length;
  const usedComponentCount = new Set(
    Object.entries(contract.components.used)
      .filter(([source]) => isComponentImportSource(source))
      .flatMap(([, entry]) => entry.components)
  ).size;
  const localComponentCount = contract.components.localApplicationComponents.length;
  const tokenCount =
    (contract.tokens.available.reactTokens.count ?? 0) + (contract.tokens.available.cssVariables.count ?? 0);
  const localSubstituteCount = contract.rules.heuristic.potentialLocalSubstitutes.length;
  const visualOverrideCount = contract.rules.heuristic.potentialVisualOverrides.length;
  const unknownCount =
    contract.rules.unknowns.length +
    contract.rules.heuristic.potentialVisualOverrides.filter((finding) => finding.classification === 'UNKNOWN').length;

  return [
    'DESIGN SYSTEM INSPECTION',
    '',
    `Design system: ${contract.designSystem.name}`,
    `Version: ${contract.designSystem.version}`,
    '',
    `PatternFly components used: ${usedComponentCount}`,
    `PatternFly packages: ${packageCount}`,
    `Local application components: ${localComponentCount}`,
    `Design tokens discovered: ${tokenCount}`,
    '',
    `Potential local substitutes: ${localSubstituteCount}`,
    `Potential visual overrides: ${visualOverrideCount}`,
    `Unknown classifications: ${unknownCount}`
  ].join('\n');
}

fs.mkdirSync(reportsDir, { recursive: true });

const contract = buildContract();
fs.writeFileSync(contractPath, `${JSON.stringify(contract, null, 2)}\n`);

const summary = buildSummary(contract);
fs.writeFileSync(path.join(reportsDir, 'latest.txt'), `${summary}\n`);
fs.writeFileSync(path.join(reportsDir, 'latest.json'), `${JSON.stringify(contract, null, 2)}\n`);

console.log(summary);
