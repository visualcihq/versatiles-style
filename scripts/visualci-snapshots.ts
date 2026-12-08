import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { NativeMap } from './lib/native-render.js';
import { sourceMetadata } from './lib/tile-cache.js';
import { buildStyle, COMMON_OPTIONS } from './schema-compare/styles.js';
import { HEIGHT, VIEWS, WIDTH } from './schema-compare/views.js';

/**
 * Renders schema-compare's fixed views in each schema with the working tree's styles, one PNG per view,
 * for VisualCI to compare with the last approved renders. Tiles and glyphs come from the tile cache
 * (`VERSATILES_TILE_CACHE`), so the same cache gives the same pictures on every run.
 */
const OUT = resolve(process.env.VISUALCI_OUT ?? '.cache/visualci');
const SCHEMAS = ['shortbread', 'omt', 'protomaps'] as const;

let failed = 0;
for (const schema of SCHEMAS) {
	const metadata = await sourceMetadata(schema, {});
	const map = new NativeMap(buildStyle(schema, metadata, COMMON_OPTIONS), {});
	mkdirSync(`${OUT}/${schema}`, { recursive: true });
	for (const view of VIEWS) {
		const { pixels, failures } = await map.render({ center: view.center, zoom: view.zoom, width: WIDTH, height: HEIGHT });
		if (failures.length > 0) {
			failed++;
			console.warn(`${schema}/${view.id}: ${failures.slice(0, 3).join('; ')}`);
		}
		await sharp(pixels, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
			.png()
			.toFile(`${OUT}/${schema}/${view.id}.png`);
	}
	map.release();
}
console.log(`${SCHEMAS.length * VIEWS.length} renders, ${failed} with missing resources`);
