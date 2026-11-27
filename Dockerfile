# Generated for Glama / Smithery / Automated Container Checks
FROM node:20-alpine

WORKDIR /app

COPY package.json README.md LICENSE glama.json server.json client_configs.example.json ./
COPY bin ./bin
COPY showcase ./showcase
COPY golden_sandbox_50.json ./golden_sandbox_50.json

RUN npm link

ENTRYPOINT ["veriscope-mcp"]
