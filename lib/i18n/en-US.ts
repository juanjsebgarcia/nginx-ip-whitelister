import { enGB } from './en-GB.ts';
import type { Messages } from './en-GB.ts';

// American English (en-US): the British text, with only the words that are
// spelt differently replaced.
//
// Glossary: as in en-GB.ts, with "color", "gray" and "labeled".
export const enUS: Messages = {
    ...enGB,
    'theme.console': 'Console gray',
    'col.colour': 'Color',
    'status.keys.labelled': { one: '{count} labeled', other: '{count} labeled' },
    'status.keys.unlabelled': { one: '{count} unlabeled', other: '{count} unlabeled' },
};
