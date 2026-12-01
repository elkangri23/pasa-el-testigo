import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const PNPM_VERSION = '12.16.1';
const MAX_GITHUB_OUTPUT_BYTES = 512 * 1024;
function pnpmInvocation() {
  if (process.platform !== 'win32') return { command: 'pnpm', prefixArgs: [] };

  for (const directory of (process.env.PATH ?? '').split(path.delimiter)) {
    for (const candidate of [
      path.join(directory, 'pnpm.exe'),
      path.join(directory, 'node_modules', 'pnpm', 'pnpm.exe'),
      path.join(directory, 'node_modules', 'pnpm', 'bin', 'pnpm.cjs'),
      path.join(directory, 'node_modules', 'pnpm', 'bin', 'pnpm.mjs'),
    ]) {
      if (existsSync(candidate)) {
        return candidate.endsWith('.mjs') || candidate.endsWith('.cjs')
          ? { command: process.execPath, prefixArgs: [candidate] }
          : { command: candidate, prefixArgs: [] };
      }
    }
  }
  throw new Error('No se encontró el ejecutable de pnpm en PATH.');
}

function runPnpm(args, options = {}) {
  const { command, prefixArgs } = pnpmInvocation();
  return execFileSync(command, [...prefixArgs, ...args], options);
}

export function npmPackageUrl(name, version) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('El grafo contiene un paquete sin nombre.');
  }
  if (typeof version !== 'string' || !version.trim()) {
    throw new Error(`El paquete ${name} no tiene una versión resoluble.`);
  }
  if (!/^(?:@[a-zA-Z0-9._~-]+\/)?[a-zA-Z0-9._~-]+$/.test(name)) {
    throw new Error(`El nombre de paquete npm no se puede publicar: ${name}`);
  }
  if (/^(?:link:|file:|workspace:)/.test(version)) {
    throw new Error(`La dependencia local ${name} no tiene una versión npm publicable.`);
  }

  const encodedName = name.split('/').map(encodeURIComponent).join('/');
  return `pkg:npm/${encodedName}@${encodeURIComponent(version)}`;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeProjectPath(projectPath, repositoryRoot) {
  if (typeof projectPath !== 'string' || !projectPath) {
    throw new Error('pnpm ls devolvió un proyecto sin ruta.');
  }
  const absolutePath = path.resolve(projectPath);
  const relativePath = path.relative(repositoryRoot, absolutePath);
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
    throw new Error(`El proyecto de workspace está fuera del repositorio: ${projectPath}`);
  }
  return relativePath.split(path.sep).join('/');
}

/** Construye un snapshot usando el árbol JSON que pnpm resuelve del lockfile. */
export function buildSnapshot(projects, metadata) {
  if (!Array.isArray(projects) || projects.length === 0) {
    throw new Error('pnpm no devolvió proyectos del workspace.');
  }
  if (!metadata || !/^[a-f0-9]{40,64}$/i.test(metadata.sha ?? '')) {
    throw new Error('Falta un GITHUB_SHA válido para el snapshot.');
  }
  if (typeof metadata.ref !== 'string' || !metadata.ref.startsWith('refs/heads/')) {
    throw new Error('El snapshot solo se puede publicar desde una rama Git.');
  }
  if (typeof metadata.repository !== 'string' || !/^[^/]+\/[^/]+$/.test(metadata.repository)) {
    throw new Error('GITHUB_REPOSITORY debe tener el formato propietario/repositorio.');
  }

  const repositoryRoot = path.resolve(metadata.repositoryRoot ?? process.cwd());
  const workspacePaths = new Set(
    projects.map((project) => path.resolve(project.path)),
  );
  const packages = new Map();
  const rootPurls = new Set();

  function getPackageRecord(name, version) {
    const packageUrl = npmPackageUrl(name, version);
    let record = packages.get(packageUrl);
    if (!record) {
      record = {
        package_url: packageUrl,
        dependencies: new Set(),
        direct: false,
        runtime: false,
        dedupedWithoutChildren: false,
      };
      packages.set(packageUrl, record);
    }
    return record;
  }

  function visitDependency(parent, dependencyName, node, scope, isDirect, ancestry) {
    if (!isRecord(node)) {
      throw new Error(`pnpm devolvió una entrada no reconocida para ${dependencyName}.`);
    }

    const name = node.from ?? dependencyName;
    const version = node.version;
    if (typeof version === 'string' && version.startsWith('link:')) {
      if (!node.path || !workspacePaths.has(path.resolve(node.path))) {
        throw new Error(`La dependencia enlazada ${dependencyName} no corresponde a un paquete del workspace.`);
      }
      return;
    }

    const record = getPackageRecord(name, version);
    if (parent) parent.dependencies.add(record.package_url);
    else rootPurls.add(record.package_url);
    if (isDirect) record.direct = true;
    if (scope === 'runtime') record.runtime = true;

    const nextAncestry = new Set(ancestry);
    if (nextAncestry.has(record.package_url)) return;
    nextAncestry.add(record.package_url);

    let childCount = 0;
    for (const group of ['dependencies', 'optionalDependencies']) {
      const children = node[group] ?? {};
      if (!isRecord(children)) {
        throw new Error(`La lista ${group} de ${name}@${version} no tiene un formato reconocido.`);
      }
      for (const [childName, child] of Object.entries(children)) {
        childCount += 1;
        visitDependency(record, childName, child, scope, false, nextAncestry);
      }
    }
    if (node.deduped === true && Number(node.dedupedDependenciesCount) > 0 && childCount === 0) {
      record.dedupedWithoutChildren = true;
    }
  }

  for (const project of projects) {
    const projectPath = normalizeProjectPath(project.path, repositoryRoot);
    const groups = [
      ['dependencies', 'runtime'],
      ['optionalDependencies', 'runtime'],
      ['devDependencies', 'development'],
    ];
    for (const [group, scope] of groups) {
      const declared = project[group] ?? {};
      if (!isRecord(declared)) {
        throw new Error(`El grupo ${group} del proyecto ${project.name ?? projectPath} no tiene un formato reconocido.`);
      }
      for (const [name, node] of Object.entries(declared)) {
        visitDependency(null, name, node, scope, true, new Set());
      }
    }
  }

  const danglingDeduped = [...packages.values()].find((item) => item.dedupedWithoutChildren && item.dependencies.size === 0);
  if (danglingDeduped) {
    throw new Error(`pnpm marcó ${danglingDeduped.package_url} como deduplicado sin devolver sus dependencias; se cancela para no publicar un grafo incompleto.`);
  }

  const resolved = Object.fromEntries(
    [...packages.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([packageUrl, item]) => [packageUrl, {
        package_url: packageUrl,
        relationship: item.direct ? 'direct' : 'indirect',
        scope: item.runtime ? 'runtime' : 'development',
        dependencies: [...item.dependencies].sort(),
      }]),
  );

  // rootPurls se conserva como verificación: toda dependencia directa debe aparecer en resolved.
  for (const packageUrl of rootPurls) {
    if (!resolved[packageUrl]) throw new Error(`El grafo perdió la dependencia directa ${packageUrl}.`);
  }

  const projectFiles = projects
    .map((project) => {
      const directory = normalizeProjectPath(project.path, repositoryRoot);
      return directory ? `${directory}/package.json` : 'package.json';
    })
    .sort();

  return {
    version: 0,
    sha: metadata.sha,
    ref: metadata.ref,
    job: {
      correlator: 'pnpm-dependency-graph',
      id: metadata.runId ?? metadata.sha,
    },
    detector: {
      name: 'pnpm',
      version: PNPM_VERSION,
      url: 'https://github.com/pnpm/pnpm',
    },
    scanned: metadata.scanned ?? new Date().toISOString(),
    manifests: {
      'pnpm-lock.yaml': {
        name: 'pnpm-lock.yaml',
        file: { source_location: 'pnpm-lock.yaml' },
        metadata: { workspace_manifests: projectFiles.join(',') },
        resolved,
      },
    },
  };
}

export function readPnpmGraph(cwd = process.cwd()) {
  try {
    const output = runPnpm([
      'ls', '-r', '--depth', 'Infinity', '--json', '--lockfile-only',
    ], { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    return JSON.parse(output);
  } catch {
    throw new Error('No se pudo leer el grafo desde pnpm ls --lockfile-only. Comprueba pnpm 12.16.1 y pnpm-lock.yaml.');
  }
}

function requireEnvironment(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable requerida ${name}.`);
  return value;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  if ([...args].some((arg) => !['--dry-run', '--github-output'].includes(arg)) || args.size > 1) {
    throw new Error('Uso: node scripts/submit-pnpm-dependency-graph.mjs [--dry-run | --github-output]');
  }
  const pnpmVersion = runPnpm(['--version'], { encoding: 'utf8' }).trim();
  if (pnpmVersion !== PNPM_VERSION) {
    throw new Error(`Se esperaba pnpm ${PNPM_VERSION}; se encontró ${pnpmVersion}.`);
  }
  const projects = readPnpmGraph();
  const snapshot = buildSnapshot(projects, {
    sha: args.has('--dry-run') ? (process.env.GITHUB_SHA ?? 'a'.repeat(40)) : requireEnvironment('GITHUB_SHA'),
    ref: args.has('--dry-run') ? (process.env.GITHUB_REF ?? 'refs/heads/main') : requireEnvironment('GITHUB_REF'),
    repository: args.has('--dry-run') ? (process.env.GITHUB_REPOSITORY ?? 'local/prueba') : requireEnvironment('GITHUB_REPOSITORY'),
    runId: process.env.GITHUB_RUN_ID,
  });
  const manifest = snapshot.manifests['pnpm-lock.yaml'];
  const packageCount = Object.keys(manifest.resolved).length;
  if (args.has('--dry-run')) {
    console.log(`Grafo validado en seco: ${packageCount} paquetes, ${projects.length} proyectos; no se envió ningún dato.`);
    return;
  }

  if (args.has('--github-output')) {
    const outputPath = requireEnvironment('GITHUB_OUTPUT');
    const serialized = JSON.stringify(snapshot);
    if (Buffer.byteLength(serialized, 'utf8') > MAX_GITHUB_OUTPUT_BYTES) {
      throw new Error('El snapshot supera el límite seguro de 512 KiB para outputs entre jobs. No se publicó.');
    }
    const delimiter = `snapshot_${process.pid}_${Date.now()}`;
    appendFileSync(outputPath, `snapshot<<${delimiter}\n${serialized}\n${delimiter}\n`, 'utf8');
    console.log(`Snapshot validado y preparado: ${packageCount} paquetes, ${projects.length} proyectos.`);
    return;
  }

  throw new Error('Indica --dry-run o --github-output.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
