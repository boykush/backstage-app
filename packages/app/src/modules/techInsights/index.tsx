import techInsightsPlugin from '@backstage-community/plugin-tech-insights/alpha';
import { TechInsightsScorecardPage } from '@backstage-community/plugin-tech-insights';
import { compatWrapper } from '@backstage/core-compat-api';
import type { FrontendFeature } from '@backstage/frontend-plugin-api';

// The default list view pages by 5 with no config to change it; the badge
// view pages by 15 (up to 100), so every repository fits on one page.
export const techInsightsPage: FrontendFeature =
  techInsightsPlugin.withOverrides({
    extensions: [
      techInsightsPlugin.getExtension('page:tech-insights').override({
        params: {
          loader: async () =>
            compatWrapper(<TechInsightsScorecardPage badge dense />),
        },
      }),
    ],
  });
