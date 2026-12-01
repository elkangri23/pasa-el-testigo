import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import test from 'node:test';
import path from 'node:path';
import { buildSnapshot, npmPackageUrl, readPnpmGraph } from './submit-pnpm-dependency-graph.mjs';

const root = path.resolve('test-workspace');
const metadata = {
  sha: 'a'.repeat(40),
  ref: 'refs/heads/main',
  repository: 'organizacion/proyecto',
  repositoryRoot: root,
  scanned: '2026-12-01T10:00:00.000Z',
};

function node(from, version, children = {}, extra = {}) {
  return { from, version, resolved: `https://registry.npmjs.org/${from}/-/${from}-${version}.tgz`, ...children, ...extra };
}

test('genera PURL válidos para paquetes con ámbito y alias', () => {
  assert.equal(npmPackageUrl('@scope/real-package', '2.3.4'), 'pkg:npm/%40scope/real-package@2.3.4');
  assert.equal(npmPackageUrl('simple-package', '1.0.0-beta.1'), 'pkg:npm/simple-package@1.0.0-beta.1');
  assert.throws(() => npmPackageUrl('simple-package', 'link:../local'), /no tiene una versión npm publicable/);
});

test('incluye dependencias directas, transitivas, opcionales, de desarrollo y pares', () => {
  const projects = [
    {
      name: '@acme/api',
      path: path.join(root, 'apps', 'api'),
      dependencies: {
        alias: node('real-package', '2.3.4', {
          dependencies: {
            'peer-host': node('peer-host', '5.0.0'),
            transitive: node('transitive', '1.2.0', {
              dependencies: { leaf: node('leaf', '1.0.0') },
            }),
          },
        }),
      },
      optionalDependencies: { optional: node('optional', '4.0.0') },
      devDependencies: { tooling: node('tooling', '3.0.0', { dependencies: { 'dev-leaf': node('dev-leaf', '1.0.0') } }) },
    },
  ];

  const manifest = buildSnapshot(projects, metadata).manifests['pnpm-lock.yaml'];
  const resolved = manifest.resolved;

  assert.deepEqual(resolved['pkg:npm/real-package@2.3.4'], {
    package_url: 'pkg:npm/real-package@2.3.4',
    relationship: 'direct',
    scope: 'runtime',
    dependencies: ['pkg:npm/peer-host@5.0.0', 'pkg:npm/transitive@1.2.0'],
  });
  assert.equal(resolved['pkg:npm/peer-host@5.0.0'].relationship, 'indirect');
  assert.equal(resolved['pkg:npm/optional@4.0.0'].scope, 'runtime');
  assert.equal(resolved['pkg:npm/tooling@3.0.0'].scope, 'development');
  assert.equal(resolved['pkg:npm/dev-leaf@1.0.0'].scope, 'development');
  assert.ok(resolved['pkg:npm/leaf@1.0.0']);
});

test('combina alcance de producción y desarrollo y fusiona contextos peer del mismo PURL', () => {
  const projects = [
    {
      name: 'app',
      path: root,
      dependencies: { shared: node('shared', '1.0.0', { dependencies: { runtimeChild: node('runtimeChild', '1.0.0') } }) },
      devDependencies: { shared: node('shared', '1.0.0', { dependencies: { devChild: node('devChild', '1.0.0') } }) },
    },
  ];
  const resolved = buildSnapshot(projects, metadata).manifests['pnpm-lock.yaml'].resolved;

  assert.equal(resolved['pkg:npm/shared@1.0.0'].relationship, 'direct');
  assert.equal(resolved['pkg:npm/shared@1.0.0'].scope, 'runtime');
  assert.deepEqual(resolved['pkg:npm/shared@1.0.0'].dependencies, [
    'pkg:npm/devChild@1.0.0', 'pkg:npm/runtimeChild@1.0.0',
  ]);
});

test('omite enlaces del workspace representados por proyectos propios', () => {
  const projects = [
    {
      name: 'app',
      path: root,
      dependencies: {
        contracts: { from: 'contracts', version: 'link:packages/contracts', path: path.join(root, 'packages', 'contracts') },
      },
    },
    { name: 'contracts', path: path.join(root, 'packages', 'contracts'), devDependencies: { typescript: node('typescript', '6.0.3') } },
  ];
  const resolved = buildSnapshot(projects, metadata).manifests['pnpm-lock.yaml'].resolved;

  assert.deepEqual(Object.keys(resolved), ['pkg:npm/typescript@6.0.3']);
});

test('falla de forma explícita ante entradas locales o deduplicadas incompletas', () => {
  assert.throws(() => buildSnapshot([{
    name: 'app', path: root,
    dependencies: { local: { from: 'local', version: 'link:../outside', path: path.resolve('../outside') } },
  }], metadata), /no corresponde a un paquete del workspace/);

  assert.throws(() => buildSnapshot([{
    name: 'app', path: root,
    dependencies: { incomplete: node('incomplete', '1.0.0', {}, { deduped: true, dedupedDependenciesCount: 2 }) },
  }], metadata), /grafo incompleto/);

  assert.throws(() => buildSnapshot([{
    name: 'app', path: root,
    dependencies: { missing: { from: 'missing' } },
  }], metadata), /no tiene una versión resoluble/);
});

test('pnpm 12 lee un lockfile de uno y de dos documentos sin instalar dependencias', async () => {
  const fixtureRoot = await mkdtemp(path.join(os.tmpdir(), 'pnpm-lockfile-graph-'));
  const projectDirectory = path.join(fixtureRoot, 'project');
  await mkdir(projectDirectory);
  await writeFile(path.join(projectDirectory, 'package.json'), JSON.stringify({
    name: 'fixture-project',
    version: '1.0.0',
    dependencies: { 'left-pad': '1.3.0' },
  }));

  const projectDocument = `lockfileVersion: '9.0'
settings:
  autoInstallPeers: true
  excludeLinksFromLockfile: false
importers:
  .:
    dependencies:
      left-pad:
        specifier: 1.3.0
        version: 1.3.0
packages:
  left-pad@1.3.0:
    resolution: {integrity: sha512-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==}
snapshots:
  left-pad@1.3.0: {}
`;
  const oneDocument = path.join(projectDirectory, 'one-document.yaml');
  const twoDocuments = path.join(projectDirectory, 'two-documents.yaml');
  await writeFile(oneDocument, projectDocument);
  await writeFile(twoDocuments, `---
lockfileVersion: '9.0'
importers:
  .:
    packageManagerDependencies:
      pnpm:
        specifier: 12.16.1
        version: 12.16.1
---
${projectDocument}`);

  try {
    for (const [fixtureName, lockfile] of [['one-document', oneDocument], ['two-documents', twoDocuments]]) {
      await writeFile(path.join(projectDirectory, 'pnpm-lock.yaml'), await readFile(lockfile));
      const projects = readPnpmGraph(projectDirectory);
      const resolved = buildSnapshot(projects, {
        ...metadata,
        repositoryRoot: projectDirectory,
      }).manifests['pnpm-lock.yaml'].resolved;
      assert.deepEqual(Object.keys(resolved), ['pkg:npm/left-pad@1.3.0'], fixtureName);
    }
  } finally {
    await rm(fixtureRoot, { recursive: true, force: true });
  }
});

test('prepara un output entre jobs sin requerir ni imprimir un token', async () => {
  const outputDirectory = await mkdtemp(path.join(os.tmpdir(), 'pnpm-snapshot-output-'));
  const outputFile = path.join(outputDirectory, 'github-output.txt');
  try {
    execFileSync(process.execPath, [path.resolve('scripts/submit-pnpm-dependency-graph.mjs'), '--github-output'], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        GITHUB_OUTPUT: outputFile,
        GITHUB_SHA: metadata.sha,
        GITHUB_REF: metadata.ref,
        GITHUB_REPOSITORY: metadata.repository,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const output = await readFile(outputFile, 'utf8');
    const match = output.match(/^snapshot<<([^\r\n]+)\r?\n([\s\S]*?)\r?\n\1\r?\n$/);
    assert.ok(match, 'debe escribir un output multilínea de GitHub Actions');
    const snapshot = JSON.parse(match[2]);
    assert.equal(snapshot.sha, metadata.sha);
    assert.ok(Object.keys(snapshot.manifests['pnpm-lock.yaml'].resolved).length > 0);
    assert.equal('GITHUB_TOKEN' in snapshot, false);
  } finally {
    await rm(outputDirectory, { recursive: true, force: true });
  }
});
