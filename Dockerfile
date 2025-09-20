# AISecetary/Dockerfile

# --- Base Stage ---
# Use a stable Node.js version on a lightweight OS
FROM node:20-alpine AS base
WORKDIR /usr/src/app
# Install pnpm globally within the container
RUN npm install -g pnpm

# --- Dependencies Stage ---
# This stage only installs dependencies, it's cached by Docker for faster rebuilds
FROM base AS deps
WORKDIR /usr/src/app
# Copy manifest files
COPY package.json pnpm-lock.yaml ./
# Copy workspace manifests to leverage pnpm's workspace support
COPY backend/package.json ./backend/
COPY extension/package.json ./extension/
COPY infra/package.json ./infra/
COPY shared/package.json ./shared/
# Install all dependencies for all workspaces
RUN pnpm install --frozen-lockfile

# --- Build Stage ---
# This stage builds the TypeScript code into JavaScript
FROM base AS builder
WORKDIR /usr/src/app
# Copy dependencies from the 'deps' stage and the rest of the source code
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY . .
# Run the build script from your package.json
RUN pnpm build

# --- Runner Stage ---
# This is the final, lightweight container that will run the application
FROM base AS runner
WORKDIR /usr/src/app
# Copy only the compiled code and production dependencies
COPY --from=builder /usr/src/app/dist ./dist
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY package.json ./

# Expose the port the application will run on
EXPOSE 4000
# The command to start the application from the compiled code
CMD ["node", "dist/backend/index.js"] 