import { createApp } from '@backstage/frontend-defaults';
import catalogPlugin from '@backstage/plugin-catalog/alpha';
import costInsightsPlugin from '@backstage-community/plugin-cost-insights/alpha';
import { navModule } from './modules/nav';
import { homeModule } from './modules/home';
import { costInsightsModule } from './modules/costInsights';

export default createApp({
  features: [
    catalogPlugin,
    costInsightsPlugin,
    costInsightsModule,
    navModule,
    homeModule,
  ],
});
