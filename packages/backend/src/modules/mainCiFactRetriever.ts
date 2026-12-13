import {
  coreServices,
  createBackendModule,
} from '@backstage/backend-plugin-api';
import { CATALOG_FILTER_EXISTS } from '@backstage/catalog-client';
import { getCompoundEntityRef } from '@backstage/catalog-model';
import {
  DefaultGithubCredentialsProvider,
  ScmIntegrations,
} from '@backstage/integration';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';
import {
  FactRetriever,
  TechInsightFact,
  techInsightsFactRetrieversExtensionPoint,
} from '@backstage-community/plugin-tech-insights-node';

const SOURCE = 'backstage.io/source-location';
const BRANCH = 'main';
const FAILED = new Set([
  'failure',
  'timed_out',
  'cancelled',
  'action_required',
  'startup_failure',
]);

type CheckRun = { status: string; conclusion: string | null };

function summarize(runs: CheckRun[]): string {
  if (runs.length === 0) return 'none';
  if (runs.some(r => r.conclusion && FAILED.has(r.conclusion))) {
    return 'failure';
  }
  if (runs.some(r => r.status !== 'completed')) return 'pending';
  return 'success';
}

export default createBackendModule({
  pluginId: 'tech-insights',
  moduleId: 'main-ci',
  register(env) {
    env.registerInit({
      deps: {
        retrievers: techInsightsFactRetrieversExtensionPoint,
        catalog: catalogServiceRef,
        auth: coreServices.auth,
        config: coreServices.rootConfig,
      },
      async init({ retrievers, catalog, auth, config }) {
        const credentials = DefaultGithubCredentialsProvider.fromIntegrations(
          ScmIntegrations.fromConfig(config),
        );

        const mainCi: FactRetriever = {
          id: 'mainCiRetriever',
          version: '0.1.0',
          title: `CI on ${BRANCH}`,
          description: `GitHub check runs on the latest commit of ${BRANCH}`,
          entityFilter: [{ kind: 'component' }],
          schema: {
            mainCiConclusion: {
              type: 'string',
              description: 'success / failure / pending / none',
            },
            mainCiPassing: {
              type: 'boolean',
              description: `Every check run on ${BRANCH} passed`,
            },
          },
          handler: async ({ logger }) => {
            const { items } = await catalog.getEntities(
              {
                filter: {
                  kind: 'component',
                  [`metadata.annotations.${SOURCE}`]: CATALOG_FILTER_EXISTS,
                },
              },
              { credentials: await auth.getOwnServiceCredentials() },
            );
            const facts: TechInsightFact[] = [];
            for (const entity of items) {
              const slug = entity.metadata.annotations![SOURCE].match(
                /^url:https:\/\/github\.com\/([^/]+\/[^/]+)/,
              )?.[1];
              if (!slug) continue;
              try {
                const { headers } = await credentials.getCredentials({
                  url: `https://github.com/${slug}`,
                });
                const res = await fetch(
                  `https://api.github.com/repos/${slug}/commits/${BRANCH}/check-runs?per_page=100`,
                  {
                    headers: {
                      ...headers,
                      Accept: 'application/vnd.github+json',
                    },
                  },
                );
                if (!res.ok) {
                  logger.warn(`check-runs for ${slug}: HTTP ${res.status}`);
                  continue;
                }
                const body = (await res.json()) as { check_runs: CheckRun[] };
                const conclusion = summarize(body.check_runs);
                facts.push({
                  entity: getCompoundEntityRef(entity),
                  facts: {
                    mainCiConclusion: conclusion,
                    mainCiPassing: conclusion === 'success',
                  },
                });
              } catch (e) {
                logger.warn(`check-runs for ${slug}: ${e}`);
              }
            }
            return facts;
          },
        };

        retrievers.addFactRetrievers({ mainCiRetriever: mainCi });
      },
    });
  },
});
