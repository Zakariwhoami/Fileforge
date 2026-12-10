# Hugging Face Docker Spaces proxy to the port in README (app_port: 7860).
FROM node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer \
    ghostscript \
    fonts-liberation \
    ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Free UID 1000 from the built-in "node" user, then create "user" with it
RUN usermod -u 1001 node && groupmod -g 1001 node \
  && useradd -m -u 1000 user

# Create the app dir as root, hand it to "user", then switch
WORKDIR /home/user/app
RUN chown user:user /home/user/app

COPY --chown=user server/package.json server/package-lock.json ./
USER user
RUN npm ci --omit=dev

COPY --chown=user server/ ./

ENV HOME=/home/user \
    PORT=7860 \
    NODE_ENV=production

EXPOSE 7860
CMD ["node", "server.js"]