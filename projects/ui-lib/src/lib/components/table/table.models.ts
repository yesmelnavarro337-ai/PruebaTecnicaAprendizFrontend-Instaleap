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
