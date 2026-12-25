FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY environment/ ./environment/
COPY solution/ ./solution/
COPY tests/ ./tests/
COPY task.md README.md SOURCES.md MILESTONES.md DEPENDENCIES.md CHECKPOINTS.md ./trial_log.md ./anti_cheat_audit.md ./uniqueness.json ./uniqueness.sha256 ./
CMD ["npm", "test"]
