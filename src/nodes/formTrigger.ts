// Form Trigger, n8n-nodes-base.formTrigger (typeVersion 1, 2, 2.1, 2.2, 2.3)
// Rebuilt after the reference version 1.123.0, packages/nodes-base/nodes/Form/FormTrigger.node.ts, v2/FormTriggerV2.node.ts and
// utils/utils.ts formWebhook: form under /form/<path> (path: path, options.path or webhookId), GET shows the
// page, POST starts the workflow with the input. Basic Auth from v2. Processing happens in the server
// (src/server/webhooks.ts, src/nodes/shared/form.ts); here the node passes the data through.
import type { NodeIssue, NodeType } from './types.js';
import type { ParamSchema } from './params.js';
import type { WorkflowNode } from '../types.js';
import { FORM_TRIGGER_TYPE } from './shared/form.js';
import {
  appendAttributionParam,
  formCustomCssParam,
  formDescriptionParam,
  formFieldsParam,
  formPathParam,
  formRespondModeParam,
  formTitleParam,
  respondWithOptionsParam,
} from './shared/formParams.js';
import { trimChar } from '../text.js';

/** Path like the webhook description: $parameter["path"] || $parameter["options"]?.path || $webhookId */
export function formPath(node: WorkflowNode): string {
  const p = node.parameters as { path?: unknown; options?: { path?: unknown } };
  const raw = (typeof p.path === 'string' && p.path) || (typeof p.options?.path === 'string' && p.options.path) || node.webhookId || '';
  return trimChar(String(raw), '/', 'both');
}

// Parameters like the reference v1/FormTriggerV1.node.ts (v1) and v2/FormTriggerV2.node.ts (v2 to 2.3) with the descriptions from
// common.descriptions.ts (see shared/formParams.ts). V1 has no authentication and only formSubmittedText as an option.
const V1 = { '@version': [1] };
const V2 = { '@version': [{ _cnd: { gte: 2 } }] };
const parameters: ParamSchema[] = [
  {
    name: 'authentication',
    label: 'Authentication',
    type: 'options',
    default: 'none',
    options: [
      { value: 'basicAuth', label: 'Basic Auth' },
      { value: 'none', label: 'None' },
    ],
    show: V2,
  },
  { ...formPathParam, show: { '@version': [{ _cnd: { lte: 2.1 } }] } },
  formTitleParam,
  formDescriptionParam,
  formFieldsParam,
  { ...formRespondModeParam(true), show: { '@version': [{ _cnd: { lte: 2.1 } }] } },
  { ...formRespondModeParam(false), show: { '@version': [{ _cnd: { gte: 2.2 } }] } },
  {
    name: 'formNotice',
    label: "For a custom answer, let the 'Respond to Webhook' node respond with JSON: the key formSubmittedText sets the text shown in the form, the key redirectURL sends users to a URL",
    type: 'notice',
    default: '',
    show: { ...V2, responseMode: ['responseNode'] },
  },
  {
    name: 'addFormPage',
    label: 'Form pages added further down the workflow turn this into a multi-step form',
    type: 'notice',
    default: '',
    show: V2,
  },
  {
    name: 'options',
    label: 'Options',
    type: 'collection',
    default: {},
    addLabel: 'Add Option',
    show: V1,
    hide: { responseMode: ['responseNode'] },
    children: [
      {
        name: 'formSubmittedText',
        label: 'Form Submitted Text',
        type: 'string',
        default: 'Your response has been recorded',
        description: 'Text users see after submitting',
      },
    ],
  },
  {
    name: 'options',
    label: 'Options',
    type: 'collection',
    default: {},
    addLabel: 'Add Option',
    show: V2,
    children: [
      appendAttributionParam,
      { name: 'buttonLabel', label: 'Button Label', type: 'string', default: 'Submit', description: 'Caption of the submit button' },
      { ...formPathParam, required: false, show: { '@version': [{ _cnd: { gte: 2.2 } }] } },
      { ...respondWithOptionsParam, hide: { '/responseMode': ['responseNode'] } },
      {
        name: 'ignoreBots',
        label: 'Ignore Bots',
        type: 'boolean',
        default: false,
        description: 'Whether requests from bots such as crawlers and link previews are ignored',
      },
      {
        name: 'useWorkflowTimezone',
        label: 'Use Workflow Timezone',
        type: 'boolean',
        default: false,
        description: "Whether 'submittedAt' uses the workflow time zone instead of UTC",
        show: { '@version': [2] },
      },
      {
        name: 'useWorkflowTimezone',
        label: 'Use Workflow Timezone',
        type: 'boolean',
        default: true,
        description: "Whether 'submittedAt' uses the workflow time zone instead of UTC",
        show: { '@version': [{ _cnd: { gt: 2 } }] },
      },
      { ...formCustomCssParam, show: { '@version': [{ _cnd: { gt: 2 } }] } },
    ],
  },
];

export const formTriggerNode: NodeType = {
  type: FORM_TRIGGER_TYPE,
  displayName: 'Form Trigger',
  versions: [1, 2, 2.1, 2.2, 2.3],
  parameters,
  isTrigger: true,
  inputs: () => 0,
  outputs: () => 1,
  credentialTypes: (node) => (node.typeVersion > 1 && node.parameters.authentication === 'basicAuth' ? ['httpBasicAuth'] : []),
  validate(node) {
    const issues: NodeIssue[] = [];
    if (!formPath(node)) issues.push({ code: 'node.unsupportedParameter', message: 'Form Trigger needs a path or a webhookId', path: 'parameters.path' });
    for (const key of ['path', 'responseMode']) {
      if (typeof node.parameters[key] === 'string' && (node.parameters[key] as string).startsWith('=')) {
        issues.push({ code: 'webhook.expression', message: `Form Trigger: expressions in the parameter "${key}" are not supported`, path: `parameters.${key}` });
      }
    }
    return issues;
  },
  async execute(ctx) {
    return [ctx.inputs[0]?.length ? ctx.inputs[0] : [{ json: {} }]];
  },
};
