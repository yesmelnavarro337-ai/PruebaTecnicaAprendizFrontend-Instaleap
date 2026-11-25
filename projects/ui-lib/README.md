# @instaleap/ui-lib

Librería de componentes UI reutilizables y accesibles desarrollada en Angular siguiendo el sistema de diseño y directrices de arquitectura de Instaleap. Diseñada para operar de forma completamente agnóstica y desacoplada del dominio de cualquier aplicación consumidora.

---

## 1. Instalación y Requisitos

### Requisitos Previos
Los requisitos derivan de `peerDependencies` en `projects/ui-lib/package.json`:
- **`@angular/common`:** `^22.3.0`
- **`@angular/core`:** `^22.3.0`
- **`tailwindcss`:** `^3.4.0`

> [!NOTE]
> El entorno de desarrollo y CI de este repositorio usa **Node.js v24.16.0** y **npm 11.13.0** (ver `DEVELOPMENT_LOG.md`). Angular 22.x requiere Node.js >= 20.x.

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
} from '@instaleap/ui-lib';
```

---

## 2. Theming y Sistema de Diseño

La librería está construida sobre tokens semánticos en formato CSS Custom Properties configurables a nivel global o por tema.

### Preset de Tailwind CSS
El preset exportable se encuentra en `projects/ui-lib/tailwind-preset.cjs`. Su export de CommonJS expone las claves `theme` y `plugins` (verificado con `node -e "console.log(Object.keys(require('@instaleap/ui-lib/preset')))"` sobre el tarball publicado).

En el archivo `tailwind.config.js` del proyecto consumidor:

```javascript
module.exports = {
  presets: [require('@instaleap/ui-lib/preset')],
  content: [
    './src/**/*.{html,ts}',
    './node_modules/@instaleap/ui-lib/**/*.{html,ts,mjs,js}',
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
> En el tema claro por defecto, el token `accent` (`8 145 178`) está formulado como color de acento / foco / soporte visual decorativo. **NO debe utilizarse como color de texto plano sobre fondos blancos o claros**, ya que su contraste no garantiza los 4.5:1 exigidos por WCAG AA. Para texto accesible sobre superficie clara, utilice exclusivamente `--ui-on-surface` o `--ui-on-surface-muted`.

---

## 3. Catálogo de Componentes y API de Signals

Todos los componentes están desarrollados usando **Angular Signals** (`input`, `input.required`, `output`, `model`), detección de cambios `OnPush` estricta y tipado fuerte (cero `any`).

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
import { UiSelect, SelectOption } from '@instaleap/ui-lib';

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
  <app-status-badge [status]="item.status" />
</ng-template>

<ui-table
  [columns]="characterColumns"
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
