export type Column<Item> = {
  label: string;
  /** Right-aligned, so that the digits line up. */
  numeric?: true;
  /** The path that a click on the header sorts by. */
  sortBy?: string;
  /** A value of the item, or an element for one that needs more than its text. */
  value: (item: Item, index: number) => unknown;
};

/** The ids of the selected rows. */
export type Selection = { onChange: (selected: ReadonlySet<string>) => void; selected: ReadonlySet<string> };
