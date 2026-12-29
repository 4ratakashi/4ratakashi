import { createContext } from '../src/core/context.js';
import { registerGenerator } from '../src/core/registry.js';
import { run } from '../src/core/engine.js';
import { generateBanner } from '../src/generators/banner.js';
import { generateStatistics } from '../src/generators/statistics.js';
import { generateContributions } from '../src/generators/contributions.js';
import { generateSectionAbout } from '../src/generators/section-about.js';

registerGenerator('banner', generateBanner);
registerGenerator('statistics', generateStatistics);
registerGenerator('contributions', generateContributions);
registerGenerator('sectionAbout', generateSectionAbout);

const context = await createContext();
await run(context);
