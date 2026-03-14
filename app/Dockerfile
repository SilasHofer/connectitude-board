FROM node:20-alpine AS base
WORKDIR /app
COPY --chown=node:node package*.json ./
RUN npm install

RUN mkdir -p /app/dist && chown -R node:node /app

USER node



FROM base AS development
COPY --chown=node:node . .

ENV NODE_ENV=development

EXPOSE 4200
CMD ["npm", "start", "--", "--host=0.0.0.0"]



FROM base AS test
USER root

RUN apk add --no-cache \
chromium \
nss \
freetype \
harfbuzz \
ca-certificates \
ttf-freefont \
&& rm -rf /var/cache/apk/* /tmp/*

ENV CHROME_BIN=/usr/bin/chromium-browser

USER node

COPY --chown=node:node . .
ENV NODE_ENV=test

CMD ["npm", "run", "test", "--", "--watch=false", "--browsers=ChromeHeadlessNoSandbox"]



# FROM base AS build
# USER root
# COPY . .
# ENV NODE_ENV=production
# RUN npm run build -- --configuration production


# FROM nginx:alpine AS production
# RUN chown -R nginx:nginx /usr/share/nginx/html && \
#     chown -R nginx:nginx /var/cache/nginx && \
#     chown -R nginx:nginx /var/log/nginx && \
#     touch /var/run/nginx.pid && \
#     chown -R nginx:nginx /var/run/nginx.pid
# COPY --from=build --chown=nginx:nginx /app/dist/frontend/browser /usr/share/nginx/html
# COPY --chown=nginx:nginx nginx.conf /etc/nginx/conf.d/default.conf

# USER nginx
# ENV NODE_ENV=production
# EXPOSE 80
# CMD ["nginx", "-g", "daemon off;"]
