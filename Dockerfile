# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder

WORKDIR /app

RUN apk add --no-cache git \
    && git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"

COPY package.json package-lock.json .npmrc ./
COPY patches ./patches

RUN npm ci --engine-strict=false

COPY . .

ARG TELEGRAM_API_ID
ARG TELEGRAM_API_HASH
ARG APP_TITLE="Love Chat"
ARG APP_NAME="Love Chat"
ARG BASE_URL="https://chat.amarantosy.com/"
ARG WS_PROXY_PATH="/tg-ws"
ARG VAPID_KEY=""
ARG COUPLE_ALLOWED_IDS=""
ARG COUPLE_ALLOWED_USERNAMES="amarantosbot,love_diary_pzyzjq_bot,hermes_amarantosyy_bot,collect_amarantos_bot"

ENV TELEGRAM_API_ID=${TELEGRAM_API_ID} \
    TELEGRAM_API_HASH=${TELEGRAM_API_HASH} \
    APP_TITLE=${APP_TITLE} \
    APP_NAME=${APP_NAME} \
    BASE_URL=${BASE_URL} \
    WS_PROXY_PATH=${WS_PROXY_PATH} \
    VAPID_KEY=${VAPID_KEY} \
    COUPLE_ALLOWED_IDS=${COUPLE_ALLOWED_IDS} \
    COUPLE_ALLOWED_USERNAMES=${COUPLE_ALLOWED_USERNAMES} \
    NODE_OPTIONS="--no-experimental-strip-types --max-old-space-size=3072"

RUN npm run build:production

FROM nginxinc/nginx-unprivileged:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health || exit 1
