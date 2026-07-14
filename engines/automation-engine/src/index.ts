export { AutomationEngine } from './engine';
export { router as automationRoutes } from "./routes";
export type * from './domain/trigger';
export type * from './domain/strategy';
export type * from './domain/workflow';
export type * from './domain/task';
export { Scheduler } from './scheduler';
export type { ExecutionConsumer } from './consumer/execution-consumer';
export { createExecutionConsumer } from './consumer/execution-consumer';

