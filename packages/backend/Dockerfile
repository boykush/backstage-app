# This dockerfile builds an image for the backend package.
# It should be executed with the root of the repo as docker context.
#
# Before building this image, be sure to have run the following commands in the repo root:
#
# pnpm install --frozen-lockfile
# pnpm tsc
# pnpm build:backend
#
# Host build steps (pnpm install, pnpm build:backend) must use the same
# Node version as the FROM image below. Mismatched versions break native modules.
#
# Once the commands have been run, you can build the image using `pnpm build-image`
#
# Alternatively, there is also a multi-stage Dockerfile documented here:
# https://backstage.io/docs/deployment/docker#multi-stage-build

FROM node:24-trixie-slim

# Install sqlite3 dependencies. You can skip this if you don't use sqlite3 in the image,
# in which case you should also move better-sqlite3 to "devDependencies" in package.json.
# The upgrade takes Debian's security fixes the base image hasn't been rebuilt with yet:
# the image scan fails on any HIGH that has a fix.
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && \
    apt-get upgrade -y --no-install-recommends && \
    apt-get install -y --no-install-recommends libsqlite3-dev python3 python3-venv && \
    rm -rf /var/lib/apt/lists/*

# MkDocs for TechDocs, which builds docs inside this process rather than in a
# container: the cluster gives the pod no Docker. A venv because Debian refuses
# a system-wide pip install.
ENV VIRTUAL_ENV=/opt/techdocs
ENV PATH="$VIRTUAL_ENV/bin:$PATH"
COPY techdocs-requirements.txt /tmp/
RUN python3 -m venv "$VIRTUAL_ENV" && \
    pip install --no-cache-dir -r /tmp/techdocs-requirements.txt && \
    rm /tmp/techdocs-requirements.txt

# Nothing below runs npm: installs go through pnpm, and native modules build with the
# node-gyp in the app's own dependencies. The npm the base image ships would only carry
# its bundled dependencies, and their vulnerabilities, into the running image.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

# From here on we use the least-privileged `node` user to run the backend.
USER node

# This should create the app dir as `node`.
# If it is instead created as `root` then the `tar` command below will fail: `can't create directory 'packages/': Permission denied`.
# If this occurs, then ensure BuildKit is enabled (`DOCKER_BUILDKIT=1`) so the app dir is correctly created as `node`.
WORKDIR /app

COPY --chown=node:node backstage.json ./

# pnpm refuses a lockfile whose patches it cannot read.
COPY --chown=node:node patches ./patches
# A local stand-in that pnpm-workspace.yaml points a dependency at; the install needs it.
COPY --chown=node:node stubs ./stubs

# This switches many Node.js dependencies to production mode.
ENV NODE_ENV=production

# The manifests come from the source, not from the skeleton.tar.gz the build makes: that one drops
# the app's dependencies, which --frozen-lockfile rejects. They are copied ahead of the bundle so
# a code change doesn't repeat the install.
COPY --chown=node:node pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY --chown=node:node packages/app/package.json ./packages/app/
COPY --chown=node:node packages/backend/package.json ./packages/backend/

# corepack fetches the pnpm that packageManager names and checks it against the hash there.
# Neither its copy nor pnpm's registry metadata is needed at runtime, and the image scan takes
# strings in that metadata for secrets.
RUN --mount=type=cache,target=/home/node/pnpm-store,sharing=locked,uid=1000,gid=1000 \
    corepack pnpm install --filter backend --prod --frozen-lockfile --store-dir /home/node/pnpm-store && \
    rm -rf /home/node/.cache

# This will include the examples, if you don't need these simply remove this line
COPY --chown=node:node examples ./examples

# Then copy the rest of the backend bundle, along with any other files we might want.
COPY --chown=node:node packages/backend/dist/bundle.tar.gz app-config*.yaml ./
RUN tar xzf bundle.tar.gz && rm bundle.tar.gz

CMD ["node", "packages/backend", "--config", "app-config.yaml", "--config", "app-config.production.yaml"]
