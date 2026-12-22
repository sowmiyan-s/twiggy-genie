import { EventEmitter } from 'node:events';
import { prisma } from '../db';

export const orderEvents = new EventEmitter();

const LIFECYCLE = ['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const activeTimers = new Map<string, NodeJS.Timeout[]>();

const ALL_STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const DEFAULT_STEP_DELAY_MS = 4000;

async function advanceOrderIfDue(
  order: { id: string; userId: string; status: string; manualOverride: boolean; createdAt: Date },
  stepDelayMs = DEFAULT_STEP_DELAY_MS,
) {
  if (order.manualOverride || order.status === 'CANCELLED' || order.status === 'DELIVERED') {
    return;
  }
  const currentIdx = ALL_STAGES.indexOf(order.status as (typeof ALL_STAGES)[number]);
  if (currentIdx < 0 || currentIdx >= ALL_STAGES.length - 1) return;

  const elapsedMs = Date.now() - order.createdAt.getTime();
  const targetIdx = Math.min(ALL_STAGES.length - 1, Math.floor(elapsedMs / stepDelayMs));
  if (targetIdx <= currentIdx) return;

  const stagesToApply = ALL_STAGES.slice(currentIdx + 1, targetIdx + 1);
  const finalStatus = stagesToApply[stagesToApply.length - 1];

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: { status: finalStatus },
    }),
    ...stagesToApply.map((status) => {
      const stageIndex = ALL_STAGES.indexOf(status);
      const eventTime = new Date(order.createdAt.getTime() + stageIndex * stepDelayMs);
      return prisma.orderEvent.create({
        data: {
          orderId: order.id,
          status,
          message: `Order is now ${status.replace(/_/g, ' ').toLowerCase()}`,
          createdAt: eventTime,
        },
      });
    }),
  ]);

  const payload = {
    orderId: order.id,
    status: finalStatus,
    message: `Order is now ${finalStatus.replace(/_/g, ' ').toLowerCase()}`,
    timestamp: new Date().toISOString(),
  };
  orderEvents.emit(`user:${order.userId}`, payload);
  orderEvents.emit('admin:orders', payload);
}

export async function syncOrderProgress(orderId: string, stepDelayMs = DEFAULT_STEP_DELAY_MS) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true, status: true, manualOverride: true, createdAt: true },
  });
  if (!order) return;
  await advanceOrderIfDue(order, stepDelayMs);
}

export async function syncInFlightOrders(userId?: string, stepDelayMs = DEFAULT_STEP_DELAY_MS) {
  const inFlight = await prisma.order.findMany({
    where: {
      ...(userId ? { userId } : {}),
      manualOverride: false,
      status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] },
    },
    select: { id: true, userId: true, status: true, manualOverride: true, createdAt: true },
  });
  await Promise.all(inFlight.map((order) => advanceOrderIfDue(order, stepDelayMs)));
}

export function scheduleOrderSimulation(orderId: string, stepDelayMs = 4000, currentStatus = 'PLACED') {
  if (process.env.VERCEL) return;
  clearOrderSimulation(orderId);
  const timers: NodeJS.Timeout[] = [];

  const completed = LIFECYCLE.findIndex((status) => status === currentStatus);
  LIFECYCLE.slice(completed + 1).forEach((status, idx) => {
    const timer = setTimeout(async () => {
      try {
        const current = await prisma.order.findUnique({ where: { id: orderId } });
        if (!current || current.manualOverride || current.status === 'CANCELLED' || current.status === 'DELIVERED') {
          clearOrderSimulation(orderId);
          return;
        }
        const message = `Order is now ${status.replace(/_/g, ' ').toLowerCase()}`;
        await prisma.$transaction([
          prisma.order.update({
            where: { id: orderId },
            data: { status },
          }),
          prisma.orderEvent.create({
            data: { orderId, status, message },
          }),
        ]);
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
    }, (idx + 1) * stepDelayMs);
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

export async function resumeInFlightOrders(stepDelayMs = 4000) {
  const inFlight = await prisma.order.findMany({
    where: { status: { in: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'] } },
  });
  for (const order of inFlight) {
    scheduleOrderSimulation(order.id, stepDelayMs, order.status);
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
