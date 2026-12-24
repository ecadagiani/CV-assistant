import remarkDirective from 'remark-directive';

import { remarkOnlyIntentLinks } from './remarkOnlyIntentLinks';
import { remarkTables } from './remarkTables';

/** What the parser of every text of the assistant reads besides Markdown: the tables and the intent links. */
export const REMARK_PLUGINS = [remarkTables, remarkDirective, remarkOnlyIntentLinks];
