# Build the TypeScript
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# Run: production dependencies, compiled code, the forms and the form stylesheet
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY forms ./forms
COPY assets ./assets
COPY storage ./storage
RUN chown -R node:node /app/storage
USER node
EXPOSE 4000
CMD ["node", "dist/index.js"]
