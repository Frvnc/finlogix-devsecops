# Imagen oficial de nginx sin privilegios: corre como uid 101 y escucha en 8080
FROM nginxinc/nginx-unprivileged:stable-alpine

# La plantilla se procesa con envsubst al arrancar (BACKEND_URL)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY public/ /usr/share/nginx/html/

EXPOSE 8080
