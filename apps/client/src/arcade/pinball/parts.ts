import { Parts as TableParts, lit, material } from '../../games/table/parts.ts';
import { palette } from './print.ts';
import type { TableDef } from '../games/flipper.ts';
export { lit, material };

export class Parts extends TableParts {
    colour;
    neon;
    enamel;
    constructor(readonly table: TableDef) {
        super(palette[table.reward].light);
        this.colour = palette[table.reward];
        this.neon = lit(this.colour.light);
        this.enamel = material(this.colour.ink, .35);
    }
}
