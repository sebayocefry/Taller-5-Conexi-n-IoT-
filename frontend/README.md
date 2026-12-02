# Frontend de Monitoreo IoT

El panel, los históricos y la analítica consumen los endpoints del backend NestJS. Evolución y Estadísticas comparten las estimaciones mientras la conexión y las lecturas estén vigentes.

## Desarrollo local

1. En `backend/`, copia `.env.example` a `.env` si aún no tienes uno. Configura `MONGODB_URI` y un Redis accesible mediante las variables del ejemplo. Con las dependencias instaladas, ejecuta `npm run start:dev`. El puerto predeterminado es `3000`. Consulta el [README del backend](../backend/README.md) para configurar las bases de datos.
2. En `frontend/`, copia `.env.example` a `.env.local` y verifica el identificador. Ejecuta `npm run dev` y abre la URL que imprime Vite.

| Variable | Valor local | Uso |
|---|---|---|
| `VITE_API_URL` | `/api` | Prefijo de la API visto por el navegador. |
| `VITE_DEVICE_ID` | `esp32_1` | Identificador documentado. Debe coincidir con el `deviceId` que envía el ESP32. |
| `VITE_PROJECTION_MAX_AGE_SECONDS` | `75` | Antigüedad máxima de la lectura de referencia de la estimación. Admite enteros de 1 a 300 segundos. |
| `API_PROXY_TARGET` | `http://127.0.0.1:3000` | Dirección de NestJS usada por el proxy de Vite. Esta variable se lee en el servidor de Vite. |

Vite reenvía las llamadas de `/api/sensor-data/*` y `/api/analytics/*` a NestJS tras quitar el prefijo `/api`. Esto mantiene las peticiones del navegador en el mismo origen durante el desarrollo y con `npm run preview`. Para servir el build en producción, configura un proxy del mismo origen para ese prefijo o usa una `VITE_API_URL` absoluta con CORS habilitado para el origen del frontend. Las variables `VITE_*` son públicas y se incorporan al compilar.

Con NestJS levantado, puedes comprobar los contratos con las siguientes consultas. Sustituye `esp32_1` por el identificador que envía tu dispositivo si es distinto.

```powershell
curl.exe "http://127.0.0.1:3000/sensor-data/latest?deviceId=esp32_1"
curl.exe "http://127.0.0.1:3000/sensor-data/status?deviceId=esp32_1"
curl.exe "http://127.0.0.1:3000/sensor-data/history?deviceId=esp32_1&limit=100"
curl.exe "http://127.0.0.1:3000/analytics/summary?deviceId=esp32_1"
curl.exe "http://127.0.0.1:3000/analytics/promedios-hora?deviceId=esp32_1"
curl.exe "http://127.0.0.1:3000/analytics/tendencias?deviceId=esp32_1"
```

El frontend consulta los tres recursos al iniciar y vuelve a consultarlos 10 segundos después de terminar cada ciclo. Un `404` en `latest` indica ausencia de lecturas. `status` puede devolver `OFFLINE` si no hay un heartbeat vigente o si Redis no está disponible. La fecha de la última lectura se toma de `receivedAt`.

El resumen y los promedios por hora se consultan al abrir **Estadísticas** por primera vez y se actualizan aproximadamente cada 60 segundos mientras la aplicación esté abierta. El resumen abarca todo el histórico y la consulta horaria solicita ocho bloques UTC hasta la última lectura válida. Las etiquetas horarias se muestran en la zona horaria del navegador.

Las estimaciones se consultan por separado al confirmar `ONLINE` y una lectura de menos de 30 segundos, el TTL del heartbeat. Si se configura una antigüedad menor, también se aplica a la lectura actual. Mientras se cumplan esas condiciones, la consulta se repite unos 60 segundos después de terminar la anterior. La referencia del modelo debe ser más reciente que el límite configurado y el navegador necesita un reloj razonablemente sincronizado. Los horizontes se cuentan desde la última lectura que usó NestJS y se muestran con su hora local. Cuando la referencia caduca o la conexión deja de confirmarse, se ocultan las estimaciones y se conserva el histórico.

## Verificaciones

```powershell
npm run build
npm run lint
```
