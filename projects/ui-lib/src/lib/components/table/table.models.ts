import { TemplateRef } from '@angular/core';

/**
 * Column definition contract for the UiTable component.
 * Constrains key to string properties of the row object T.
 */
export interface TableColumn<T> {
  /**
   * Key of the property in T to be displayed in this column.
   */
  readonly key: keyof T & string;

  /**
   * Header title displayed in the column's <th> element.
   */
  readonly header: string;

  /**
   * Optional custom template for rendering cell content.
   * Receives the full original row item T as `$implicit` in the template context.
   *
   * @example
   * ```html
   * <ng-template #avatarTpl let-char>
   *   <div class="flex items-center gap-2">
   *     <img [src]="char.image" width="32" height="32" alt="" />
   *     <span>{{ char.name }}</span>
   *   </div>
   * </ng-template>
   * ```
   */
  readonly cell?: TemplateRef<{ readonly $implicit: T }>;
}

/**
 * Supported row action types in UiTable.
 */
export type TableActionType = 'view' | 'delete';

/**
 * Event payload emitted when a table row action is invoked.
 */
export interface TableAction<T> {
  /**
   * The type of action triggered ('view' or 'delete').
   */
  readonly action: TableActionType;

  /**
   * The exact row instance reference on which the action was triggered.
   */
  readonly row: T;
}
