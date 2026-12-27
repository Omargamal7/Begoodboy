// Shared production handler. No client-side secret or database credential.
import { handleFamily } from '../../../tools/family/backend.mjs';
export const onRequest = handleFamily;
