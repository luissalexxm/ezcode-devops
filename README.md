# EZcode DevOps: CRUD REST y GraphQL en contenedores con MongoDB y Kubernetes

## 1. Contexto del proyecto

**EZcode** es una plataforma web que conecta alumnos con profesores de programación. Los profesores publican cursos y los alumnos se inscriben. Para este trabajo tomamos la entidad central de la plataforma, el **curso** (`Course`), y construimos un **CRUD** (Create, Read, Update, Delete) sobre ella con dos arquitecturas de API para poder compararlas:

| | REST | GraphQL |
|---|---|---|
| Tecnología | Node.js + Express + Mongoose | Node.js + Express + `graphql-http` + Mongoose |
| Puerto local | `3000` | `4000` |
| Endpoints | Uno por recurso y verbo (`GET/POST/PUT/DELETE /api/courses`) | Uno solo: `POST /graphql` |
| Qué datos devuelve | Siempre el recurso completo | Solo los campos que el cliente pide |
| Esquema / contrato | Implícito (documentación) | Explícito y consultable (introspección) |

Ambas APIs leen y escriben en la misma base de datos **MongoDB** (no relacional), colección `courses` de la base `ezcode`. Todo se empaqueta en imágenes Docker y, en la Parte 2, se despliega en **Kubernetes** con alta disponibilidad.

## 2. Equipo

| Integrante | Rol |
|---|---|
| [Nombre del ingeniero 1] | [por definir] |
| [Nombre del ingeniero 2] | [por definir] |
| [Nombre del ingeniero 3] | [por definir] |

Materia: [nombre de la materia] · Profesor: [nombre] · Fecha: diciembre 2026

## 3. Estructura de archivos

```
ezcode-devops/
├── docker-compose.yml          # Levanta mongo + rest-api + graphql-api en red local
├── rest-api/
│   ├── Dockerfile
│   ├── server.js               # API REST (CRUD + /health)
│   ├── models/Course.js        # Esquema Mongoose
│   └── package.json
├── graphql-api/
│   ├── Dockerfile
│   ├── server.js               # API GraphQL (schema, queries, mutations)
│   ├── models/Course.js
│   └── package.json
├── mongo/
│   ├── Dockerfile              # Imagen de MongoDB con datos iniciales
│   └── init/01-seed.js         # Inserta 6 cursos en ezcode.courses
├── k8s/
│   └── ezcode.yaml             # Despliegue completo en Kubernetes (Parte 2)
└── postman/
    └── EZcode.postman_collection.json   # Pruebas REST y GraphQL
```

## 4. Parte 1: probar las imágenes localmente con Docker Desktop

**Requisitos:** Docker Desktop en ejecución y Postman.

### Opción A: Docker Compose (recomendada)

```bash
git clone <URL-DEL-REPOSITORIO>
cd ezcode-devops
docker compose up --build -d
docker compose ps          # los 3 contenedores deben estar "running" / "healthy"
```

Para ver los logs: `docker compose logs -f`. Para apagar: `docker compose down`.

> Los datos iniciales se cargan **solo la primera vez** (cuando el volumen está vacío). Para borrar todo y volver a sembrar: `docker compose down -v`.

### Opción B: Dockerfiles con `docker network`

```bash
docker network create ezcode-net

docker build -t ezcode-mongo:1.0       ./mongo
docker build -t ezcode-rest-api:1.0    ./rest-api
docker build -t ezcode-graphql-api:1.0 ./graphql-api

docker run -d --name mongo --network ezcode-net -v ezcode-mongo-data:/data/db -p 27017:27017 ezcode-mongo:1.0
docker run -d --name rest-api --network ezcode-net -e MONGO_URI=mongodb://mongo:27017/ezcode -p 3000:3000 ezcode-rest-api:1.0
docker run -d --name graphql-api --network ezcode-net -e MONGO_URI=mongodb://mongo:27017/ezcode -e PORT=4000 -p 4000:4000 ezcode-graphql-api:1.0
```

Si un contenedor ya estaba corriendo sin red: `docker network connect ezcode-net <contenedor>`.
Limpieza: `docker rm -f mongo rest-api graphql-api && docker network rm ezcode-net && docker volume rm ezcode-mongo-data`.

### Pruebas en Postman

Importa `postman/EZcode.postman_collection.json`. Trae dos carpetas (**REST** y **GraphQL**) con las 4 operaciones del CRUD. Ejecuta primero *CREATE*, que guarda el `id` nuevo en la variable `course_id`, y después *UPDATE* y *DELETE*.

**REST** (`http://localhost:3000`)

| Operación | Método y ruta | Cuerpo (JSON) |
|---|---|---|
| Salud | `GET /health` | |
| Listar | `GET /api/courses` (opcional `?categoria=Python`) | |
| Obtener uno | `GET /api/courses/:id` | |
| Crear | `POST /api/courses` | `{"nombre":"Node.js","categoria":"JavaScript","profesor":"Ana","precio":250}` |
| Actualizar | `PUT /api/courses/:id` | `{"precio":199,"rating":4.7}` |
| Eliminar | `DELETE /api/courses/:id` | |

**GraphQL** (`http://localhost:4000/graphql`, método `POST`, en Postman: *New > GraphQL*)

```graphql
# Leer: solo se piden 3 campos
query { courses { id nombre precio } }

# Leer uno
query { course(id: "65f000000000000000000001") { nombre temas { titulo tipo } } }

# Crear
mutation { createCourse(input: { nombre: "Node.js", categoria: "JavaScript", profesor: "Ana", precio: 250 }) { id nombre } }

# Actualizar
mutation { updateCourse(id: "<ID>", input: { precio: 199 }) { id precio } }

# Eliminar
mutation { deleteCourse(id: "<ID>") }
```

Categorías válidas: `JavaScript`, `Python`, `Html`, `Java`, `SQL`, `CSharp`.

## 5. Parte 2: despliegue en Kubernetes (Docker Desktop)

### Arquitectura

| Recurso | Réplicas | Servicio |
|---|---|---|
| `Deployment rest-api` | 2 | `NodePort 30030` |
| `Deployment graphql-api` | 2 | `NodePort 30040` |
| `StatefulSet mongo` (replica set `rs0`) | 3 | `Service headless mongo` |
| `Job mongo-init-rs` | 1 (una sola vez) | Inicia el replica set y carga los datos |

MongoDB usa un **replica set de 3 miembros**. Si dos pods de MongoDB fueran instancias independientes detrás de un mismo Service, cada escritura caería en una u otra y los datos quedarían distintos. Con el replica set hay un primario que recibe las escrituras y los secundarios las copian. Si el primario cae, los demás eligen uno nuevo. Para esa elección hacen falta al menos 3 miembros, por eso son 3.

### Requisitos

1. Docker Desktop con Kubernetes habilitado (*Settings > Kubernetes > Enable Kubernetes*).
2. Las imágenes construidas localmente (Parte 1, paso `docker compose build` o `docker build`).

```bash
kubectl config use-context docker-desktop
docker compose build          # crea ezcode-mongo:1.0, ezcode-rest-api:1.0, ezcode-graphql-api:1.0
```

### Desplegar

```bash
kubectl apply -f k8s/ezcode.yaml
kubectl -n ezcode get pods -w          # esperar a que todo esté Running (Ctrl+C para salir)
kubectl -n ezcode get jobs             # mongo-init-rs debe terminar en Complete 1/1
kubectl -n ezcode get deploy,sts,svc   # rest-api 2/2, graphql-api 2/2, mongo 3/3
```

El primer arranque tarda 1 o 2 minutos. Los pods de las APIs reintentan la conexión hasta que el replica set esté listo.

### Probar las APIs

- REST: `http://localhost:30030/api/courses`
- GraphQL: `http://localhost:30040/graphql`

En la colección de Postman cambia las variables `rest_url` a `http://localhost:30030` y `gql_url` a `http://localhost:30040`.

### Demostrar la alta disponibilidad

```bash
# 1) Balanceo: repite varias veces y observa el campo "pod" (cambia entre las 2 réplicas)
curl http://localhost:30030/health

# 2) Autorreparación: borra un pod de la API y sigue respondiendo
kubectl -n ezcode get pods
kubectl -n ezcode delete pod <nombre-de-un-pod-rest-api>
curl http://localhost:30030/api/courses

# 3) Escalado
kubectl -n ezcode scale deployment rest-api --replicas=3

# 4) Falla del primario de MongoDB: borra mongo-0 y las APIs siguen funcionando
kubectl -n ezcode delete pod mongo-0
curl http://localhost:30030/api/courses
```

### Limpieza

```bash
kubectl delete -f k8s/ezcode.yaml     # borra el namespace completo (incluye los volúmenes)
```

### Problemas comunes

| Síntoma | Solución |
|---|---|
| `ErrImagePull` / `ImagePullBackOff` | La imagen no existe localmente. Ejecuta `docker images \| grep ezcode`. Si Docker Desktop usa el modo *kind*, activa *Use containerd for pulling and storing images* y reconstruye. |
| Pods de API en `0/1 Ready` | MongoDB aún no está listo. Revisa `kubectl -n ezcode logs job/mongo-init-rs`. |
| Quieres reiniciar con datos limpios | `kubectl delete -f k8s/ezcode.yaml` y vuelve a aplicar. |

## 6. Conclusiones del equipo

> Borrador. Ajusten estas conclusiones con lo que cada quien vivió durante el proyecto.

1. **REST vs GraphQL.** REST fue más simple de implementar y de probar: cada operación tiene su ruta y su verbo HTTP. GraphQL pidió definir un esquema con tipos y resolvers, pero a cambio el cliente decide qué campos recibe (por ejemplo, listar solo `id nombre precio`) y consulta los datos anidados (`temas`) en una sola petición. En REST el endpoint devuelve siempre el recurso completo.
2. **Contenedores.** Las imágenes hacen que el proyecto se pueda clonar y ejecutar igual en cualquier equipo con un solo comando. Evitan el "en mi máquina sí funciona" y permiten dar de alta la base de datos con datos iniciales sin instalar MongoDB.
3. **Kubernetes y alta disponibilidad.** Tener 2 réplicas por API mantiene el servicio activo si un pod falla, y el Service reparte las peticiones entre ellas. Al borrar un pod, Kubernetes crea otro automáticamente.
4. **Los datos son lo más difícil de replicar.** Replicar las APIs es fácil porque no guardan estado, pero replicar la base de datos no. Por eso usamos un replica set de MongoDB con 3 miembros en lugar de simplemente 2 pods iguales.
5. **Lecciones prácticas.** Los reintentos de conexión y los *health checks* (`/health`) son necesarios en un sistema distribuido, porque los servicios no siempre arrancan en orden. Aprendimos también a separar la configuración (variables de entorno) del código.
