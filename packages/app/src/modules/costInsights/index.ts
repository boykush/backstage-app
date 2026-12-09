import { costInsightsApiRef } from '@backstage-community/plugin-cost-insights';
import {
  ApiBlueprint,
  configApiRef,
  createFrontendModule,
} from '@backstage/frontend-plugin-api';
import { FormulaCostInsightsClient } from './FormulaCostInsightsClient';
import { readCostFormulas } from './formulas';

// Same id as the plugin's `api:cost-insights`, so this replaces its example client.
const formulaCostInsightsApi = ApiBlueprint.make({
  params: defineParams =>
    defineParams({
      api: costInsightsApiRef,
      deps: { configApi: configApiRef },
      factory: ({ configApi }) =>
        new FormulaCostInsightsClient(readCostFormulas(configApi)),
    }),
});

export const costInsightsModule = createFrontendModule({
  pluginId: 'cost-insights',
  extensions: [formulaCostInsightsApi],
});
