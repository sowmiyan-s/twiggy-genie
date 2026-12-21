import { EventEmitter } from 'node:events';
import { prisma } from '../db';

export const orderEvents = new EventEmitter();

const LIFECYCLE = ['ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

const activeTimers = new Map<string, NodeJS.Timeout[]>();

export function scheduleOrderSimulation(orderId: string, stepDelayMs = 4000) {
  clearOrderSimulation(orderId);
  const timers: NodeJS.Timeout[] = [];

  LIFECYCLE.forEach((status, idx) => {
    const timer = setTimeout(async () => {
      try {
        const current = await prisma.order.findUnique({ where: { id: orderId } });
        if (!current || current.status === 'CANCELLED' || current.status === 'DELIVERED') {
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
    scheduleOrderSimulation(order.id, stepDelayMs);
  }
}

const ALL_STAGES = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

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

  if (nextStatus === 'CANCELLED' || nextStatus === 'DELIVERED') {
    clearOrderSimulation(orderId);
  }

  const message = `Order is now ${nextStatus.replace(/_/g, ' ').toLowerCase()}`;
  await prisma.$transaction([
    prisma.order.update({ where: { id: orderId }, data: { status: nextStatus } }),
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
