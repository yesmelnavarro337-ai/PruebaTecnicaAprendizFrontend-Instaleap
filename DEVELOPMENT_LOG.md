# Bitácora de Desarrollo — Instaleap UI Library & Explorer de Recursos

**Prueba técnica:** Aprendiz / Practicante Frontend Developer · Instaleap  
**Candidato:** Yesmel Jose De La Torre Navarro  
**Entorno:** Windows 11 / PowerShell · Node 24.16.0 · npm 11.13.0 · Git 2.55.0 · Angular CLI 22.3.0  
**Repositorio:** monorepo Angular 22.3 con `projects/ui-lib` (`@instaleap/ui-lib`) y `projects/demo-app`.

Esta bitácora resume, de forma breve, **qué se decidió, qué problemas aparecieron, cómo se resolvieron** y **cómo se usó la IA** (qué se pidió, qué se aceptó y qué se rechazó o modificó, y por qué). Cada afirmación apunta a un commit o a una prueba. Lo que no pudo verificarse se marca como tal.

---

## 1. Resumen ejecutivo

| Aspecto | Estado |
|---|---|
| Librería `ui-lib` | 4 componentes exportados: `UiButton`, `UiCard`, `UiSelect`, `UiTable`. Signals (`input()`, `output()`, `model()`), `OnPush`, cero `any`. Desacoplada de Rick and Morty. |
| `demo-app` | Explorador de Personajes, Episodios y Ubicaciones: `ui-select` de Recurso y de Estado, búsqueda, paginación, tabla con carga/vacío/error, modal de detalle con todos los campos, eliminación con confirmación y deshacer, registro de eventos, vista tabla/cuadrícula. |
| Estado global | `ExplorerStore` con signals + RxJS `switchMap`. |
| Pruebas | **179 pruebas en verde**: 29 en `ui-lib` y 150 en `demo-app`. Ver §9. |
| Bundle `demo-app` | 268,82 kB brutos (70,80 kB transferidos). |
| Publicación | `@yesmelnavarro337-ai/ui-lib@0.1.0` publicado en GitHub Packages (`https://npm.pkg.github.com`), tag `v0.1.0`, 7 archivos / 21,8 kB (§8 y §9). |
| Deseables | Vitest: hecho. Publicación: hecha. Despliegue en Vercel: ver README. Storybook: no realizado (§8). |

---

## 2. Cómo se trabajó (método y uso de IA)

**Roles.**
- **Claude (chat):** arquitecto y revisor. Diseñó la API de los componentes, redactó los prompts para el agente de código, revisó cada informe exigiendo salida cruda (builds, tests, `grep`, `git show --stat`) y midió contrastes.
- **Claude Code:** implementó el código hasta el commit `a92df1b`.
- **opencode (modelo `opencode/big-pickle`):** implementó desde `a92df1b`: documentación, pulido visual, correcciones y cierre.
- **Persona (yo):** decidió el alcance, validó visualmente en el navegador y aprobó o rechazó propuestas.

**Reglas de trabajo** (archivo `AGENTS.md` fuera del repositorio):
- No instalar dependencias ni cambiar configuración sin mostrar antes los comandos.
- No hacer `push` ni `merge` sin autorización.
- Alcance congelado; no tocar `projects/ui-lib` salvo petición explícita.
- Afirmar que algo funciona **solo con la salida cruda** del comando que lo demuestra.
- Commits atómicos con Conventional Commits; builds y tests antes de terminar cada tarea.

**Técnica de verificación.** Los tests de jsdom comprueban nombres de clase, no que el CSS exista o gane. Para compensarlo se usaron tres defensas:
1. Pruebas que **fallan antes y pasan después** del cambio (se pega el fallo).
2. **Pruebas de mutación** manuales (romper el código a propósito y ver que el test falle).
3. `grep` sobre el CSS compilado con **control positivo** (la clase existe) y **control negativo** (`zzz-no-existe` no existe).

**Casos en que la IA afirmó sin evidencia o se equivocó** (y qué se hizo):
- Un agente declaró correcto un cambio visual que solo se había comprobado por nombres de clase; se añadieron los controles de CSS descritos arriba.
- opencode no capturó la salida «el test falla antes» en las tareas de JSDoc/modal (16) y encabezado (18); se dejó constancia aquí en lugar de inventarla.
- Una consulta web inicial a la API devolvió datos inconsistentes; se descartó como evidencia y todo se contrastó después con `curl.exe`.
- opencode perdió contexto tras compactar sesiones; se corrigió pidiéndole `git log`/`git status` crudos antes de seguir.
- Mi propia recomendación de usar botones segmentados (radios) para el recurso contradecía el enunciado (§5, reto 11) y hubo que revertirla.
- opencode **se negó correctamente** a empezar una tarea con el árbol sucio (`angular.json` o la bitácora modificados); esa regla evitó pisar trabajo.

---

## 3. Análisis de la API (hecho con `curl.exe`)

| Consulta | Resultado | Decisión derivada |
|---|---|---|
| `/character?status=alive` | 200, 439 de 826 personajes | El filtro de estado funciona solo en Personajes. |
| `/character?name=zzzzqq` | **404** con `{"error":"There is nothing here"}` | Un 404 con ese cuerpo es **vacío, no error**. |
| `/character?page=9999` | 404 con el mismo cuerpo | Página fuera de rango = vacío, sin banner de error. |
| `/episode?status=alive` | 200, 51 episodios; **ignora** `status` | Filtro de estado deshabilitado en Episodios y Ubicaciones. |
| `/location?status=alive` | 200, 126 ubicaciones; **ignora** `status` | Ídem. |
| `/character?name=rick&page=1..6` | 200 con `Access-Control-Allow-Origin: *` (107 resultados, 6 páginas); página 7 → 404 | Base del análisis del fallo en línea (reto 10). |

---

## 4. Decisiones de arquitectura

| Decisión | Alternativa descartada | Motivo | Evidencia |
|---|---|---|---|
| `ui-lib` genérica (`UiTable<T extends object>`, `TableColumn<T>`) sin tipos de Rick and Morty | Tipar la tabla con `Character` | Reutilizable; el enunciado pide librería desacoplada. | `git grep` de aislamiento; exports de `public-api.ts`. |
| `UiSelect` sobre `<select>` nativo | Dropdown personalizado | Rueda nativa en móvil, teclado y lectores de pantalla sin trabajo extra. | `select.ts`, 6 mutaciones verificadas. |
| `value = model<string \| null>` como única fuente de verdad | Señal interna duplicada | Evita desincronización con el padre. | Test `resets to placeholder when value is set back to null`. |
| `TableColumn.key: keyof T & string` | `string` | Error de compilación si la clave no existe en `T`. | Mutación: con `string` aparece TS7053. |
| Prioridad de estados en la tabla: `loading > error > vacío > datos` | Mostrar varios a la vez | Un solo estado visible a la vez; `<thead>` siempre visible. | `table.spec.ts`. |
| `ExplorerStore` con signals y `toObservable(query).pipe(switchMap(...))` | `mergeMap`/`subscribe` por evento | `switchMap` cancela la petición vieja: sin condiciones de carrera. | Mutación `switchMap→mergeMap` hace fallar los tests de carrera. |
| Debounce de 400 ms **solo sobre el input**, no sobre la consulta | Debounce en toda la consulta | Cambiar de recurso o de estado debe ser inmediato. | `fast typing "r","ri","rick" triggers only 1 request`. |
| 404 «There is nothing here» → vacío; otros errores → `errorMessage` | Tratar todo 404 como error | Distingue «sin resultados» de «falló». | `rick-and-morty-api.service.spec.ts`. |
| Eliminación **local** (`_deletedByResource`) con deshacer | Llamar a la API (no existe `DELETE`) | La API es de solo lectura. | `removeLocally`/`restoreLocally`. |
| Tokens semánticos `--ui-*` + preset de Tailwind 3.4 en `ui-lib`; tema oscuro solo en `demo-app` | Tailwind v4 / colores fijos | Theming sin tocar la librería. | `tailwind-preset.cjs`, `styles.css`. |
| Alias `@instaleap/ui-lib` vía `tsconfig paths` | Compilar la librería antes de cada `serve` | Desarrollo más rápido; el demo importa **solo** de `@instaleap/ui-lib`. | `tsconfig.json`. |

---

## 5. Retos encontrados y cómo se resolvieron

**1. 404 como estado vacío.** La API usa 404 para «sin resultados». *Solución:* el servicio convierte el 404 con el cuerpo exacto en una respuesta vacía; cualquier otro 404 o error se propaga. *Evidencia:* `propagates 404 with a different error body as a real error`.

**2. Filtro de estado inaplicable fuera de Personajes.** *Solución:* el `ui-select` de Estado queda deshabilitado, el filtro se reinicia a `null` en el mismo tick y se muestra una nota «El filtro de estado solo está disponible para Personajes.» (`#status-filter-hint`, fuera de la fila de controles para no romper la alineación; commit `47d0012`).

**3. Condiciones de carrera.** Cambiar rápido de recurso o de página podía pintar una respuesta vieja. *Solución:* `switchMap`. *Mutación:* con `mergeMap` falla `expected 'Old Rick' to be 'Morty Smith'`.

**4. `distinctUntilChanged()` rompía la búsqueda.** Tras buscar «rick», cambiar de recurso y volver a teclear «rick», no se lanzaba la petición, porque el operador conservaba estado que el reinicio síncrono de los signals no conocía (`2742886`). *Solución:* quitar el operador; los signals ya deduplican. *Prueba de regresión:* falló con el operador y pasa sin él.

**5. Paginación.** Se colapsaba el paginador durante la carga y se perdía el foco del teclado al deshabilitar el botón de un extremo. *Solución:* conservar `info.pages` mientras carga el mismo recurso y mover el foco al botón opuesto con `afterNextRender` (`1624fac`).

**6. Contraste (WCAG 2.1 AA).** La revisión detectó: blanco sobre `#EF4444` (3,76:1), `danger` como texto (3,97:1), bordes de control con `border` (1,46:1), `primary-hover` oscuro (4,02:1) y `danger-fg` claro en hover (4,36:1). *Solución:* roles nuevos `danger-fg` y `border-strong`, `primary-hover` aclarado, `danger-fg` claro `#991B1B`. Resultado: texto normal ≥ 4,5:1 y controles ≥ 3:1; **peor caso de texto 4,80:1**, peor caso de alerta 5,43:1.

**7. `bg-radial` no existe en Tailwind 3.** Era una clase de la v4 y fallaba en silencio. *Solución:* clase CSS propia `.background-fixed` con `radial-gradient`.

**8. Insignias de estado grises.** `displayCharacters()` traducía el estado antes de pasarlo al `StatusBadge`, que buscaba estilos por el valor crudo de la API, y un `as` ocultó el error de tipos. *Solución:* pasar el valor crudo y traducir solo al mostrar (`49ee858`). *Lección:* los tests de jsdom por nombre de clase no lo detectaron; se añadió un test que falla antes. Desde entonces no se aceptan `as` nuevos sin justificación.

**9. Errores de red mal descritos.** Un `status 0` se mostraba como «No hay conexión» y faltaba el 429. *Solución:* mensajes distintos para 0, 429, 5xx y 404 (`063f921`), botón **Reintentar** (`ce7f822`) y foco devuelto al encabezado de resultados con `afterNextRender` (`3fed881`).

**10. Fallo intermitente en línea (CORS).** La consola mostró `Access to fetch ... character?name=rick&page=6 ... blocked by CORS policy` aun con internet. Con `curl.exe` las páginas 1–6 respondieron 200 con `Access-Control-Allow-Origin: *`, la 7 un 404 también con CORS. Las páginas 1 y 6 salieron `cf-cache-status: MISS` y las demás `HIT`.
- **Hipótesis (no confirmada):** cuando la consulta no está en la caché de Cloudflare y el servidor de origen falla o tarda, la respuesta de error de Cloudflare no lleva cabecera CORS; Chrome lo muestra como bloqueo CORS y Angular lo recibe como `status 0`. Un segundo intento suele funcionar porque ya quedó en caché.
- **Mitigación (`9da473b`):** el store reintenta **solo** errores transitorios (`status 0`, 429 y 5xx), hasta 2 veces con esperas de 800 ms y 1600 ms, dentro del `switchMap` interno (cambiar de consulta cancela la espera). No reintenta el 404 de «sin resultados». Mientras tanto la tabla sigue en su skeleton. Pruebas con temporizadores simulados cubren éxito tras fallo, agotamiento, 429/503, 404 sin reintento, cancelación y el reintento manual.
- **Estado:** el fallo no se volvió a reproducir; la causa exacta no se pudo capturar en el momento.

**11. Los botones segmentados contradecían el enunciado.** Al adoptar el prototipo sustituí el `ui-select` de Recurso por radios (`f8f76cb`); el enunciado exige un `ui-select` de Recurso. *Solución:* se restauró el `ui-select` (`47d0012`). Después se probó que las tarjetas de totales cambiaran de recurso (`10e2bf9`) y, tras verlo en pantalla, se **retiró** en la Tarea 24: tres formas de elegir lo mismo recargaban la barra. Las tarjetas son hoy solo informativas.

**12. Punto de color del estado.** Quedaba oculto y luego descentrado, porque se centraba respecto a un contenedor que incluía la etiqueta. *Solución:* anclarlo desde abajo (`bottom-5 translate-y-1/2`) con la altura del `<select>` fija en todos los tamaños (`3d2a2ff`). *Límite:* un `<select>` nativo no puede pintar el punto dentro de la lista desplegada; solo aparece en el control cerrado (decisión consciente: se mantiene el nativo).

**13. Modal de detalle.** Mostraba solo algunos campos. *Solución:* todos los campos de cada recurso, con enlaces `rel="noopener noreferrer"` y listas (episodios, personajes, residentes) como conteo más `<details>` con los IDs (`idFromUrl`, `71f6515`). Después se corrigieron las **URLs largas que se cortaban** (`[overflow-wrap:anywhere]` y `min-w-0`, `65b50cc`) y el **scroll del fondo con el modal abierto** (bloqueo de `body` restaurable al cerrar y al destruir, `568182c`).

**14. Encabezado.** Pasó de estar contenido en `max-w-7xl` a ocupar todo el ancho para que el logo y el texto queden en los bordes (`9d8dce4`), sin tocar el resto.

**15. Pruebas débiles.** Algunas usaban `toContain('1')`. *Solución:* reforzadas con prueba de mutación (`6565ced`).

**16. Publicación en GitHub Packages.** El scope `@instaleap` del enunciado no corresponde al propietario del repositorio (`yesmelnavarro337-ai`), que es obligatorio en GitHub Packages; por eso se publicó como `@yesmelnavarro337-ai/ui-lib@0.1.0` y se mantuvo el alias `@instaleap/ui-lib` del monorepo en `tsconfig.json` para no tocar los imports del demo. Hubo dos intentos fallidos de `npm login`: uno cancelado y otro con `403` por usuario mal escrito; el tercer intento funcionó. Durante la publicación npm avisó de que normalizó `repository.url`; en `projects/ui-lib/package.json` quedó escrito como `git+https://github.com/yesmelnavarro337-ai/PruebaTecnicaAprendizFrontend-Instaleap.git`. El resultado fue un tarball de 7 archivos (21,8 kB) con `LICENSE`, `README.md`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs`, su `.map`, `package.json`, `tailwind-preset.cjs` y `types/yesmelnavarro337-ai-ui-lib.d.ts`; el tag de GitHub es `v0.1.0` (`f9f56e7`, `2bd25df`).

**17. Despliegue de la demo.** Se desplegó en Vercel como aplicación estática; la URL pública es https://demo-app-red-three.vercel.app/.
- Install command: `npm ci`.
- Build command: `npx ng build demo-app`.
- Output directory: `dist/demo-app/browser`.

---

## 6. Prototipo de Figma Make: qué se adoptó y qué no
**Prototipo de referencia (Figma Make):** https://said-skip-67339501.figma.site/

La prueba pide un `ui-select` de Recurso, un `ui-select` de Estado y componentes propios; el prototipo aportó el aspecto.

| Elemento | Decisión | Motivo |
|---|---|---|
| Paleta oscura (`#04070B`, verde `#97CE4C`, turquesa `#44D9E6`, rojo `#FF4D5E`) y tipografías *Bangers* y *Space Grotesk* auto-hospedadas | **Adoptado** | Identidad visual; fuentes locales eliminan dependencia de CDN. |
| Logo SVG propio y fondo de aurora en CSS | **Adoptado** | Sin figuras protegidas de la serie. |
| Tarjetas de totales encima de la barra, con icono y número | **Adoptado** (iconos ocultos por debajo de 640 px) | Se parece al prototipo y se lee bien en móvil. |
| Barra única horizontal con Recurso, Estado y búsqueda | **Adoptado** | Pedido explícito. |
| Anillos de color en avatares según estado (tabla, cuadrícula y detalle) | **Adoptado** | Refuerza el estado, que además siempre se escribe en texto. |
| Total en vivo junto al encabezado de resultados | **Adoptado** | Complementa los totales globales. |
| Punto de color en el filtro de estado | **Adoptado** con límite del `<select>` nativo | Ver reto 12. |
| Desplegable personalizado | **Descartado** | `UiSelect` debe ser nativo (accesibilidad móvil). |
| Pestañas o radios segmentados para el Recurso | **Descartado** | El enunciado exige `ui-select` (reto 11). |
| Tarjetas de totales como atajo de recurso | **Probado y retirado** | Redundante con el `ui-select`. |
| Atajo de teclado «/», botones solo con icono, registro flotante | **Descartado** | Funcionalidad fuera del alcance. |
| Textos de 9–10 px | **Descartado** | Mínimo 12 px. |
| Sonido, halo exagerado, huevo de pascua, «C-137» fijo en componentes | **Descartado** | Intrusivo, mala legibilidad o acoplamiento temático. |
| Intro animada | **Cancelada** | Alcance; no se implementó. |

---

## 7. Accesibilidad y contraste

- Texto ≥ 12 px; foco visible con el anillo turquesa en los controles.
- Contraste medido con luminancia relativa sRGB y composición alfa real: texto normal ≥ 4,5:1 (peor caso 4,80:1), controles e indicadores ≥ 3:1.
- El estado nunca se transmite solo por color: insignia con texto «Vivo/Muerto/Desconocido», punto decorativo con `aria-hidden`.
- `<dialog>` nativo para el modal (foco contenido, Escape y fondo inerte); `role="alert"` para errores; `role="status"` para el aviso de deshacer; `role="search"`; `aria-busy` en cargas.
- Detalles de interfaz: al pulsar **Reintentar** el foco vuelve al encabezado de resultados; tras paginar al extremo el foco pasa al botón opuesto.

---

## 8. Desviaciones respecto del enunciado y limitaciones

**Desviaciones deliberadas**
- La opción «Todos los estados» es el *placeholder* del `ui-select` (valor `null`); `UiSelect` no tiene un valor «todos».
- `TableColumn` tiene una propiedad opcional `cell` y los tipos del modelo son `readonly`: son extensiones **aditivas** que no cambian el contrato base de `UiTable`.
- Extras fuera de la lista mínima: registro de eventos, deshacer con aviso, contadores globales, paginación, vista cuadrícula, reintento y totales en vivo.
- Prefijos: `ui-` para la librería y `app-` para la aplicación.

**Limitaciones conocidas**
- `info.count` de la API no descuenta los registros ocultos localmente; se muestra «N registros ocultos localmente».
- `air_date`, `species`, `type` y `dimension` se muestran como los entrega la API (en inglés).
- El punto de color del filtro no aparece dentro de la lista desplegable.
- El fallo CORS intermitente (reto 10) tiene causa probable pero no confirmada.

**Deseables**
- **Vitest:** hecho.
- **Despliegue:** en Vercel (instrucciones en el README).
- **Publicación del paquete:** **hecha** en GitHub Packages como `@yesmelnavarro337-ai/ui-lib@0.1.0` (`https://npm.pkg.github.com`, MIT, tag `v0.1.0`), con 7 archivos y 21,8 kB. Se usó el scope del propietario porque `@instaleap` no corresponde a la cuenta de GitHub; el alias `@instaleap/ui-lib` sigue vivo solo dentro del monorepo. Los consumidores necesitan un `.npmrc` con `@yesmelnavarro337-ai:registry=https://npm.pkg.github.com` y un token con `read:packages`. El detalle está en el reto 16 y en el README.
- **Storybook:** no realizado. A noviembre de 2026 `@storybook/angular` 10.5 declara soporte de Angular 22 en su framework webpack, pero su `peerDependencies` de TypeScript no admite la versión 6 que Angular 22 exige; el ajuste figura en la versión 10.6 (alfa). No se quiso introducir dependencias inestables en la entrega.

---

## 9. Verificación final

```bash
npm ci
npx ng build ui-lib
npx ng build demo-app
npm test            # ui-lib + demo-app
npx ng serve demo-app   # también: npm start
```

- Cifras finales: `ui-lib` 4 archivos / 29 pruebas; `demo-app` 9 archivos / 150 pruebas; total **179 pruebas**.
- Builds correctos; `dist/ui-lib` incluye `LICENSE`, `README.md`, `tailwind-preset.cjs`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs`, su `.map` y `types/yesmelnavarro337-ai-ui-lib.d.ts`.
- La Tarea 24 retiró el atajo de las tarjetas y ocultó sus iconos en móvil; las cifras de arriba son las de `npm test` final.
- `git grep` de aislamiento: `ui-lib` no importa nada de la API ni de `demo-app`; `demo-app` importa solo de `@instaleap/ui-lib`.

---

## 10. Cronología de commits por hito

| Hito | Commits (rama / fecha) |
|---|---|
| Base y `ui-lib` | `8da03a8` scaffold · `75d6fa5` TypeScript estricto, alias y Tailwind 3 · `7b01507` `ui-button` · `f355e78` `ui-card` · `debbbfc` `ui-select` · `f1f4b93` `ui-table` (23-nov) |
| Modelos, servicio y store | `3269bde`, `1308dd5` · `b6b54e4` modal · `54d110a`, `479f122` explorador, detalle y confirmación (23-nov) |
| Tokens y contraste | `bffe413`, `6864d97` roles semánticos · `c6c800d` tema oscuro · `34c993a`, `0f9c824` correcciones de contraste (24-nov) |
| Rediseño Figma Make | `7487a2c`, `a77c0d0` paleta, fuentes y fondo · `f3c3056` pulido · `61b1e09` fusión (24-nov) |
| Extras 1–7 | `8a09dbe` registro de eventos · `a1dfccc` deshacer · `6123664` contadores · `00e20e0` búsqueda · `09fbf88` paginación · `82b1157`, `7b21e46` celdas y avatar · `134bb51` cuadrícula (24/25-nov) |
| Documentación inicial | `859600a`, `4d48008`, `ee45083`, `a92df1b` (25-nov) |
| Correcciones y pulido | `49ee858` insignias · `063f921` errores · `ce7f822` reintentar · `e65b44f` anillos · `4f7e440` total en vivo · `3fed881` foco (25/26-nov) |
| Barra y totales | `64c3d7a` barra única · `e3d64b4`, `6590518` tarjetas · `f8f76cb`, `77f0999`, `55d4585`, `b09f873` · `47d0012` Recurso vuelve a `ui-select` (26-nov) |
| Cierre | `9d8dce4` encabezado · `b73ebac` JSDoc · `71f6515` modal completo · `97b19b4`, `7b74d58` OnPush en specs · `3d2a2ff` punto del estado · `10e2bf9` atajo (retirado después) · `65b50cc` URLs · `568182c` scroll · `553cbd8` `npm start` · `9da473b` reintentos automáticos |
| Publicación y cierre documental | `b180a2a` fusión de extras 1–7, pulido y documentación · `f9f56e7` metadatos del paquete · `2bd25df` bitácora · tag `v0.1.0` (26-nov) |

Etiquetas: `estable-figma`, `estable-extras-1-7`, `v0.1.0`. Ramas: `master`, `feat/extras`, `design/figma-make`, `design/polish-2`, `respaldo/segmentos` (conserva los segmentos retirados).
