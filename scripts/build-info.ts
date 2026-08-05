import type {Plugin} from 'vite';

export interface BuildInfo {
  schemaVersion: 1;
  gitSha: string;
  workflowRunId: string;
  workflowRunAttempt: string;
}

const buildEnvironmentKeys = [
  'STRENGTH_AI_BUILD_SHA',
  'STRENGTH_AI_BUILD_RUN_ID',
  'STRENGTH_AI_BUILD_RUN_ATTEMPT',
] as const;

export function buildInfoFromEnvironment(
  environment: NodeJS.ProcessEnv = process.env,
): BuildInfo | null {
  const values = buildEnvironmentKeys.map(key => environment[key]?.trim() ?? '');
  if (values.every(value => value === '')) return null;
  if (values.some(value => value === '')) {
    throw new Error('Production build identity is partially configured. Supply SHA, run ID, and run attempt together.');
  }

  const [gitSha, workflowRunId, workflowRunAttempt] = values;
  if (!/^[0-9a-f]{40}$/.test(gitSha)) {
    throw new Error('Production build SHA must be a full 40-character lowercase Git SHA.');
  }
  if (!/^[1-9][0-9]*$/.test(workflowRunId) || !/^[1-9][0-9]*$/.test(workflowRunAttempt)) {
    throw new Error('Production workflow run ID and attempt must be positive decimal integers.');
  }

  return {schemaVersion: 1, gitSha, workflowRunId, workflowRunAttempt};
}

export function buildInfoPlugin(environment: NodeJS.ProcessEnv = process.env): Plugin {
  return {
    name: 'strength-ai-build-info',
    apply: 'build',
    generateBundle() {
      const buildInfo = buildInfoFromEnvironment(environment);
      if (!buildInfo) return;
      this.emitFile({
        type: 'asset',
        fileName: 'build-info.json',
        source: `${JSON.stringify(buildInfo)}\n`,
      });
    },
  };
}
