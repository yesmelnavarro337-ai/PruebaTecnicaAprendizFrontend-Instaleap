# Bitácora de Desarrollo — Instaleap UI Library & Rick and Morty Explorer

**Proyecto:** Prueba Técnica Aprendiz / Practicante Frontend Developer  
**Empresa:** Instaleap S.A.S.  
**Candidato:** Jhonirys  
**Entorno de Desarrollo:** Windows 11 / PowerShell  
**Herramientas Base:** Node.js v24.16.0 | npm 11.13.0 | Git 2.55.0.windows.3 | Angular CLI 22.3.0  

---

## 1. Fase 0: Diagnóstico de Entorno y Análisis de la API de Rick and Morty

### Diagnóstico de Herramientas Locales
- **Node.js:** `v24.16.0`
- **npm:** `11.13.0`
- **Git:** `git version 2.55.0.windows.3`
- **Angular CLI:** `22.3.0`

---

### Análisis de Comportamiento de la API Pública de Rick and Morty

Se ejecutaron pruebas directas mediante `curl.exe` contra los endpoints de la API (`https://rickandmortyapi.com/api`) para documentar contractos de datos, códigos de respuesta HTTP y casos borde.

#### 1. Endpoint `/character?status=alive`
- **Código HTTP:** `200 OK`
- **Respuesta:**
  ```json
  {
    "info": {
      "count": 439,
      "pages": 22,
      "next": "https://rickandmortyapi.com/api/character?page=2&status=alive",
      "prev": null
    },
    "results": [ ... ]
  }
  ```
- **Conclusión:** El filtro `status` funciona correctamente y reduce el universo de personajes (de 826 totales a 439 vivos).

#### 2. Búsqueda sin coincidencias: `/character?name=zzzzqq`
- **Código HTTP:** `404 Not Found`
- **Cuerpo de error:**
  ```json
  {
    "error": "There is nothing here"
  }
  ```
- **Hallazgo Crítico:** La API no retorna un arreglo vacío `[]` con código 200 cuando no encuentra registros; en su lugar, devuelve un **error HTTP 404** con la propiedad `{ error: "There is nothing here" }`.
- **Decisión Arquitectónica:** En `RickAndMortyApiService` debemos capturar el status 404 con operador `catchError`. Si el mensaje de error es `"There is nothing here"`, el servicio no debe lanzar una excepción no controlada, sino emitir un estado de lista vacía (`results: []`, `count: 0`), diferenciando claramente una búsqueda sin resultados de un error de red o servidor (HTTP 500/timeout).

#### 3. Paginación fuera de rango: `/character?page=9999`
- **Código HTTP:** `404 Not Found`
- **Cuerpo de error:**
  ```json
  {
    "error": "There is nothing here"
  }
  ```
- **Conclusión:** Cualquier página que exceda `info.pages` disparará un 404 con el mismo cuerpo de error.

#### 4. Endpoint `/episode?status=alive`
- **Código HTTP:** `200 OK`
- **Respuesta:**
  ```json
  {
    "info": {
      "count": 51,
      "pages": 3,
      "next": "https://rickandmortyapi.com/api/episode?page=2",
      "prev": null
    },
    "results": [ ... ]
  }
  ```
- **Hallazgo Crítico:** Devuelve exactamente los 51 episodios totales de la serie. El parámetro `status` es **completamente ignorado** por el backend de la API para el recurso `/episode`.

#### 5. Endpoint `/location?status=alive`
- **Código HTTP:** `200 OK`
- **Respuesta:**
  ```json
  {
    "info": {
      "count": 126,
      "pages": 7,
      "next": "https://rickandmortyapi.com/api/location?page=2",
      "prev": null
    },
    "results": [ ... ]
  }
  ```
- **Hallazgo Crítico:** Devuelve las 126 ubicaciones totales registradas. Al igual que con `/episode`, el parámetro `status` es **completamente ignorado** por el endpoint `/location`.

---

### Decisiones de Arquitectura y UX Derivadas del Análisis

1. **Selector de Status Condicional (Opción A):**
   - El componente `ui-select` para `status` se mantendrá visible en la interfaz para mantener coherencia espacial.
   - Cuando el recurso activo sea `episodes` o `locations`, el selector pasará a estado `disabled=true` con el placeholder explicativo: `"No aplicable a este recurso"`.
   - El estado del filtro en `ExplorerService` se restablecerá a `null` de inmediato para evitar enviar parámetros fantasma.
2. **Tratamiento Defensivo de Errores vs Estados Vacíos:**
   - La tabla genérica `ui-table` debe mostrar `emptyMessage` cuando `rows.length === 0` y `errorMessage === null`.
   - Si la API responde 404 con `"There is nothing here"`, se interpreta como lista vacía (`emptyMessage`).
   - Si la API responde 500, error de conexión, o cualquier otro fallo, se establece `errorMessage` y la tabla renderiza su banner de error.


---

## 2. Fase 1: Limpieza, Configuración de TypeScript y Tailwind CSS v3

### Limpieza de Placeholders Generados
- Se eliminaron los artefactos autogenerados por el CLI: `projects/ui-lib/src/lib/ui-lib.ts` y `projects/ui-lib/src/lib/ui-lib.spec.ts`.
- `projects/ui-lib/src/public-api.ts` quedó limpio como superficie de exportación pública (`export {};`).
- La plantilla `projects/demo-app/src/app/app.html` fue reemplazada por un contenedor semántico limpio, y `projects/demo-app/src/app/app.spec.ts` se desacopló del placeholder generado.
- Commit atómico realizado: `chore: remove generated placeholders`.

### Configuración del Test Runner
- **Runner por defecto:** En Angular 22, el builder `@angular/build:unit-test` utiliza **Vitest** (v5.1.1) por defecto como test runner con entorno `jsdom`, eliminando Karma/Jasmine de la configuración base.

### Configuración de TypeScript Estricto y Resolución de Path Alias
- **TypeScript Estricto:** Se agregó explícitamente `"strict": true` en `compilerOptions` y `"strictTemplates": true` en `angularCompilerOptions` dentro del `tsconfig.json` raíz para garantizar chequeos de tipos rigurosos y tipado estricto en templates.
- **Resolución de TS5090:** Se corrigió el path alias de la librería en `tsconfig.json` a `"@instaleap/ui-lib": ["./projects/ui-lib/src/public-api.ts"]`. En TypeScript moderno, omitir el prefijo `./` en rutas relativas de `paths` detona el error TS5090.
- **Renombrado de Paquete:** El paquete `projects/ui-lib/package.json` fue nombrado oficialmente `@instaleap/ui-lib`, añadiendo `tailwindcss: "^3.4.0"` a `peerDependencies` y definiendo el subpath export `"./preset": "./tailwind-preset.cjs"` sin alterar la compilación raíz.

### Integración de Tailwind CSS v3 y Tokens Semánticos
- **Preset de la Librería:** Se implementó `projects/ui-lib/tailwind-preset.cjs` con una paleta de tokens puramente semánticos (`primary`, `surface`, `danger`, `accent`), sin acoplamiento a marcas externas.
- **Copia de Asset:** Se configuró en `angular.json` la propiedad `assets` bajo `@angular/build:library` para copiar `tailwind-preset.cjs` a la raíz de `dist/ui-lib`.
- **Rutas Relativas al CWD en Tailwind:** En Tailwind v3, las rutas relativas en la directiva `content` se resuelven contra `process.cwd()` (la raíz del workspace donde se ejecuta el comando de build) y no respecto a la ubicación del archivo `tailwind.config.js`. Por tanto, se utilizó `path.join(__dirname, ...)` en `projects/demo-app/tailwind.config.js` para asegurar una resolución absoluta e inmune a variaciones de contexto de ejecución.
- **Prueba de Distribución (Dist Verification):** Se verificó mediante un switch temporal del alias a `["./dist/ui-lib"]` y de `content` hacia `dist/ui-lib/**/*.mjs` que `demo-app` compila y genera adecuadamente las utilidades CSS de Tailwind en el bundle final, tras lo cual se restauraron los paths a `src` para desarrollo.


---

## 3. Fase 2: Implementación de UiButton y Verificación de Distribución con Control Negativo

### Implementación del Componente UiButton
- **Ubicación:** `projects/ui-lib/src/lib/components/button/button.ts` y `button.models.ts`.
- **Arquitectura de Componente:**
  - Selector: `ui-button`, estrategia `ChangeDetectionStrategy.OnPush`, host con clase `inline-block`.
  - Tipos exportados: `ButtonVariant` (`'primary' | 'secondary' | 'danger'`) y `ButtonSize` (`'sm' | 'md' | 'lg'`).
  - Inputs con signals de Angular: `label = input.required<string>()`, `variant = input<ButtonVariant>('primary')`, `size = input<ButtonSize>('md')`, `disabled` y `loading` con transformación `booleanAttribute` para habilitar sintaxis declarativa (`<ui-button disabled>`).
  - Output: `clicked = output<void>()`.
  - Bloqueo unificado: `blocked = computed(() => this.disabled() || this.loading())`. El botón nativo enlaza `[disabled]="blocked()"` y `[attr.aria-busy]="loading()"`. Las interacciones de clic son ignoradas cuando `blocked()` es verdadero.
  - Mapeo de estilos Tailwind: Clases estáticas y completas mapeadas mediante `Record<ButtonVariant, string>` y `Record<ButtonSize, string>`, garantizando que Tailwind CSS extraiga los tokens semánticos del preset (`primary`, `surface`, `danger`) sin interpolación dinámica.
  - Spinner inline con `svg.animate-spin` renderizado condicionalmente bajo `@if (loading())` con `aria-hidden="true"`.
- **Commit atómico:** `feat: add ui-button component with variant support`.

### Pruebas Unitarias con Vitest
- **Archivo:** `projects/ui-lib/src/lib/components/button/button.spec.ts`.
- **Resultados:** 5 pruebas pasadas exitosamente (5/5) verificando:
  1. Emisión de evento `clicked` en estado activo.
  2. Supresión de emisión cuando `disabled` es `true`.
  3. Supresión de emisión y presencia de `aria-busy="true"` cuando `loading` es `true`.
  4. Renderizado del spinner SVG única y exclusivamente cuando `loading` es `true`.
  5. Actualización reactiva de clases Tailwind al mutar la señal de `variant`.

### Hallazgo: Insuficiencia de la Prueba de Dist en Fase 1
- **Diagnóstico:** En la prueba de distribución de la Fase 1, `public-api.ts` contenía `export {}` y no se importaba ningún componente en `demo-app`. Aunque el build compiló, la presencia de clases semánticas en el CSS final (`bg-surface`, `text-primary`, `text-danger`) provenía exclusivamente de clases que se habían escrito en el HTML de la propia demo, no de la librería en `dist/`. No existía certeza de que Tailwind estuviera extrayendo utilidades desde los bundles `.mjs` de `dist/`.

### Nueva Prueba de Dist con Control Negativo y Positivo
- **Metodología:** Se utilizó la clase `animate-spin`, presente únicamente en el template de `UiButton` dentro del bundle empaquetado `dist/ui-lib/fesm2022/instaleap-ui-lib.mjs` y ausente en `demo-app`.
- **Control Negativo (a):** Se configuró el alias a `["./dist/ui-lib"]` y el `content` de Tailwind apuntando únicamente a `demo-app/src` (excluyendo `dist/` y `ui-lib/src`). Resultado: El bundle CSS final (`styles-GKWZJZI2.css`, 6.75 kB) **NO** contuvo la clase `animate-spin` ni la animación `@keyframes spin`.
- **Control Positivo (b):** Se mantuvo el alias a `["./dist/ui-lib"]` y se agregó `dist/ui-lib/**/*.mjs` al `content` de Tailwind. Resultado: El bundle CSS final (`styles-UMJXKR3T.css`, 9.61 kB) **SÍ** incorporó `animate-spin` y la regla `@keyframes spin{to{transform:rotate(360deg)}}`.
- **Conclusión:** Se confirmó con rigor empírico que Tailwind escanea e inyecta las utilidades contenidas dentro de los bundles precompilados de la librería. Se restauraron los paths a `src` para continuar el desarrollo.


---

## 4. Fase 3: Implementación de UiCard y Decisión de Accesibilidad en Encabezados

### Implementación del Componente UiCard
- **Ubicación:** `projects/ui-lib/src/lib/components/card/card.ts` y `card.models.ts`.
- **Arquitectura del Componente:**
  - Selector: `ui-card`, estrategia `ChangeDetectionStrategy.OnPush`, host con clase `block`.
  - Tipo exportado: `CardElevation` (`'flat' | 'raised' | 'outlined'`).
  - Inputs con signals: `title = input.required<string>()`, `subtitle = input<string | null>(null)`, `elevation = input<CardElevation>('raised')`.
  - Output: `headerClicked = output<void>()`.
  - Proyección de contenido: Única ranura mediante `<ng-content />` para cuerpo de tarjeta sin slots nombrados.
  - Mapeo de elevación: `Record<CardElevation, string>` aplicando tokens semánticos:
    - `flat`: Sin sombra ni borde perimetral (`bg-surface`).
    - `raised`: Con sombra de elevación (`bg-surface shadow-md`).
    - `outlined`: Con borde semántico (`bg-surface border border-surface-300`).
- **Commit atómico:** `feat: add ui-card component with content projection`.

### Decisión de Accesibilidad y Compromiso de Diseño (Trade-off)
- **Estructura Semántica:** Se implementó `<h3><button type="button" (click)="headerClicked.emit()">...</button></h3>`.
  - En la especificación HTML, un elemento de encabezado (`<h1>`-`<h6>`) que contiene contenido interactivo como un `<button>` es completamente válido. Esto asegura que los lectores de pantalla anuncien el título como un encabezado de nivel 3 dentro del esquema de navegación del documento, y al mismo tiempo identifiquen el elemento como accionable.
  - Se descartó explícitamente el antipatrón `<div (click)>` (que carece de semántica y accesibilidad por teclado por defecto) y la anidación inválida de encabezados `<p>`/`<h3>` dentro de un `<button>`.
- **Compromiso Documentado (Trade-off):** Dado que el encabezado encapsula un elemento nativo `<button type="button">`, este siempre será un objetivo enfocable en la secuencia de tabulación del teclado (`focus-visible` con anillo `ring-primary-500`), independientemente de si el consumidor de la librería adjunta o no un listener al evento `(headerClicked)`.

### Pruebas Unitarias con Vitest (5/5 pasadas)
- **Archivo:** `projects/ui-lib/src/lib/components/card/card.spec.ts`.
- **Análisis de Resistencia a Fallas (Mutation Analysis):**
  1. *Muestra el título:* Si la interpolación `{{ title() }}` se elimina o muta, la aserción de texto en el `span` falla.
  2. *Subtítulo condicional:* Si se elimina la directiva `@if (subtitle())` o no discrimina cadenas vacías o valores nulos, el conteo de elementos `span` en el botón del encabezado falla.
  3. *Emisión de `headerClicked`:* Si no se enlaza el evento `(click)` o no se invoca `.emit()`, el contador del host no se incrementa y la prueba falla.
  4. *Proyección de contenido:* Si `<ng-content />` es omitido de la plantilla, el selector del elemento proyectado devuelve `null` y la prueba falla.
  5. *Actualización reactiva de elevación:* Si `cardClasses()` no lee `this.elevation()` reactivamente o el diccionario de clases se desincroniza, las aserciones de `shadow-md`, `border-surface-300` o `bg-surface` fallan.
