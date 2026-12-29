# Der Spielserver als dauerhaft laufender Prozess. Anleitung: boxspiel/README.md, "Run the game server on its own".
# Liegt absichtlich nicht im Ordner boxspiel: Vercel baut Dockerfiles aus dem Projektordner sonst womöglich selbst.
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
COPY boxspiel/package.json boxspiel/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY boxspiel .
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/healthz`).then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
