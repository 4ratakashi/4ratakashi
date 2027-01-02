import { createContext } from '../src/core/context.js';
import { registerGenerator } from '../src/core/registry.js';
import { run } from '../src/core/engine.js';
import { generateBanner } from '../src/generators/banner.js';
import { generateIntro } from '../src/generators/intro.js';
import { generateStatistics } from '../src/generators/statistics.js';
import { generateContributions } from '../src/generators/contributions.js';
import { generateSection } from '../src/generators/section.js';
import { generateClosing } from '../src/generators/animated.js';

registerGenerator('banner', generateBanner);
registerGenerator('animated', generateClosing);
registerGenerator('introPhilosophy', generateIntro);
registerGenerator('introAbout', generateIntro);
registerGenerator('introSkills', generateIntro);
registerGenerator('statistics', generateStatistics);
registerGenerator('contributions', generateContributions);
registerGenerator('sectionAbout', generateSection);
registerGenerator('sectionSkills', generateSection);
registerGenerator('sectionProjects', generateSection);
registerGenerator('sectionExhibition', generateSection);
registerGenerator('sectionContact', generateSection);

const context = await createContext();
await run(context);
