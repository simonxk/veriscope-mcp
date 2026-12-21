# Generated for Glama / Smithery / Automated Container Checks
FROM node:20-alpine

WORKDIR /app

COPY package.json README.md LICENSE glama.json server.json client_configs.example.json ./
COPY bin ./bin
COPY showcase ./showcase
COPY skills ./skills
COPY integrations ./integrations
COPY examples ./examples
COPY golden_sandbox_50.json ./golden_sandbox_50.json

# Zero-dependency runtime: no `npm install` needed, `npm link` only exposes the
# `veriscope-mcp` / `veriscope-mcp-server` / `veriscope-verify` bin shims.
RUN npm link --no-audit --no-fund

# Run as the unprivileged `node` user shipped by the official node image.
USER node

# Liveness probe for the MCP host: the stdio server has no HTTP surface, so we
# probe the zero-dependency offline verifier CLI instead.
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD ["node", "bin/veriscope-verify.js", "--help"]

ENTRYPOINT ["veriscope-mcp"]
