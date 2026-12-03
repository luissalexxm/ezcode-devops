FROM mongo:7.0
# Todo .js/.sh dentro de esta carpeta se ejecuta SOLO la primera vez (cuando /data/db esta vacio)
COPY init/ /docker-entrypoint-initdb.d/
EXPOSE 27017
