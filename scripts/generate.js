import { createContext } from '../src/core/context.js';
import { registerGenerator } from '../src/core/registry.js';
import { run } from '../src/core/engine.js';
import { generateBanner } from '../src/generators/banner.js';

registerGenerator('banner', generateBanner);

const context = await createContext();
await run(context);
