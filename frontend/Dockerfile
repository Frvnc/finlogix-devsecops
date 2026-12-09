# Imagen oficial de nginx sin privilegios: corre como uid 101 y escucha en 8080.
# Version fija (no "stable-alpine"): la rama stable 1.30.6 arrastra CVEs CRITICAL de nginx sin
# imagen parcheada publicada (CVE-2026-113425, CVE-2026-121810, CVE-2026-123007); 1.31.7 no las tiene.
FROM nginxinc/nginx-unprivileged:1.31.7-alpine

# Parches de seguridad del SO en el build (ej. brotli CVE-2026-111497). nginx viene fijado en
# /etc/apk/world, por eso se corrige via version de imagen y no via apk. Se vuelve a uid 101 despues.
USER root
RUN apk upgrade --no-cache
USER 101

# La plantilla se procesa con envsubst al arrancar (BACKEND_URL)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/

EXPOSE 8080
