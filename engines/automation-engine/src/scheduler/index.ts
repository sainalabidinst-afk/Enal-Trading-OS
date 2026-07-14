import { Task, TaskStatus, AutomationEvent, AutomationEventType } from "@enaltrading/types";
import { createTaskEvent, canRetry, calculateBackoff, updateTaskStatus } from "../domain/task";

export interface ScheduledTask {
  task: Task;
  timer: NodeJS.Timeout | null;
  retryCount: number;
  timeoutTimer: NodeJS.Timeout | null;
}

export class Scheduler {
  private tasks: Map<string, ScheduledTask> = new Map();
  private eventHandlers: ((event: AutomationEvent) => void)[] = [];

  onEvent(handler: (event: AutomationEvent) => void): () => void {
    this.eventHandlers.push(handler);
    return () => {
      this.eventHandlers = this.eventHandlers.filter((h) => h !== handler);
    };
  }

  private emit(event: AutomationEvent): void {
    for (const handler of this.eventHandlers) {
      try {
        handler(event);
      } catch (error) {
        console.error("Scheduler event handler failed", { error, eventId: event.id });
      }
    }
  }

  schedule(task: Task, delayMs: number, timeoutMs?: number): void {
    if (this.tasks.has(task.id)) {
      return;
    }

    const timer = setTimeout(() => {
      this.tasks.delete(task.id);
      this.executeTask(task);
    }, delayMs);

    let timeoutTimer: NodeJS.Timeout | null = null;
    if (timeoutMs) {
      timeoutTimer = setTimeout(() => {
        const scheduled = this.tasks.get(task.id);
        if (scheduled) {
          this.tasks.delete(task.id);
          const timedOut = updateTaskStatus(scheduled.task, "timeout");
          this.emit(createTaskEvent(timedOut, "automation.task.timeout", { taskId: task.id }));
        }
      }, timeoutMs);
    }

    this.tasks.set(task.id, { task, timer, retryCount: 0, timeoutTimer });
  }

  cancel(taskId: string): boolean {
    const scheduled = this.tasks.get(taskId);
    if (!scheduled) {
      return false;
    }
    if (scheduled.timer) {
      clearTimeout(scheduled.timer);
    }
    if (scheduled.timeoutTimer) {
      clearTimeout(scheduled.timeoutTimer);
    }
    this.tasks.delete(taskId);
    const cancelled = updateTaskStatus(scheduled.task, "cancelled");
    this.emit(createTaskEvent(cancelled, "automation.task.executed", { status: "cancelled" }));
    return true;
  }

  async executeTask(task: Task): Promise<void> {
    const running = updateTaskStatus(task, "running");
    this.emit(createTaskEvent(running, "automation.task.executed", { status: "running" }));

    try {
      await this.runTaskLogic(running);
      const completed = updateTaskStatus(running, "completed");
      this.emit(createTaskEvent(completed, "automation.task.executed", { status: "completed" }));
    } catch (error) {
      const failed = updateTaskStatus(running, "failed", error instanceof Error ? error.message : "Unknown error");
      this.emit(createTaskEvent(failed, "automation.task.executed", { status: "failed", error: failed.error }));

      if (canRetry(failed)) {
        const backoffMs = calculateBackoff(failed.attempt, "exponential", 1000);
        this.schedule(failed, backoffMs);
        const retrying = updateTaskStatus(failed, "retrying");
        this.emit(createTaskEvent(retrying, "automation.task.retried", { attempt: retrying.attempt, backoffMs }));
      }
    }
  }

  private async runTaskLogic(task: Task): Promise<Record<string, unknown>> {
    const payload = task.payload;
    if (payload.type === "execute_order") {
      return { type: "execute_order", params: payload.params || {}, result: "dispatched" };
    }
    if (payload.type === "workflow") {
      return { type: "workflow", params: payload.params || {}, result: "started" };
    }
    return { type: payload.type || "unknown", result: "executed" };
  }

  getScheduledCount(): number {
    return this.tasks.size;
  }
}
