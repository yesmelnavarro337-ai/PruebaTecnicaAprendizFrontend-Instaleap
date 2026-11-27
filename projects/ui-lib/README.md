# @yesmelnavarro337-ai/ui-lib
En el monorepo se importa mediante el alias `@instaleap/ui-lib`; el paquete publicado se llama `@yesmelnavarro337-ai/ui-lib`.

Librería de componentes UI reutilizables y accesibles desarrollada como parte de la prueba técnica de Instaleap. Diseñada para operar de forma completamente agnóstica y desacoplada del dominio de cualquier aplicación consumidora.

---

## 1. Instalación y Requisitos

### Requisitos Previos
Los requisitos derivan de `peerDependencies` en `projects/ui-lib/package.json`:
- **`@angular/common`:** `^22.3.0`
- **`@angular/core`:** `^22.3.0`
- **`tailwindcss`:** `^3.4.0`

> [!NOTE]
> El entorno de desarrollo usa Node.js v24.16.0 y npm 11.13.0 (ver DEVELOPMENT_LOG.md). La versión mínima la define `engines` en node_modules/@angular/core/package.json.

### Instalación

- **Dentro de este monorepo** no hace falta instalar nada: el `tsconfig.json` raíz mapea `@instaleap/ui-lib` a `projects/ui-lib/src/public-api.ts` y el demo importa de ese alias.
- **Paquete publicado:** `@yesmelnavarro337-ai/ui-lib@0.1.2` está en GitHub Packages (`https://npm.pkg.github.com`) bajo licencia MIT. Para usarlo desde otro proyecto, crea un `.npmrc` con `@yesmelnavarro337-ai:registry=https://npm.pkg.github.com` y autentícate con un token de GitHub que tenga permiso `read:packages`; después instala con `npm install @yesmelnavarro337-ai/ui-lib`.
- **Importaciones del consumidor:** `import { ... } from '@yesmelnavarro337-ai/ui-lib';` y `require('@yesmelnavarro337-ai/ui-lib/preset')`. En este monorepo se mantiene el alias `@instaleap/ui-lib`.
- **Empaquetado:** `npx ng build ui-lib` genera `dist/ui-lib` con `LICENSE`, `README.md`, `tailwind-preset.cjs`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs`, `fesm2022/yesmelnavarro337-ai-ui-lib.mjs.map` y `types/yesmelnavarro337-ai-ui-lib.d.ts`. `npm pack --dry-run` lista 7 archivos (21,8 kB).

### Importación de Componentes
Los 4 componentes principales son **Standalone** y deben importarse directamente en los metadatos `imports` de sus componentes consumidores:

```typescript
import {
  UiButton,
  UiCard,
  UiSelect,
  UiTable,
  SelectOption,
  TableColumn,
  TableAction,
  TableActionType,
} from '@yesmelnavarro337-ai/ui-lib';
```

---

## 2. Theming y Sistema de Diseño

La librería está construida sobre tokens semánticos en formato CSS Custom Properties configurables a nivel global o por tema.

### Preset de Tailwind CSS
El preset exportable se encuentra en `projects/ui-lib/tailwind-preset.cjs`. Su export de CommonJS expone las claves `theme` y `plugins`.

En el archivo `tailwind.config.js` del proyecto consumidor:

```javascript
module.exports = {
  presets: [require('@yesmelnavarro337-ai/ui-lib/preset')],
  content: [
    './src/**/*.{html,ts}',
    './node_modules/@yesmelnavarro337-ai/ui-lib/**/*.{html,ts,mjs,js}',
  ],
};
```

### Tokens CSS (`--ui-*`)
Todos los valores provienen directamente de `projects/ui-lib/tailwind-preset.cjs` (bloque `:root` del plugin `addBase`):

```css
:root {
  /* Fondos y superficies */
  --ui-surface: 255 255 255;
  --ui-surface-muted: 241 245 249;

  /* Texto */
  --ui-on-surface: 15 23 42;
  --ui-on-surface-muted: 71 85 105;

  /* Bordes */
  --ui-border: 226 232 240;
  --ui-border-muted: 241 245 249;
  --ui-border-strong: 100 116 139;

  /* Primarios */
  --ui-primary: 6 95 70;
  --ui-primary-hover: 4 78 57;
  --ui-on-primary: 255 255 255;

  /* Peligro / error */
  --ui-danger: 220 38 38;
  --ui-danger-hover: 185 28 28;
  --ui-on-danger: 255 255 255;
  --ui-danger-fg: 153 27 27;

  /* Foco y acentos */
  --ui-accent: 8 145 178;
  --ui-ring: 37 99 235;
}
```

> [!WARNING]
> **Nota de Accesibilidad sobre `--ui-accent`:**
> En el tema claro por defecto, el token `accent` (`8 145 178`) está formulado como color de acento / foco / soporte visual decorativo. **NO debe utilizarse como color de texto plano sobre fondos blancos o claros**, ya que no alcanza los 4.5:1 exigidos por WCAG AA. Su contraste sobre blanco es 3.68:1 (menor que 4.5:1). Para texto accesible sobre superficie clara, utilice exclusivamente `--ui-on-surface` o `--ui-on-surface-muted`.

---

## 3. Catálogo de Componentes y API de Signals

Todos los componentes están desarrollados usando **Angular Signals** (`input`, `input.required`, `output`, `model`), detección de cambios `OnPush` estricta y tipado fuerte (cero `any`).

---

### Matriz de estados por componente

| Componente | Normal | Deshabilitado | Cargando | Error | Vacío |
|---|---|---|---|---|---|
| `UiButton` | Emite `clicked` | No emite `clicked` | Spinner SVG; no emite `clicked` | — | — |
| `UiCard` | Título, subtítulo opcional y contenido proyectado | — | — | — | — |
| `UiSelect` | Opciones nativas; el *placeholder* se muestra si `value` es `null` | `<select>` nativo deshabilitado | Deshabilitado, `aria-busy` y spinner en lugar del chevrón | — (no incluye estado de error) | Solo el *placeholder* si `options` está vacío |
| `UiTable` | Filas con acciones Ver y Eliminar | — | 5 filas *skeleton* con `animate-pulse`, `aria-busy` y texto `sr-only` | Panel con `role="alert"` y `errorMessage` | `emptyMessage` con icono SVG |

Prioridad de estados en `UiTable`: **cargando > error > vacío > datos**. El encabezado de la tabla (`<thead>`) permanece visible en todos los estados.

---

### 3.1. UiButton (`ui-button`)
Botón de acción con soporte de variantes semánticas, tamaños estandarizados, indicador de carga integrado y gestión accesible de estados bloqueados.

#### Tabla de Entradas y Salidas
| Miembro | Tipo | Obligatorio | Valor por Defecto | Descripción |
|---|---|---|---|---|
| `label` | `string` | **Sí** | *(ninguno)* | Texto principal que describe la acción del botón. |
| `variant` | `ButtonVariant` (`'primary' \| 'secondary' \| 'danger'`) | No | `'primary'` | Variante visual y semántica del botón. |
| `size` | `ButtonSize` (`'sm' \| 'md' \| 'lg'`) | No | `'md'` | Dimensión del botón, padding interno y escala tipográfica. |
| `disabled` | `boolean` | No | `false` | Deshabilita el botón e impide interacción. Admite shorthand `<ui-button disabled>`. |
| `loading` | `boolean` | No | `false` | Muestra un spinner SVG accesible y bloquea la interacción. |
| `clicked` | `output<void>()` | No | — | Evento emitido al hacer clic cuando no está bloqueado (`!disabled && !loading`). |

#### Ejemplo de Uso HTML
```html
<ui-button
  label="Guardar Registro"
  variant="primary"
  size="md"
  [loading]="isSaving()"
  (clicked)="onSave()"
/>

<ui-button
  label="Eliminar"
  variant="danger"
  size="sm"
  [disabled]="!hasPermission()"
  (clicked)="onDelete()"
/>
```

---

### 3.2. UiCard (`ui-card`)
Contenedor visual tipo tarjeta con botón de cabecera accesible y ranura de proyección de contenido semántica (`<ng-content />`).

#### Tabla de Entradas y Salidas
| Miembro | Tipo | Obligatorio | Valor por Defecto | Descripción |
|---|---|---|---|---|
| `title` | `string` | **Sí** | *(ninguno)* | Título principal desplegado en la cabecera interactiva. |
| `subtitle` | `string \| null` | No | `null` | Subtítulo explicativo opcional bajo el título. |
| `elevation` | `CardElevation` (`'flat' \| 'raised' \| 'outlined'`) | No | `'raised'` | Nivel de sombra y estilo de contorno de la tarjeta. |
| `headerClicked` | `output<void>()` | No | — | Evento emitido al interactuar con el botón del encabezado. |

#### Ejemplo de Uso HTML
```html
<ui-card
  title="Rick Sanchez"
  subtitle="Científico Multiversal"
  elevation="outlined"
  (headerClicked)="openDetails()"
>
  <div class="flex flex-col gap-3">
    <img src="/avatar.jpg" width="300" height="300" loading="lazy" alt="" class="rounded-md" />
    <p class="text-sm">Especie: Humano</p>
    <div class="flex justify-end gap-2 pt-2">
      <ui-button label="Ver" variant="secondary" size="sm" (clicked)="openDetails()" />
    </div>
  </div>
</ui-card>
```

---

### 3.3. UiSelect (`ui-select`)
Control selector basado en el elemento nativo `<select>` de HTML5 para garantizar accesibilidad móvil universal (rueda nativa en iOS/Android), compatibilidad con teclado estándar y cero pérdida de foco.

#### Tabla de Entradas y Salidas
| Miembro | Tipo | Obligatorio | Valor por Defecto | Descripción |
|---|---|---|---|---|
| `label` | `string` | **Sí** | *(ninguno)* | Etiqueta accesible vinculada al control nativo mediante `for`/`id`. |
| `options` | `SelectOption[]` | No | `[]` | Opciones desplegables conformadas por `{ label, value }`. |
| `placeholder` | `string` | No | `'Seleccione una opción'` | Opción deshabilitada visible cuando no hay valor seleccionado. |
| `disabled` | `boolean` | No | `false` | Deshabilita el control select nativo. |
| `loading` | `boolean` | No | `false` | Indica estado de carga, deshabilitando el control y añadiendo `aria-busy`. |
| `value` | `model<string \| null>` | No | `null` | Enlace bidireccional (`[(value)]`) del valor seleccionado. |
| `selectionChange` | `output<SelectOption>()` | No | — | Emite el objeto completo `SelectOption` seleccionado. |

#### Tipos Auxiliares
```typescript
export interface SelectOption {
  readonly label: string;
  readonly value: string;
}
```

#### Ejemplo de Uso HTML y TypeScript

En el componente TypeScript:
```typescript
import { Component, signal } from '@angular/core';
import { UiSelect, SelectOption } from '@yesmelnavarro337-ai/ui-lib';

@Component({
  selector: 'app-filter-example',
  imports: [UiSelect],
  templateUrl: './filter-example.component.html',
})
export class FilterExampleComponent {
  readonly statusOptions: SelectOption[] = [
    { label: 'Vivo', value: 'alive' },
    { label: 'Muerto', value: 'dead' },
    { label: 'Desconocido', value: 'unknown' },
  ];

  // El enlace bidireccional [(value)] usa model() de Angular 17+,
  // que requiere obligatoriamente una WritableSignal:
  readonly selectedStatus = signal<string | null>(null);

  onFilterApplied(option: SelectOption): void {
    console.log('Opción seleccionada:', option);
  }
}
```

En la plantilla HTML:
```html
<ui-select
  label="Filtrar por Estado"
  placeholder="Todos los estados"
  [options]="statusOptions"
  [(value)]="selectedStatus"
  (selectionChange)="onFilterApplied($event)"
/>
```

---

### 3.4. UiTable (`ui-table<T>`)
Tabla de datos genérica fuertemente tipada con `T extends object`. Incorpora soporte de estados de carga con 5 filas skeleton (`animate-pulse`), manejo semántico de errores con `role="alert"`, icono SVG de estado vacío y soporte de celdas con plantillas personalizadas mediante `cell?: TemplateRef`.

#### Tabla de Entradas y Salidas
| Miembro | Tipo | Obligatorio | Valor por Defecto | Descripción |
|---|---|---|---|---|
| `columns` | `readonly TableColumn<T>[]` | **Sí** | *(ninguno)* | Definición de columnas con llaves validadas contra `keyof T & string`. |
| `rows` | `readonly T[]` | No | `[]` | Arreglo inmutable de registros genéricos de tipo `T`. |
| `loading` | `boolean` | No | `false` | Estado de carga. Renderiza 5 filas skeleton y activa `aria-busy`. |
| `errorMessage` | `string \| null` | No | `null` | Mensaje de error visible en panel de alerta accesible (`role="alert"`). |
| `emptyMessage` | `string` | No | `'No hay resultados'` | Mensaje mostrado cuando `rows` está vacío y no hay error. |
| `actionTriggered` | `output<TableAction<T>>()` | No | — | Evento emitido al accionar 'Ver' o 'Eliminar' preservando la referencia original de la fila `T`. |

#### Contrato `TableColumn<T>`, `TableActionType` y `cell` Opcional
```typescript
export interface TableColumn<T> {
  readonly key: keyof T & string;
  readonly header: string;
  readonly cell?: TemplateRef<{ readonly $implicit: T }>;
}

export type TableActionType = 'view' | 'delete';

export interface TableAction<T> {
  readonly action: TableActionType;
  readonly row: T;
}
```

#### Ejemplo Completo con `cell` y Fallback Funcional
Si una columna define `cell`, `UiTable` utiliza `NgTemplateOutlet` inyectando la fila completa original `T` en el contexto `$implicit`. Si no se define `cell`, la tabla utiliza su renderizador de texto plano formateado por defecto:

```html
<!-- Plantilla personalizada para avatar y nombre -->
<ng-template #nameCell let-item>
  <div class="flex items-center gap-3">
    <img [src]="item.image" width="32" height="32" loading="lazy" alt="" class="rounded-full h-8 w-8 object-cover" />
    <span class="font-medium">{{ item.name }}</span>
  </div>
</ng-template>

<!-- Plantilla personalizada para status badge -->
<ng-template #statusCell let-item>
  <span class="font-medium">{{ item.status }}</span>
</ng-template>

<ui-table
  [columns]="characterColumns()"
  [rows]="characters()"
  [loading]="isLoading()"
  [errorMessage]="errorMessage()"
  emptyMessage="No se encontraron personajes en la búsqueda."
  (actionTriggered)="handleTableAction($event)"
/>
```

En el componente TypeScript:
```typescript
readonly nameCell = viewChild<TemplateRef<{ readonly $implicit: Character }>>('nameCell');
readonly statusCell = viewChild<TemplateRef<{ readonly $implicit: Character }>>('statusCell');

readonly characterColumns = computed<readonly TableColumn<Character>[]>(() => [
  { key: 'id', header: 'ID' }, // Fallback a texto plano
  { key: 'name', header: 'Nombre', cell: this.nameCell() }, // Celda personalizada con avatar
  { key: 'status', header: 'Estado', cell: this.statusCell() }, // Celda con StatusBadge
  { key: 'species', header: 'Especie' }, // Fallback a texto plano
]);
```

---

## 4. Comandos de Compilación y Pruebas

Desde la raíz del repositorio:

```bash
# Compilar la librería (dist/ui-lib)
npx ng build ui-lib

# Ejecutar las pruebas unitarias de la librería con Vitest
npx ng test ui-lib --watch=false
```

---

## 5. Notas de diseño y estado de publicación

- **Prefijo:** los componentes usan el prefijo `ui-` (`ui-button`, `ui-card`, `ui-select`, `ui-table`); la aplicación de ejemplo usa `app-`.
- **Extensión aditiva de `TableColumn<T>`:** además de `key` y `header`, admite `cell?: TemplateRef<{ readonly $implicit: T }>` para celdas personalizadas. Es opcional y no cambia el contrato base de `UiTable` (`columns`, `rows`, `loading`, `emptyMessage`, `errorMessage`, `actionTriggered`); sin `cell` se usa el texto formateado por defecto (`null`, `undefined`, objetos y arreglos se muestran como «—»). Los tipos del modelo son `readonly`.
- **Tabla responsive:** el contenedor de `UiTable` tiene `overflow-x-auto`, así que en pantallas estrechas la tabla se desplaza dentro de su caja, no la página.
- **Genéricos:** `UiTable<T extends object>` valida las claves de las columnas con `keyof T & string`.
- **Sin dependencias del dominio:** la librería no conoce la API de Rick and Morty; solo exporta `UiButton`, `UiCard`, `UiSelect`, `UiTable` y sus tipos.
- **Publicación:** **publicado** en GitHub Packages como `@yesmelnavarro337-ai/ui-lib@0.1.2` (`https://npm.pkg.github.com`, MIT, tag `v0.1.0`). Desde otro proyecto se instala con un `.npmrc` de scope y un token con permiso `read:packages`; se importa de `@yesmelnavarro337-ai/ui-lib` y el preset de `@yesmelnavarro337-ai/ui-lib/preset`. En el monorepo el alias de desarrollo sigue siendo `@instaleap/ui-lib`.