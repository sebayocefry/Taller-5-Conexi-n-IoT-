# Backend — Taller 5: Conexión IoT

Backend de una plataforma de monitoreo IoT desarrollada con **NestJS y TypeScript**.

Su objetivo es recibir mediciones enviadas por un **ESP32 cada 10 segundos**, almacenarlas en MongoDB y exponerlas mediante una API REST para su visualización y análisis desde un frontend React.

El backend recibe mediciones, las persiste en MongoDB y expone últimas lecturas, historial, estado y analíticas. Redis mantiene copias temporales y el heartbeat. La integración con el frontend y el despliegue continúan pendientes.

## 1. Requisitos del taller

- Implementar obligatoriamente `POST /sensor-data`, compatible con el JSON enviado por el ESP32.
- Utilizar **MongoDB** como base de datos obligatoria.
- Incorporar una segunda base de datos NoSQL de otro modelo: **Redis (clave-valor)**.
- Permitir la visualización de mediciones actualizadas desde el frontend.
- Desplegar la aplicación para permitir el acceso del profesor.
- Documentar la arquitectura del sistema y la arquitectura del software.

## 2. Tecnologías

| Tecnología | Uso | Estado |
|---|---|---|
| NestJS + TypeScript (ESM) | API HTTP y lógica de negocio | Implementado |
| Zod | Validación de entradas | Implementado |
| MongoDB Atlas + Mongoose | Persistencia del historial | Implementado |
| HTTP REST | Recepción y consulta de mediciones | Implementado |
| Redis | Última medición, estado y caché | Implementado |
| WebSocket | Actualización push en tiempo real | Opcional |

## 3. Organización del backend

Estructura principal de `src/`:

```text
src/
├── main.ts
├── app.module.ts
├── sensor-data/
│   ├── sensor-data.module.ts
│   ├── sensor-data.controller.ts
│   ├── sensor-data.service.ts
│   ├── dto/
│   │   ├── create-sensor-data.dto.ts
│   │   ├── get-latest-sensor-data.dto.ts
│   │   └── get-history-sensor-data.dto.ts
│   └── schemas/
│       └── sensor-reading.schema.ts
├── redis/
│   └── redis.module.ts
|   └─── redis.service.ts
├── analytics/
│   └── ...
└── realtime/
    └── ...
```

Los módulos `redis` y `analytics` están integrados. El módulo `realtime` se mantiene reservado para una posible integración futura.

### Responsabilidad de cada módulo

| Módulo | Responsabilidad |
|---|---|
| `sensor-data` | Validar, registrar y consultar mediciones |
| `redis` | Gestionar la conexión y operaciones clave-valor |
| `analytics` | Calcular estadísticas, promedios y tendencias |
| `realtime` | Notificar nuevas mediciones, si se implementa WebSocket |

**Convención:** los controladores reciben solicitudes HTTP, los servicios implementan la lógica de negocio, los DTO validan las entradas y los schemas definen los documentos de MongoDB. `AppModule` compone los módulos.

## 4. Contrato de entrada del ESP32

### `POST /sensor-data`

El ESP32 debe enviar un JSON con estos nombres exactos:

```json
{
  "deviceId": "esp32_1",
  "temperatura": 24.56,
  "humedad": 65.32,
  "nivelAgua": 3
}
```

| Campo | Tipo | Validación |
|---|---|---|
| `deviceId` | string | No vacío después de eliminar espacios exteriores |
| `temperatura` | number | Número válido |
| `humedad` | number | Entre 0 y 100 |
| `nivelAgua` | integer | Entre 0 y 4 |

Correspondencia del nivel de agua:

| Valor | Porcentaje |
|---|---|
| 0 | 0 % |
| 1 | 25 % |
| 2 | 50 % |
| 3 | 75 % |
| 4 | 100 % |

La validación se realiza mediante Zod. Actualmente no se exige que la temperatura y la humedad tengan exactamente dos decimales.

Las solicitudes que no cumplen el esquema son rechazadas antes de guardar la medición.

## 5. Persistencia en MongoDB

La base de datos configurada es `taller5iot` y la colección de mediciones es `sensor_readings`.

Cada medición se almacena como un documento independiente para conservar su historial.

Ejemplo de documento:

```json
{
  "_id": "6aebd03a6c01b9b893705e3b",
  "deviceId": "esp32_1",
  "temperatura": 28.6,
  "humedad": 53.8,
  "nivelAgua": 0,
  "receivedAt": "2026-11-05T00:39:22.340Z",
  "__v": 0
}
```

- `_id`: identificador generado por MongoDB.
- `receivedAt`: fecha y hora asignadas automáticamente por el backend, almacenadas en UTC.
- `__v`: campo de versionado administrado por Mongoose.

El ESP32 no necesita enviar `receivedAt`.

### Índice de consulta

```typescript
SensorReadingSchema.index({
  deviceId: 1,
  receivedAt: -1,
});
```

Este índice compuesto favorece las consultas de mediciones por dispositivo, ordenadas desde la más reciente.

## 6. Documentación de Redis (Segunda Base de Datos NoSQL)

Redis almacena copias temporales para las consultas frecuentes y registra la actividad del ESP32. MongoDB conserva el historial de mediciones.

### 6.1. Claves Utilizadas y Políticas de Expiración (TTL)

| Clave en Redis | Tipo de Dato | Política de Expiración (TTL) | Propósito y Justificación Técnica |
|---|---|---|---|
| `device:last:{deviceId}` | JSON | **60 segundos** | Copia temporal de la última medición para `GET /sensor-data/latest`. |
| `device:heartbeat:{deviceId}` | `online` | **30 segundos** | Señal de actividad que se renueva después de guardar una nueva medición en MongoDB. |
| `analytics:summary:{deviceId}` | JSON | **30 segundos** | Resumen del dispositivo. |
| `analytics:promedios-hora:{deviceId}:from:{from}:to:{to}` | JSON | **60 segundos** | Promedios por hora. Las fechas omitidas usan `any`. |
| `analytics:tendencias:{deviceId}:minutos:{minutos}:hasta:{hasta}` | JSON | **10 segundos** | Tendencias por ventana. La fecha de referencia omitida usa `now`. |

### 6.2. Estrategia de Caché y Resiliencia (Cache-Aside & Fallback)

1. `POST /sensor-data` guarda primero en MongoDB. Después intenta actualizar en Redis la última lectura y el heartbeat con sus TTL independientes. Una actualización de caché con fecha anterior a la del valor vigente se descarta de forma atómica.
2. `GET /sensor-data/latest` devuelve una copia válida y vigente sin extender su TTL. Cuando la copia falta, caduca, está dañada o pertenece al formato antiguo sin expiración, consulta MongoDB. Si encuentra una medición, intenta guardar la copia con TTL de 60 s. La recuperación también actualiza las claves antiguas que se consulten, sin recorrer Redis ni tocar el heartbeat.
3. Las analíticas aplican Cache-Aside con su propio TTL. Los aciertos conservan el vencimiento original. Si Redis no responde, la API consulta MongoDB directamente.

La caché ofrece **consistencia eventual**. Tras una caída, Redis puede seguir devolviendo una copia anterior hasta que expire su TTL original o se registre una nueva medición con Redis disponible.


## 7. Documentación de la API REST

**URL base en desarrollo:** `http://localhost:3000`

Los endpoints siguientes están implementados y han sido probados mediante Postman.

### 7.1. Registrar una medición

**`POST /sensor-data`**

Guarda una nueva medición en MongoDB Atlas.

**Body (JSON):**

```json
{
  "deviceId": "esp32_1",
  "temperatura": 24.56,
  "humedad": 65.32,
  "nivelAgua": 3
}
```

**Respuesta exitosa: HTTP 201 Created**

Devuelve el documento guardado, incluyendo su `_id` y `receivedAt`.

**Errores:**

- `400 Bad Request`: cuerpo JSON inválido o campos que no cumplen las validaciones.
- Los errores de almacenamiento se gestionan mediante el manejo de excepciones de NestJS y Mongoose.

### 7.2. Obtener la última medición

**`GET /sensor-data/latest`**

Devuelve la medición más reciente de un dispositivo.

**Parámetros:**

| Parámetro | Tipo | Obligatorio |
|---|---|---|
| `deviceId` | string | Sí |

**Ejemplo:**

```http
GET /sensor-data/latest?deviceId=esp32_1
```

**Respuesta exitosa: HTTP 200 OK**

```json
{
  "_id": "6aebd03a6c01b9b893705e3b",
  "deviceId": "esp32_1",
  "temperatura": 28.6,
  "humedad": 53.8,
  "nivelAgua": 0,
  "receivedAt": "2026-11-05T00:39:22.340Z",
  "__v": 0
}
```

**Errores:**

- `400 Bad Request`: falta `deviceId` o es inválido.
- `404 Not Found`: no existen mediciones para ese dispositivo.

Con una copia válida y vigente, la consulta responde desde Redis. MongoDB resuelve los demás casos.

### 7.3. Consultar historial de mediciones

**`GET /sensor-data/history`**

Obtiene el historial de un dispositivo con filtros opcionales por cantidad y fechas.

**Parámetros:**

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `deviceId` | string | Sí | Dispositivo a consultar |
| `limit` | integer | No | Máximo de resultados, entre 1 y 100. Predeterminado: 50 |
| `from` | ISO datetime | No | Fecha inicial inclusiva |
| `to` | ISO datetime | No | Fecha final inclusiva |

Las fechas deben utilizar el formato ISO 8601 con zona horaria, por ejemplo `2026-11-05T00:00:00Z`.

**Ejemplo 1: últimas tres mediciones**

```http
GET /sensor-data/history?deviceId=esp32_1&limit=3
```

**Ejemplo 2: historial entre dos fechas**

```http
GET /sensor-data/history?deviceId=esp32_1&from=2026-11-04T00:00:00Z&to=2026-11-05T23:59:59Z
```

**Respuesta exitosa: HTTP 200 OK**

Devuelve un arreglo de documentos:

```json
[
  {
    "_id": "6aebd03a6c01b9b893705e3b",
    "deviceId": "esp32_1",
    "temperatura": 28.6,
    "humedad": 53.8,
    "nivelAgua": 0,
    "receivedAt": "2026-11-05T00:39:22.340Z",
    "__v": 0
  },
  {
    "_id": "6aebd0336c01b9b893705e3a",
    "deviceId": "esp32_1",
    "temperatura": 27.1,
    "humedad": 55.3,
    "nivelAgua": 1,
    "receivedAt": "2026-11-05T00:39:15.886Z",
    "__v": 0
  }
]
```

**Comportamiento:**

- Los resultados se ordenan por `receivedAt`, desde el más reciente al más antiguo.
- `limit` restringe la cantidad máxima de documentos.
- `from` y `to` filtran el historial por fecha.
- Si no existen mediciones coincidentes, devuelve `[]`.

**Errores:**

- `400 Bad Request`: falta `deviceId`, `limit` es inválido, las fechas tienen un formato incorrecto o `from` es posterior a `to`.

### 7.4. Consultar Estado de Conexión del Dispositivo

**`GET /sensor-data/status?deviceId=esp32_1`**
Determina en tiempo real si el ESP32 está transmitiendo activamente utilizando el TTL en Redis.
**Parámetros Query:**
- `deviceId` (string, obligatorio): Identificador del dispositivo.
**Respuesta exitosa: HTTP 200 OK**
```json
{
  "deviceId": "esp32_1",
  "status": "ONLINE",
  "checkedAt": "2026-11-27T12:05:00.000Z"
}
```
`ONLINE` indica que Redis confirmó un heartbeat vigente. `OFFLINE` también puede aparecer si Redis está indisponible, por compatibilidad con el contrato actual. El backend distingue internamente ambos casos.

### 7.5. Consultar tendencias y proyecciones

`GET /analytics/tendencias?deviceId=esp32_1&minutos=10` consulta un intervalo inclusivo que termina en `hasta` o en el instante de consulta si se omite. `deviceId` es obligatorio, `minutos` es un entero entre 1 y 1440 que vale 10 por defecto, y `hasta` acepta una fecha ISO. Un parámetro inválido produce `400`.

La regresión usa al menos tres lecturas y dos instantes distintos. El origen de la recta es la primera lectura del intervalo. Sus pendientes se expresan en °C por minuto y puntos porcentuales de humedad por minuto. Los horizontes se miden desde la última lectura usada, no desde `hasta`. El ajuste se evalúa usando los coeficientes originales y se redondea el resultado a dos decimales. Se mantienen los campos originales `deviceId`, `estado`, `ventanaMinutos`, `totalLecturas`, `temperatura` y `humedad`.

| Campo nuevo | Contenido |
|---|---|
| `referenciaAt` | Fecha UTC de la última lectura de la ventana, o `null` si no se encontró ninguna. |
| `origenAt` | Fecha UTC de la primera lectura usada para ajustar el modelo, o `null` con datos insuficientes. |
| `estimacionEnReferencia` | `{ temperatura, humedad }` evaluado en `referenciaAt`, o `null` con datos insuficientes. Puede diferir de la última lectura observada. |
| `proyecciones` | Tres objetos `{ minutos, fecha, temperatura, humedad }` en orden 10, 20 y 30, con fechas UTC. Devuelve `[]` con datos insuficientes. |

Con `DATOS_INSUFICIENTES`, los campos de regresión conservan su valor `null`. Con `OK`, un ajuste inválido o un resultado no finito produce `null` solo para la variable afectada. Una humedad estimada fuera de 0–100 % también se devuelve como `null`. Este endpoint puede responder para una ventana histórica. La UI comprueba por separado el estado del dispositivo y la vigencia de las lecturas.

### 7.6. Resumen de endpoints

| Método | Ruta | Estado |
|---|---|---|
| POST | `/sensor-data` | Implementado |
| GET | `/sensor-data/latest` | Implementado |
| GET | `/sensor-data/history` | Implementado |
| GET | `/analytics/summary` | Implementado |
| GET | `/analytics/promedios-hora` | Implementado |
| GET | `/analytics/tendencias` | Implementado |
| GET | `/sensor-data/status?deviceId=esp32_1` | Implementado |

La respuesta de `history` es un **arreglo JSON**, mientras que `latest` devuelve un **objeto JSON**. Esta diferencia debe considerarse al consumir los endpoints desde React.

Cada analítica requiere `deviceId`. Los promedios agrupan por hora UTC y aceptan `from` y `to` inclusivos. Tendencias acepta `minutos` (de 1 a 1440, con 10 por defecto) y la referencia opcional `hasta`. La pendiente expresa el cambio por minuto y R² describe el ajuste de la recta a las muestras observadas. Para valores constantes, R² es `null`.

## 8. Configuración y ejecución local

### Requisitos

- Node.js compatible con el proyecto.
- npm.
- Acceso a MongoDB. Docker Compose permite usar MongoDB y Redis locales.
- Variables de entorno configuradas.

### Instalación

Desde la carpeta `backend/`:

```bash
npm install
```

Para ejecutar MongoDB y Redis en local, usa `docker compose up -d mongodb redis` desde la raíz. Crea `backend/.env` a partir del ejemplo y configura la conexión local.

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27017
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
```

Si usas Atlas, configura su URI en `MONGODB_URI`.

El archivo `.env` está excluido mediante `.gitignore` y **no debe subirse a GitHub**.

### Ejecutar en desarrollo

```bash
npm run start:dev
```

La API queda disponible en:

```text
http://localhost:3000
```

### Verificar el backend

```bash
npm run build
npx tsc -p tsconfig.json --noEmit --incremental false
npm run lint
npm test
npm run test:e2e
```

La prueba E2E de arranque requiere un MongoDB accesible. Las pruebas HTTP de validación usan servicios simulados. Para las pruebas manuales se puede usar Postman.

## 9. Estado de implementación

- [x] Proyecto NestJS creado y ejecutándose.
- [x] Módulos iniciales generados.
- [x] DTO y validación de mediciones mediante Zod.
- [x] Schema de Mongoose y conexión con MongoDB Atlas.
- [x] `POST /sensor-data` funcionando y probado.
- [x] `GET /sensor-data/latest` funcionando y probado.
- [x] `GET /sensor-data/history` con límite funcionando y probado.
- [x] Filtro del historial por fechas implementado y consulta válida probada.
- [x] Documentación inicial de la API.
- [x] Integración de Redis para último dato y actividad.
- [x] Estadísticas y tendencias.
- [ ] Integración de la API con React.
- [ ] Pruebas integrales con ESP32.
- [ ] Despliegue accesible desde Internet.
- [ ] WebSocket y alertas, si el alcance y el tiempo lo permiten.

## 10. Documentación de arquitectura

La entrega contempla dos perspectivas:

**Arquitectura del sistema**

Describe la comunicación entre los componentes:

```text
ESP32
  |
  | HTTP POST
  v
Backend NestJS
  |         |
  v         v
MongoDB   Redis
  |
  | Consultas REST
  v
Frontend React
```

El backend ya integra MongoDB y Redis. La conexión con React continúa pendiente.

**Arquitectura del software**

Describe la organización interna del backend:

- `AppModule`: composición de módulos y configuración general.
- `SensorDataController`: rutas HTTP y recepción de solicitudes.
- DTO de Zod: validación y transformación de entradas.
- `SensorDataService`: operaciones de persistencia y consultas.
- `SensorReadingSchema`: estructura e índices de MongoDB.
- `RedisModule` gestiona cachés, expiraciones y heartbeat.
- `AnalyticsModule` calcula y almacena temporalmente las analíticas.
- `RealtimeModule`: comunicaciones WebSocket opcionales.

La documentación será ampliada a medida que se completen las siguientes etapas del proyecto.
