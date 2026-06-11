# --- Stage 1: build Angular ---
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# --- Stage 2: nginx ---
FROM nginx:1.27-alpine
RUN apk add --no-cache openssl
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY gen-ssl.sh /docker-entrypoint.d/40-gen-ssl.sh
RUN chmod +x /docker-entrypoint.d/40-gen-ssl.sh
COPY --from=build /app/dist/figghiozzi-casa/browser /usr/share/nginx/html
EXPOSE 80 443
