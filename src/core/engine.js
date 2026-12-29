import { resolveGenerator, registeredGenerators } from './registry.js';
import { writeFile } from '../utils/fs.js';
import path from 'path';

async function writeOutput(outputDir, outputConfig, svg) {
  // Single output: outputConfig is a filename string.
  // Multi output: outputConfig is an object { dark: 'file-dark.svg', light: 'file-light.svg' }.
  if (typeof outputConfig === 'string') {
    await writeFile(path.join(outputDir, outputConfig), svg);
    console.log(`  → ${path.join(outputDir, outputConfig)}`);
    return;
  }

  for (const [variant, filename] of Object.entries(outputConfig)) {
    if (!svg[variant]) {
      console.warn(`  Generator produced no output for variant "${variant}". Skipping.`);
      continue;
    }
    await writeFile(path.join(outputDir, filename), svg[variant]);
    console.log(`  → ${path.join(outputDir, filename)}`);
  }
}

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
    const outputConfig = profile.outputs[name];

    if (!outputConfig) {
      console.warn(`No output path configured for generator "${name}". Skipping.`);
      continue;
    }

    console.log(`Generating ${name}...`);
    const result = await generator({ context, theme, config });
    await writeOutput(outputDir, outputConfig, result);
  }
}
