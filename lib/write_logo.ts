import fs from 'node:fs';
import { PRODUCT_NAME } from './admin_html.ts';
import { LOGO_FILES } from './logo.ts';

// `npm run logo`: writes the logo files in static/ again, after a change to
// the shapes or the colours in lib/logo.ts or to the product name. A test
// fails while the files and the code disagree.
for (const [file, content] of Object.entries(LOGO_FILES)) {
    fs.writeFileSync(new URL(`../static/${file}`, import.meta.url), content(PRODUCT_NAME));
}
