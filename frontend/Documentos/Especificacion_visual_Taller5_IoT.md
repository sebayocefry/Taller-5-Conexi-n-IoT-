# Taller 5 — Especificación visual del frontend IoT

**Versión de diseño:** V2 · Verde esmeralda  
**Estado:** Dirección visual aprobada; detalles de implementación propuestos para revisión.  
**Alcance:** Diseño visual y comportamiento de interfaz. No incluye código, elección de bibliotecas ni cambios en la arquitectura del backend.

## 1. Objetivo y alcance

Diseñar una estación de monitoreo ambiental inspirada en aplicaciones meteorológicas: moderna, atmosférica, profesional, fácil de entender y atractiva durante la presentación del taller.

El ESP32 envía mediciones cada 10 segundos. El backend existente utiliza NestJS, MongoDB y Redis. El frontend presenta temperatura, humedad, nivel de agua (0–4), conexión, históricos, estadísticas descriptivas, promedios por hora y estimaciones derivadas del comportamiento reciente de temperatura y humedad.

El enunciado del taller exige un frontend sencillo, comprensible y con datos en tiempo real; también valora la creatividad. Las decisiones de esta especificación deben preservar esos objetivos.

## 2. Decisiones aprobadas y restricciones de diseño

| Elemento | Decisión aprobada |
|---|---|
| Estilo | Interfaz atmosférica, inspirada en aplicaciones del tiempo (referencia O de la exploración visual) |
| Distribución | Vista dividida: monitoreo a la izquierda y análisis a la derecha (alternativa B) |
| Paleta | V2 — Verde esmeralda, sustituye a la V1 verde oceánico |
| Tipografía | Space Grotesk |
| Temperatura | Anillo circular |
| Humedad | Gota dinámica |
| Agua actual | Depósito dinámico con escala 0–4 |
| Conexión | Etiqueta translúcida |
| Navegación | Evolución y Estadísticas |
| Histórico de temperatura y humedad | Gráficos separados, sincronizados, con relleno degradado |
| Histórico del agua | Línea temporal de estados discretos |
| Estadísticas descriptivas | Tabla minimalista |
| Promedios por hora | Línea temporal meteorológica |
| Proyección en Evolución | Previsión compacta por intervalos |
| Proyección en Estadísticas | Gráficos de comportamiento real y estimado |
| Regresión lineal | Herramienta interna; no mostrar pendiente, intercepto, R² ni pantalla de análisis matemático |

**No utilizar** Bento Grid, mosaicos de tarjetas independientes, estética industrial tipo Grafana, dashboards corporativos tradicionales, paneles con neón excesivo ni pantallas dedicadas a coeficientes estadísticos. No incorporar nuevas secciones, sensores o funcionalidades sin autorización.

## 3. Identidad visual

### 3.1. Paleta V2

Los códigos siguientes corresponden al prototipo V2 elegido. Se conservan como referencia de implementación.

| Token descriptivo | HEX | Uso |
|---|---|---|
| Bosque profundo | `#10291E` | Fondo principal del panel analítico y base del degradado |
| Verde bosque | `#24583D` | Degradado intermedio, pistas de indicadores y divisores |
| Verde jade | `#54966A` | Extremo del degradado, rellenos y ondas |
| Verde menta | `#A6DBAF` | Acento principal, anillo térmico, gráfico de temperatura, texto secundario |
| Blanco verdoso | `#EFF8EB` | Texto y mediciones principales |
| Superficie auxiliar | `#193B29` | Interior de gota y depósito; fondos secundarios cuando sean necesarios |
| Acento de humedad | `#8CCBC0` | Serie de humedad, gotas y valores asociados |
| Acento cálido | `#E5C48D` | Máximos en la tabla; uso informativo, no implica alarma |
| Conectado | `#81E6AC` | Punto y texto de estado positivo |
| Desconectado | `#F28B82` | Punto y texto de desconexión |

Los colores auxiliares se heredan del prototipo V2 como propuestas, no como elecciones independientes. Mantener contraste suficiente; si un color de texto no alcanza 4.5:1 en tamaño normal o 3:1 en texto grande, ajustar el color o el fondo localmente sin abandonar la identidad aprobada. No comunicar estados únicamente mediante color.

### 3.2. Fondo y superficies

- Panel izquierdo: degradado continuo desde bosque profundo, pasando por verde bosque, hasta jade; iluminación radial menta de baja opacidad detrás de la zona de temperatura.
- Ondas abstractas suaves en la parte inferior, sin imágenes de paisajes, texturas fotográficas ni elementos decorativos que compitan con los indicadores.
- Panel derecho: fondo oscuro uniforme `#10291E`, con separadores finos y discretos. No enmarcar cada bloque en una tarjeta independiente.
- El efecto de cristal se limita principalmente a la etiqueta de conexión y, si hace falta, a controles puntuales. No aplicar desenfoques agresivos a gráficos o texto.

### 3.3. Tipografía y jerarquía

Usar Space Grotesk en toda la interfaz, con una fuente sans-serif de respaldo. La vista previa anterior podía usar una sustituta; verificar el aspecto al cargar la fuente real.

| Elemento | Tamaño de partida (desktop) | Peso |
|---|---:|---:|
| Título de aplicación | 26 px | 600 |
| Temperatura principal | 64–76 px | 400 |
| Humedad y agua actuales | 30–36 px | 400–500 |
| Valores de proyección | 28–34 px | 400–500 |
| Títulos de sección | 20–24 px | 500–600 |
| Navegación | 15–16 px | 500–600 |
| Texto normal y tabla | 14–16 px | 400–500 |
| Etiquetas, ejes y leyendas | 12–14 px | 400 |

Los tamaños son propuestas para convertir el boceto en interfaz real, no medidas aprobadas individualmente. Usar numerales tabulares cuando estén disponibles y evitar saltos de ancho al actualizar valores. Mantener textos en español y unidades explícitas: °C, %, nivel 0–4. Formatear números según español de Chile (por ejemplo, 24,8 °C).

## 4. Distribución general

### 4.1. Escritorio

Una sola vista con dos regiones contiguas, sin barra lateral de navegación adicional:

```text
┌──────────────────────────┬────────────────────────────────────────────┐
│ Monitoreo IoT            │ Evolución          Estadísticas             │
│ Estación ambiental       │ ────────────────────────────────────────── │
│ [● ESP32 conectado]      │                                            │
│                          │ Contenido de la pestaña seleccionada       │
│      Anillo térmico      │                                            │
│         24,8 °C          │                                            │
│                          │                                            │
│    Gota       Depósito   │                                            │
│    58 %         3/4      │                                            │
│                          │                                            │
│ Última actualización     │                                            │
└──────────────────────────┴────────────────────────────────────────────┘
```

- Proporción inicial: 35 % izquierda / 65 % derecha (prototipo de referencia: 330/630 sobre 960 unidades de ancho, aproximadamente 34/66).
- Priorizar monitores panorámicos 16:9 para la presentación. El área principal debe ocupar al menos la altura útil de la ventana.
- El panel izquierdo se mantiene visible al cambiar de pestaña. En escritorio, si el análisis requiere desplazamiento, conservar el monitoreo visible siempre que el tamaño de pantalla lo permita.
- El panel derecho utiliza navegación superior con dos pestañas de texto; la activa tiene mayor contraste y subrayado menta. Evolución es la vista inicial propuesta.
- No colocar controles de simulación de agua, conexión o paleta en el producto: existían exclusivamente para probar el prototipo conversacional.

### 4.2. Espaciado y forma (propuesta)

Trabajar con una escala de 4, 8, 12, 16, 24, 32 y 48 px. Usar 24–40 px de margen interior por panel en escritorio, 24–32 px entre secciones y 8–16 px entre etiquetas y valores relacionados. Separadores de 1 px con color menta a baja opacidad. Cápsula de conexión completamente redondeada; extremos de líneas redondeados; evitar sombras pesadas y bordes de tarjetas repetidos. La interfaz es una composición continua.

## 5. Panel izquierdo — Monitoreo actual

Orden visual de arriba hacia abajo:

1. Encabezado «Monitoreo IoT» y subtítulo «Estación ambiental». Icono simple y discreto relacionado con señal/ondas (propuesto; no se exige logotipo definitivo).
2. Etiqueta translúcida de conexión.
3. Anillo circular de temperatura como elemento protagonista.
4. Gota de humedad y depósito de agua en una misma fila, con tamaños visualmente equilibrados.
5. Texto de última actualización y frecuencia esperada. Pie discreto «Taller 5 · NoSQL · IoT» (opcional, presente en el prototipo).

### 5.1. Temperatura

Anillo fino de pista y progreso, con valor numérico grande en el centro y etiqueta de temperatura debajo o dentro según legibilidad. Diámetro de partida: 170–220 px; grosor 5–8 px. El anillo debe actualizarse cuando llegue una medición nueva. Su escala térmica y límites aún no están aprobados: confirmar rango de sensor o rango de presentación antes de fijarlos; si se usa escala, hacerla identificable y no representar 0–40 °C como límite físico sin validación. Mostrar siempre la temperatura real con unidad aunque esté fuera de la escala gráfica. No inferir peligro o confort únicamente por el valor.

### 5.2. Humedad

Gota con contorno menta, interior oscuro y relleno verde jade degradado. Mostrar el porcentaje numérico dentro, con contraste suficiente. La altura nominal de la superficie líquida representa linealmente 0–100 % de la altura útil; no es una medida de volumen. Una onda superficial sutil puede animarse, sin alterar la lectura del nivel. A 0 % queda vacía, a 100 % llena. Etiqueta «Humedad» debajo. Tamaño orientativo: 90–120 px de ancho y 125–155 px de alto.

### 5.3. Agua

Depósito vertical de esquinas redondeadas, con relleno líquido y escala externa visible 4, 3, 2, 1, 0. El nivel n ocupa n/4 de la altura útil. Valor centrado «3/4», por ejemplo, y etiqueta «Nivel de agua». Mostrar únicamente niveles enteros válidos; no interpolar ni inventar estados. Tamaño orientativo: 75–100 px de ancho y 125–155 px de alto, más el ancho de las marcas.

### 5.4. Conexión y actualización

Cápsula translúcida con punto y texto: «ESP32 conectado» (verde) o «ESP32 desconectado» (rojo). El estado debe proceder del backend o de una política de frescura validada con su contrato; no afirmar conexión física de red si solo se observa la recepción de mediciones. Umbral de desconexión pendiente; no fijarlo por diseño. Cuando no llegan datos nuevos, mantener la última medición válida identificada como histórica/desactualizada y mostrar su hora real. Distinguir desconexión del ESP32 de un fallo de comunicación frontend–backend. La frecuencia esperada es 10 s; el texto de actualización no debe simular datos nuevos.

## 6. Panel derecho — Evolución

Orden aprobado: proyección ambiental primero, histórico de mediciones después.

### 6.1. Proyección ambiental

- Título «Proyección ambiental» y subtítulo «Estimación para los próximos 30 minutos» si ese horizonte resulta validado.
- Fila horizontal inspirada en la previsión meteorológica: Ahora, +10 min, +20 min y +30 min (intervalos iniciales propuestos).
- Cada columna contiene hora relativa, temperatura y humedad con un pequeño icono de gota. El valor de «Ahora» es una medición real; los demás son estimaciones claramente identificadas.
- Separadores verticales discretos, sin tarjetas. No mostrar coeficientes ni fórmulas matemáticas.
- Si no hay proyección válida, mantener el título y mostrar «Estimación no disponible» o «Datos insuficientes», según corresponda. No extrapolar indefinidamente ni representar estimaciones como mediciones o garantías.

### 6.2. Histórico de mediciones

Título y periodo consultado (última hora en el prototipo). Tres representaciones verticales con la misma escala temporal y orden:

1. Temperatura: línea menta con relleno degradado que se desvanece hacia la base.
2. Humedad: línea turquesa suave con relleno degradado independiente.
3. Nivel de agua: línea temporal horizontal de bloques de color correspondientes a niveles 0–4. El ancho de cada bloque representa duración real del estado observado; imprimir el nivel cuando el espacio lo permita. Incluir leyenda discreta 0–4 y alternativa para consultar bloques cortos.

Reglas comunes: cada serie continua tiene su propio eje Y con unidad explícita; usar una escala temporal compartida y marcas alineadas. Mantener separaciones y rejillas sutiles. Cuando sea posible, cursor vertical sincronizado con tooltip que muestre fecha/hora y valores disponibles. Los intervalos sin datos aparecen como huecos o «Sin datos», nunca como cero ni como prolongación ficticia del estado. No suavizar curvas de manera que introduzcan extremos inexistentes. Si hay mucha densidad, adaptar visualización sin falsear valores, extremos ni cambios discretos relevantes.

## 7. Panel derecho — Estadísticas

Orden aprobado: resumen estadístico, promedios por hora, comportamiento y proyección.

### 7.1. Resumen estadístico

Tabla minimalista, sin fondos por celda ni tarjetas. Encabezados: Variable, Promedio, Máximo, Mínimo. Filas: Temperatura, Humedad y Nivel de agua, siempre que el backend entregue los agregados correspondientes. Mostrar el periodo al que pertenecen. Alinear números a la derecha o en columnas consistentes, unidades correctas y separadores horizontales finos. Promedios del agua pueden tener decimales si se calculan sobre mediciones discretas; extremos deben seguir siendo niveles enteros. Máximo con acento cálido, mínimo con acento frío y promedio con texto principal, sujetos a contraste.

### 7.2. Promedios por hora

Fila meteorológica horizontal. Cada posición corresponde a una hora real y contiene: hora, mini-anillo con temperatura promedio y gota con humedad promedio. Respetar el mismo rango térmico que el indicador principal una vez validado. La gota pequeña puede funcionar como icono; el valor numérico es la referencia exacta. Mostrar promedios reales, no previsiones. Marcar horas sin datos y distinguir horas parciales si se incluyen. El prototipo muestra ocho horas, pero la cantidad definitiva depende del periodo y los datos disponibles. Permitir desplazamiento horizontal si hace falta, sin reducir los números a tamaños ilegibles.

### 7.3. Comportamiento y proyección

Dos gráficos compactos, apilados y sincronizados, uno para temperatura y otro para humedad. Tramo histórico con línea continua; tramo estimado con línea discontinua y fondo suavemente diferenciado. Separador vertical en el límite entre histórico y futuro; leyenda «Mediciones reales» y «Estimaciones». Ejes y unidades visibles, hora de referencia coherente y último valor estimado legible si hay espacio.

La línea futura debe comenzar en el valor que realmente estima el modelo en el punto de transición, no necesariamente en la última medición observada. No unir artificialmente ambos valores si difieren. Los valores estimados deben coincidir con los de Evolución para un mismo modelo, periodo de cálculo y horizonte. No presentar bandas de confianza si el backend no las calcula. No proyectar el nivel de agua sin un modelo explícitamente autorizado.

**No mostrar en ningún lugar de la interfaz:** pendiente, intercepto, R², fórmulas de regresión o pantalla avanzada de coeficientes. Estos resultados pueden utilizarse internamente para validar o generar estimaciones y explicarse oralmente al profesor durante la presentación.

## 8. Comportamiento visual y estados

| Estado | Respuesta de la interfaz |
|---|---|
| Carga inicial | Indicadores con guion y texto de carga; mantener la estructura estable |
| Actualización normal | Transición breve de números y rellenos sin recargar la pantalla completa |
| Dispositivo sin nuevas mediciones | Últimos valores válidos identificados como desactualizados, estado de conexión según información disponible y hora de última recepción |
| Error de consulta | Aviso discreto y contextual, no fingir desconexión del dispositivo si no puede determinarse |
| Sin histórico o agregados | Mensaje «Sin datos para este periodo» en la región correspondiente |
| Datos inválidos | Mostrar «No disponible» para la medición afectada, no convertir a cero |
| Estimación no válida | Ocultar valores futuros y comunicar que no hay estimación disponible; conservar histórico real |

Propuesta de movimiento: transiciones de 200–400 ms para anillos, números y niveles; ondas suaves opcionales. Evitar parpadeos, animaciones continuas distractoras y cambios bruscos de fondo. Respetar la preferencia de movimiento reducido. Las actualizaciones no deben reiniciar la pestaña seleccionada, el desplazamiento ni la interacción del usuario.

## 9. Adaptación a pantallas (propuesta)

| Ancho orientativo | Comportamiento |
|---|---|
| Desde 1024 px | Vista dividida, panel de monitoreo aproximadamente 35 %, área analítica 65 %; ajustar proporción si los indicadores no caben |
| 768–1023 px | Mantener división solo si los textos y gráficos siguen legibles; en caso contrario, apilar |
| Menos de 768 px | Una columna: monitoreo arriba, pestañas y análisis debajo; fila de humedad y agua conservada cuando haya espacio |

En móvil, mantener las tablas legibles mediante desplazamiento horizontal localizado si es necesario; no generar desplazamiento horizontal de toda la página. Las líneas temporales meteorológicas pueden desplazarse horizontalmente y los gráficos adaptan densidad de etiquetas. Usar áreas de interacción cómodas (44 px como objetivo), foco de teclado visible, navegación accesible y texto alternativo/descripciones de las mediciones y gráficos. No depender exclusivamente del color para conexión, niveles o diferencia real/estimado.

## 10. Validaciones pendientes antes de implementar

No bloquear el diseño visual por estos puntos, pero resolverlos con el contrato real del backend antes de conectar el frontend:

- Rutas y estructuras de respuesta reales de NestJS, incluido el mecanismo de actualización y la semántica del estado de conexión.
- Campos y unidades, origen temporal de la regresión, ventana usada por el modelo y disponibilidad de estimaciones futuras. Si el backend solo entrega coeficientes, confirmar cómo derivar las estimaciones con unidades y referencia temporal correctas, sin duplicar innecesariamente lógica de negocio.
- Horizonte útil y criterios para no mostrar proyecciones poco fiables, fuera de límites físicos o con datos insuficientes. R² por sí solo no acredita capacidad predictiva. Humedad física entre 0 y 100 %; no mostrar resultados imposibles como válidos.
- Escala del anillo térmico, precisión decimal, periodos de histórico/estadísticas, zona horaria y manejo de horas parciales. Los periodos del prototipo (última hora, últimas 24 h, ocho horas agrupadas, proyección de 30 min) son propuestas, no requisitos confirmados.
- Confirmar si el backend calcula estadísticas de todas las variables y promedios por hora de temperatura y humedad. Si un agregado no existe, no inventarlo; acordar cómo obtenerlo o ajustar el alcance visible.
- Verificar adaptación responsive y contraste con la tipografía real y los colores aprobados. No se han probado todavía en una aplicación real.

## 11. Criterios de aceptación visual

- [ ] La estética reproduce V2 verde esmeralda y la composición dividida, sin recuperar Bento Grid.
- [ ] El panel de monitoreo permanece disponible al cambiar entre Evolución y Estadísticas en escritorio.
- [ ] Temperatura, humedad, nivel de agua y conexión tienen las representaciones visuales aprobadas.
- [ ] Los gráficos históricos están alineados por tiempo, respetan sus unidades y distinguen estados de agua y huecos de datos.
- [ ] Evolución contiene previsión meteorológica compacta e histórico; Estadísticas contiene tabla, promedios horarios y gráficos real/estimado.
- [ ] No aparecen coeficientes matemáticos, pestaña de Tendencias independiente, análisis avanzado ni controles del prototipo.
- [ ] Los datos reales y las estimaciones son distinguibles, consistentes y correctamente etiquetados.
- [ ] La interfaz no oculta errores, datos ausentes o desconexiones ni los representa como mediciones nuevas.
- [ ] La navegación, los indicadores y los textos conservan legibilidad en una pantalla de presentación y en tamaños reducidos.
- [ ] Las decisiones no aprobadas explícitamente se mantienen como ajustes propuestos; cualquier cambio de estilo, estructura o funcionalidad debe revisarse con el usuario.

## 12. Instrucción para el agente de implementación

Utiliza esta especificación como fuente de verdad visual del frontend. Revisa el backend existente antes de conectar datos. No rediseñes la interfaz, no introduzcas Bento Grid y no expongas parámetros matemáticos de regresión. Respeta el diseño V2 y las dos pestañas. Si un requisito visual depende de datos inexistentes o de una decisión técnica todavía pendiente, identifica la discrepancia y propone la solución mínima sin inventar respuestas del backend. Conserva la arquitectura existente salvo autorización expresa. Los valores de los bocetos son ilustrativos y no deben quedar hardcodeados como mediciones reales.

---
**Fuentes de diseño:** decisiones aprobadas en la conversación y prototipo V2 verde esmeralda. Requisito general de monitoreo en tiempo real, sencillez y creatividad: «Taller 5 – Conexión IoT», página 1. Las dimensiones, breakpoints, reglas de accesibilidad y estados adicionales aquí descritos son propuestas de implementación, no resultados de una prueba del frontend.
