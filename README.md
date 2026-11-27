# Instaleap UI Library & Explorer de Recursos (Rick and Morty)

Monorepo Angular 22 con dos proyectos:

- **`@instaleap/ui-lib`** (`projects/ui-lib`): librería de 4 componentes reutilizables y accesibles: `UiButton`, `UiCard`, `UiSelect` y `UiTable`.
- **`demo-app`** (`projects/demo-app`): aplicación «Explorer de Recursos» (marca *Multiverse Explorer*) que consume la [API pública de Rick and Morty](https://rickandmortyapi.com/api) usando solo componentes de la librería.

Documentación de la librería y tabla de su API: [projects/ui-lib/README.md](projects/ui-lib/README.md).  
Decisiones, retos y uso de IA: [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md).

> **Paquete publicado:** `@yesmelnavarro337-ai/ui-lib@0.1.2` en GitHub Packages (`https://npm.pkg.github.com`); ver [§9](#9-publicación-del-paquete-y-storybook-estado).

> **Demo pública (Vercel):** https://demo-app-red-three.vercel.app/

> **Prototipo de referencia (Figma Make):** https://said-skip-67339501.figma.site/

---

## 1. Inicio rápido

Requisitos: Node.js compatible con Angular 22 (desarrollado con **Node 24.16.0** y npm 11.13.0) y conexión a internet (la demo consume `https://rickandmortyapi.com/api`).

```bash
npm install          # o npm ci para una instalación idéntica al lock
npx ng serve demo-app   # http://localhost:4200
```

`npm start` hace lo mismo (`ng serve demo-app`). No hace falta compilar la librería antes: el alias de `tsconfig` apunta a sus fuentes. Si `ng` está instalado globalmente también sirve `ng serve demo-app`.

| Comando | Qué hace |
|---|---|
| `npm install` / `npm ci` | Instala dependencias. |
| `npx ng serve demo-app` / `npm start` | Servidor de desarrollo de la demo. |
| `npx ng build ui-lib` | Compila la librería en `dist/ui-lib`. |
| `npx ng build demo-app` | Compila la demo en `dist/demo-app/browser`. |
| `npm test` | Pruebas de ambos proyectos (Vitest + jsdom). |
| `npx ng test ui-lib --watch=false` | Solo las pruebas de la librería. |
| `npx ng test demo-app --watch=false` | Solo las pruebas de la demo. |

---

## 2. Estructura

```
instaleap-ui-library/
├── projects/
│   ├── ui-lib/        # @instaleap/ui-lib: button, card, select, table + preset de Tailwind
│   └── demo-app/      # Explorer: features/explorer, core/api, core/utils, shared/*
├── dist/              # Generado por los builds (no versionado)
├── DEVELOPMENT_LOG.md # Bitácora de decisiones, retos y uso de IA
└── README.md
```

Convención de prefijos: `ui-` para los componentes de la librería (`ui-button`) y `app-` para los de la demo (`app-modal`).

---

## 3. Qué hace la demo

1. **Recurso** (`ui-select`): Personajes, Episodios o Ubicaciones. Personajes viene preseleccionado.
2. **Filtro de estado** (`ui-select`): Vivo / Muerto / Desconocido. Solo aplica a Personajes (la API ignora `status` en los otros dos recursos); en ellos queda deshabilitado con una nota explicativa. «Todos los estados» es el *placeholder* (valor `null`).
3. **Búsqueda por nombre** con *debounce* de 400 ms: la petición sale al terminar de teclear, no por cada tecla; vale para los tres recursos.
4. **Tabla** (`ui-table`) con estados de **carga** (skeleton), **vacío** y **error** claramente distintos. Un 404 de la API con «There is nothing here» es *vacío*, no error.
5. **Detalle** (modal con `ui-card`): muestra **todos** los campos del registro; los enlaces se abren con `rel="noopener noreferrer"` y las listas (episodios, personajes, residentes) se resumen con su cantidad y un desplegable de IDs. Las URLs largas bajan de línea y el fondo no se desplaza mientras el modal está abierto.
6. **Eliminar** con confirmación. Como la API es de solo lectura, la eliminación es **local** y se puede **deshacer** durante 8 s (el contador se pausa con el cursor o el foco). El total de la API no descuenta lo ocultado; se avisa con «N registros ocultos localmente».
7. **Paginación** acotada a `[1, totalPages]`, con el foco del teclado bien gestionado en los extremos.
8. **Vista tabla / cuadrícula** para Personajes (en pantallas estrechas arranca en cuadrícula); en cuadrícula cada tarjeta es un `ui-card` con `ui-button`.
9. **Registro de eventos**: lista de las acciones *Ver* y *Eliminar* emitidas por `actionTriggered`, con su hora.
10. **Totales**: tarjetas con el total global de cada recurso y un total en vivo junto al título de resultados. Los anillos de color de los avatares (tabla, cuadrícula y detalle) refuerzan el estado, que siempre se escribe también en texto.
11. **Errores de red**: mensajes distintos para fallo de contacto (`status 0`), límite de peticiones (429) y errores 5xx, botón **Reintentar** y **reintentos automáticos** (ver §5).

### Endpoints que consume

| Recurso | Endpoint | Parámetros usados |
|---|---|---|
| Personajes | `GET /character` | `page`, `name`, `status` |
| Episodios | `GET /episode` | `page`, `name` |
| Ubicaciones | `GET /location` | `page`, `name` |

Al iniciar, se piden los totales de los tres recursos (el de Personajes reutiliza la carga principal, así que son 3 peticiones iniciales en total).

---

## 4. Arquitectura

- **Desacoplamiento:** `ui-lib` no conoce la API de Rick and Morty ni `demo-app`. Sus componentes son genéricos (`UiTable<T extends object>`, `TableColumn<T>`, `SelectOption`) y la demo importa **solo** de `@instaleap/ui-lib`.
- **Estado en un servicio con signals:** `ExplorerStore` (`@Injectable()` sin `providedIn`, provisto en `AppExplorer`). Un `computed` agrupa recurso, estado, búsqueda y página en una consulta; `toObservable(query).pipe(switchMap(...))` lanza la petición y **cancela la anterior** si la consulta cambia (sin condiciones de carrera ni respuestas viejas). El *debounce* de 400 ms se aplica solo al texto de búsqueda.
- **Lo público del store:** `resource`, `statusFilter`, `data`, `loading`, `error`, `counts`, `totalCount`, `totalPages`, `hiddenCount`, `selectResource()`, `selectStatus()`, `goToPage()`, `nextPage()`, `prevPage()`, `removeLocally()`, `restoreLocally()` y `retry()`.
- **Vacío frente a error:** `RickAndMortyApiService` convierte el 404 «There is nothing here» en una respuesta vacía; cualquier otro fallo llega al store como error con un mensaje en español.
- **Alias de desarrollo:** `tsconfig.json` mapea `@instaleap/ui-lib` a `projects/ui-lib/src/public-api.ts`.

---

## 5. Errores y resiliencia

| Situación | Qué ve el usuario |
|---|---|
| 404 «There is nothing here» | Estado vacío (mensaje contextual, p. ej. «Sin resultados para «rick».»). |
| `status 0` | «No se pudo contactar con la API…», con botón **Reintentar**. |
| 429 | «Se alcanzó el límite de peticiones de la API (429)…», con **Reintentar**. |
| 5xx | Mensaje de error del servidor, con **Reintentar**. |

Los errores transitorios (`status 0`, 429 y 5xx) se **reintentan solos hasta 2 veces**, esperando 800 ms y 1600 ms; mientras tanto la tabla sigue en su skeleton y no aparece error. El 404 de «sin resultados» no se reintenta, y cambiar de consulta cancela la espera pendiente. Tras **Reintentar** el foco vuelve al encabezado de resultados.

> **Contexto:** en una ocasión el navegador mostró «blocked by CORS policy» al pedir `character?name=rick&page=6`, estando en línea. Con `curl.exe` la API respondió 200 con `Access-Control-Allow-Origin: *` en las páginas 1–6 y 404 en la 7. La causa probable es un fallo puntual del servidor de origen cuando la consulta no está en caché; no se pudo confirmar y por eso se añadió el reintento. Detalle en la [bitácora](DEVELOPMENT_LOG.md).

---

## 6. Diseño: decisiones frente a la prueba y al prototipo

El aspecto parte de un prototipo hecho en Figma Make (paleta oscura, tipografías *Bangers* y *Space Grotesk* auto-hospedadas, tarjetas de totales, barra única de filtros). Donde el prototipo chocaba con el enunciado se siguió el enunciado.

| Decisión | Motivo |
|---|---|
| Recurso como `ui-select` (no pestañas ni botones segmentados) | El enunciado pide un `ui-select` de Recurso. |
| `<select>` nativo dentro de `UiSelect` (sin desplegable propio) | Accesibilidad y rueda nativa en móvil. |
| El punto de color del estado solo se ve en el control cerrado | Un `<select>` nativo no permite dibujar dentro de su lista desplegable. |
| Tarjetas de totales informativas (no son botones) | Un atajo de recurso se probó y se retiró por redundante. |
| Iconos de las tarjetas ocultos por debajo de 640 px | Mantiene las 3 tarjetas alineadas en una fila en móvil. |
| Texto ≥ 12 px y contraste ≥ 4,5:1 (controles ≥ 3:1) | WCAG 2.1 AA; las mediciones están en la bitácora. |
| Sin sonido, halos exagerados ni referencias fijas a «C-137» en componentes | Legibilidad y neutralidad de la librería. |

El tema oscuro vive solo en `demo-app/src/styles.css` (tokens `--ui-*`); la librería trae un tema claro por defecto y se personaliza sin tocarla.

> **Accesibilidad de `--ui-accent`:** en el tema claro por defecto de la librería (`8 145 178`), `accent` no alcanza 4,5:1 sobre blanco (3,68:1). Úselo para bordes, foco o decoración, no como color de texto.

---

## 7. Accesibilidad

- Formularios con `<label>` visibles y vinculados, búsqueda dentro de `role="search"`.
- Modal con `<dialog>` nativo (foco contenido, Escape, fondo inerte, bloqueo de scroll del fondo).
- Errores con `role="alert"`, avisos con `role="status"`, cargas con `aria-busy`.
- Estado de los personajes siempre en texto; los puntos y anillos de color son un refuerzo decorativo.
- Gestión de foco tras paginar en los extremos y tras **Reintentar**.

---

## 8. Despliegue en Vercel

La aplicación es estática (no hay servidor propio). Configuración del proyecto en Vercel:

| Campo | Valor |
|---|---|
| Framework preset | Angular (o *Other*) |
| Install command | `npm ci` |
| Build command | `npx ng build demo-app` |
| Output directory | `dist/demo-app/browser` |
| Node.js | versión compatible con Angular 22 |

Pasos: importar el repositorio de GitHub en Vercel, aplicar los valores anteriores y desplegar. La demo llama a la API desde el navegador, sin variables de entorno ni claves.

---

## 9. Publicación del paquete y Storybook (estado)

**Publicado:** `@yesmelnavarro337-ai/ui-lib@0.1.2` en GitHub Packages (`https://npm.pkg.github.com`), licencia MIT, tag `v0.1.0`. El tarball tiene 7 archivos (21,8 kB): `LICENSE`, `README.md`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs.map`, `package.json`, `tailwind-preset.cjs` y `types/yesmelnavarro337-ai-ui-lib.d.ts`. El `package.json` del repositorio ya está en `0.1.2`; la versión publicada es `0.1.2`.

Para instalarlo desde otro proyecto hace falta un `.npmrc` con:

```ini
@yesmelnavarro337-ai:registry=https://npm.pkg.github.com
```

y un token de GitHub con permiso `read:packages`; después:

```bash
npm install @yesmelnavarro337-ai/ui-lib
```

El consumidor importa de `@yesmelnavarro337-ai/ui-lib` y el preset de `@yesmelnavarro337-ai/ui-lib/preset`. Dentro de este monorepo se mantiene el alias de desarrollo `@instaleap/ui-lib` en `tsconfig.json`, y el demo sigue importando de ahí.

**Verificación final:** 179 pruebas (29 en `ui-lib` y 150 en `demo-app`); bundle de `demo-app`: 268,82 kB brutos y 70,80 kB transferidos.

**Storybook:** no se incluyó. A la fecha de esta entrega `@storybook/angular` 10.5 acepta Angular 22 en su framework webpack, pero su `peerDependencies` de TypeScript no admite TypeScript 6, que Angular 22 exige; el ajuste aparece en la 10.6 (alfa). Para no introducir dependencias inestables se dejó como mejora futura.

---

## 10. Limitaciones conocidas

1. **Totales frente a eliminaciones locales:** `info.count` de la API no conoce lo ocultado en el cliente; se informa con «N registros ocultos localmente».
2. **`air_date`, especie, tipo y dimensión** se muestran como los entrega la API (en inglés); solo se traducen los estados y los géneros.
3. **Punto de color** del filtro de estado: solo visible en el control cerrado.
4. **Fallo intermitente de la API en línea:** mitigado con reintentos; su causa exacta no se confirmó.
5. **Sin pruebas de extremo a extremo:** las pruebas son unitarias (Vitest + jsdom); no demuestran el CSS final, por eso se complementaron con comprobaciones sobre el CSS compilado (ver bitácora).

---

## 11. Uso de Inteligencia Artificial

El registro completo (qué se pidió, qué se aceptó y qué se rechazó o modificó, y por qué) está en [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md). En resumen:

- **Claude (chat, Anthropic):** arquitecto y revisor (diseño de la API de componentes, accesibilidad, contraste, revisión de informes).
- **Claude Code (Anthropic):** implementación hasta el commit `a92df1b`.
- **opencode con `opencode/big-pickle`:** implementación y cierre desde `a92df1b`.
- Ningún cambio se integró sin builds, pruebas y salida cruda verificados.