# catalog-remote-mcp

boykush の catalog——repo をまたいで作用する関係——を引くための remote MCP サーバーへの参照と、その entity と TechDocs の書き方を持つ skill を束ねた plugin。[Agent Plugins](https://agent-plugins.org/specification) の形で書く。名前の `remote` は他の plugin に合わせたもので、手元で Backstage を立てる経路は用意していない。

サーバー名は `catalog`。tool は `mcp__catalog__*` として見え、名前に出所の plugin（`catalog.` / `search.` / `techdocs.`）が付く。一覧はサーバーの `tools/list` が正。読み取りだけで、entity を登録・削除する action は配信側で出していない。

## 配る中身

- `mcp.json` の、`https://catalog-mcp.boykush.com/mcp` への参照
- skill `catalog-entity`（`skills/catalog-entity/`）——entity と TechDocs の書き方の決まり

サーバーの実体はいくつかの repo に分かれている。

- **中身** は各 repo の root の `catalog-info.yaml` と、どの repo にも属さない entity を持つ [github-management](https://github.com/boykush/github-management) の `catalog/`。Backstage が GitHub Discovery で default branch から読むので、引けるのは **main に push 済みのもの**
- **MCP を出す仕組み** はこの repo の build（`@backstage/plugin-mcp-actions-backend`）
- **動く場所** は [infrastructure-as-code](https://github.com/boykush/infrastructure-as-code) の `applications/backstage/`
- **外向きの hostname と path** は infrastructure-as-code の `applications/agentgateway/config.yaml`。URL が変わるならここが先に変わり、`mcp.json` が後を追う
- **認証** は infrastructure-as-code の `terraform/access.tf`。前段の Cloudflare Access が token を出し、agentgateway がそれを確かめる。初回だけ `/mcp` から GitHub でログインする

## 何のために引くか

repo の中だけを見て「この変更はここで閉じている」と判断しないため。全 repo に配られる設定、決定の適用範囲、MCP サーバーの提供元と利用先が entity と関係として入っているので、**着手前に「誰に届くか」を聞ける**。entity の書き方の決まりは skill `catalog-entity` が持つ。

## 使う

Agent Plugin として、この repo のこのディレクトリを `catalog-remote-mcp--v<version>` の tag で引く。版は `plugin.json` の `version` が持ち、main に入ると [boykush/workflows](https://github.com/boykush/workflows) の agent-plugins が tag を打つ。

隣の `apm.yml` は、apm がこの plugin を Claude と Codex へ展開するための中継ぎで、同じ workflow が `plugin.json` と `mcp.json` から書く。`skills/` は apm が自分で拾う。手では直さない。

## 引っかかり所

- クラスタは毎晩 01:37〜06:37 JST に落ちる。その間は Cloudflare が 530 を返す。catalog を見たいだけなら Backstage の UI（`https://backstage.boykush.com`、Cloudflare Access のワンタイム PIN）か、各 repo の `catalog-info.yaml` を直接読む
