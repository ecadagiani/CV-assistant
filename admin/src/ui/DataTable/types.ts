export type Column<Item> = {
  label: string;
  /** Right-aligned, so that the digits line up. */
  numeric?: true;
  /** A value of the item, or an element for one that needs more than its text. */
  show: (item: Item, index: number) => unknown;
  /** The path that a click on the header sorts by. */
  sortBy?: string;
};

/** The ids of the selected rows. */
export type Selection = { onChange: (selected: ReadonlySet<string>) => void; selected: ReadonlySet<string> };
