# Shared Validation

Task form validation uses **Zod** schemas, shared between web and mobile.

## Usage

```ts
import { addTaskFormSchema, editTaskFormSchema } from '@shared/validation/taskForm';

const result = addTaskFormSchema.safeParse(formData);
if (!result.success) {
  // Show result.error.errors[0].message to user
  return;
}
// result.data is typed and validated
```

## Future: React Hook Form

`react-hook-form` and `@hookform/resolvers` are installed on web and mobile. To migrate:

1. Use `useForm({ resolver: zodResolver(addTaskFormSchema) })` with the shared schema.
2. Wrap inputs with `Controller` for React Native `TextInput`.
3. Use `formState.errors` for field-level error display.

RHF works with both React (web) and React Native, so the same pattern applies to both platforms.
