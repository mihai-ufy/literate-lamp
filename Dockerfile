# syntax=docker/dockerfile:1
# Campaign R-4: exact development stack — node 24.13.0, bun 1.4.5, typescript 6.0.3
FROM node:24.13.0
ENV BUN_VERSION=1.4.5
RUN apt-get update && apt-get install -y --no-install-recommends unzip ca-certificates curl \
    && curl -fsSL https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/bun-linux-$(uname -m | sed 's/x86_64/x64/;s/aarch64/aarch64/').zip -o /tmp/bun.zip \
    && unzip -j /tmp/bun.zip -d /usr/local/bin \
    && rm /tmp/bun.zip && apt-get purge -y unzip && apt-get autoremove -y && rm -rf /var/lib/apt/lists/* \
    && bun --version
WORKDIR /app
COPY package.json ./
RUN bun install
COPY . .
RUN bunx tsc --version
