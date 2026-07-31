# API — Desafío técnico Blip

API RESTful intermedia que expone los 5 repositorios públicos de la organización [takenet](https://github.com/takenet) cuyo lenguaje principal es **C#**, ordenados del más antiguo al más reciente, consumiendo la API pública de GitHub.

Esta API existe para que el chatbot construido en Blip Builder **no consulte GitHub directamente**. La arquitectura es:

```
Blip Builder → esta API → API pública de GitHub
```

## Arquitectura

```
api/
├── src/
│   ├── app.js                          # Construye la app de Express (usado también por los tests)
│   ├── server.js                       # Punto de entrada: levanta el servidor HTTP
│   ├── config/
│   │   └── env.js                      # Carga .env (sin dependencias) y expone la configuración
│   ├── routes/
│   │   ├── health.routes.js            # GET /health
│   │   └── repositories.routes.js      # GET /api/repositories
│   ├── controllers/
│   │   └── repositories.controller.js  # Orquesta la petición HTTP, delega errores
│   ├── services/
│   │   └── repositories.service.js     # Paginación, filtrado, orden, normalización y caché
│   ├── clients/
│   │   └── github.client.js            # Único punto de acceso HTTP a la API de GitHub
│   ├── errors/
│   │   └── app-error.js                # Error tipado con code + statusCode
│   └── middlewares/
│       ├── error-handler.js            # Traduce errores a respuestas JSON
│       └── not-found.js                # Maneja rutas inexistentes (404)
├── tests/
│   ├── repositories.service.test.js    # Tests unitarios del servicio (paginación, filtros, orden, normalización)
│   └── app.test.js                     # Tests de integración HTTP con Supertest (fetch mockeado)
├── .env.example
├── package.json
└── README.md
```

Responsabilidades separadas:

- **`github.client.js`**: hace la petición HTTP a GitHub, aplica headers/timeout, valida que la respuesta sea exitosa y que el cuerpo sea un array. No conoce nada del dominio (C#, carrusel, etc.).
- **`repositories.service.js`**: pagina, filtra por `language === "C#"`, ordena por `created_at`, selecciona los 5 primeros, normaliza los campos de salida y aplica la caché en memoria.
- **`repositories.controller.js`**: llama al servicio, responde 200 con el JSON, delega cualquier error al middleware de errores vía `next(error)`.

## Requisitos

- Node.js **>= 22**
- npm

## Instalación

```bash
cd api
npm install
```

## Variables de entorno

Copia `.env.example` a `.env` y ajusta lo necesario:

```bash
cp .env.example .env
```

| Variable               | Obligatoria | Descripción                                                   | Valor por defecto           |
|------------------------|:-----------:|-----------------------------------------------------------------|------------------------------|
| `PORT`                 | No          | Puerto en el que escucha la API                                | `3000`                       |
| `GITHUB_TOKEN`         | No          | Token de GitHub para aumentar el rate limit                    | *(sin token)*                |
| `GITHUB_ORG`           | No          | Organización de GitHub a consultar                             | `takenet`                    |
| `GITHUB_API_BASE_URL`  | No          | Base URL de la API de GitHub                                    | `https://api.github.com`     |
| `REQUEST_TIMEOUT_MS`   | No          | Timeout por petición a GitHub, en milisegundos                  | `8000`                       |
| `CACHE_TTL_MS`         | No          | Tiempo de vida de la caché en memoria, en milisegundos           | `600000` (10 minutos)        |

> **`GITHUB_TOKEN` es opcional.** La API funciona sin él para datos públicos (con un rate limit más bajo por parte de GitHub). **Nunca subas tu token real al repositorio**; `.env` está ignorado por git — solo se versiona `.env.example`.

## Ejecutar en desarrollo

```bash
npm run dev
```

Usa `node --watch`, por lo que el servidor se reinicia automáticamente al guardar cambios.

## Ejecutar en producción

```bash
npm start
```

## Ejecutar tests

```bash
npm test          # una sola corrida
npm run test:watch # modo watch
```

Los tests usan **Vitest** y **Supertest**, y no dependen de Internet ni de la API real de GitHub: `fetch` se mockea en los tests de integración, y la lógica de paginación se prueba inyectando un `fetchPage` de prueba directamente al servicio.

## Endpoints

### `GET /health`

Respuesta `200`:

```json
{ "status": "ok" }
```

### `GET /api/repositories`

Devuelve los 5 repositorios públicos de C# más antiguos de `takenet`, ordenados de más antiguo a más reciente.

Respuesta `200`:

```json
{
  "repositories": [
    {
      "fullName": "takenet/example",
      "description": "Repository description",
      "avatarUrl": "https://avatars.githubusercontent.com/u/4369522?v=4",
      "createdAt": "2012-01-01T00:00:00Z",
      "language": "C#",
      "repositoryUrl": "https://github.com/takenet/example"
    }
  ],
  "count": 5
}
```

`repositories` es siempre un array (vacío si no hay coincidencias). Si la descripción del repositorio en GitHub es `null` o está vacía, se devuelve `"Sin descripción disponible."`.

## Paginación

GitHub no permite filtrar por lenguaje en `GET /orgs/{org}/repos`, así que la API pagina manualmente:

1. Pide la página 1 con `type=public&sort=created&direction=asc&per_page=100`.
2. De cada página, conserva solo los repositorios con `language === "C#"`.
3. Si aún no hay 5 coincidencias y la página recibida tuvo 100 elementos (podría haber más), pide la siguiente página.
4. Se detiene en cuanto encuentra 5 coincidencias, o cuando GitHub devuelve una página vacía o con menos de 100 elementos.
5. Ordena el resultado final por `created_at` ascendente y devuelve los 5 primeros.

## Caché

El servicio mantiene una caché en memoria (un único valor, sin librerías externas):

- TTL configurable con `CACHE_TTL_MS` (10 minutos por defecto).
- Mientras la caché sea válida, no se vuelve a llamar a la API de GitHub.
- Se puede limpiar programáticamente (`clearRepositoriesCache()`), lo que se usa en los tests para aislar cada caso.

## Códigos de error

Todas las respuestas de error siguen el mismo formato:

```json
{ "error": { "code": "...", "message": "..." } }
```

| Código               | HTTP | Cuándo ocurre                                              |
|-----------------------|:----:|--------------------------------------------------------------|
| `GITHUB_API_ERROR`    | 502  | GitHub responde con un error o con un cuerpo inválido        |
| `GITHUB_API_TIMEOUT`  | 504  | La petición a GitHub supera `REQUEST_TIMEOUT_MS`             |
| `NOT_FOUND`           | 404  | La ruta solicitada no existe                                  |
| `INTERNAL_SERVER_ERROR`| 500 | Error interno no controlado (sin detalles ni stack expuestos)|
