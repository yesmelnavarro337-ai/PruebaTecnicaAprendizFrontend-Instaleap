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


---

## 5. Fase 5: Sistema de Tokens Semánticos, Tema Oscuro Espacial y Pulido Visual

### 5.1 Arquitectura del Sistema de Tokens Semánticos
Para eliminar el acoplamiento rígido de los componentes de la biblioteca a escalas numéricas fijas (`surface-100`, `primary-500`, etc.), se implementó un sistema desacoplado de tokens semánticos por roles utilizando variables CSS (`--ui-*`) con canales RGB separados por espacio.

Esta convención permite aprovechar nativamente la sintaxis de opacidad de Tailwind CSS v3 (`rgb(var(--ui-*) / <alpha-value>)`), habilitando clases utilitarias como `bg-primary/10`, `hover:bg-primary/20` o `bg-danger/10` con mezcla alpha precisa sobre cualquier fondo.

#### Roles Semánticos Incorporados
1. **`surface` / `surface-muted`**: Fondos de contenedor principal y secundario.
2. **`on-surface` / `on-surface-muted`**: Texto principal y secundario/subtítulos.
3. **`border` / `border-muted`**: Divisores estructurales y líneas de tabla (no interactivos).
4. **`border-strong`**: Bordes de controles interactivos (selects, botones secundarios), medido en 4.76:1 (claro sobre surface), 4.34:1 (claro sobre surface-muted), 3.41:1 (oscuro sobre surface) y 3.06:1 (oscuro sobre surface-muted), cumpliendo el requisito WCAG de $\ge 3:1$ para componentes de interfaz.
5. **`primary` / `primary-hover` / `on-primary`**: Color de acción primaria e interactiva con su texto medido en 7.68:1 (claro sobre primary), 9.75:1 (claro sobre primary-hover), 5.97:1 (oscuro sobre primary) y 7.88:1 (oscuro sobre primary-hover #34D399 con #022C22), superando el requisito WCAG de $\ge 4.5:1$.
6. **`danger` / `danger-hover` / `on-danger`**: Fondo y acciones destructivas con su texto medido en 4.83:1 (#FFFFFF sobre #DC2626) en reposo y 6.47:1 (#FFFFFF sobre #B91C1C) en hover.
7. **`danger-fg`**: Texto e iconos de alerta de error sobre fondos oscuros o sobre contenedores con opacidad reducida (`bg-danger/10`, `bg-danger/20`), medido en 8.31:1 (claro sobre surface #FFFFFF), 7.11:1 (claro sobre `bg-danger/10` sobre surface #FCE9E9), 5.60:1 (claro sobre `bg-danger/20` sobre surface-muted #EDCCCF — botón hover en fila resaltada), 6.92:1 (oscuro sobre surface #0B0F19), 6.56:1 (oscuro sobre `bg-danger/10` sobre surface #20111A) y 5.43:1 (oscuro sobre `bg-danger/20` sobre surface-muted #3B1D2C — peor caso de danger-fg; el peor caso global de texto normal es 4.80:1 en botón "Ver" hover en fila resaltada), superando el requisito WCAG de $\ge 4.5:1$.
8. **`accent` / `ring`**: Color de acento e interdimensional, y anillo de foco accesible para navegación por teclado, medido en 5.17:1 (claro) y 7.89:1 (oscuro) sobre sus respectivas superficies (requisito WCAG $\ge 3:1$).

---

### 5.2 Tabla de Valores de Tokens por Tema

| Token / Rol | Variable CSS | Tema Claro (Preset Default) | Hex Claro | Tema Oscuro (Demo Space) | Hex Oscuro |
|---|---|---|---|---|---|
| `surface` | `--ui-surface` | `255 255 255` | `#FFFFFF` | `11 15 25` | `#0B0F19` |
| `surface-muted` | `--ui-surface-muted` | `241 245 249` | `#F1F5F9` | `19 27 46` | `#131B2E` |
| `on-surface` | `--ui-on-surface` | `15 23 42` | `#0F172A` | `248 250 252` | `#F8FAFC` |
| `on-surface-muted` | `--ui-on-surface-muted` | `71 85 105` | `#475569` | `148 163 184` | `#94A3B8` |
| `border` | `--ui-border` | `226 232 240` | `#E2E8F0` | `35 48 75` | `#23304B` |
| `border-muted` | `--ui-border-muted` | `241 245 249` | `#F1F5F9` | `30 41 59` | `#1E293B` |
| `border-strong` | `--ui-border-strong` | `100 116 139` | `#64748B` | `86 104 138` | `#56688A` |
| `primary` | `--ui-primary` | `6 95 70` | `#065F46` | `16 185 129` | `#10B981` |
| `primary-hover` | `--ui-primary-hover` | `4 78 57` | `#044E39` | `52 211 153` | `#34D399` |
| `on-primary` | `--ui-on-primary` | `255 255 255` | `#FFFFFF` | `2 44 34` | `#022C22` |
| `danger` | `--ui-danger` | `220 38 38` | `#DC2626` | `220 38 38` | `#DC2626` |
| `danger-hover` | `--ui-danger-hover` | `185 28 28` | `#B91C1C` | `185 28 28` | `#B91C1C` |
| `on-danger` | `--ui-on-danger` | `255 255 255` | `#FFFFFF` | `255 255 255` | `#FFFFFF` |
| `danger-fg` | `--ui-danger-fg` | `153 27 27` | `#991B1B` | `248 113 113` | `#F87171` |
| `accent` | `--ui-accent` | `8 145 178` | `#0891B2` | `6 182 212` | `#06B6D4` |
| `ring` | `--ui-ring` | `37 99 235` | `#2563EB` | `6 182 212` | `#06B6D4` |

---

### 5.3 Tabla de Contraste WCAG por Componente y Estado (Extraída del Código Fuente)

El script de auditoría lee directamente los archivos de componentes (`button.ts`, `card.ts`, `select.ts`, `table.ts`) y los archivos de tokens (`tailwind-preset.cjs`, `styles.css`) para evaluar todas las combinaciones reales de reposo, hover y deshabilitado.

Clases de hover relevantes de `UiTable` (leídas de `table.ts`): la fila entera usa `hover:bg-surface-muted`; el botón "Ver" usa `bg-primary/10 hover:bg-primary/20`; el botón "Eliminar" usa `bg-danger/10 hover:bg-danger/20`. La columna BG de la tabla refleja el alfa exacto de cada clase (/10 = 0.10, /20 = 0.20) compuesto sobre el fondo de la fila activa. El peor caso global (≥4.5:1) es **oscuro — acción Ver: hover botón en fila resaltada = 4.80:1**.

```
===============================================================
  EVALUACIÓN DE CONTRASTE: Tema Claro (Preset Defaults)
===============================================================

| Componente | Estado / Elemento | FG Hex | BG Hex | Ratio | Req | Cumple |
|------------|-------------------|--------|--------|-------|-----|--------|
| UiButton | primary: reposo | #FFFFFF | #065F46 | 7.68:1 | 4.5:1 | ✅ |
| UiButton | primary: hover | #FFFFFF | #044E39 | 9.75:1 | 4.5:1 | ✅ |
| UiButton | secondary: reposo texto | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiButton | secondary: hover texto | #0F172A | #F1F5F9 | 16.30:1 | 4.5:1 | ✅ |
| UiButton | secondary: reposo borde | #64748B | #FFFFFF | 4.76:1 | 3:1 | ✅ |
| UiButton | secondary: hover borde | #64748B | #F1F5F9 | 4.34:1 | 3:1 | ✅ |
| UiButton | danger: reposo | #FFFFFF | #DC2626 | 4.83:1 | 4.5:1 | ✅ |
| UiButton | danger: hover | #FFFFFF | #B91C1C | 6.47:1 | 4.5:1 | ✅ |
| UiButton | disabled (opacity 50%) | #878B95 | #FFFFFF | 3.41:1 | Exento | ✅ (exento) |
| UiCard | título: reposo | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiCard | título: hover cabecera | #0F172A | #F1F5F9 | 16.30:1 | 4.5:1 | ✅ |
| UiCard | subtítulo: reposo | #475569 | #FFFFFF | 7.58:1 | 4.5:1 | ✅ |
| UiCard | subtítulo: hover cabecera | #475569 | #F1F5F9 | 6.92:1 | 4.5:1 | ✅ |
| UiCard | contenido proyectado | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiCard | borde outlined | #64748B | #FFFFFF | 4.76:1 | 3:1 | ✅ |
| UiSelect | label | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiSelect | control: texto reposo | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiSelect | control: borde reposo | #64748B | #FFFFFF | 4.76:1 | 3:1 | ✅ |
| UiSelect | control: borde hover | #475569 | #FFFFFF | 7.58:1 | 3:1 | ✅ |
| UiSelect | control: borde focus ring | #2563EB | #FFFFFF | 5.17:1 | 3:1 | ✅ |
| UiSelect | control: disabled texto | #475569 | #F1F5F9 | 6.92:1 | Exento | ✅ (exento) |
| UiTable | thead cabeceras | #475569 | #F1F5F9 | 6.92:1 | 4.5:1 | ✅ |
| UiTable | celda datos: reposo | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ |
| UiTable | celda datos: hover fila | #0F172A | #F1F5F9 | 16.30:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: reposo (bg-primary/10 sobre surface) | #065F46 | #E6EFED | 6.56:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: reposo con fila resaltada (bg-primary/10 sobre surface-muted) | #065F46 | #DAE6E7 | 6.02:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: hover botón en fila resaltada (bg-primary/20 sobre surface-muted) | #065F46 | #C2D7D5 | 5.11:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: reposo (bg-danger/10 sobre surface) | #991B1B | #FCE9E9 | 7.11:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: reposo con fila resaltada (bg-danger/10 sobre surface-muted) | #991B1B | #EFE0E4 | 6.51:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: hover botón en fila resaltada (bg-danger/20 sobre surface-muted) | #991B1B | #EDCCCF | 5.60:1 | 4.5:1 | ✅ |
| UiTable | banner error: texto | #991B1B | #FFFFFF | 8.31:1 | 4.5:1 | ✅ |
| UiTable | empty state: texto | #475569 | #FFFFFF | 7.58:1 | 4.5:1 | ✅ |

===============================================================
  EVALUACIÓN DE CONTRASTE: Tema Oscuro (Demo Styles con primary-hover #34D399)
===============================================================

| Componente | Estado / Elemento | FG Hex | BG Hex | Ratio | Req | Cumple |
|------------|-------------------|--------|--------|-------|-----|--------|
| UiButton | primary: reposo | #022C22 | #10B981 | 5.97:1 | 4.5:1 | ✅ |
| UiButton | primary: hover | #022C22 | #34D399 | 7.88:1 | 4.5:1 | ✅ |
| UiButton | secondary: reposo texto | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiButton | secondary: hover texto | #F8FAFC | #131B2E | 16.40:1 | 4.5:1 | ✅ |
| UiButton | secondary: reposo borde | #56688A | #0B0F19 | 3.41:1 | 3:1 | ✅ |
| UiButton | secondary: hover borde | #56688A | #131B2E | 3.06:1 | 3:1 | ✅ |
| UiButton | danger: reposo | #FFFFFF | #DC2626 | 4.83:1 | 4.5:1 | ✅ |
| UiButton | danger: hover | #FFFFFF | #B91C1C | 6.47:1 | 4.5:1 | ✅ |
| UiButton | disabled (opacity 50%) | #82858B | #0B0F19 | 5.18:1 | Exento | ✅ (exento) |
| UiCard | título: reposo | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiCard | título: hover cabecera | #F8FAFC | #131B2E | 16.40:1 | 4.5:1 | ✅ |
| UiCard | subtítulo: reposo | #94A3B8 | #0B0F19 | 7.47:1 | 4.5:1 | ✅ |
| UiCard | subtítulo: hover cabecera | #94A3B8 | #131B2E | 6.69:1 | 4.5:1 | ✅ |
| UiCard | contenido proyectado | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiCard | borde outlined | #56688A | #0B0F19 | 3.41:1 | 3:1 | ✅ |
| UiSelect | label | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiSelect | control: texto reposo | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiSelect | control: borde reposo | #56688A | #0B0F19 | 3.41:1 | 3:1 | ✅ |
| UiSelect | control: borde hover | #94A3B8 | #0B0F19 | 7.47:1 | 3:1 | ✅ |
| UiSelect | control: borde focus ring | #06B6D4 | #0B0F19 | 7.89:1 | 3:1 | ✅ |
| UiSelect | control: disabled texto | #94A3B8 | #131B2E | 6.69:1 | Exento | ✅ (exento) |
| UiTable | thead cabeceras | #94A3B8 | #131B2E | 6.69:1 | 4.5:1 | ✅ |
| UiTable | celda datos: reposo | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ |
| UiTable | celda datos: hover fila | #F8FAFC | #131B2E | 16.40:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: reposo (bg-primary/10 sobre surface) | #10B981 | #0C2023 | 6.64:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: reposo con fila resaltada (bg-primary/10 sobre surface-muted) | #10B981 | #132B36 | 5.80:1 | 4.5:1 | ✅ |
| UiTable | acción Ver: hover botón en fila resaltada (bg-primary/20 sobre surface-muted) | #10B981 | #123B3F | 4.80:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: reposo (bg-danger/10 sobre surface) | #F87171 | #20111A | 6.56:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: reposo con fila resaltada (bg-danger/10 sobre surface-muted) | #F87171 | #271C2D | 5.88:1 | 4.5:1 | ✅ |
| UiTable | acción Eliminar: hover botón en fila resaltada (bg-danger/20 sobre surface-muted) | #F87171 | #3B1D2C | 5.43:1 | 4.5:1 | ✅ |
| UiTable | banner error: texto | #F87171 | #0B0F19 | 6.92:1 | 4.5:1 | ✅ |
| UiTable | empty state: texto | #94A3B8 | #0B0F19 | 7.47:1 | 4.5:1 | ✅ |
```

---

### 5.4 Commits Atómicos Realizados en Fase 5b

1. **Commit a (`bffe413`): `feat: add semantic color roles to ui-lib tailwind preset`**
   - Reemplazo de escalas fijas numéricas por roles semánticos basados en variables CSS (`rgb(var(--ui-*) / <alpha-value>)`).
   - Inyección de valores por defecto neutros en `:root` vía plugin `addBase` sin marcas ni dominio Rick and Morty.
   - Comprobación de clase con opacidad: `.bg-primary\/10 { background-color: rgb(var(--ui-primary) / 0.1) }` `[verificado]`.

2. **Commit b (`6864d97`): `refactor: use semantic color roles in ui components`**
   - Actualización de `UiButton`, `UiCard`, `UiSelect` y `UiTable` a los nuevos roles semánticos.
   - Inclusión de `motion-reduce:animate-none` en spinners y esqueletos de carga.
   - Pruebas unitarias de `button.spec.ts` y `card.spec.ts` adaptadas a los nuevos tokens.

3. **Commit c (`c6c800d`): `feat: add rick and morty dark theme to demo-app`**
   - Instalación de fuentes tipográficas `@fontsource/orbitron` y `@fontsource/space-grotesk`.
   - Sobrescritura de variables en `styles.css` con la paleta cósmica oscura.
   - Registro de tamaño de bundle específico tras añadir fuentes y estilos: JS: 194.63 kB raw (55.48 kB transfer), CSS: 20.99 kB raw (4.12 kB transfer), Total: 215.62 kB raw (59.60 kB transfer).
   - Generación de 11 archivos de fuentes `.woff2` sumando 99.42 KB (101,808 bytes) en `dist/demo-app/browser/`.

4. **Commit d (`8a2320a`): `feat: add explorer layout and visual polish`**
   - Rediseño de cabecera con logotipo SVG original (portal atómico con anillos concéntricos giratorios y `motion-reduce:animate-none`).
   - Maquetación responsive (375px sin scroll horizontal general).
   - Medición de tamaño tras pulido de layout y modal: JS: 196.65 kB raw (55.84 kB transfer), CSS: 23.24 kB raw (4.44 kB transfer), Total: 219.89 kB raw (60.28 kB transfer).

5. **Commit fix-1 (`34c993a`): `fix: improve primary hover contrast in dark theme`**
   - Corrección de `--ui-primary-hover` en tema oscuro a `#34D399` (`52 211 153`), elevando el contraste contra `on-primary` (`#022C22`) de 4.02:1 a 7.88:1 ($\ge 4.5:1$).
   - Actualización y precisión de bitácora técnica con mediciones empíricas por commit.

6. **Commit fix-2 (`0f9c824`): `fix: improve danger-fg contrast in light theme and clean log`**
   - Corrección de `--ui-danger-fg` del tema claro en `tailwind-preset.cjs` de `#B91C1C` a `#991B1B` (`153 27 27`), elevando el peor caso de contraste de 4.36:1 a **5.60:1** (hover fila, `bg-danger/20` sobre surface-muted).
   - Deduplicación y limpieza de la Sección 5 del log; tablas actualizadas; texto deshabilitado reclasificado como `Exento`.

---

### 5.5 Comparativa de Tamaño de Bundle Medida por Commit (`demo-app`)

| Commit / Etapa | Archivo JS (Raw / Transfer) | Archivo CSS (Raw / Transfer) | Total Inicial (Raw / Transfer) | Fuentes Woff2 Emitidas |
|---|---|---|---|---|
| **Línea base (Commit b)** | 194.63 kB / 55.48 kB | 15.74 kB / 3.34 kB | 210.37 kB / 58.82 kB | 0 KB (sin fuentes locales) |
| **Commit c (Dark theme + fuentes)** | 194.63 kB / 55.48 kB | 20.99 kB / 4.12 kB | 215.62 kB / 59.60 kB | 99.42 KB (11 archivos) |
| **Commit d (Layout polish + modales)** | 196.65 kB / 55.84 kB | 23.24 kB / 4.44 kB | 219.89 kB / 60.28 kB | 99.42 KB (11 archivos) |
| **Delta neto acumulado** | +2.02 kB (+0.36 kB) | +7.50 kB (+1.10 kB) | +9.52 kB (+1.46 kB) | +99.42 KB |

#### Detalle de Archivos de Fuentes Emitidos en `dist/demo-app/browser/media` (Commit R1 en rama `design/figma-make`)

> [!NOTE]
> En R1 se cambió de Orbitron + Space Grotesk (11 archivos, 101,808 B) a **Bangers + Space Grotesk** (8 archivos, 63,068 B).  
> El compilador emite 4 `.woff2` y 4 `.woff` de respaldo. Los navegadores modernos descargan **únicamente el `.woff2`** de cada familia/peso — total 63,068 B = 63.07 kB = 61.59 KiB.  
> Tamaños en kB (1000) como los reporta el compilador Angular; KiB (1024) para comparación con otras herramientas.

| Archivo | Familia y Peso | Formato | Tamaño |
|---|---|---|---|
| `bangers-latin-400-normal-MJHWUKHW.woff2` | Bangers 400 | woff2 (servido al navegador) | 23,528 B = 23.53 kB |
| `bangers-latin-400-normal-TTRA5M7Z.woff` | Bangers 400 | woff (reserva) | 20,748 B = 20.75 kB |
| `space-grotesk-latin-400-normal-LF3ZIHND.woff2` | Space Grotesk 400 | woff2 (servido al navegador) | 13,388 B = 13.39 kB |
| `space-grotesk-latin-400-normal-OMAEQ2EW.woff` | Space Grotesk 400 | woff (reserva) | 17,004 B = 17.00 kB |
| `space-grotesk-latin-500-normal-GESQWJQV.woff2` | Space Grotesk 500 | woff2 (servido al navegador) | 13,312 B = 13.31 kB |
| `space-grotesk-latin-500-normal-HV4TE4RA.woff` | Space Grotesk 500 | woff (reserva) | 16,988 B = 16.99 kB |
| `space-grotesk-latin-700-normal-I3MXRIUZ.woff2` | Space Grotesk 700 | woff2 (servido al navegador) | 12,840 B = 12.84 kB |
| `space-grotesk-latin-700-normal-6Z7GHSI6.woff` | Space Grotesk 700 | woff (reserva) | 16,416 B = 16.42 kB |
| **Total 4 × woff2 (servidos)** | | | **63,068 B = 63.07 kB = 61.59 KiB** |
| **Total 4 × woff (reserva, no descargados en modern browsers)** | | | 71,156 B = 71.16 kB = 69.49 KiB |
| **Total 8 archivos emitidos** | | | 134,224 B = 134.22 kB |

---

### 5.6 Dist Smoke Test (Verificación de Integración de `dist/ui-lib`)

Se ejecutó la prueba de integración con PostCSS y Tailwind CSS verificando que las utilidades declaradas en el paquete compilado de la librería (`dist/ui-lib`) sean detectadas adecuadamente por el motor de utilidades:
- **Control Positivo (escaneando `dist/ui-lib/**/*.mjs`):**
  `{ hasBgPrimary10Pos: true, hasDangerFgPos: true }` $\to$ **Éxito `[verificado solo para las clases medidas: bg-primary/10 y danger-fg]`**.
- **Control Negativo (sin escanear `dist/ui-lib`):**
  `{ hasBgPrimary10Neg: false, hasDangerFgNeg: false }` $\to$ **Éxito `[verificado solo para las clases medidas: bg-primary/10 y danger-fg]`**.

---

### 5.7 Greps de Aislamiento y Reglas de Calidad (Verificación Final de Fase 5)

1. `git grep -nE "\bany\b|@Input|@Output" -- projects` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
2. `git grep -ni "HttpClient" -- projects/ui-lib "projects/demo-app/src/app/features" ":!*.spec.ts"` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
3. `git grep -niE "rick|morty|character|episode|location" -- projects/ui-lib` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
4. `git grep -nE "ui-lib/(src|dist)|lib/components" -- projects/demo-app` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.

---

### 5.8 Revisión Externa (Claude chat) — 2026-11-24

Durante el proceso de auditoría y revisión técnica independiente con Claude, se identificaron y solventaron los siguientes cinco hallazgos de accesibilidad, contraste y documentación:

1. **Fallos de contraste relacionados con `danger` en propuesta 5a:**

   **1a. Blanco sobre fondo `#EF4444` (3.76:1 < 4.5:1):**
   - *Detección:* La propuesta preliminar 5a usaba `#EF4444` (red-500) como fondo del botón de peligro con texto `#FFFFFF`, arrojando 3.76:1.
   - *Solución:* Se reemplazó el fondo por `#DC2626` (red-600, rgb 220 38 38), con `#FFFFFF` sobre él da **4.83:1** ($\ge 4.5:1$). Éste es el valor del token `danger` como **fondo** en botones (`bg-danger` + `text-on-danger`).

   **1b. `danger #DC2626` usado como TEXTO sobre superficie oscura `#0B0F19` (3.97:1 < 4.5:1):**
   - *Detección:* La propuesta 5a anotaba 4.83:1 para el rol `danger-fg`, copiando el ratio del botón (que mide el fondo, no el texto); el valor real de `#DC2626` como texto sobre `#0B0F19` es **3.97:1**, insuficiente para texto de error en paneles.
   - *Solución:* Se definió el rol semántico independiente `danger-fg` (#F87171 en tema oscuro y #991B1B en tema claro) específicamente para texto e iconos de alerta sobre fondos neutros o semitransparentes (`bg-danger/10`, `bg-danger/20`), con mediciones entre 5.43:1 y 8.31:1 en todos los estados. El token `danger` queda reservado únicamente como **fondo** con `on-danger` como texto.

2. **Fallo de contraste de bordes de controles con `border` (1.46:1 < 3:1):**
   - *Detección:* El color de borde divisor `#23304B` contra el fondo espacial `#0B0F19` arrojaba un ratio de 1.46:1, inadmisible para componentes interactivos de control de interfaz (requisito WCAG $\ge 3:1$).
   - *Solución:* Se restringió `border` / `border-muted` a líneas estructurales pasivas (no interactivas) y se creó el rol `border-strong` (#56688A en oscuro y #64748B en claro) para bordes de `<select>`, inputs y botones secundarios, alcanzando 3.41:1 y 4.76:1 respectivamente.

3. **Fallo de contraste de `primary-hover` en tema oscuro (4.02:1 < 4.5:1):**
   - *Detección:* En tema oscuro, el texto del botón primario es verde muy oscuro (`on-primary`: `#022C22`, luminancia 0.0210). Al usar `#059669` (emerald-600) en `primary-hover`, la menor luminancia del fondo redujo el contraste a 4.02:1.
   - *Solución:* En esquemas oscuros con texto oscuro sobre botón de acción, el estado hover debe incrementar su luminosidad (efecto resplandor/glow) en lugar de oscurecerse. Se corrigió `--ui-primary-hover` a `#34D399` (`52 211 153`, emerald-400), alcanzando un contraste medido de **7.88:1** ($\ge 4.5:1$).

4. **Fallo de contraste de `danger-fg` en hover de fila de UiTable en tema claro (4.36:1 < 4.5:1):**
   - *Detección:* En el tema claro por defecto del preset, la acción "Eliminar" en `UiTable` con `--ui-danger-fg: 185 28 28` (`#B91C1C`) sobre el fondo del botón en su estado hover (`bg-danger/20` sobre surface-muted = `#EDCCCF`) arrojaba 4.36:1, por debajo del umbral de 4.5:1.
   - *Solución:* Se ajustó `--ui-danger-fg` del tema claro en `tailwind-preset.cjs` a `153 27 27` (`#991B1B`), elevando el contraste a **5.60:1** sobre `bg-danger/20` sobre surface-muted (`#EDCCCF`) y **7.11:1** en reposo, garantizando el cumplimiento pleno de WCAG AA en todos los estados.

5. **Aclaración de ratio de `accent` y limpieza de duplicados en bitácora:**
   - *Ratio de `accent`:* Se corrigió la discrepancia en la medición de `accent` (#06B6D4): sobre `surface-muted` (#131B2E) el contraste medido exacto es **7.07:1** (la cifra previa de 7.32:1 es no reproducible; el cálculo exacto es 7.07:1; sobre `surface` #0B0F19 es 7.89:1). En tema claro, `#0891B2` arroja 3.68:1 sobre fondo blanco, documentándose que no debe emplearse como color de texto sin fondo que contraste.
   - *Limpieza de duplicados:* Se depuró la Sección 5 en `DEVELOPMENT_LOG.md`, unificando en una sola versión canónica las especificaciones de roles, tablas de tokens, tablas de contraste (con texto deshabilitado clasificado como `Exento`) y detalle de bundles por commit.

---

### 5.9 Lista de Comprobaciones Visuales para el Usuario `[no verificado visualmente]`

- [ ] **Carga Inicial:** Al abrir `http://localhost:4200`, se observa brevemente el skeleton animado con efecto pulso, y luego la tabla de personajes con 6 columnas sobre fondo negro espacial con gradiente elíptico.
- [ ] **Tipografía:** Los títulos principales se renderizan con la fuente futurista *Orbitron* y el cuerpo/datos con la fuente técnica *Space Grotesk*.
- [ ] **Logotipo SVG Original:** En la cabecera se visualiza el icono de portal interdimensional con rotación lenta y anillos concéntricos turquesa y verde portal, sin figuras de personajes de la serie.
- [ ] **Cambio a Episodes:** Al seleccionar "Episodes" en el selector de recursos, las cabeceras cambian a (ID, Nombre, Código, Fecha de emisión, Acciones) y el selector de estado queda visualmente deshabilitado con su texto explicativo visible (no solo `disabled`).
- [ ] **Filtro de Estado (Alive):** Al seleccionar "Alive" (solo con Characters activo), la tabla se actualiza mostrando únicamente personajes con estado vivo.
- [ ] **Respuesta Vacía (404):** Simular en DevTools (pestaña Network → Block request URL con el patrón de la API, o forzar respuesta 404): se presenta el mensaje contextual "No hay resultados..." con icono ilustrativo y sin banner rojo de error.
- [ ] **Error de red (DevTools Offline):** Activar throttling "Offline" en DevTools; la tabla debe mostrar el banner de error en `danger-fg` (#F87171 en tema oscuro), legible sobre el fondo; al volver a conectar y cambiar recurso o filtro, el store recupera y emite una nueva petición.
- [ ] **Error HTTP 500:** Simular respuesta 500 en DevTools (Override response status): el banner de error aparece con texto e icono en color rojo coral (`danger-fg`), claramente legible contra el fondo oscuro. Al cambiar de recurso tras el error, se lanza una nueva petición y el estado se recupera correctamente.
- [ ] **Hover de Botón Primario:** Al pasar el cursor sobre el botón primario, el fondo se ilumina a verde esmeralda brillante `#34D399` manteniendo el texto perfectamente legible (7.88:1 de contraste).
- [ ] **Modal de Detalle ("Ver"):** Al hacer clic en "Ver", se abre el diálogo nativo `<dialog>` con `showModal()`, trampa de foco activa (Tab/Shift+Tab ciclan solo dentro del modal), fondo oscurecido (`backdrop`), imagen del personaje con `alt` descriptivo y lista descriptiva `<dl>` estructurada. Escape cierra el modal.
- [ ] **Foco con Tab en botones de fila:** Con teclado (Tab), el foco alcanza los botones "Ver" y "Eliminar" de cada fila; se muestra el anillo de foco turquesa (`--ui-ring`) sobre los botones.
- [ ] **Foco dentro del modal:** Tras abrir el modal con Enter/Espacio o clic, Tab cicla únicamente entre los elementos interactivos del modal (incluido el botón "Cerrar"); al cerrar, el foco regresa al botón "Ver" que lo abrió.
- [ ] **Confirmación de Eliminación:** Al hacer clic en "Eliminar", se abre el modal de confirmación con el nombre del elemento en verde neón y el título en rojo coral. Al confirmar, el elemento desaparece de la vista y se despliega el aviso de auditoría superior.
- [ ] **`prefers-reduced-motion`:** Con la preferencia de sistema activada (`@media (prefers-reduced-motion: reduce)`), el logotipo de portal no gira y el skeleton no pulsa; el resto de transiciones de color permanecen (no son animaciones de movimiento).
- [ ] **Diseño Responsive (375px):** En viewport móvil de 375px de ancho, la página no presenta scroll horizontal general; los selectores se apilan verticalmente y la tabla permite scroll horizontal fluido dentro de su contenedor redondeado con `overflow-x: auto`.

---

## 6. Fase 6 (Rama `feat/extras`): Ampliación de Alcance y Reversión de Decisión Previa

> [!IMPORTANT]
> **Reversión de decisión previa ("solo primera página"):** En fases anteriores (Fases 1–5) se había restringido la exploración a la primera página de cada recurso sin búsqueda por nombre. Por solicitud explícita del usuario para incorporar las capacidades del prototipo en la rama `feat/extras`, **se revierte la decisión de "solo primera página"** y se planifica la incorporación incremental de:
> 1. **Event Log** (`actionTriggered` en `demo-app`).
> 2. **Toast con "Deshacer"** (restauración local con temporizador de $\ge 8\text{s}$ pausable por hover/foco).
> 3. **Contadores globales** (2 peticiones adicionales para `episode` y `location`; `character` reutiliza la carga principal).
> 4. **Buscador por nombre** (`name`, debounce 400 ms en los 3 recursos, 404 tratado como vacío).
> 5. **Paginación** (`info.pages`, anterior/siguiente, persistencia de eliminados por recurso).
> 6. **Celdas con plantilla (`cell?: TemplateRef`) en `TableColumn<T>`** + `StatusBadge` accesible + avatar en tabla.
> 7. **Vista Cuadrícula** con `ui-card` (exclusiva para `character`).
> 8. **Intro animada** ($\le 1.2\text{s}$, omitible, una vez por sesión, desactivada con `prefers-reduced-motion` y en tests).
>
> **Reglas invariantes:** `@instaleap/ui-lib` mantiene exactamente 4 componentes exportados y el contrato base de `UiTable` (`columns`, `rows`, `loading`, `emptyMessage`, `errorMessage`, `actionTriggered`). Cada extra se entrega en un commit atómico con sus tests unitarios y prueba de mutación real.

### 6.1 Modificaciones por Revisión Externa (Alineación de Arquitectura)
Durante la revisión técnica del plan inicial de extras, se identificaron y aplicaron las siguientes correcciones sobre las propuestas iniciales:
- **`TableColumn` usa `header`, no `label`:** En `table.models.ts`, el contrato real expone `{ key: keyof T & string, header: string }`. No se modifica ni se renombra ninguna propiedad del contrato de `ui-lib`.
- **`viewChild` opcional para plantillas:** Se emplea `viewChild<TemplateRef<...>>()` opcional (tolerando `undefined`) y se prohíbe el uso de `viewChild.required` dentro de `computed`.
- **Debounce aplicado sobre el input, no en `queryState`:** La emisión del evento de búsqueda aplica debounce de 400 ms en la entrada del usuario para no retener cambios inmediatos en el pipeline reactivo del store.
- **Cuadrícula exclusiva para Characters:** La vista en cuadrícula se habilita exclusivamente para el recurso `character`; al seleccionar otros recursos, el control de vista se oculta y revierte a `table`.
- **Datos no traducidos:** Los valores de `species`, `type` y `dimension` provienen de la API y no se traducen; se conservan en su representación original.
- **Foco de modales:** Se documenta técnicamente como "foco contenido por inerción nativa de `showModal()`" de `<dialog>`.

### 6.2 Extra 1: Registro de Interacciones / Event Log Panel
- **Prompt:** Registrar y auditar cada evento emitido por `UiTable.actionTriggered` en una lista inmutable visible en `demo-app`.
- **Aceptado:** Panel accesible (`aria-labelledby="event-log-heading"`) con hasta 20 entradas en orden descendente, marca temporal en formato español `HH:mm:ss`, badges de acción (`Ver` en `text-primary bg-primary/10`, `Eliminar` en `text-danger-fg bg-danger/10`) y botón "Limpiar registro".
- **Prueba de mutación verificada:** Comentar `eventLog.update(...)` en `recordEvent` hace fallar la aserción de adición en `explorer.spec.ts`.

### 6.4 Mediciones de Contraste — Toast, Event Log y Contadores (WCAG 2.1 AA/AAA)
Calculado mediante luminancia relativa sRGB con composición alfa real sobre el fondo cósmico `surface` (`[4, 7, 11]` / `#04070B`) y sobre el peor caso de aurora (`[14, 38, 36]` / `#0E2624`):

| Elemento / Rol | Clases reales | Color texto | Fondo efectivo compuesto | Ratio | Umbral WCAG | Estado |
|---|---|---|---|---|---|---|
| **Texto Toast** | `text-on-surface bg-surface-muted/95` | `#EAF4F2` (`234, 244, 242`) | `[10, 17, 23]` | **16.93:1** | $\ge 4.5:1$ | Pasa AAA |
| **Botón "Deshacer" (reposo)** | `text-primary bg-primary/15` | `#97CE4C` (`151, 206, 76`) | `[31, 45, 31]` | **7.74:1** | $\ge 4.5:1$ | Pasa AAA |
| **Botón "Deshacer" s/ Toast** | `text-primary` s/ Toast | `#97CE4C` (`151, 206, 76`) | `[10, 17, 23]` | **10.18:1** | $\ge 4.5:1$ | Pasa AAA |
| **Botón "Cerrar" (Toast)** | `text-accent` s/ Toast | `#44D9E6` (`68, 217, 230`) | `[10, 17, 23]` | **11.14:1** | $\ge 4.5:1$ | Pasa AAA |
| **Texto Event Log** | `text-on-surface bg-surface` | `#EAF4F2` (`234, 244, 242`) | `[4, 7, 11]` | **17.99:1** | $\ge 4.5:1$ | Pasa AAA |
| **Meta Event Log (hora/recurso)** | `text-on-surface-muted` | `#9EB4BE` (`158, 180, 190`) | `[4, 7, 11]` | **9.35:1** | $\ge 4.5:1$ | Pasa AAA |
| **Badge "Ver" Event Log** | `text-primary bg-primary/10` | `#97CE4C` (`151, 206, 76`) | `[19, 27, 18]` | **9.43:1** | $\ge 4.5:1$ | Pasa AAA |
| **Badge "Eliminar" Event Log** | `text-danger-fg bg-danger/10` | `#FF4D5E` (`255, 77, 94`) | `[26, 10, 14]` | **5.92:1** | $\ge 4.5:1$ | Pasa AA |
| **Etiqueta Contadores ("Personajes"/"en la API")** | `text-xs text-on-surface-muted bg-surface/60` | `#9EB4BE` (`158, 180, 190`) | `[6, 11, 16]` (normal) / `[6, 12, 17]` (aurora) | **9.15:1** / **9.10:1** | $\ge 4.5:1$ | Pasa AAA |
| **Número Contadores (Personajes)** | `font-bold text-primary` | `#97CE4C` (`151, 206, 76`) | `[6, 11, 16]` (normal) / `[6, 12, 17]` (aurora) | **10.58:1** / **10.53:1** | $\ge 4.5:1$ | Pasa AAA |
| **Número Contadores (Episodios)** | `font-bold text-accent` | `#44D9E6` (`68, 217, 230`) | `[6, 11, 16]` (normal) / `[6, 12, 17]` (aurora) | **11.58:1** / **11.52:1** | $\ge 4.5:1$ | Pasa AAA |
| **Número Contadores (Ubicaciones)** | `font-bold text-on-surface` | `#EAF4F2` (`234, 244, 242`) | `[6, 11, 16]` (normal) / `[6, 12, 17]` (aurora) | **17.61:1** / **17.52:1** | $\ge 4.5:1$ | Pasa AAA |
| **Encabezado Event Log (Eyebrow)** | `font-semibold text-accent` | `#44D9E6` (`68, 217, 230`) | `[10, 16, 23]` (normal) / `[10, 19, 25]` (aurora) | **11.20:1** / **10.99:1** | $\ge 4.5:1$ | Pasa AAA |
| **Título Event Log** | `font-bold text-on-surface` | `#EAF4F2` (`234, 244, 242`) | `[10, 16, 23]` (normal) / `[10, 19, 25]` (aurora) | **17.03:1** / **16.71:1** | $\ge 4.5:1$ | Pasa AAA |
| **Botón "Limpiar registro"** | `text-accent hover:text-primary` | `#44D9E6` (`68, 217, 230`) | `[10, 16, 23]` (normal) / `[10, 19, 25]` (aurora) | **11.20:1** / **10.99:1** | $\ge 4.5:1$ | Pasa AAA |

### 6.5 Limitación de Formato de `air_date` y Unificación de Términos
- **Unificación de términos:** Se estandarizó la etiqueta a `"Fecha de emisión"` (con `e` minúscula) de manera consistente entre `resource-config.ts`, `explorer.ts` (modal `<dt>`) y `explorer.spec.ts`.
- **Limitación documentada de `air_date`:** El campo `air_date` de episodios retorna cadenas no-ISO como `"December 2, 2013"`. Dicha cadena se expone sin alterar como texto literal de la API, ya que `formatDate` está diseñado exclusivamente para fechas ISO 8601 en UTC (`created`).

### 6.6 Extra 3: Contadores Globales de la API
- **Prompt:** Mostrar en widgets dedicados los totales globales (`info.count`) de los 3 recursos.
- **Aceptado:**
  - Carga única paralela (`forkJoin`) en constructor de `ExplorerStore` para `episode` y `location`, con `catchError(() => of(null))` por petición para tolerar fallos parciales de red sin degradar la funcionalidad principal.
  - El conteo de personajes reutiliza la primera respuesta exitosa sin filtro de personajes (`q.status === null && trimmedSearch === '' && this._counts().character === null`).
  - `counts` signal inmutable expone `{ character, episode, location }`. Los cambios de filtro y de recurso no vuelven a disparar las peticiones globales.
- **Prueba de mutación verificada:**
  1. Si al cambiar el filtro de estado se vuelve a invocar `initGlobalCounts()`, fallan `selectResource and selectStatus do not trigger new counts fetches` y `changes status filter: triggers 1 request with status param`.
  2. Si se elimina `q.status === null` del sincronizador de conteo de personajes, falla `filtering by status does not populate counts().character when initial fetch had failed` (`expected 42 to be null`).

---

### 6.7 Extra 4: Buscador por Nombre con Debounce
- **Prompt:** Buscador nativo accesible `<input type="search">` con debounce de 400 ms, parámetro `name`, válido para los 3 recursos, 404 tratado como respuesta vacía, combinado con `status` exclusivamente en `character`.
- **Aceptado:**
  - Modelo unificado `ListQuery { name?: string; status?: StatusFilter | null; page?: number }` en `api.model.ts`, procesado mediante helper `buildParams()` en `RickAndMortyApiService` para soportar extensiones de paginación (Extra 5) sin alteraciones futuras de firma.
  - Signal inmediato `searchInput` enlazado bidireccionalmente con `<input type="search">` nativo. Canalizado vía `toObservable(this._searchInput).pipe(debounceTime(400), takeUntilDestroyed())` hacia el signal confirmado `searchQuery`.
  - Signal derivado `query = computed<QueryState>(...)` reactivo a cambios confirmados de recurso, estado y búsqueda.
  - Cancelación síncrona en `selectResource()`: restablece inmediatamente `_searchInput.set('')` y `_searchQuery.set('')` en el mismo tick para abortar cualquier emisión pendiente.
  - Interfaz accesible: región con `role="search"`, `<label for="search-input">` visible ("Buscar por nombre") y tipografía base de 16 px (`text-base sm:text-base`) para evitar el zoom indeseado en dispositivos iOS móviles.
  - Mensaje contextual `emptyMessage`: muestra `"Sin resultados para «${searchQuery}»."` usando exclusivamente el término confirmado post-debounce (`searchQuery`), garantizando que durante el tecleo activo el mensaje permanezca como `"No hay resultados."`.
- **Modificado por revisión externa:**
  - El debounce de 400 ms se aplica estrictamente sobre la entrada del usuario (`searchInput`), manteniendo el pipeline de datos (`query`) libre de temporizadores artificiales para transiciones de recurso o estado inmediatas.
  - Pipeline de datos basado exclusivamente en `switchMap` para garantizar la cancelación limpia de peticiones HTTP en vuelo.
- **Bug detectado en revisión — `distinctUntilChanged()` incompatible con reinicio síncrono:**
  - **Secuencia:** (1) Buscar "rick" $\to$ confirmado; (2) Cambiar de recurso (`selectResource` reinicia `_searchQuery` y `_searchInput` a `''` de forma síncrona fuera del flujo RxJS); (3) Volver a teclear el mismo término ("rick") en $< 400\text{ ms}$ tras cambiar de recurso $\to$ el operador `debounceTime(400)` emite "rick", pero `distinctUntilChanged()` lo descarta silenciosamente porque retiene "rick" como último valor emitido en su estado interno. La vista de personajes permanecía sin filtrar con "rick" visible en el campo.
  - **Causa raíz:** Desincronización entre el estado interno del operador RxJS y el estado síncrono de los signals de Angular.
  - **Solución:** Eliminación de `distinctUntilChanged()`. Dado que Angular Signals descarta notificaciones redundantes si el nuevo valor es idéntico por igualdad estricta, el signal ya proporciona la deduplicación requerida sin retener estado obsoleto frente a reinicios externos.
  - **Prueba de regresión:** Se añadió `re-typing same term after resource switch triggers a new request (distinctUntilChanged bug)` con temporizadores simulados (`vi.useFakeTimers()`). La prueba falló con `distinctUntilChanged()` activo (`expected last call to have been called with [{ status: null, name: 'rick' }]`) y pasó limpiamente tras su eliminación.
- **Pruebas de mutación verificadas Extra 4:**
  1. **Quitar `debounceTime(400)`:** Al teclear "r", "ri", "rick" en ráfaga rápida, falla `fast typing "r", "ri", "rick" triggers only 1 HTTP request after 400ms debounce` (se disparan 4 llamadas HTTP en lugar de 1).
  2. **Reemplazar `switchMap` por `mergeMap` en datos:** Al recibir una respuesta tardía desordenada de búsqueda, falla `race condition: late response from earlier search is discarded by switchMap` (`expected 'Old Rick' to be 'Morty Smith'`).
  3. **Quitar `trimmedSearch === ''` de `counts().character`:** Si la petición inicial falló y el usuario busca por nombre con éxito, falla `searching by name does not populate counts().character when initial fetch had failed` (`expected 99 to be null`).
  4. **Evaluar `searchInput` en lugar de `searchQuery` en `emptyMessage`:** Durante el tecleo de 399 ms previo al vencimiento del debounce, falla `emptyMessage uses confirmed searchQuery, not raw searchInput during debounce` (`expected 'No hay resultados.' to not contain 'morty-in-progress'`).

---

### 6.8 Extra 5: Paginación y Control de Registros Ocultos
- **Prompt:** Paginación con parámetro `page` reactivo en `QueryState`, `info.pages`, navegación anterior/siguiente acotada a $[1, \text{totalPages}]$, reinicio síncrono a página 1 al cambiar recurso/estado o confirmar búsqueda, descarte de página 404 fuera de rango, persistencia de eliminados por recurso (`_deletedByResource`), aviso visible de registros ocultos localmente, navegación accesible `<nav aria-label="Paginación">` con prevención de trampa de foco y tabla de contraste.
- **Aceptado:**
  - `ExplorerData` incorpora `info: ApiInfo` junto a `items`, asegurando que `totalPages = computed(() => this._data().info.pages)` y `totalCount = computed(() => this._data().info.count)` se deriven de forma atómica sobre la misma emisión que los registros, sin señales secundarias en `subscribe`.
  - Paginación acotada en `[1, totalPages]`: `goToPage(target)` ignora llamadas fuera del rango o si `target === page()`. `nextPage()` y `prevPage()` no emiten peticiones innecesarias en los extremos.
  - Reinicio síncrono a página 1 en el mismo tick:
    - Al cambiar de recurso (`selectResource`), resetea `_page.set(1)` síncronamente.
    - Al cambiar de estado (`selectStatus`), resetea `_page.set(1)` síncronamente (exactamente 1 llamada HTTP con `page: 1`).
    - Al teclear en el buscador, `_page` no se altera durante el debounce; únicamente al confirmarse el nuevo `searchQuery` se resetea síncronamente `_page.set(1)` produciendo una única emisión HTTP con `page: 1` y `name`.
  - Respuestas HTTP 404 por página fuera de rango se normalizan como conjunto vacío (`info.pages: 0, results: []`) sin alert banner de error; el paginador se oculta condicionalmente cuando `totalPages === 0`.
  - Eliminados locales: `_deletedByResource` se mantiene por recurso sin mutar `_data().items`. Al paginar y volver a la página original, los registros eliminados permanecen ocultos.
  - Aviso visible accesible (`role="note"`): muestra `"N registros ocultos localmente"` cuando `hiddenCount() > 0`.
  - Prevención de trampa de foco: al avanzar a la última página o retroceder a la primera, el botón accionado queda `disabled`, lo que provocaría pérdida de foco en navegación por teclado; se delega vía `queueMicrotask` el foco al botón opuesto habilitado (`Anterior` o `Siguiente`).
- **Modificado por revisión externa:**
  - **Retención de `info.pages` durante carga de página:** El pipeline de datos limpia `items: []` durante la carga pero retiene `info.pages` si el recurso no ha cambiado (`this._data().resource === q.resource`). Esto previene el colapso/parpadeo del paginador en el DOM durante la carga y evita que `goToPage` rechace navegaciones concurrentes por evaluar `totalPages === 0`.
  - **Desincronización de conteos API vs Local documentada:** `info.count` de la API de Rick and Morty desconoce las eliminaciones visuales locales en memoria. Se expone de forma explícita el badge `"N registros ocultos localmente"` para mantener la transparencia ante el usuario.
- **Mediciones de Contraste — Paginador y Aviso de Ocultos (WCAG 2.1 AA/AAA):**

| Elemento / Rol | Clases reales | Color texto | Fondo efectivo compuesto | Ratio | Umbral WCAG | Estado |
|---|---|---|---|---|---|---|
| **Texto "Página X de Y"** | `text-sm font-medium text-on-surface` | `#EAF4F2` (`234, 244, 242`) | `[10, 16, 23]` (normal) / `[10, 19, 25]` (aurora) | **17.03:1** / **16.71:1** | $\ge 4.5:1$ | Pasa AAA |
| **Aviso Registros Ocultos** | `text-xs text-on-surface-muted bg-surface/80` | `#9EB4BE` (`158, 180, 190`) | `[5, 9, 13]` (normal) / `[5, 9, 14]` (aurora) | **9.25:1** / **9.11:1** | $\ge 4.5:1$ | Pasa AAA |
| **Punto Indicador Ocultos** | `bg-accent` (`aria-hidden="true"`) | `#44D9E6` (`68, 217, 230`) | `[5, 9, 13]` (normal) / `[5, 9, 14]` (aurora) | **11.71:1** / **11.53:1** | $\ge 4.5:1$ | Pasa AAA |

- **Pruebas de mutación verificadas Extra 5:**
  1. **Reinicio de `page` omitido en `selectStatus`:** Al cambiar filtro de estado desde página 3, falla `2) Desde la página 3, cambiar status genera EXACTAMENTE UNA petición, con page=1` (`expected { status: 'alive', page: 1 }, received { status: 'alive', page: 3 }`).
  2. **`switchMap` $\to$ `mergeMap` en datos de paginación:** Al pedir página 2 y 3 con llegada desordenada, falla `5) Carrera: pedir página 2 y enseguida 3; la respuesta tardía de la 2 se descarta` (`expected 'Late Page 2 Rick' to be 'Page 3 Morty'`).
  3. **Quitar acotado de `goToPage`:** Al llamar `prevPage()` en página 1, falla `8) nextPage en la última y prevPage en la 1 no lanzan petición` (`expected 3 calls to be 2`).
  4. **Quitar filtro de `_deletedByResource` en `characters`:** Al eliminar en página 1, navegar a la 2 y retornar a la 1, falla `7) Eliminar en la pág. 1, ir a la 2 y volver: sigue oculto, sin mutar _data().items` (`expected 1 to be 0`).

---

### 6.9 Extra 6: Templates de Celda Opcionales en UiTable y Badges de Estado
- **Prompt:**
  - `ui-lib`: `TableColumn<T>` admite `readonly cell?: TemplateRef<{ readonly $implicit: T }>`. Sin alterar exports ni `public-api.ts`. En `UiTable`, uso de `NgTemplateOutlet` con `$implicit` vinculado a la fila original completa (`r.row`). Fallback intacto a texto plano formateado cuando `cell` no esté definida. JSDoc con ejemplo.
  - `demo-app`: Componente `StatusBadge` (`OnPush`, standalone) para mostrar estado en español derivado de `STATUS_LABELS`, con punto indicador `aria-hidden` y clases semánticas accesibles (nunca color aislado). En la tabla de personajes, template con avatar `<img>` (32x32, `loading="lazy"`, `alt=""`) y nombre, y template de estado con `StatusBadge`. Las tablas de episodios y ubicaciones continúan en texto plano. Medición de contraste sobre fondos de fila normal y hover.
- **Aceptado:**
  - `TableColumn<T>` ampliado de forma aditiva y 100% retrocompatible con `cell?: TemplateRef<{ readonly $implicit: T }>`.
  - `UiTable` implementa `@if (col.cell) { <ng-container *ngTemplateOutlet="col.cell; context: { $implicit: r.row }" /> } @else { {{ r.cells[colIdx] }} }`. Preserva intacta la referencia tipada de la fila original.
  - Cero modificaciones en `public-api.ts` (`git diff --stat -- projects/ui-lib/src/public-api.ts` vacío).
  - Componente accesible `StatusBadge` en `projects/demo-app/src/app/shared/status-badge/status-badge.ts`:
    - Traduce `Alive` $\to$ "Vivo", `Dead` $\to$ "Muerto", `unknown` $\to$ "Desconocido" consumiendo `STATUS_LABELS`.
    - Indicador visual decorativo con `aria-hidden="true"`; la información de estado se transmite íntegramente por texto visible para lectores de pantalla y usuarios con daltonismo.
  - Inyección en `AppExplorer` mediante `viewChild` opcionales (`nameCell`, `statusCell`) integrados en el signal `characterColumns = computed(...)` tolerando `undefined` sin errores durante la inicialización.
  - Tablas de episodios y ubicaciones conservan `EPISODE_COLUMNS` y `LOCATION_COLUMNS` como columnas sin template (texto formateado nativo).
- **Modificado por revisión externa:**
  - `nameCell` y `statusCell` definidos como `viewChild` opcionales (no obligatorios/`required`) para garantizar estabilidad durante el ciclo de vida inicial de la vista y no romper si el template aún no ha resuelto.
- **Mediciones de Contraste — StatusBadge en Tablas (WCAG 2.1 AA/AAA):**

| Estado / Elemento | Clases aplicadas | Color texto / punto | Fondo compuesto (`surface` / `surface-muted` hover) | Ratio de Contraste | Umbral WCAG | Estado |
|---|---|---|---|---|---|---|
| **Vivo (texto)** | `text-primary bg-primary/10` | `#97CE4C` (`151, 206, 76`) | `[19, 27, 18]` / `[24, 36, 29]` | **9.43:1** (normal) / **8.59:1** (hover) | $\ge 4.5:1$ | Pasa AAA |
| **Vivo (punto)** | `bg-primary` (`aria-hidden`) | `#97CE4C` (`151, 206, 76`) | `[19, 27, 18]` / `[24, 36, 29]` | **9.43:1** (normal) / **8.59:1** (hover) | $\ge 3:1$ | Pasa AAA |
| **Muerto (texto)** | `text-danger-fg bg-danger/10` | `#FF4D5E` (`255, 77, 94`) | `[26, 10, 14]` / `[31, 19, 25]` | **5.92:1** (normal) / **5.56:1** (hover) | $\ge 4.5:1$ | Pasa AA |
| **Muerto (punto)** | `bg-danger-fg` (`aria-hidden`) | `#FF4D5E` (`255, 77, 94`) | `[26, 10, 14]` / `[31, 19, 25]` | **5.92:1** (normal) / **5.56:1** (hover) | $\ge 3:1$ | Pasa AA |
| **Desconocido (texto)** | `text-on-surface-muted bg-surface-muted/60` | `#9EB4BE` (`158, 180, 190`) | `[7, 12, 18]` / `[10, 17, 24]` | **9.09:1** (normal) / **8.79:1** (hover) | $\ge 4.5:1$ | Pasa AAA |
| **Desconocido (punto)** | `bg-on-surface-muted` (`aria-hidden`) | `#9EB4BE` (`158, 180, 190`) | `[7, 12, 18]` / `[10, 17, 24]` | **9.09:1** (normal) / **8.79:1** (hover) | $\ge 3:1$ | Pasa AAA |

- **Pruebas de mutación verificadas Extra 6:**
  1. **Romper fallback en `UiTable`:** Al sustituir `{{ r.cells[colIdx] }}` por `broken-fallback`, falla `(2) sin cell, texto igual que antes (fallback funcional)` (`expected 'broken-fallback' to be '40'`).
  2. **Pasar fila incorrecta como `$implicit` en `UiTable`:** Al ligar `context: { $implicit: renderedRows()[0].row }`, falla `(1) con cell, recibe $implicit = la fila original` (`expected 'Custom: Charlie (ID: 10)' to be 'Custom: Dana (ID: 20)'`).

---

### 6.10 Extra 7: Modo de Visualización en Cuadrícula (Cards) para Personajes
- **Prompt:**
  - Selector de vista accesible (`role="group"` con botones que usan `aria-pressed`, no pestañas). Exclusivo para personajes (`character`), se oculta fuera de este recurso y vuelve automáticamente a "tabla" al cambiar de recurso.
  - Tarjetas con `<ui-card [title]="char.name" [subtitle]="char.species" elevation="outlined">`, imagen con `width`/`height`, `loading="lazy"`, `object-cover` y `alt=""` (nombre ya figura en el título).
  - Componente `<app-status-badge [status]="char.status" />` y botones "Ver" / "Eliminar" implementados mediante `<ui-button>` conectando a los mismos manejadores de la tabla (event log, modal de detalle, confirmación de eliminación y toast con Deshacer).
  - Lista semántica `<ul role="list">` / `<li>`, layout responsive en grid (1 columna móvil, 2 sm, 3 md, 4 lg).
  - Manejo unificado de estados (loading skeleton, error alert, empty message) sin duplicar lógica de negocio ni mensajes contextuales. Búsqueda, paginación, eliminados locales y aviso de registros ocultos aplican idénticamente en ambas vistas.
  - Medición de contraste de nuevos elementos UI (selector de vista y textos de tarjeta).
- **Aceptado:**
  - `characterViewMode` implementado como signal reactivo `'table' | 'grid'`, inicializado en `'table'`.
  - Grupo de botones accesible con `role="group"` y `aria-label="Modo de visualización"`.
  - Reseteo síncrono a tabla en `onResourceChange()`: `characterViewMode.set('table')`.
  - En tarjetas:
    - Botón `Ver` (variante `secondary`) llama `onCharacterAction({ action: 'view', row: char })`, registrando en el event log y abriendo el modal de detalle.
    - Botón `Eliminar` (variante `danger`) llama `onCharacterAction({ action: 'delete', row: char })`, abriendo el diálogo de confirmación y emitiendo el toast de eliminación con soporte de "Deshacer".
    - `headerClicked` de `ui-card` enlazado igualmente a la acción `view`.
- **Mediciones de Contraste — Selector de Vista y Tarjetas (WCAG 2.1 AA/AAA):**

| Elemento / Rol | Clases aplicadas | Color texto | Fondo efectivo compuesto | Ratio | Umbral WCAG | Estado |
|---|---|---|---|---|---|---|
| **Botón Vista Activo** | `bg-primary text-on-primary` | `#07100C` (`7, 16, 12`) | `#97CE4C` (`151, 206, 76`) | **10.33:1** | $\ge 4.5:1$ | Pasa AAA |
| **Botón Vista Inactivo** | `text-on-surface-muted bg-surface` | `#9EB4BE` (`158, 180, 190`) | `#04070B` (`4, 7, 11`) | **9.35:1** | $\ge 4.5:1$ | Pasa AAA |
| **Título de Tarjeta** | `text-on-surface font-bold` | `#EAF4F2` (`234, 244, 242`) | `#04070B` (`4, 7, 11`) | **17.99:1** | $\ge 4.5:1$ | Pasa AAA |
| **Subtítulo (Especie)** | `text-on-surface-muted` | `#9EB4BE` (`158, 180, 190`) | `#04070B` (`4, 7, 11`) | **9.35:1** | $\ge 4.5:1$ | Pasa AAA |

- **Nota sobre commits del Extra 7 (verificada con `git log -S` y recuento de `it(`):** `view mode is preserved when paginating` se añadió en `308f214` (`308f214 feat(demo-app): default character view to grid on narrow viewports`); `loading, error, and empty states in grid view` se añadió en `134bb51` (`134bb51 feat(demo-app): responsive character cards grid view mode`). El recuento de `it(` en `explorer.spec.ts` es `1624fac : 18`, `134bb51 : 24`, `308f214 : 28` y `605941c : 29`.
- **Pruebas de mutación verificadas Extra 7:**
  1. **Omitir el reinicio a modo "tabla" al cambiar de recurso:** Al comentar `this.characterViewMode.set('table')` en `onResourceChange`, falla `changing resource resets view mode to table and hides the view selector` (`expected 'grid' to be 'table'`).
  2. **Desconectar el manejador `(clicked)` de "Eliminar" en la tarjeta:** Al omitir el output en el botón Eliminar de la tarjeta, falla `card "Eliminar" button opens confirmation modal, confirms, and shows delete toast` (`expected undefined to be 1`).

---

### 6.11 Rediseño Visual (Figma Make) y Auditoría de Recursos

- **Prompt / Propuesta:**
  Integración del diseño visual inspirado en Figma Make: paleta oscura cósmica (*Dark Space Palette*), fondos de aurora interdimensional, tipografías temáticas (*Bangers* para acentos y títulos display, *Space Grotesk* para datos legibles), sombras y brillos portales.
- **Aceptado:**
  - Tokens semánticos de la paleta Dark Space aplicados en `styles.css`: `--ui-surface: 4 7 11` (`#04070B`), `--ui-surface-muted: 10 17 24` (`#0A1118`), `--ui-on-surface: 234 244 242` (`#EAF4F2`), `--ui-border-strong: 85 110 128` (`#556E80`, contraste $\ge 3:1$).
  - Acentos semánticos: verde portal `--ui-primary: 151 206 76` (`#97CE4C`), rojo alerta `--ui-danger-fg: 255 77 94` (`#FF4D5E`) y turquesa `--ui-accent: 68 217 230` (`#44D9E6`).
  - Fondo cósmico fijo en CSS puro mediante `radial-gradient(circle at 50% -10%, rgb(14 38 36) 0%, rgb(var(--ui-surface)) 55%)`.
  - Empaquetado local de fuentes tipográficas auto-hospedadas mediante `@fontsource/bangers` y `@fontsource/space-grotesk` para eliminar dependencias externas a CDNs y tiempos de bloqueo de red.
- **Rechazado:**
  - **Sonido:** Efectos de audio o sintetizadores al interactuar con botones o abrir portales (intrusivo para el usuario y problemático para entornos accesibles).
  - **Halo / Resplandor excesivo:** Efectos de box-shadow desenfocados que degraden la legibilidad del texto circundante.
  - **Easter Egg:** Animaciones o gags interactivos ocultos que resten sobriedad profesional a la solución.
  - **"C-137":** Referencias literales codificadas a mano en componentes reutilizables o textos de UI.
- **Error técnico resuelto — Incompatibilidad de `bg-radial` en Tailwind CSS v3:**
  - La clase `bg-radial` es exclusiva de Tailwind CSS v4; en Tailwind v3 provocaba fallo silencioso o estilos no generados. Se implementó directamente la clase CSS `.background-fixed` con `radial-gradient(...)` nativo y composición sobre `--ui-surface`.
- **Auditoría de peso de fuentes:**
  - Archivos incorporados en el bundle final: 4 archivos `.woff2` + 4 archivos `.woff` = **134.224 Bytes** en total, con compresión óptima y `font-display: swap`.

---

### 6.12 Resumen de Extras, Cifras Finales y Metodología de Uso de IA

#### Resumen de Extras Implementados
- **Extra 1:** Event Log panel de auditoría inmutable (`actionTriggered`).
- **Extra 2:** Toast de notificación con botón "Deshacer" (retención de 8s, pausa en hover/foco).
- **Extra 3:** Contadores globales de multiverso en la API (reutilización atómica para `character`, 2 peticiones paralelas para `episode` y `location`).
- **Extra 4:** Buscador reactivo por nombre con debounce de 400 ms en la entrada y cancelación por `switchMap`.
- **Extra 5:** Paginación accesible acotada en $[1, \text{totalPages}]$, aviso de registros ocultos localmente y prevención de trampa de foco con `afterNextRender()`.
- **Extra 6:** Celda con plantilla opcional (`cell?: TemplateRef`) en `TableColumn<T>` sin modificar exports de `ui-lib`, avatar `<img>` con `alt=""` y `StatusBadge` accesible.
- **Extra 7:** Selector de vista accesible y cuadrícula responsive de tarjetas (`ui-card`) para personajes, con arranque inicial condicionado por ancho de viewport (<640px $\to$ `grid`).

#### Cifras Finales de Validación y Peso
- **Total de Pruebas Unitarias:** **112 tests** pasando al 100% (29 en `@instaleap/ui-lib`, 83 en `demo-app`).
- **Build de Producción:**
  - `dist/ui-lib`: Bundle agnóstico de 4 componentes, tipos `.d.ts` completos, cero dependencias circulares.
  - `dist/demo-app`: `main.js` de ~227 kB (transferencia estimada ~62.7 kB gzipped) y `styles.css` de ~27 kB (transferencia estimada ~5.1 kB gzipped).
- **Contraste de Accesibilidad:** 100% de combinaciones evaluadas superan los umbrales WCAG 2.1 AA ($\ge 4.5:1$ en texto normal, $\ge 3:1$ en controles e indicadores). Peor caso global de texto normal: **4.80:1** (botón "Ver" hover en fila resaltada); peor caso de alerta destructiva: **5.43:1** (`danger-fg` hover en fila resaltada).

#### Metodología y Límites del Uso de Inteligencia Artificial
- **Claude Chat (Rol: Arquitecto / Revisor Técnico):**
  - Utilizado para el análisis de requisitos, validación formal de directrices de accesibilidad (WCAG 2.1), diseño de pruebas de mutación, revisión crítica de casos borde y contrastes matemáticos.
- **Claude Code (Rol: Implementador / Motor de Ejecución):**
  - Utilizado para la escritura de código, ejecución de builds locales, refactorizaciones guiadas, captura de fallos de pruebas de mutación y validación de suites de pruebas automáticas.
- Hasta el commit `a92df1b` el desarrollo lo hizo Claude Code; desde entonces, opencode con el modelo opencode/big-pickle.
- **Garantía de Calidad:** Ningún cambio fue integrado de forma ciega; toda aserción, tabla de contraste y mutación fue validada directamente contra la consola de comandos de Node.js, Vitest y Git.









