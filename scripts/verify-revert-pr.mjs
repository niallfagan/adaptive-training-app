import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const shaPattern = /^[0-9a-f]{40}$/;
const boundaries = new Set(['hosting', 'functions', 'firestore-rules', 'firestore-indexes']);

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
}

function classifyPath(path) {
  if (path === 'firestore.rules') return 'firestore-rules';
  if (path === 'firestore.indexes.json') return 'firestore-indexes';
  if (path.startsWith('functions/')) return 'functions';
  if (path.startsWith('shared/')) return 'shared-runtime';
  if (path.startsWith('docs/') || path === 'README.md' || path === 'CHANGELOG.md' || path === 'AGENTS.md') return 'documentation';
  if (path.startsWith('.github/') || path.startsWith('scripts/') || path === 'firebase.json') return 'deployment-control';
  return 'hosting';
}

function validateSha(value, label) {
  if (!shaPattern.test(value ?? '')) throw new Error(`${label} must be a full 40-character lowercase SHA.`);
  return value;
}

export function verifyRevertPullRequest({root = '.', baseSha, headSha, revertedSha, boundary}, runGit = git) {
  validateSha(baseSha, 'Base SHA');
  validateSha(headSha, 'Head SHA');
  validateSha(revertedSha, 'Reverted SHA');
  if (!boundaries.has(boundary)) throw new Error(`Unsupported deployment boundary: ${boundary}.`);

  if (runGit(root, 'merge-base', baseSha, headSha) !== baseSha) {
    throw new Error('Revert PR head is not based directly on the supplied current-main SHA.');
  }
  const parents = runGit(root, 'show', '-s', '--format=%P', headSha).split(/\s+/).filter(Boolean);
  if (parents.length !== 1 || parents[0] !== baseSha) {
    throw new Error('Revert PR must contain exactly one non-merge revert commit directly above current main.');
  }
  try {
    runGit(root, 'merge-base', '--is-ancestor', revertedSha, baseSha);
  } catch {
    throw new Error('Reverted SHA is not an ancestor of the supplied current-main SHA.');
  }
  const revertedParents = runGit(root, 'show', '-s', '--format=%P', revertedSha).split(/\s+/).filter(Boolean);
  if (revertedParents.length !== 1) {
    throw new Error('Reverted SHA must be a single-parent commit; merge and root-commit recovery require owner review.');
  }
  let expectedTree;
  try {
    expectedTree = runGit(
      root,
      'merge-tree',
      '--write-tree',
      '--no-messages',
      '--merge-base',
      revertedSha,
      baseSha,
      revertedParents[0],
    );
  } catch {
    throw new Error('Reverted SHA cannot be cleanly reverted from the supplied current-main base.');
  }
  const candidateTree = runGit(root, 'show', '-s', '--format=%T', headSha);
  if (!/^[0-9a-f]{40,64}$/.test(expectedTree) || candidateTree !== expectedTree) {
    throw new Error('Revert PR tree does not exactly match Git\'s clean revert result from the supplied base.');
  }

  const message = runGit(root, 'show', '-s', '--format=%B', headSha);
  if (!message.includes(`This reverts commit ${revertedSha}.`)) {
    throw new Error('Head commit does not contain Git\'s exact full-SHA revert trailer.');
  }
  const candidatePaths = runGit(root, 'diff', '--name-only', baseSha, headSha).split(/\r?\n/).filter(Boolean);
  const sourcePaths = runGit(root, 'diff-tree', '--no-commit-id', '--name-only', '-r', revertedSha).split(/\r?\n/).filter(Boolean);
  if (candidatePaths.length === 0) throw new Error('Revert PR has no changed files.');
  const candidateSet = [...new Set(candidatePaths)].sort();
  const sourceSet = [...new Set(sourcePaths)].sort();
  if (JSON.stringify(candidateSet) !== JSON.stringify(sourceSet)) {
    throw new Error('Revert PR changed-file set does not exactly match the reverted commit.');
  }

  const classifications = candidatePaths.map(path => ({path, classification: classifyPath(path)}));
  const prohibited = classifications.filter(item => item.classification !== boundary && item.classification !== 'documentation');
  if (prohibited.length) {
    throw new Error(`Revert crosses the selected ${boundary} boundary: ${prohibited.map(item => `${item.path} (${item.classification})`).join(', ')}.`);
  }
  if (!classifications.some(item => item.classification === boundary)) {
    throw new Error(`Revert does not change any ${boundary} deployment file.`);
  }
  return {status: 'success', boundary, baseSha, headSha, revertedSha, paths: candidatePaths};
}

function parseArguments(argv) {
  const options = {root: '.'};
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || value === undefined) throw new Error(`Invalid argument near ${key ?? 'end of command'}.`);
    options[key.slice(2).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
  }
  return options;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const report = verifyRevertPullRequest(parseArguments(process.argv.slice(2)));
    console.log(JSON.stringify(report));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
