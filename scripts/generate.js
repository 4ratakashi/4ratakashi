import { createContext } from '../src/core/context.js';
import { registerGenerator } from '../src/core/registry.js';
import { run } from '../src/core/engine.js';
import { generateBanner } from '../src/generators/banner.js';
import { generateIntro } from '../src/generators/intro.js';
import { generateContributions } from '../src/generators/contributions.js';
import { generateClosing } from '../src/generators/animated.js';

registerGenerator('banner', generateBanner);
registerGenerator('animated', generateClosing);
registerGenerator('introPhilosophy', generateIntro);
registerGenerator('introSkills', generateIntro);
registerGenerator('contributions', generateContributions);

const context = await createContext();
await run(context);
