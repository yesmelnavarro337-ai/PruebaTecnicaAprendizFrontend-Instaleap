# Instaleap UI Library & Rick and Morty Multiverse Explorer

Repositorio monorepo de Angular 22.3.0 que contiene la librería de componentes reutilizables `@instaleap/ui-lib` y la aplicación consumidora `demo-app` ("Rick and Morty Multiverse Explorer").

---

## 1. Estructura del Monorepo

```
├── projects/
│   ├── ui-lib/       # Librería de componentes reutilizables agnóstica (@instaleap/ui-lib)
│   └── demo-app/     # Aplicación consumidora ("Rick and Morty Multiverse Explorer")
├── dist/             # Artefactos compilados de build
└── DEVELOPMENT_LOG.md# Bitácora detallada de decisiones y auditorías de contraste
```

---

## 2. Decisiones de Arquitectura y Diseño Técnico

### 1. Desacoplamiento Total de `ui-lib`
La librería `projects/ui-lib` está completamente desacoplada de la API de Rick and Morty y de cualquier contrato de datos específico. Sus componentes (`UiButton`, `UiCard`, `UiSelect`, `UiTable`) operan mediante tipos genéricos (`<T extends object>`) y modelos base (`SelectOption`, `TableColumn<T>`, `TableAction<T>`).

### 2. Angular Signals y Arquitectura Reactiva en `demo-app`
El estado de la aplicación reside en `ExplorerStore`, un servicio scoped `providedIn` a nivel de componente (`OnPush`), estructurado con:
- Signals primarios: `resource`, `statusFilter`, `searchInput`, `searchQuery`, `page`, `deletedByResource`.
- Signal derivado `queryState = computed(...)` que consolida la consulta activa.
- Pipeline RxJS canalizado con `toObservable(this._queryState).pipe(switchMap(...))`:
  - Garantiza cancelación limpia de peticiones HTTP en vuelo frente a cambios rápidos de estado, evitando condiciones de carrera.
  - El debounce de 400 ms se aplica estrictamente sobre la entrada del usuario (`searchInput`), mientras que las transiciones de recurso, estado o página reaccionan de manera inmediata.

### 3. Accesibilidad Nativa Universal
- **Select Nativo (`<select>`):** En lugar de un custom dropdown frágil en dispositivos móviles, `UiSelect` encapsula el elemento nativo HTML5. Garantiza la rueda táctil nativa en iOS/Android, soporte automático de accesibilidad para lectores de pantalla (`aria-busy`, etiquetas vinculadas por `id`/`for`), cero trampas de foco y prevención de zoom forzado al contar con tipografía base de 16 px.
- **Diálogo Nativo (`<dialog>`):** Las ventanas modales de detalle y confirmación de eliminación emplean la API nativa de `<dialog>`, contando con gestión nativa del foco, captura de tecla Escape y backdrop accesible.
- **Paginación sin trampas de foco:** Al alcanzar la página inicial o final, el botón deshabilitado delega el foco al botón opuesto habilitado mediante `afterNextRender()` para garantizar que el DOM ya haya actualizado el atributo `disabled`.

---

## 3. Theming y Sistema de Diseño (Tailwind CSS)

El diseño se sustenta en tokens semánticos CSS (`--ui-*`) con canal alfa dinámico.
- Preset exportable: `@instaleap/ui-lib/preset` (definido en `projects/ui-lib/tailwind-preset.cjs`).
- Paleta Dark Space (Cosmic Theme): Personalizada en `demo-app/src/styles.css` con fondos profundos (`#04070B`), superficies secundarias (`#0A1118`), bordes accesibles (`#556E80`, $\ge 3:1$) y acentos portal portal (`#97CE4C`, `#44D9E6`).

> [!WARNING]
> **Nota de Accesibilidad sobre `--ui-accent`:**  
> En el tema claro por defecto de la librería, el token `accent` (`13 148 136`) está formulado como color de acento/borde/foco. **NO debe usarse como color de texto plano sobre fondos claros** ya que no alcanza el ratio 4.5:1 exigido por WCAG AA. En su lugar, el texto legible debe emplear `--ui-on-surface` o `--ui-on-surface-muted`.

---

## 4. Limitaciones Conocidas

1. **`info.count` de la API de Rick and Morty frente a Eliminaciones Locales:**
   La API pública de Rick and Morty no conoce las eliminaciones realizadas localmente en memoria. Por ello, el contador total devuelto por la API (`info.count`) difiere del total de registros visibles en el cliente. La aplicación informa de manera transparente al usuario mediante el indicador visual accesible `"N registros ocultos localmente"` cuando existen elementos eliminados.
2. **`air_date` de Episodios en Inglés:**
   La API retorna la fecha de emisión en formato de texto libre en inglés (ej. `"December 2, 2013"`). La aplicación unifica la etiqueta de cabecera como `"Fecha de emisión"` y respeta el valor textual crudo de la API sin introducir parsers heurísticos que distorsionen el dato original.
3. **Especie, Tipo y Dimensión sin Traducir:**
   Valores como `"Human"`, `"Alien"`, `"Dimension C-137"` se mantienen en su valor original en inglés proveniente del backend, limitando la traducción controlada a los estados de personajes (`Alive` $\to$ Vivo, `Dead` $\to$ Muerto, `unknown` $\to$ Desconocido) y géneros (`Male` $\to$ Masculino, `Female` $\to$ Femenino, `Genderless` $\to$ Sin género, `unknown` $\to$ Desconocido).

---

## 5. Instalación y Ejecución de Comandos

### Instalación de Dependencias
```bash
npm install
```

### Servidor de Desarrollo
```bash
# Iniciar la aplicación demo en http://localhost:4200/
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
# Ejecutar todas las pruebas unitarias del monorepo (112 tests)
npm test

# Ejecutar pruebas únicamente de la librería (29 tests)
npx ng test ui-lib --watch=false

# Ejecutar pruebas únicamente de la aplicación (83 tests)
npx ng test demo-app --watch=false
```
