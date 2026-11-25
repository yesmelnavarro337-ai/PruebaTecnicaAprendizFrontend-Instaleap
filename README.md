# Instaleap UI Library & Rick and Morty Multiverse Explorer

Repositorio monorepo de Angular que contiene la librería de componentes reutilizables `@instaleap/ui-lib` y la aplicación consumidora `demo-app` ("Rick and Morty Multiverse Explorer").

---

## 1. Estructura del Monorepo

```
instaleap-ui-library/
├── projects/
│   ├── ui-lib/            # Librería de componentes reutilizables ([@instaleap/ui-lib](projects/ui-lib/README.md))
│   └── demo-app/          # Aplicación consumidora ("Rick and Morty Multiverse Explorer")
├── dist/                  # Generado por build (no versionado)
└── DEVELOPMENT_LOG.md     # Bitácora de decisiones, auditorías de contraste y uso de IA
```

---

## Requisitos

Node.js y npm: ver `engines` en `node_modules/@angular/core/package.json` (desarrollado con Node v24.16.0).

---

## 2. Funcionalidades de demo-app

La aplicación `demo-app` implementa un explorador de la API pública de Rick and Morty con las siguientes funcionalidades:

1. **Selector de recurso:** Personajes, Episodios y Ubicaciones mediante selector nativo.
2. **Filtro de estado:** Selector Vivo / Muerto / Desconocido deshabilitado fuera del recurso Personajes.
3. **Búsqueda con debounce de 400 ms:** La petición HTTP se lanza únicamente al confirmar el término, no al teclear.
4. **Paginación:** Botones Anterior / Siguiente acotados a [1, totalPages], con gestión de foco al deshabilitar.
5. **Vista tabla / cuadrícula:** Selector accesible con `aria-pressed` exclusivo del recurso Personajes; en viewports estrechos (<640 px) arranca en cuadrícula.
6. **Toast con deshacer:** Al eliminar un registro aparece un mensaje transitorio de confirmación con acción de restauración (8 s, se pausa con el cursor o el foco).
7. **Event log:** panel con las acciones Ver y Eliminar emitidas por `actionTriggered` (tabla y tarjetas), con hora de cada evento.
8. **Contadores:** total de cada recurso devuelto por la API (`info.count`). Un aviso aparte indica cuántos registros se ocultaron localmente.

---

## 3. Decisiones de Arquitectura y Diseño Técnico

### 3.1. Desacoplamiento Total de `ui-lib`
La librería `projects/ui-lib` está completamente desacoplada de la API de Rick and Morty y de cualquier contrato de datos específico. Sus componentes (`UiButton`, `UiCard`, `UiSelect`, `UiTable`) operan mediante tipos genéricos (`<T extends object>`) y modelos base (`SelectOption`, `TableColumn<T>`, `TableAction<T>`).

### 3.2. Angular Signals y Arquitectura Reactiva en `demo-app`
El estado de la aplicación reside en `ExplorerStore`, un servicio decorado con `@Injectable()` sin `providedIn`, registrado en los `providers` del componente `AppExplorer`.

Signals privados: `_resource`, `_statusFilter`, `_searchInput`, `_searchQuery`, `_page`, `_data`, `_loading`, `_error`, `_deletedByResource`, `_counts`.

Computed derivado `query` que consolida el estado activo en un objeto `QueryState`.

Dos pipelines RxJS conectados en el constructor:
- `toObservable(_searchInput).pipe(debounceTime(400))`: gestiona el debounce de escritura y actualiza `_searchQuery` al confirmar el término.
- `toObservable(query).pipe(switchMap(...))`: lanza la petición HTTP y cancela la anterior si el estado cambia antes de recibir respuesta.

### 3.3. Accesibilidad Nativa Universal
- **Select Nativo (`<select>`):** `UiSelect` encapsula el elemento nativo HTML5. Garantiza la rueda táctil nativa en iOS/Android y soporte automático de accesibilidad para lectores de pantalla (`aria-busy`, etiquetas vinculadas por `id`/`for`).
- **Diálogo Nativo (`<dialog>`):** Las ventanas modales emplean la API nativa de `<dialog>`, con gestión nativa del foco, captura de tecla Escape y backdrop accesible.
- **Paginación sin pérdida de foco:** Al alcanzar la página inicial o final, el botón deshabilitado transfiere el foco al botón opuesto mediante `afterNextRender()`, garantizando que el DOM ya haya actualizado el atributo `disabled` antes de llamar a `focus()`.

### 3.4. Alias de módulo en desarrollo (`tsconfig paths`)
El `tsconfig.json` raíz define:
```json
"paths": {
  "@instaleap/ui-lib": ["./projects/ui-lib/src/public-api.ts"]
}
```
`demo-app` importa desde `@instaleap/ui-lib` y TypeScript resuelve ese alias a las fuentes de `projects/ui-lib/src/public-api.ts`. No hay otras configuraciones `tsconfig*.json` que declaren este alias.

---

## 4. Theming y Sistema de Diseño (Tailwind CSS)

El diseño se sustenta en tokens semánticos CSS (`--ui-*`) con canal alfa dinámico.
- Preset exportable: `@instaleap/ui-lib/preset` (definido en `projects/ui-lib/tailwind-preset.cjs`).
- Paleta Dark Space (Cosmic Theme): Personalizada en `demo-app/src/styles.css` con fondos profundos (`#04070B`), superficies secundarias (`#0A1118`), bordes accesibles (`#556E80`, >= 3:1) y acentos (`#97CE4C`, `#44D9E6`).

> [!WARNING]
> **Nota de Accesibilidad sobre `--ui-accent`:**
> En el tema claro por defecto de la librería, el token `accent` (`8 145 178`) está formulado como color de acento/borde/foco. **NO debe usarse como color de texto plano sobre fondos claros** ya que no alcanza el ratio 4.5:1 exigido por WCAG AA. Para texto legible use `--ui-on-surface` o `--ui-on-surface-muted`.

---

## 5. Limitaciones Conocidas

1. **`info.count` de la API frente a eliminaciones locales:**
   La API no conoce las eliminaciones realizadas localmente en memoria. El contador total devuelto (`info.count`) difiere del total visible en el cliente. La aplicación informa mediante el indicador "N registros ocultos localmente".
2. **`air_date` de episodios:**
   La API retorna la fecha de emisión en inglés (ej. `"December 2, 2013"`). No se traduce.
3. **Especie, tipo y dimensión sin traducir:**
   Valores como `"Human"`, `"Alien"`, `"Dimension C-137"` se mantienen en inglés. La traducción controlada se limita a estados de personajes (Alive -> Vivo, Dead -> Muerto, unknown -> Desconocido) y géneros.

---

## 6. Uso de Inteligencia Artificial

El desarrollo está registrado en [DEVELOPMENT_LOG.md](./DEVELOPMENT_LOG.md). La metodología empleó:
- **Claude (chat, Anthropic):** Arquitecto y revisor — diseño de API de componentes, decisiones de accesibilidad, revisión de contratos de tipos y auditorías de contraste.
- **Claude Code (Anthropic):** Implementador — escritura de código fuente, tests y commits bajo las directrices del arquitecto.
- **opencode con el modelo opencode/big-pickle:** implementador de las tareas de cierre (documentación, fusión y pruebas) desde el commit a92df1b.

---

## 7. Instalación y Ejecución de Comandos

La demo necesita conexión a internet (consume https://rickandmortyapi.com/api).

### Instalación de Dependencias
```bash
npm ci
```

### Servidor de Desarrollo
```bash
# Iniciar la aplicación demo en http://localhost:4200/
# No es necesario compilar ui-lib previamente: tsconfig paths resuelve las fuentes directamente.
npx ng serve demo-app
```

### Compilación (Build)
```bash
# Compilar la librería de componentes (@instaleap/ui-lib)
npx ng build ui-lib

# Compilar la aplicación cliente (demo-app)
npx ng build demo-app
```

### Pruebas Unitarias (Vitest)
```bash
# Ejecutar todas las pruebas unitarias del monorepo
npm test

# Ejecutar pruebas únicamente de la librería
npx ng test ui-lib --watch=false

# Ejecutar pruebas únicamente de la aplicación
npx ng test demo-app --watch=false
```
