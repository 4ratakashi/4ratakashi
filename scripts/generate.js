import { createContext } from '../src/core/context.js';
import { run } from '../src/core/engine.js';

const context = await createContext();
await run(context);
