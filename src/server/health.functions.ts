import { createServerOnlyFn } from '@tanstack/react-start';
import { answerHealth } from './health.ts';

/** Answers `bun run deploy`, which asks whether the live app works. */
export const answerHealthCheck = createServerOnlyFn(answerHealth);
