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
