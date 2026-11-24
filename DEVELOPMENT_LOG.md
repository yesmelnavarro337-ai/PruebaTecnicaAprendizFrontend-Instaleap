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
3. **`border` / `border-muted`**: Divisores estructurales y líneas de tabla.
4. **`border-strong`**: Bordes de controles interactivos (selects, botones secundarios), garantizando contraste $\ge 3:1$ contra superficies.
5. **`primary` / `primary-hover` / `on-primary`**: Color de acción primaria e interactiva con su texto en alto contraste.
6. **`danger` / `danger-hover` / `on-danger`**: Fondo y acciones destructivas con su texto en alto contraste.
7. **`danger-fg`**: Texto e iconos de alerta de error sobre fondos oscuros o sobre contenedores con opacidad reducida (`bg-danger/10`), garantizando contraste $\ge 4.5:1$.
8. **`accent` / `ring`**: Color de acento e interdimensional, y anillo de foco accesible para navegación por teclado.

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
| `primary-hover` | `--ui-primary-hover` | `4 78 57` | `#044E39` | `5 150 105` | `#059669` |
| `on-primary` | `--ui-on-primary` | `255 255 255` | `#FFFFFF` | `2 44 34` | `#022C22` |
| `danger` | `--ui-danger` | `220 38 38` | `#DC2626` | `220 38 38` | `#DC2626` |
| `danger-hover` | `--ui-danger-hover` | `185 28 28` | `#B91C1C` | `185 28 28` | `#B91C1C` |
| `on-danger` | `--ui-on-danger` | `255 255 255` | `#FFFFFF` | `255 255 255` | `#FFFFFF` |
| `danger-fg` | `--ui-danger-fg` | `185 28 28` | `#B91C1C` | `248 113 113` | `#F87171` |
| `accent` | `--ui-accent` | `8 145 178` | `#0891B2` | `6 182 212` | `#06B6D4` |
| `ring` | `--ui-ring` | `37 99 235` | `#2563EB` | `6 182 212` | `#06B6D4` |

---

### 5.3 Tabla Cruda de Validación de Contraste WCAG (Generada por Script)

```
### Tema Claro (Preset por defecto) Theme

| Rol / Uso | Color FG | Color BG | Ratio | Mínimo WCAG | Cumple | Propósito / Elemento |
|-----------|----------|----------|-------|-------------|--------|----------------------|
| on-surface en surface | #0F172A | #FFFFFF | 17.85:1 | 4.5:1 | ✅ | Texto cuerpo sobre fondo principal |
| on-surface en surface-muted | #0F172A | #F1F5F9 | 16.30:1 | 4.5:1 | ✅ | Texto sobre fondo secundario / cabeceras |
| on-surface-muted en surface | #475569 | #FFFFFF | 7.58:1 | 4.5:1 | ✅ | Texto secundario / subtítulos sobre fondo |
| on-primary en primary | #FFFFFF | #065F46 | 7.68:1 | 4.5:1 | ✅ | Texto botón primario sobre fondo primary |
| on-danger en danger | #FFFFFF | #DC2626 | 4.83:1 | 4.5:1 | ✅ | Texto botón peligro sobre fondo danger |
| danger-fg en surface | #B91C1C | #FFFFFF | 6.47:1 | 4.5:1 | ✅ | Mensaje de error sobre fondo |
| danger-fg en surface-muted | #B91C1C | #F1F5F9 | 5.91:1 | 4.5:1 | ✅ | Mensaje de error sobre superficie secundaria |
| primary en surface | #065F46 | #FFFFFF | 7.68:1 | 4.5:1 | ✅ | Texto primario / links sobre fondo |
| danger-fg en danger/10 | #B91C1C | #FCE9E9 | 5.54:1 | 4.5:1 | ✅ | Botón 'Eliminar' fila (reposo) |
| danger-fg en danger/20 | #B91C1C | #F8D4D4 | 4.73:1 | 4.5:1 | ✅ | Botón 'Eliminar' fila (hover) |
| primary en primary/10 | #065F46 | #E6EFED | 6.56:1 | 4.5:1 | ✅ | Botón 'Ver' fila (reposo) |
| primary en primary/20 | #065F46 | #CDDFDA | 5.55:1 | 4.5:1 | ✅ | Botón 'Ver' fila (hover) |
| border-strong vs surface | #64748B | #FFFFFF | 4.76:1 | 3:1 | ✅ | Bordes de control (Select, Botón secundario) |
| border-strong vs surface-muted | #64748B | #F1F5F9 | 4.34:1 | 3:1 | ✅ | Bordes de control sobre surface-muted |
| ring vs surface | #2563EB | #FFFFFF | 5.17:1 | 3:1 | ✅ | Anillo de foco accesible |

### Tema Oscuro Espacial (demo-app) Theme

| Rol / Uso | Color FG | Color BG | Ratio | Mínimo WCAG | Cumple | Propósito / Elemento |
|-----------|----------|----------|-------|-------------|--------|----------------------|
| on-surface en surface | #F8FAFC | #0B0F19 | 18.30:1 | 4.5:1 | ✅ | Texto cuerpo sobre fondo principal |
| on-surface en surface-muted | #F8FAFC | #131B2E | 16.40:1 | 4.5:1 | ✅ | Texto sobre fondo secundario / cabeceras |
| on-surface-muted en surface | #94A3B8 | #0B0F19 | 7.47:1 | 4.5:1 | ✅ | Texto secundario / subtítulos sobre fondo |
| on-primary en primary | #022C22 | #10B981 | 5.97:1 | 4.5:1 | ✅ | Texto botón primario sobre fondo primary |
| on-danger en danger | #FFFFFF | #DC2626 | 4.83:1 | 4.5:1 | ✅ | Texto botón peligro sobre fondo danger |
| danger-fg en surface | #F87171 | #0B0F19 | 6.92:1 | 4.5:1 | ✅ | Mensaje de error sobre fondo |
| danger-fg en surface-muted | #F87171 | #131B2E | 6.20:1 | 4.5:1 | ✅ | Mensaje de error sobre superficie secundaria |
| primary en surface | #10B981 | #0B0F19 | 7.55:1 | 4.5:1 | ✅ | Texto primario / links sobre fondo |
| danger-fg en danger/10 | #F87171 | #20111A | 6.56:1 | 4.5:1 | ✅ | Botón 'Eliminar' fila (reposo) |
| danger-fg en danger/20 | #F87171 | #35141C | 5.99:1 | 4.5:1 | ✅ | Botón 'Eliminar' fila (hover) |
| primary en primary/10 | #10B981 | #0C2023 | 6.64:1 | 4.5:1 | ✅ | Botón 'Ver' fila (reposo) |
| primary en primary/20 | #10B981 | #0C312E | 5.54:1 | 4.5:1 | ✅ | Botón 'Ver' fila (hover) |
| border-strong vs surface | #56688A | #0B0F19 | 3.41:1 | 3:1 | ✅ | Bordes de control (Select, Botón secundario) |
| border-strong vs surface-muted | #56688A | #131B2E | 3.06:1 | 3:1 | ✅ | Bordes de control sobre surface-muted |
| ring vs surface | #06B6D4 | #0B0F19 | 7.89:1 | 3:1 | ✅ | Anillo de foco accesible |
```

---

### 5.4 Commits Atómicos Realizados en Fase 5b

1. **Commit a (`bffe413`): `feat: add semantic color roles to ui-lib tailwind preset`**
   - Se reemplazaron las escalas numéricas fijas por roles semánticos basados en CSS variables con formato `<alpha-value>`.
   - Se inyectaron valores por defecto en `:root` vía plugin `addBase` manteniendo total neutralidad respecto al dominio de Rick and Morty.
   - Verificación de CSS generado: `bg-primary/10` emite exactamente `.bg-primary\/10 { background-color: rgb(var(--ui-primary) / 0.1) }` `[verificado]`.

2. **Commit b (`6864d97`): `refactor: use semantic color roles in ui components`**
   - Actualización de `UiButton`: variantes `primary`, `secondary` (con `border-border-strong`), `danger`. Se añadió soporte de reducción de movimiento con `motion-reduce:animate-none`.
   - Actualización de `UiCard`: elevación `outlined` utiliza `border-border-strong`, textos `on-surface` y `on-surface-muted`.
   - Actualización de `UiSelect`: borde `border-border-strong`, textos `on-surface`, chevron y spinner con `on-surface-muted`.
   - Actualización de `UiTable`: `border-border` en divisores, `text-danger-fg` en alerta de error, botones de acción `primary` con `bg-primary/10` y `danger-fg` con `bg-danger/10`.
   - Pruebas unitarias de `button.spec.ts` y `card.spec.ts` adaptadas a los nuevos tokens semánticos.

3. **Commit c (`c6c800d`): `feat: add rick and morty dark theme to demo-app`**
   - Instalación de fuentes tipográficas `@fontsource/orbitron` y `@fontsource/space-grotesk` con licencia abierta (OFL).
   - Configuración de familias tipográficas en `tailwind.config.js`: `font-display` (`Orbitron`) y `font-sans` (`Space Grotesk`).
   - Sobrescritura de variables `--ui-*` en `styles.css` con la paleta temática espacial: superficie `#0B0F19`, verde portal `#10B981`, turquesa `#06B6D4`, rojo coral `danger-fg` `#F87171`.
   - Adición de tokens exclusivos de la demo: `--demo-portal-glow` y `--demo-purple-accent`.
   - Comparación de tamaño de bundle registrada: el añadido de fuentes impacta únicamente en ~5.2 kB de CSS en bruto (~0.78 kB transferidos) sin penalizar el JavaScript inicial.

4. **Commit d (`8a2320a`): `feat: add explorer layout and visual polish`**
   - Rediseño de la cabecera principal en `app.html` incorporando logotipo SVG original (portal vórtice atómico animado, sin réplica de personajes protegidos por derechos de autor).
   - Card de controles con disposición responsive (columna simple en móviles de 375px, 2 columnas en pantallas intermedias y de escritorio).
   - Banners de auditoría local de eliminación estilizados con acento `danger-fg`.
   - Modales de detalle y confirmación completamente integrados a la paleta espacial oscura.
   - Prevención estricta de desbordamiento horizontal: diseño adaptable a 375px con tabla responsiva `overflow-x-auto`.

---

### 5.5 Comparativa de Tamaño de Bundle (`demo-app`)

| Etapa | Archivo JS (Raw / Transfer) | Archivo CSS (Raw / Transfer) | Total Inicial (Raw / Transfer) |
|---|---|---|---|
| **Antes de fuentes** | 194.63 kB / 55.48 kB | 15.74 kB / 3.34 kB | 210.37 kB / 58.82 kB |
| **Con fuentes y tema espacial** | 196.65 kB / 55.84 kB | 23.24 kB / 4.47 kB | 219.89 kB / 60.31 kB |
| **Delta neto** | +2.02 kB (+0.36 kB) | +7.50 kB (+1.13 kB) | +9.52 kB (+1.49 kB) |

---

### 5.6 Dist Smoke Test (Verificación de Integración de `dist/ui-lib`)

Se ejecutó la prueba de integración con PostCSS y Tailwind CSS verificando que las utilidades declaradas en el paquete compilado de la librería (`dist/ui-lib`) sean detectadas adecuadamente por el motor de utilidades:
- **Control Positivo (escaneando `dist/ui-lib/**/*.mjs`):**
  `{ hasBgPrimary10Pos: true, hasDangerFgPos: true }` $\to$ **Éxito `[verificado]`**.
- **Control Negativo (sin escanear `dist/ui-lib`):**
  `{ hasBgPrimary10Neg: false, hasDangerFgNeg: false }` $\to$ **Éxito `[verificado]`**.

---

### 5.7 Greps de Aislamiento y Reglas de Calidad (Verificación Final de Fase 5)

1. `git grep -nE "\bany\b|@Input|@Output" -- projects` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
2. `git grep -ni "HttpClient" -- projects/ui-lib "projects/demo-app/src/app/features" ":!*.spec.ts"` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
3. `git grep -niE "rick|morty|character|episode|location" -- projects/ui-lib` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.
4. `git grep -nE "ui-lib/(src|dist)|lib/components" -- projects/demo-app` $\to$ Código de salida 1 (0 ocurrencias) `[verificado]`.

---

### 5.8 Lista de Comprobaciones Visuales para el Usuario `[no verificado visualmente]`

Al tratarse de una validación sensorial y de renderizado que un agente automatizado no puede ver directamente con ojos humanos, se provee la siguiente lista de verificación visual para que el usuario la confirme en su navegador:

- [ ] **Carga Inicial:** Al abrir `http://localhost:4200`, se observa brevemente el skeleton animado con efecto pulso, y luego la tabla de personajes con 6 columnas sobre fondo negro espacial con gradiente elíptico.
- [ ] **Tipografía:** Los títulos principales se renderizan con la fuente futurista *Orbitron* y el cuerpo/datos con la fuente técnica *Space Grotesk*.
- [ ] **Logotipo SVG Original:** En la cabecera se visualiza el icono de portal interdimensional con rotación lenta y anillos concéntricos turquesa y verde portal, sin figuras de personajes de la serie.
- [ ] **Cambio a Episodes:** Al seleccionar "Episodes" en el selector de recursos, las cabeceras cambian a (ID, Nombre, Código, Fecha de emisión, Acciones) y el selector de estado queda deshabilitado con su texto explicativo visible.
- [ ] **Filtro de Estado (Alive):** Al seleccionar "Alive", la tabla se actualiza mostrando únicamente personajes con estado vivo.
- [ ] **Respuesta Vacía (404):** Al simular una combinación sin datos, se presenta el mensaje contextual "No hay resultados..." con icono ilustrativo y sin banner rojo de error.
- [ ] **Error HTTP 500:** En caso de fallo de servidor, se presenta el banner de error con texto e icono en color rojo coral (`danger-fg`), claramente legible contra el fondo oscuro.
- [ ] **Modal de Detalle:** Al hacer clic en "Ver", se abre el diálogo nativo `<dialog>` con sombra envolvente, fondo oscurecido (`backdrop-blur`), imagen del personaje y lista descriptiva estructurada. El botón "Cerrar" cierra el modal fluidamente.
- [ ] **Confirmación de Eliminación:** Al hacer clic en "Eliminar", se abre el modal de confirmación con el nombre del elemento en verde neón y el título en rojo coral. Al confirmar, el elemento desaparece de la vista y se despliega el aviso de auditoría superior.
- [ ] **Navegación por Teclado y Foco Visible:** Al tabular por controles y botones, se aprecia un anillo de foco brillante en color turquesa cian (`--ui-ring`) de alto contraste.
- [ ] **Diseño Responsive (375px):** En viewport móvil de 375px de ancho, la página no presenta scroll horizontal; los selectores se apilan verticalmente y la tabla permite scroll horizontal fluido dentro de su contenedor redondeado.
