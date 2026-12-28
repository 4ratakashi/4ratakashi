import { resolveGenerator, registeredGenerators } from './registry.js';
import { writeFile } from '../utils/fs.js';
import path from 'path';

export async function run(context) {
  const { profile, theme, generators: generatorConfigs } = context;
  const outputDir = profile.outputs.directory;
  const names = registeredGenerators();

  if (names.length === 0) {
    console.log('No generators registered.');
    return;
  }

  for (const name of names) {
    const config = generatorConfigs[name];
    if (!config?.enabled) continue;

    const generator = resolveGenerator(name);
    const outputFile = profile.outputs[name];

    if (!outputFile) {
      console.warn(`No output path configured for generator "${name}". Skipping.`);
      continue;
    }

    console.log(`Generating ${name}...`);
    const svg = await generator({ context, theme, config });
    await writeFile(path.join(outputDir, outputFile), svg);
    console.log(`  → ${path.join(outputDir, outputFile)}`);
  }
}
