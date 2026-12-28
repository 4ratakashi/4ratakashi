const generators = new Map();

export function registerGenerator(name, generator) {
  if (typeof name !== 'string' || !name) throw new Error('Generator name must be a non-empty string.');
  if (typeof generator !== 'function') throw new Error(`Generator "${name}" must be a function.`);
  generators.set(name, generator);
}

export function resolveGenerator(name) {
  const generator = generators.get(name);
  if (!generator) throw new Error(`Generator "${name}" is not registered.`);
  return generator;
}

export function registeredGenerators() {
  return Array.from(generators.keys());
}
