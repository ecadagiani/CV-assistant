import remarkDirective from 'remark-directive';

import { remarkOnlyIntentLinks } from './remarkOnlyIntentLinks';
import { remarkTables } from './remarkTables';

/** What a text of the assistant can hold besides plain Markdown. */
export const REMARK_PLUGINS = [remarkTables, remarkDirective, remarkOnlyIntentLinks];
