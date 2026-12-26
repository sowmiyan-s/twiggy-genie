import { EventEmitter } from 'node:events';
import { prisma } from '../db';

export const orderEvents = new EventEmitter();

const LIFECYCLE = ['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const activeTimers = new Map<string, NodeJS.Timeout[]>();

const ALL_STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
type OrderStage = (typeof ALL_STAGES)[number];

/**
 * Fraction of total ETA elapsed before each stage is reached.
 * Example for a 20-minute ETA order:
 * - PLACED:           0 min  (0%)
 * - ACCEPTED:         2 min  (10%)
 * - PREPARING:        5 min  (25%)
 * - OUT_FOR_DELIVERY: 12 min (60%)
 * - DELIVERED:        20 min (100%)
 */
export const STAGE_FRACTIONS: Record<Exclude<OrderStage, 'PLACED'>, number> = {
  ACCEPTED: 0.1,
  PREPARING: 0.25,
  OUT_FOR_DELIVERY: 0.6,
  DELIVERED: 1.0,
};

let autoSimulationEnabled = true;

export function isAutoSimulationEnabled(): boolean {
  return autoSimulationEnabled;
}

export async function setAutoSimulationEnabled(enabled: boolean): Promise<boolean> {
  autoSimulationEnabled = Boolean(enabled);
  if (!autoSimulationEnabled) {
    for (const orderId of Array.from(activeTimers.keys())) {
      clearOrderSimulation(orderId);
    }
  } else {
    await syncInFlightOrders();
    await resumeInFlightOrders();
  }
  orderEvents.emit('admin:orders', {
    type: 'settings_update',
    auto_simulation: autoSimulationEnabled,
    timestamp: new Date().toISOString(),
  });
  return autoSimulationEnabled;
}

/**
 * Fast simulated delivery cadence so AI agents and testers can observe the full
 * lifecycle without waiting 20+ real minutes.
 * Default: 4,000 ms per stage (ACCEPTED @ 4s, PREPARING @ 8s, OUT_FOR_DELIVERY @ 12s, DELIVERED @ 16s).
 * Override with ORDER_SIMULATION_STEP_MS in the environment if needed.
 */
const DEFAULT_SIMULATION_STEP_MS = (() => {
  const parsed = Number(process.env.ORDER_SIMULATION_STEP_MS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4_000;
})();

export function getStageOffsetMs(
  stage: OrderStage,
  _etaMinutes: number,
  stepDelayMsOverride?: number,
): number {
  const stageIdx = ALL_STAGES.indexOf(stage);
  if (stageIdx <= 0) return 0;
  const stepMs =
    stepDelayMsOverride !== undefined && stepDelayMsOverride > 0
      ? stepDelayMsOverride
      : DEFAULT_SIMULATION_STEP_MS;
  return stageIdx * stepMs;
}

async function advanceOrderIfDue(
  order: {
    id: string;
    userId: string;
    status: string;
    manualOverride: boolean;
    etaMinutes: number;
    createdAt: Date;
  },
  stepDelayMsOverride?: number,
) {
  if (
    !autoSimulationEnabled ||
    order.manualOverride ||
    order.status === 'CANCELLED' ||
    order.status === 'DELIVERED'
  ) {
    return;
  }
  const currentIdx = ALL_STAGES.indexOf(order.status as OrderStage);
  if (currentIdx < 0 || currentIdx >= ALL_STAGES.length - 1) return;

  const elapsedMs = Date.now() - order.createdAt.getTime();
  let targetIdx = currentIdx;
  for (let i = currentIdx + 1; i < ALL_STAGES.length; i++) {
    const dueMs = getStageOffsetMs(ALL_STAGES[i], order.etaMinutes, stepDelayMsOverride);
    if (elapsedMs >= dueMs) {
      targetIdx = i;
    } else {
      break;
    }
  }
  if (targetIdx <= currentIdx) return;

  const stagesToApply = ALL_STAGES.slice(currentIdx + 1, targetIdx + 1);
  const finalStatus = stagesToApply[stagesToApply.length - 1];

  const updatedCount = await prisma.$transaction(async (tx) => {
    const result = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: finalStatus },
    });
    if (result.count === 0) return 0;

    for (const status of stagesToApply) {
      const dueMs = getStageOffsetMs(status, order.etaMinutes, stepDelayMsOverride);
      const eventTime = new Date(order.createdAt.getTime() + dueMs);
      await tx.orderEvent.create({
        data: {
          orderId: order.id,
          status,
          message: `Order is now ${status.replace(/_/g, ' ').toLowerCase()}`,
          createdAt: eventTime,
        },
      });
    }
    return result.count;
  });

  if (updatedCount === 0) return;

  const payload = {
    orderId: order.id,
    status: finalStatus,
    message: `Order is now ${finalStatus.replace(/_/g, ' ').toLowerCase()}`,
    timestamp: new Date().toISOString(),
  };
  orderEvents.emit(`user:${order.userId}`, payload);
  orderEvents.emit('admin:orders', payload);
}

export async function syncOrderProgress(orderId: string, stepDelayMsOverride?: number) {
  if (!autoSimulationEnabled) return;
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      status: true,
      manualOverride: true,
      etaMinutes: true,
      createdAt: true,
    },
  });
  if (!order) return;
  await advanceOrderIfDue(order, stepDelayMsOverride);
}

export async function syncInFlightOrders(userId?: string, stepDelayMsOverride?: number) {
  if (!autoSimulationEnabled) return;
  const inFlight = await prisma.order.findMany({
    where: {
      ...(userId ? { userId } : {}),
      manualOverride: false,
      status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
    },
    select: {
      id: true,
      userId: true,
      status: true,
      manualOverride: true,
      etaMinutes: true,
      createdAt: true,
    },
  });
  await Promise.all(inFlight.map((order) => advanceOrderIfDue(order, stepDelayMsOverride)));
}

export function scheduleOrderSimulation(
  orderId: string,
  etaMinutes = 20,
  currentStatus = 'PLACED',
  createdAt?: Date,
  stepDelayMsOverride?: number,
) {
  if (process.env.VERCEL || !autoSimulationEnabled) return;
  clearOrderSimulation(orderId);
  const timers: NodeJS.Timeout[] = [];

  const startMs = createdAt ? createdAt.getTime() : Date.now();
  const completed = LIFECYCLE.findIndex((status) => status === currentStatus);
  LIFECYCLE.slice(completed + 1).forEach((status) => {
    const dueAtMs = startMs + getStageOffsetMs(status, etaMinutes, stepDelayMsOverride);
    const delayMs = Math.max(0, dueAtMs - Date.now());
    const timer = setTimeout(async () => {
      try {
        if (!autoSimulationEnabled) {
          clearOrderSimulation(orderId);
          return;
        }
        const current = await prisma.order.findUnique({ where: { id: orderId } });
        if (
          !current ||
          current.manualOverride ||
          current.status === 'CANCELLED' ||
          current.status === 'DELIVERED'
        ) {
          clearOrderSimulation(orderId);
          return;
        }
        const currentIdx = ALL_STAGES.indexOf(current.status as OrderStage);
        const targetIdx = ALL_STAGES.indexOf(status);
        if (targetIdx <= currentIdx) return;

        const message = `Order is now ${status.replace(/_/g, ' ').toLowerCase()}`;
        const updatedCount = await prisma.$transaction(async (tx) => {
          const result = await tx.order.updateMany({
            where: { id: orderId, status: current.status, manualOverride: false },
            data: { status },
          });
          if (result.count === 0) return 0;
          await tx.orderEvent.create({
            data: { orderId, status, message },
          });
          return result.count;
        });
        if (updatedCount === 0) return;
        const payload = {
          orderId,
          status,
          message,
          timestamp: new Date().toISOString(),
        };
        orderEvents.emit(`user:${current.userId}`, payload);
        orderEvents.emit('admin:orders', payload);
        if (status === 'DELIVERED') clearOrderSimulation(orderId);
      } catch {
        // Ignore simulation errors if DB disconnected during tests
      }
    }, delayMs);
    timer.unref();
    timers.push(timer);
  });

  activeTimers.set(orderId, timers);
}

export function clearOrderSimulation(orderId: string) {
  const timers = activeTimers.get(orderId);
  if (timers) {
    for (const t of timers) clearTimeout(t);
    activeTimers.delete(orderId);
  }
}

export async function resumeInFlightOrders(stepDelayMsOverride?: number) {
  if (!autoSimulationEnabled) return;
  const inFlight = await prisma.order.findMany({
    where: {
      manualOverride: false,
      status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
    },
  });
  for (const order of inFlight) {
    scheduleOrderSimulation(
      order.id,
      order.etaMinutes,
      order.status,
      order.createdAt,
      stepDelayMsOverride,
    );
  }
}

export class OrderTransitionError extends Error {}

export async function adminUpdateOrderStatus(orderId: string, requestedStatus?: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { restaurant: true },
  });
  if (!order) return null;

  let nextStatus = requestedStatus;
  if (!nextStatus) {
    const idx = ALL_STAGES.indexOf(order.status as (typeof ALL_STAGES)[number]);
    if (idx >= 0 && idx < ALL_STAGES.length - 1) {
      nextStatus = ALL_STAGES[idx + 1];
    } else {
      nextStatus = order.status;
    }
  }

  if (order.status === nextStatus) return { id: orderId, status: nextStatus, message: 'Order already has this status' };
  if (['CANCELLED', 'DELIVERED'].includes(order.status) ||
    (nextStatus !== 'CANCELLED' && ALL_STAGES.indexOf(nextStatus as (typeof ALL_STAGES)[number]) <=
      ALL_STAGES.indexOf(order.status as (typeof ALL_STAGES)[number]))) {
    throw new OrderTransitionError('This order cannot move to the requested status.');
  }
  // Manual dispatch takes ownership of the remaining lifecycle.
  clearOrderSimulation(orderId);

  const message = `Order is now ${nextStatus.replace(/_/g, ' ').toLowerCase()}`;
  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { status: nextStatus, manualOverride: true } }),
    prisma.orderEvent.create({ data: { orderId, status: nextStatus, message } }),
  ]);

  const payload = {
    orderId,
    status: nextStatus,
    message,
    timestamp: new Date().toISOString(),
  };
  orderEvents.emit(`user:${order.userId}`, payload);
  orderEvents.emit('admin:orders', payload);

  return { id: orderId, status: nextStatus, message };
}
