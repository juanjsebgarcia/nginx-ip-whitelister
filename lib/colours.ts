// The named colours a key can have on the admin pages (chips, bars and chart
// lines). Each name is drawn in a shade that suits the theme (static/admin.css),
// so a key keeps its identity in every theme and nothing depends on a colour
// value coming from the config file.
export const PALETTE = ['teal', 'blue', 'purple', 'pink', 'red', 'orange', 'amber', 'green', 'slate', 'brown'] as const;
export type Colour = (typeof PALETTE)[number];

export const isColour = (value: string): value is Colour => (PALETTE as readonly string[]).includes(value);

// "Teal " and "teal" are the same colour; anything else is not a colour.
export const parseColour = (value: unknown): Colour | null => {
    if (typeof value !== 'string') return null;
    const name = value.trim().toLowerCase();
    return isColour(name) ? name : null;
};

// FNV-1a: a stable number from a string, so that a colour never changes
// between restarts or when keys are reordered.
const hash = (value: string): number => {
    let h = 0x811c9dc5;
    for (const char of value) {
        h ^= char.codePointAt(0) ?? 0;
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h;
};

export const colourFromText = (value: string): Colour => PALETTE[hash(value) % PALETTE.length] ?? 'slate';

// The colours of one site's keys, in order. A configured colour is kept. The
// others start from the colour their label (or position) hashes to and move on
// to the next colour that no other key of the site has, so that two keys of one
// site only look alike when there are more keys than colours.
export const resolveColours = (keys: readonly { label?: string; colour?: Colour }[]): Colour[] => {
    const taken = new Set<Colour>();
    for (const { colour } of keys) if (colour) taken.add(colour);
    return keys.map(({ label, colour }, index) => {
        if (colour) return colour;
        const start = hash(label ?? `key #${index}`) % PALETTE.length;
        for (let step = 0; step < PALETTE.length; step++) {
            const candidate = PALETTE[(start + step) % PALETTE.length];
            if (candidate && !taken.has(candidate)) {
                taken.add(candidate);
                return candidate;
            }
        }
        return PALETTE[start] ?? 'slate';
    });
};
