import { BUILTIN_SCHEMAS, type BuiltinSchema } from './schemas.js';

export { BUILTIN_SCHEMAS, type BuiltinSchema };

export function getSchemaById(id: string): BuiltinSchema | undefined {
  return BUILTIN_SCHEMAS.find((s) => s.id === id);
}
