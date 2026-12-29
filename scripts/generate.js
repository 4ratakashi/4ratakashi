import { createContext } from '../src/core/context.js';
import { registerGenerator } from '../src/core/registry.js';
import { run } from '../src/core/engine.js';
import { generateBanner } from '../src/generators/banner.js';
import { generateStatistics } from '../src/generators/statistics.js';

registerGenerator('banner', generateBanner);
registerGenerator('statistics', generateStatistics);

const context = await createContext();
await run(context);
