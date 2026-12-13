# backstage-app

boykush の catalog を出す Backstage の app。`@backstage/create-app` が作った雛形を build して `ghcr.io/boykush/backstage-app` に置き、infrastructure-as-code がそれをデプロイする。

## create-app との差分

公式 image（`ghcr.io/backstage/backstage`）は create-app の出力そのままで、plugin を足せない。この repo が雛形から変えているのは次だけで、それ以外は create-app のまま保つ。

- `packages/backend/src/index.ts` に `@backstage/plugin-catalog-backend-module-ai-model` を足し、AiResource kind を使えるようにしている。
- `packages/backend/src/index.ts` に `@backstage/plugin-catalog-backend-module-github` を足し、各 repo の `catalog-info.yaml` を GitHub Discovery で取り込めるようにしている。
- Tech Insights（`@backstage-community/plugin-tech-insights*`）を足し、各 repository の main の CI が通っているかを `/tech-insights` に一覧する。fact は `packages/backend/src/modules/mainCiFactRetriever.ts` が GitHub の check runs から集め、周期とチェックは `app-config.yaml` の `techInsights` が持つ。GitHub App に Checks の read 権限が要る。
- 雛形の plugin のうち、catalog を読むだけのこの app に要らないものを外している（scaffolder、catalog-import、notifications、signals、proxy、設定を backend に保存する user-settings）。画面の設定はブラウザに残る。
- パッケージ管理を Yarn から pnpm に替えている。Backstage の CLI は Yarn 前提で、backend の build が `yarn` と `yarn.lock` を名指しするので、`patches/` の patch で読み替える。supply chain 対策の設定と版の上書きは `pnpm-workspace.yaml` が持つ。
- `packages/backend/Dockerfile` に Python と MkDocs（`techdocs-requirements.txt`）を足している。TechDocs を backend の中で build するため（cluster の Pod には Docker が無い）。
- `packages/app/package.json` に `backstage-plugin-techdocs-addon-mermaid` を足し、TechDocs の mermaid の図をブラウザで描くようにしている。`app.packages: all` が依存から見つけるので、`App.tsx` には書かない。
- `agent-plugins/` に [Agent Plugins](https://agent-plugins.org/specification) の形の plugin を置き、この repo から配る。中身は各 plugin の `plugin.json` が持つ。`plugins/` は Backstage の plugin の workspace（`package.json` の `workspaces`）なので使わない。
- 雛形の `catalog-info.yaml`（create-app が作る仮のもの）は置かない。root の `catalog-info.yaml` は、この repo を boykush の catalog に載せる本物で、github-management から移したもの。

## 開発

```sh
mise install
pnpm install
pnpm start
```

`pnpm` を PATH に置くのは、`mise.toml` が有効にする corepack。版は `package.json` の `packageManager` が hash 付きで持つ。

## 更新

依存は Renovate の PR で上げる。`backstage-cli versions:bump` は `yarn.lock` を読むので使えない。create-app の雛形の変化は自動では入らないので、[upgrade-helper](https://backstage.github.io/upgrade-helper/) で版の間の差分を見て取り込む。
