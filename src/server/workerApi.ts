// API for the master (M9, only with `filuflow worker`): information, distributing and removing workflows,
// managing credentials (without reading back secret values). Protected by the worker's API key.
import type { FastifyInstance } from 'fastify';
import type { Workflow } from '../types.js';
import { WORKFLOW_ID, type WorkflowManager } from './workflows.js';
import type { LayeredCredentialProvider } from '../credentials/managed.js';
import { asWorkflow } from './editorApi.js';
import { registerCredentialsApi, type OAuthSupport } from './credentialsApi.js';
import type { Logger } from '../logger.js';

export const MASTER_MARKER = 'filuflowMaster';
/** Marker from before the rename to filuflow; files distributed by the master may still carry it */
const LEGACY_MASTER_MARKER = 'flowliteMaster';

export interface WorkerApiOptions {
  version: string;
  webhookBaseUrl: string;
  workflows: () => WorkflowManager;
  credentials?: LayeredCredentialProvider;
  startedAt: Date;
  logger?: Logger;
  oauth?: OAuthSupport;
}

function masterVersion(wf: Workflow): number | undefined {
  const meta = wf.meta as Record<string, unknown> | undefined;
  const marker = (meta?.[MASTER_MARKER] ?? meta?.[LEGACY_MASTER_MARKER]) as { version?: unknown } | undefined;
  return typeof marker?.version === 'number' ? marker.version : undefined;
}

export async function registerWorkerApi(api: FastifyInstance, o: WorkerApiOptions): Promise<void> {
  api.get('/api/worker/info', async () => ({
    mode: 'worker',
    version: o.version,
    webhookBaseUrl: o.webhookBaseUrl,
    startedAt: o.startedAt.toISOString(),
    workflows: o.workflows().list().length,
    credentialsWritable: !!o.credentials,
  }));

  api.get('/api/worker/workflows', async () => ({
    data: o.workflows()
      .list()
      .map((m) => ({
        id: m.workflow.id,
        name: m.workflow.name,
        active: m.active,
        wantsActive: m.wantsActive,
        ...(masterVersion(m.workflow) !== undefined ? { masterVersion: masterVersion(m.workflow) } : {}),
        ...(m.activationError ? { activationError: m.activationError } : {}),
        issues: m.issues.filter((i) => i.severity === 'error').length,
      })),
  }));

  // Create or replace under the master's ID (file <id>.json in the workflow directory)
  api.put('/api/worker/workflows/:id', async (request, reply) => {
    const id = (request.params as { id: string }).id;
    if (!WORKFLOW_ID.test(id)) return reply.code(400).send({ message: 'Invalid workflow ID' });
    const wf = asWorkflow(request.body);
    if (typeof wf === 'string') return reply.code(400).send({ message: wf });
    wf.id = id;
    const m = await o.workflows().upsert(id, wf);
    return {
      id,
      active: m.active,
      wantsActive: m.wantsActive,
      issues: m.issues,
      ...(m.activationError ? { activationError: m.activationError } : {}),
    };
  });

  api.delete('/api/worker/workflows/:id', async (request, reply) => {
    const id = (request.params as { id: string }).id;
    const m = o.workflows().get(id);
    if (!m || m.workflow.id !== id) return reply.code(404).send({ message: 'Workflow not found' });
    await o.workflows().remove(id);
    return reply.code(204).send();
  });

  // Credentials: the same routes as in standalone mode, values are write-only
  await registerCredentialsApi(api, { prefix: '/api/worker/credentials', credentials: o.credentials, workflows: o.workflows, logger: o.logger, oauth: o.oauth });
}
