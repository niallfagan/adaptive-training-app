import {appendFileSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const deploymentOutcomes = new Set(['success', 'failure', 'cancelled']);
const successfulSmokeFields = [
  'attempts',
  'gitSha',
  'schemaVersion',
  'status',
  'target',
  'workflowRunAttempt',
  'workflowRunId',
].sort();

function normalizedDeploymentStatus(outcome) {
  if (!outcome || outcome === 'skipped') return 'not-run';
  return deploymentOutcomes.has(outcome) ? outcome : 'unknown';
}

function failedSmoke(verificationOutcome, stepOutcome, details = {}) {
  return {
    status: 'failure',
    verificationOutcome,
    stepOutcome: stepOutcome || 'missing',
    ...details,
  };
}

export function normalizeSmokeEvidence({component, stepOutcome, evidence, expected}) {
  if (component !== 'hosting') return {status: 'not-applicable'};
  if (!evidence || evidence.kind === 'missing') {
    return failedSmoke('missing-smoke-record', stepOutcome, {
      error: 'Hosting smoke evidence file was not produced.',
    });
  }
  if (evidence.kind === 'malformed') {
    return failedSmoke('malformed-smoke-record', stepOutcome, {
      error: evidence.error || 'Hosting smoke evidence is not valid JSON.',
    });
  }

  const value = evidence.value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return failedSmoke('malformed-smoke-record', stepOutcome, {
      error: 'Hosting smoke evidence is not a JSON object.',
    });
  }
  if (stepOutcome !== 'success') {
    return failedSmoke('smoke-step-not-successful', stepOutcome, {
      reportedStatus: typeof value.status === 'string' ? value.status : 'missing',
      error: typeof value.error === 'string' && value.error
        ? value.error
        : `Hosting smoke step outcome was ${stepOutcome || 'missing'}.`,
    });
  }
  if (value.status !== 'success') {
    return failedSmoke('smoke-result-not-successful', stepOutcome, {
      reportedStatus: typeof value.status === 'string' ? value.status : 'missing',
      error: typeof value.error === 'string' && value.error
        ? value.error
        : `Hosting smoke reported ${typeof value.status === 'string' ? value.status : 'a missing status'}.`,
    });
  }

  const fields = Object.keys(value).sort();
  const validStructure = JSON.stringify(fields) === JSON.stringify(successfulSmokeFields)
    && value.schemaVersion === 1
    && Number.isInteger(value.attempts)
    && value.attempts >= 1
    && typeof value.target === 'string'
    && value.target.startsWith('https://')
    && value.gitSha === expected.gitSha
    && value.workflowRunId === expected.workflowRunId
    && value.workflowRunAttempt === expected.workflowRunAttempt;
  if (!validStructure) {
    return failedSmoke('malformed-or-mismatched-success-record', stepOutcome, {
      reportedStatus: 'success',
      error: 'Hosting smoke success evidence has invalid fields or does not match the deployment identity.',
    });
  }
  return value;
}

export function createDeploymentRecord(environment, evidence) {
  const deploymentStatus = normalizedDeploymentStatus(environment.DEPLOY_OUTCOME);
  const smoke = normalizeSmokeEvidence({
    component: environment.AUDIT_COMPONENT,
    stepOutcome: environment.SMOKE_OUTCOME,
    evidence,
    expected: {
      gitSha: environment.AUDIT_SHA,
      workflowRunId: environment.AUDIT_RUN_ID,
      workflowRunAttempt: environment.AUDIT_RUN_ATTEMPT,
    },
  });
  const status = deploymentStatus !== 'success'
    ? deploymentStatus
    : environment.AUDIT_COMPONENT === 'hosting' && smoke.status !== 'success'
      ? 'verification-failed'
      : 'success';

  return {
    actor: environment.AUDIT_ACTOR,
    project: environment.AUDIT_PROJECT,
    projectNumber: environment.AUDIT_PROJECT_NUMBER,
    component: environment.AUDIT_COMPONENT,
    workflow: environment.AUDIT_WORKFLOW,
    workflowRunId: environment.AUDIT_RUN_ID,
    workflowRunAttempt: environment.AUDIT_RUN_ATTEMPT,
    gitSha: environment.AUDIT_SHA,
    commitMessage: environment.AUDIT_COMMIT_MESSAGE,
    boundary: environment.AUDIT_BOUNDARY,
    startedAt: environment.DEPLOYMENT_STARTED_AT,
    endedAt: environment.AUDIT_ENDED_AT,
    deploymentStatus,
    smoke,
    status,
    target: environment.AUDIT_TARGET,
    rollback: 'Create and validate a governed revert PR from current main, merge only with separate authority, then dispatch the matching focused workflow for the resulting exact current-main SHA.',
  };
}

function readSmokeEvidence(path) {
  if (!existsSync(path)) return {kind: 'missing'};
  try {
    return {kind: 'parsed', value: JSON.parse(readFileSync(path, 'utf8'))};
  } catch (error) {
    return {kind: 'malformed', error: error instanceof Error ? error.message : String(error)};
  }
}

function writeSummary(record, summaryPath) {
  appendFileSync(summaryPath, [
    '## Production deployment record',
    `- Actor: ${record.actor}`,
    `- Project: ${record.project} (${record.projectNumber})`,
    `- Component: ${record.component}`,
    `- Workflow run: ${record.workflowRunId} (attempt ${record.workflowRunAttempt})`,
    `- Git SHA: ${record.gitSha}`,
    `- Commit: ${record.commitMessage}`,
    `- Boundary: ${record.boundary}`,
    `- Started: ${record.startedAt}`,
    `- Ended: ${record.endedAt}`,
    `- Deployment status: ${record.deploymentStatus}`,
    `- Smoke status: ${record.smoke.status}`,
    `- Smoke verification outcome: ${record.smoke.verificationOutcome ?? 'success-or-not-applicable'}`,
    `- Overall status: ${record.status}`,
    `- Target: ${record.target}`,
    `- Rollback: ${record.rollback}`,
    '',
  ].join('\n'));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const record = createDeploymentRecord(process.env, readSmokeEvidence('hosting-smoke-record.json'));
  writeFileSync('deployment-record.json', `${JSON.stringify(record)}\n`);
  writeSummary(record, process.env.GITHUB_STEP_SUMMARY);
}
