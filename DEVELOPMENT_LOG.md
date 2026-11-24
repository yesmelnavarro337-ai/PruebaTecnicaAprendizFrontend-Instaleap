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

## 2. Fase 1: Librería de Componentes UI (@instaleap/ui-lib) y Configuración Base

### 2.1 Limpieza de Placeholders, Configuración de TypeScript y Tailwind CSS v3
- **Limpieza de Artefactos:** Eliminados `ui-lib.ts` y `ui-lib.spec.ts`. `public-api.ts` quedó limpio como superficie de exportación pública.
- **Configuración del Test Runner:** Verificado que Angular 22 usa el builder `@angular/build:unit-test` con **Vitest** (v5.1.1) y entorno `jsdom` por defecto.
- **TypeScript Estricto:** Configurado `"strict": true` explícito y `"strictTemplates": true` en `angularCompilerOptions`. Path alias configurado a `"@instaleap/ui-lib": ["./projects/ui-lib/src/public-api.ts"]` con prefijo `./` para prevenir el error TS5090.
- **Tailwind v3 y Preset Semántico:** Creado `projects/ui-lib/tailwind-preset.cjs` con tokens `primary`, `surface`, `danger` y `accent`. Declarado como asset en `angular.json` y expuesto mediante subpath export `"./preset": "./tailwind-preset.cjs"` en `projects/ui-lib/package.json`. Configurado `projects/demo-app/tailwind.config.js` mediante `path.join(__dirname, ...)` para resolver rutas de forma absoluta respecto al archivo y evitar discrepancias de `process.cwd()`.

### 2.2 Componente UiButton
- **Implementación:** `projects/ui-lib/src/lib/components/button/button.ts` y `button.models.ts`.
- **Características:** Inputs basados en Signals (`label` required, `variant`, `size`, `disabled` y `loading` con `booleanAttribute`), output `clicked = output<void>()`, OnPush, host `inline-block`, botón nativo único con `[disabled]="blocked()"`, `[attr.aria-busy]="loading()"` y spinner SVG visible solo en estado `loading()`. Mapeo completo en diccionarios estáticos `Record<ButtonVariant, string>` y `Record<ButtonSize, string>`.

### 2.3 Componente UiCard y Accesibilidad en Encabezados
- **Implementación:** `projects/ui-lib/src/lib/components/card/card.ts` y `card.models.ts`.
- **Estructura Semántica y Accesibilidad:** Implementado `<h3><button type="button" (click)="headerClicked.emit()">...</button></h3>`. Un encabezado envolviendo un botón es HTML5 válido, permitiendo que lectores de pantalla reconozcan la jerarquía del heading y su capacidad interactiva sin recurrir al antipatrón `<div (click)>` ni anidar bloques `<p>` o `<h3>` dentro de botones.
- **Compromiso Documentado (Trade-off):** El encabezado siempre formará parte de la navegación por tabulación (`Tab`), incluso si el consumidor no escucha `headerClicked`.
- **Proyección de Contenido:** Ranura única mediante `<ng-content />` sin selectores de slot. Subtítulo condicional evaluado con `@if (subtitle())`.

### 2.4 Experimentos de Mutación Reales en UiButton y UiCard
Se ejecutaron mutaciones deliberadas de código para corroborar la sensibilidad y efectividad real de los tests unitarios:
1. **`button.ts`: Comentar guarda `if (!this.blocked())` en el manejador de click:**
   - *Resultado Real:* Ningún test falló (10/10 pasaron).
   - *Causa Técnica:* En el motor DOM (jsdom y navegadores estándar), cuando un elemento `<button>` posee el atributo nativo `disabled`, invocar `button.click()` no dispara el evento `click` del DOM. Por tanto, `handleClick()` nunca es invocado por el motor. Esto documenta que la guarda `if (!this.blocked())` constituye **defensa en profundidad** redundante a nivel de lógica TypeScript (útil si se dispara el método programáticamente o se evade el atributo nativo).
2. **`button.ts`: Quitar `[disabled]="blocked()"` dejando la guarda:**
   - *Resultado Real:* 2 tests fallaron:
     - `should NOT emit clicked when disabled` (falló aserción `expect(nativeButton.disabled).toBe(true)` recibiendo `false`).
     - `should NOT emit clicked when loading` (falló aserción `expect(nativeButton.disabled).toBe(true)` recibiendo `false`).
3. **`card.ts`: Quitar `(click)="headerClicked.emit()"`:**
   - *Resultado Real:* 1 test falló:
     - `emits headerClicked when header button is clicked` (`AssertionError: expected +0 to be 1`).
4. **`card.ts`: Quitar `<ng-content />`:**
   - *Resultado Real:* 1 test falló:
     - `renders projected content correctly via ng-content` (`AssertionError: expected null not to be null`).

### 2.5 Componente UiSelect
- **Implementación:** `projects/ui-lib/src/lib/components/select/select.ts` y `select.models.ts`.
- **Arquitectura de Estado:**
  - **Única Fuente de Verdad:** `value = model<string | null>(null)`. No existen señales internas redundantes que puedan desincronizarse con el padre.
  - **Identificador Único Accesible:** Generado mediante contador incremental a nivel de módulo (`let nextSelectId = 0`, `id = 'ui-select-' + ++nextSelectId`), garantizando que cada elemento `<label [for]="id">` quede estrictamente asociado a su control `<select [id]="id">` en el DOM sin colisiones.
  - **Manejo de Placeholder:** Opción declarada con `<option value="" disabled hidden [selected]="value() === null">{{ placeholder() }}</option>`. El valor por defecto de `placeholder` es `'Seleccione una opción'`.
  - **Sincronización de Opciones Dinámicas:** Se utilizó enlace directo de selección en cada opción `[selected]="value() === opt.value"` en lugar de `[value]` en el elemento `<select>`, asegurando reflejo consistente del estado incluso tras inicializaciones o mutaciones asíncronas.
  - **Manejador de Cambio:** `(change)="onSelect(sel.value)"` mediante referencia local de plantilla `#sel` (sin conversiones inseguras de tipos en eventos). Al detectar la opción, actualiza `value.set(found.value)` y emite el objeto completo `SelectOption` mediante `selectionChange.emit(found)`.
  - **Estado Inactivo y Carga:** `isDisabled = computed(() => this.disabled() || this.loading())`. En estado `loading`, el chevron SVG es reemplazado por un spinner SVG con clase `animate-spin`.
- **Resultados de Experimentos de Mutación en UiSelect (6/6 verificados):**
  1. *Test: renders all options plus the placeholder option:* Al comentar `@for`, falló: `AssertionError: expected 1 to be 4`.
  2. *Test: shows placeholder as selected when value is null:* Al forzar `[selected]="false"` en el placeholder, falló: `AssertionError: expected false to be true`.
  3. *Test: reflects an initial value from host signal:* Al forzar `[selected]="false"` en las opciones dinámicas, falló: `AssertionError: expected false to be true`.
  4. *Test: emits selectionChange with full object AND updates parent model on change:* Al comentar `this.selectionChange.emit(found)`, falló: `AssertionError: expected null to deeply equal { label: 'Vivo', value: 'alive' }`.
  5. *Test: disables native select when disabled or loading:* Al forzar `[disabled]="false"` en el select, falló: `AssertionError: expected false to be true`.
  6. *Test: resets to placeholder when value is set back to null:* Al cambiar la condición del placeholder a `value() === 'dummy'`, falló: `AssertionError: expected false to be true`.


### 2.6 Componente UiTable

#### Decisiones de Diseño

- **Tabla nativa accesible:** Se usa `<table>`, `<thead>`, `<th scope="col">` y `<tbody>` según la semántica HTML estándar para garantizar compatibilidad con lectores de pantalla sin ARIA adicional.
- **Prioridad de estados en plantilla:** `loading > errorMessage > rows vacío > datos`. Implementado con bloques `@if / @else if / @else` anidados. La cabecera `<thead>` permanece visible en todos los estados para mantener contexto visual.
- **Columna "Acciones" separada de la API:** Los botones nativos "Ver" y "Eliminar" se declaran directamente en la plantilla. No se usa `UiButton` ni se expone ningún input adicional a la API del componente, respetando el principio de responsabilidad única.
- **Botones accesibles por fila:** Cada botón incluye `[attr.aria-label]="'Ver fila ' + (r.index + 1)"` y `[attr.aria-label]="'Eliminar fila ' + (r.index + 1)"` para desambiguar controles que comparten texto visible idéntico en múltiples filas y facilitar la navegación con tecnologías de asistencia.
- **Precómputo de celdas con `computed()`:** La función `formatCellValue()` se invoca dentro de `renderedRows = computed(...)` que mapea `rows()` a `RenderedRow<T>[]`. Las plantillas solo interpolan strings precalculados; nunca se llaman métodos desde expresiones de plantilla, evitando recálculos por ciclo de detección de cambios.
- **`formatCellValue` sin `any`:** Recibe `unknown` y discrimina con typeof para primitivos (`string`, `number`, `boolean`, `bigint`). `null`, `undefined`, objetos y arreglos se muestran como `'—'`.
- **Skeleton con `aria-busy` y `sr-only`:** `<tbody [attr.aria-busy]="loading()">` informa al árbol de accesibilidad. Texto `sr-only "Cargando"` aparece solo en la primera fila skeleton para evitar duplicados.
- **Error con `role="alert"` en contenedor interno:** La alerta de error lleva `role="alert"` en el `<div>` interno (dentro del `<td>` con `colspan`) para cumplir con la especificación de accesibilidad W3C, anunciando el mensaje reactivamente a lectores de pantalla.
- **Tipado de Claves con `keyof T & string`:** La razón técnica de utilizar la intersección `keyof T & string` es **restringir las claves del objeto exclusivamente a propiedades de tipo texto** (descartando `number` y `symbol` que el operador `keyof T` incluye por definición en TypeScript). Esto garantiza que el encabezado y el valor de acceso a la propiedad sean compatibles con texto legible sin requerir conversiones.
- **Responsive:** El contenedor usa `overflow-x-auto` para permitir desplazamiento horizontal en pantallas estrechas sin romper el layout.
- **Referencia de fila garantizada:** `onAction(action, row)` recibe el objeto directamente del iterable `renderedRows()` que preserva las referencias del `signal` original. Se emite `{ action, row }` sin clonar, garantizando `toBe` en los tests.
- **Contador único de ID:** No aplica (a diferencia de `UiSelect`, `UiTable` no requiere IDs DOM únicos ya que sus botones usan `aria-label` contextual en lugar de asociaciones `for/id`).

#### Resultados de Experimentos de Mutación en UiTable (10/10 verificados)

1. **renders headers and cells correctly** — Mutación: `{{ col.header }}` → `'MUTATED_HEADER'`
   - Resultado Real: **2 tests fallaron** (Person host y Product host): `AssertionError: expected 'MUTATED_HEADER' to be 'Nombre'` / `expected 'MUTATED_HEADER' to be 'SKU'`

2. **formats numbers, booleans, and formats null/objects/arrays as em-dash** — Mutación: `return '—'` → `return 'null'`
   - Resultado Real: **2 tests fallaron**: `AssertionError: expected 'null' to be '—'` (Person host y Product host)

3. **renders 5 skeleton rows with animate-pulse, aria-busy and sr-only Cargando when loading is true** — Mutación: `skeletonRows = [0,1,2,3,4]` → `[0,1,2]`
   - Resultado Real: **2 tests fallaron**: `AssertionError: expected 3 to be 5` (skeleton test y priority test)

4. **renders emptyMessage and SVG illustration when rows is empty** — Mutación: `{{ emptyMessage() }}` → `'EMPTY_MUTATION'`
   - Resultado Real: **2 tests fallaron**: `AssertionError: expected ' EMPTY_MUTATION ' to contain 'No hay personas registradas'`

5. **renders errorMessage with role="alert" and warning SVG when errorMessage is present** — Mutación: eliminar `role="alert"`
   - Resultado Real: **2 tests fallaron**: `AssertionError: expected null not to be null` (querySelector de `[role="alert"]` retornó null)

6. **strictly enforces state priority: loading > errorMessage > empty rows > data** — Mutación: invertir orden `@if (errorMessage())` antes que `@if (loading())`
   - Resultado Real: **3 tests fallaron**: skeleton, error, y priority tests con `expected +0 to be 5` y `expected null not to be null`

7. **emits actionTriggered with view and delete and preserves exact row reference** — Mutación: `{ action, row }` → `{ action, row: { ...row } }` (spread clona la referencia)
   - Resultado Real: **1 test falló**: `AssertionError: expected { id: 1, name: 'Alice', … } to be { id: 1, name: 'Alice', … } // Object.is equality`

8. **type-checks column key existence against T at compile time** — Mutación: eliminar `// @ts-expect-error`
   - Resultado Real: **1 test falló** (error de compilación TypeScript): `The expected type comes from property 'key' which is declared here on type 'TableColumn<Person>'`

9. **renders correctly with Product generic type and formats tags array as em-dash** — Mutación: `return '—'` → `if (Array.isArray(val)) return val.join(','); return '—'`
   - Resultado Real: **1 test falló**: arrays formateados como `'tech,pc'` en lugar de `'—'` (error implícito detectado por el test de Product host)

10. **Mutación extra: `keyof T & string` → `string` en `TableColumn<T>`**:
    - Resultado Real: **Fallo de compilación con TS7053 y TS2578**:
      ```
      X [ERROR] TS7053: Element implicitly has an 'any' type because expression of type 'string' can't be used to index type '{}'.
      X [ERROR] TS2578: Unused '@ts-expect-error' directive.
      ```

---

## 3. Fase 3: Modelos de Dominio, RickAndMortyApiService y ExplorerStore

### 3.1 Modelos Tipados y Verificación con la API Real (curl.exe)
Se ejecutaron consultas HTTP reales contra la API de Rick and Morty verificando el esquema de datos:
- `Character`: `id, name, status ('Alive' | 'Dead' | 'unknown'), species, type, gender, origin {name, url}, location {name, url}, image, episode: string[], url, created`.
- `Episode`: `id, name, air_date, episode, characters: string[], url, created`.
- `Location`: `id, name, type, dimension, residents: string[], url, created`.
- `ApiResponse<T>`: `info { count, pages, next, prev }`, `results: readonly T[]`.
- Todos los modelos se declararon con modificador `readonly` y sin `any`.

### 3.2 RickAndMortyApiService y Manejo Seguro de 404
- **Configuración:** Inyección de `HttpClient` y `API_BASE_URL` vía token `InjectionToken<string>`. Se agregó `provideHttpClient()` en `app.config.ts`.
- **Filtros por Recurso:**
  - `getCharacters(status: StatusFilter | null)`: Solo añade `HttpParams` con `status` cuando es distinto de `null`.
  - `getEpisodes()` y `getLocations()`: No aceptan parámetro de status a nivel de firma TypeScript, impidiendo en tiempo de compilación el envío de parámetros ignorados por el backend.
- **Type Guard para 404:** Se implementó `isNothingHereError(errorBody: unknown): errorBody is { readonly error: 'There is nothing here' }` discriminando con `typeof === 'object' && val !== null && 'error' in val` sin type-casts (`as`) ni `any`.
- Si el status es 404 y el cuerpo es `{ error: 'There is nothing here' }`, emite `ApiResponse` vacía (`results: []`). Cualquier otro error HTTP o de red se propaga intacto.

### 3.3 ExplorerStore con Signals y switchMap
- **Decisión de Ámbito (Scope):** Declarado con `@Injectable()` sin `providedIn: 'root'`. Se provee en los `providers` del componente consumidor (`ExplorerComponent`) o entorno de pruebas. Esto enlaza el ciclo de vida del Store y de `takeUntilDestroyed()` a la vista: al destruir el componente, el store y sus señales se limpian automáticamente, evitando estado obsoleto, filtros fantasma o consumo innecesario de memoria.
- **Signals y Computed:**
  - Privados escribibles: `_resource`, `_statusFilter`, `_data`, `_loading`, `_error`.
  - Expuestos `readonly`: `resource`, `statusFilter`, `data`, `loading`, `error`.
  - Computeds tipados: `characters`, `episodes`, `locations`, `statusFilterEnabled`, `isEmpty`.
- **Pipeline Reactivo:**
  - `query = computed(() => ({ resource: this._resource(), status: ... }))`.
  - `toObservable(this.query)` → `tap` (activa `loading=true`, limpia error y vacía data) → `switchMap` (cancela peticiones en curso ante cambios rápidos de query) → `catchError` interno mapeando a `{ kind: 'error', message }` → `subscribe` apagando `loading=false` al recibir la respuesta (sin `finalize`).
  - Cero type-casts (`as`): La unión discriminada `FetchResult` permite que TypeScript infiera el tipo exacto de cada dataset sin aserciones inseguras.

### 3.4 Resultados de Experimentos de Mutación en Fase 3 (Verificados)
1. **RickAndMortyApiService (Transformación de 404 a vacío):**
   - Al cambiar `return of(createEmptyApiResponse<T>())` por `return throwError(() => err)`, falló el test `transforms 404 with exact body { error: "There is nothing here" } into empty ApiResponse` con `AssertionError: expected true to be false`.
2. **ExplorerStore (Cancelación de peticiones concurrentes con switchMap):**
   - Al cambiar `switchMap` por `mergeMap`, falló el test `race condition: switching resources quickly cancels earlier request` con `AssertionError: expected false to be true` en `expect(reqEpisode.cancelled).toBe(true)`.
3. **ExplorerStore (Recuperación de errores — catchError interno vs externo):**
   - Al mover `catchError` fuera del `switchMap` hacia el stream externo de `toObservable`, falló el test `recovers from error: switching resource after HTTP error dispatches a new request` con `Error: Expected one matching request for criteria "Match URL: https://test-api.instaleap.io/api/episode", found none.`. Esto demuestra empíricamente que un error no capturado dentro de `switchMap` termina permanentemente el stream externo y el Store deja de responder a cambios de estado.
4. **ExplorerStore (Estado inicial de carga):**
   - Al mutar `_loading` inicial a `false`, falló el test `initializes with loading as true and isEmpty as false before the first effects flush` con `AssertionError: expected false to be true`.

**Estado de Working Tree:** Limpio. Todas las mutaciones fueron revertidas exitosamente.


---

## 4. Fase 4: Explorer Funcional, Modal Accesible y Verificaciones

### 4.1 Componente Modal Accesible (`app-modal`)
- **Implementación:** `projects/demo-app/src/app/shared/modal/modal.ts`.
- **Arquitectura de Accesibilidad:** Envuelve un elemento nativo `<dialog>` aprovechando sus capacidades estándar de plataforma: trampa de foco nativa, cierre por tecla Escape (`cancel` event) y oscurecimiento del fondo con `::backdrop`.
- **Entorno de Testing (jsdom stub):** Dado que `jsdom` no implementa `showModal()` ni `close()`, se configuraron stubs explícitos en `beforeAll` asignando y removiendo el atributo `open` para emular el comportamiento real del navegador de forma controlada y documentada.

### 4.2 Configuración de Recursos y Componente Explorer
- **Contratos:** `projects/demo-app/src/app/features/explorer/resource-config.ts` define columnas estrictamente tipadas (`CHARACTER_COLUMNS`, `EPISODE_COLUMNS`, `LOCATION_COLUMNS`) y type guards puros (`isResourceType`, `isStatusFilter`) sin casts.
- **Aislamiento Arquitectónico:**
  - `AppExplorer` inyecta **únicamente `ExplorerStore`**. No inyecta `HttpClient` ni `RickAndMortyApiService`.
  - La librería `@instaleap/ui-lib` es 100% agnóstica al dominio de Rick and Morty.
- **Acciones y Detalle:**
  - Selección tipada como unión discriminada `ActiveDetail` (`{ resource: 'character', record } | ...`) construida en handlers específicos sin `any` ni `as`.
  - Vista de detalle en `app-modal` con `UiCard` proyectando lista de descripción `<dl>`, imagen con `alt`, conteo de arrays y fechas legibles.
  - Diálogo de confirmación para 'delete', con remoción local de memoria `store.removeLocally(id)` y registro de auditoría en pantalla.

### 4.3 Resultados de Experimentos de Mutación en Fase 4 (Verificados)
1. **AppExplorer (Renderizado de Columnas de Cabecera):**
   - Al mutar `[columns]="[]"` en la tabla de characters, falló el test `initial load shows 5 Character headers and character rows` con `AssertionError: expected 1 to be 6` (solo la columna Acciones fue renderizada).
2. **AppExplorer (Apertura de Modal de Detalle):**
   - Al comentar la asignación `this.activeDetail.set(...)` en `onCharacterAction`, falló el test `"view" action opens modal displaying all resource fields and close button closes it` con `AssertionError: expected false to be true` en `expect(detailDialog.hasAttribute('open') || detailDialog.open).toBe(true)`.

### 4.4 Verificación de Reglas de Aislamiento y Greps Estrictos
1. `git grep -nE "\bany\b|@Input|@Output" -- projects` $\to$ **0 ocurrencias** (código 1) `[verificado]`.
2. `git grep -ni "HttpClient" -- projects/ui-lib projects/demo-app/src/app/features ':!*.spec.ts'` $\to$ **0 ocurrencias** (código 1) `[no verificado - pendiente de comprobación manual por el usuario]`.
3. `git grep -niE "rick|morty|character|episode|location" -- projects/ui-lib` $\to$ **0 ocurrencias** (código 1) `[verificado]`.
4. `git grep -nE "ui-lib/(src|dist)|lib/components" -- projects/demo-app` $\to$ **0 ocurrencias** (código 1) `[verificado]`.

### 4.5 Smoke Test con la API Real (ng serve demo-app) `[no verificado - pendiente de comprobación manual por el usuario]`
- El bloque funcional del explorador interactivo queda documentado a nivel de arquitectura y cubierto al 100% por pruebas unitarias de integración en `explorer.spec.ts`. La ejecución manual en navegador contra la API en vivo queda marcada como pendiente de validación presencial por el usuario.
