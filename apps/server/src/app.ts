import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { z, ZodError } from 'zod';
import { DietSchema, getCityCoordinates } from '@twiggy/shared';
import { prisma } from './db';
import {
  type AuthedRequest,
  createEvalUserAndToken,
  issueTokenForUser,
  requireAdmin,
  requireAuth,
  toAuthUser,
} from './services/auth';
import {
  addToCart,
  cancelOrder,
  clearCart,
  CommerceError,
  getRestaurantMenu,
  listOrders,
  placeOrder,
  previewOrder,
  requestOrderHelp,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from './services/commerce';
import {
  adminUpdateOrderStatus,
  isAutoSimulationEnabled,
  orderEvents,
  OrderTransitionError,
  setAutoSimulationEnabled,
  syncInFlightOrders,
} from './services/simulator';
import { handleMcpPost } from './mcp/server';
import { mountMcpOAuthRoutes } from './mcp/oauth';
import { runGenieTurn, streamGenieTurn } from './agent/genie';

const SignupSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  city: z.string().min(1),
  address: z.string().optional(),
  diet: DietSchema.default('veg'),
  allergens: z.array(z.string()).default([]),
  defaultBudget: z.number().positive().default(500),
});

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

function parseOptionalNumber(raw: unknown): number | undefined {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined;
  const num = Number(raw);
  return Number.isFinite(num) ? num : undefined;
}

const ProfileUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  city: z.string().min(1).optional(),
  address: z.string().min(1).optional(),
  diet: DietSchema.optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().positive().optional(),
});

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = process.env.CORS_ORIGIN?.split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : '*',
      allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key', 'x-mcp-token', 'Mcp-Session-Id', 'Accept', 'x-admin-key'],
      exposedHeaders: ['Mcp-Session-Id'],
    }),
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));

  const authLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many authentication requests, please try again shortly.' },
  });

  const chatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many chat requests, please try again shortly.' },
  });

  app.use('/api/auth', authLimiter);
  app.use('/api/eval/token', authLimiter);
  app.use('/api/chat', chatLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'twiggy-genie-server' });
  });

  // OAuth 2.1 + PKCE + Dynamic Client Registration for MCP (ChatGPT, Claude, etc.)
  mountMcpOAuthRoutes(app);

  // M3: Remote Streamable HTTP MCP Endpoint
  // Supports Authorization: Bearer <token>, x-api-key: <token>, ?token=<token>, and /mcp/<token>
  const mcpPostHandler = async (req: AuthedRequest, res: Response, next: NextFunction) => {
    try {
      await handleMcpPost(req, res);
    } catch (err) {
      next(err);
    }
  };
  const mcpGetHandler = (_req: AuthedRequest, res: Response) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Method Not Allowed. Send JSON-RPC POST requests to this stateless Streamable HTTP MCP endpoint.' },
      id: null,
    });
  };
  const mcpDeleteHandler = (_req: AuthedRequest, res: Response) => {
    res.status(200).json({ ok: true });
  };

  app.post('/mcp', requireAuth, mcpPostHandler);
  app.get('/mcp', requireAuth, mcpGetHandler);
  app.delete('/mcp', requireAuth, mcpDeleteHandler);

  app.post('/mcp/:token', requireAuth, mcpPostHandler);
  app.get('/mcp/:token', requireAuth, mcpGetHandler);
  app.delete('/mcp/:token', requireAuth, mcpDeleteHandler);

  // Automated Test Contract: POST /api/eval/token
  app.post('/api/eval/token', async (req, res, next) => {
    try {
      const evalSecret = process.env.EVAL_SECRET?.trim();
      if (evalSecret && req.headers['x-eval-secret'] !== evalSecret) {
        res.status(403).json({ error: 'Forbidden: invalid eval secret' });
        return;
      }
      const { token } = await createEvalUserAndToken(req.body);
      res.json({ token });
    } catch (err) {
      next(err);
    }
  });

  // M1: Auth
  app.post('/api/auth/signup', async (req, res, next) => {
    try {
      const data = SignupSchema.parse(req.body);
      const existing = await prisma.user.findUnique({ where: { email: data.email } });
      if (existing) {
        res.status(409).json({ error: 'Email already registered' });
        return;
      }
      const coords = getCityCoordinates(data.city);
      const passwordHash = await bcrypt.hash(data.password, 10);
      const user = await prisma.user.create({
        data: {
          email: data.email,
          passwordHash,
          name: data.name,
          city: data.city,
          address: data.address ?? coords.defaultAddress,
          lat: coords.lat,
          lng: coords.lng,
          diet: data.diet,
          allergens: JSON.stringify(data.allergens),
          defaultBudget: data.defaultBudget,
        },
      });
      const token = await issueTokenForUser(user.id);
      res.status(201).json({ token, user: toAuthUser(user) });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const data = LoginSchema.parse(req.body);
      const user = await prisma.user.findUnique({ where: { email: data.email } });
      if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
      }
      const token = await issueTokenForUser(user.id);
      res.json({ token, user: toAuthUser(user) });
    } catch (err) {
      next(err);
    }
  });

  // M1: Profile
  app.get('/api/favorites', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const favorites = await prisma.favoriteDish.findMany({
        where: { userId: req.user!.id }, include: { dish: { select: { restaurantId: true } } },
      });
      res.json({ favorites: Object.fromEntries(favorites.map((f) => [f.dishId, f.dish.restaurantId])) });
    } catch (err) { next(err); }
  });

  app.put('/api/favorites/:dishId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const { saved } = z.object({ saved: z.boolean() }).parse(req.body);
      const dishId = String(req.params.dishId);
      const userId = req.user!.id;
      if (saved) {
        if (!await prisma.dish.findUnique({ where: { id: dishId } })) {
          res.status(404).json({ error: 'Dish not found' });
          return;
        }
        await prisma.favoriteDish.upsert({
          where: { userId_dishId: { userId, dishId } }, create: { userId, dishId }, update: {},
        });
      } else {
        await prisma.favoriteDish.deleteMany({ where: { userId, dishId } });
      }
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  app.get('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    res.json(req.user);
  });

  app.put('/api/profile', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const data = ProfileUpdateSchema.parse(req.body);
      const coords = data.city ? getCityCoordinates(data.city) : undefined;
      const updated = await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          ...(data.name ? { name: data.name } : {}),
          ...(data.city ? { city: data.city, lat: coords!.lat, lng: coords!.lng } : {}),
          ...(data.address ? { address: data.address } : {}),
          ...(data.diet ? { diet: data.diet } : {}),
          ...(data.allergens ? { allergens: JSON.stringify(data.allergens) } : {}),
          ...(data.defaultBudget ? { defaultBudget: data.defaultBudget } : {}),
        },
      });
      res.json(toAuthUser(updated));
    } catch (err) {
      next(err);
    }
  });

  // M2: Restaurants & Menus
  app.get('/api/restaurants', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : undefined;
      const sort =
        sortRaw === 'rating_desc' ||
        sortRaw === 'eta_asc' ||
        sortRaw === 'price_asc' ||
        sortRaw === 'price_desc' ||
        sortRaw === 'recommended'
          ? sortRaw
          : undefined;
      const rawLimit = parseOptionalNumber(req.query.limit);
      const limit = rawLimit !== undefined ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 12;
      const result = await searchRestaurants(req.user!, {
        query: typeof req.query.q === 'string' ? req.query.q : undefined,
        city: typeof req.query.city === 'string' ? req.query.city : undefined,
        cuisine: typeof req.query.cuisine === 'string' ? req.query.cuisine : undefined,
        min_price: parseOptionalNumber(req.query.min_price),
        max_price: parseOptionalNumber(req.query.max_price),
        min_rating: parseOptionalNumber(req.query.min_rating),
        max_eta_mins: parseOptionalNumber(req.query.max_eta),
        spicy: req.query.spicy === 'true',
        open_only: req.query.open_only === 'true',
        sort,
        limit,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/restaurants/:id/menu', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const result = await getRestaurantMenu(req.user!, String(req.params.id));
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  // M2: Cart
  app.get('/api/cart', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await viewCart(req.user!));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/cart/items', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const { dish_id, quantity } = z
        .object({ dish_id: z.string().min(1), quantity: z.number().int().min(1).max(50).default(1) })
        .parse(req.body);
      res.json(await addToCart(req.user!, dish_id, quantity));
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/cart/items/:dishId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const { quantity } = z.object({ quantity: z.number().int().min(0).max(50) }).parse(req.body);
      res.json(await updateCartItem(req.user!, String(req.params.dishId), quantity));
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/cart', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await clearCart(req.user!));
    } catch (err) {
      next(err);
    }
  });

  // G3: Live Order Tracking SSE
  app.get('/api/orders/stream', requireAuth, (req: AuthedRequest, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const channel = `user:${req.user!.id}`;
    const listener = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };
    orderEvents.on(channel, listener);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      orderEvents.off(channel, listener);
    });
  });

  // M2: Orders
  app.get('/api/orders', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await listOrders(req.user!));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/preview', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await previewOrder(req.user!));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const body = z
        .object({
          confirmation_id: z.string().optional().default(''),
          high_value_confirmed: z.boolean().optional().default(false),
          payment_method: z.string().optional(),
          transaction_id: z.string().optional(),
        })
        .parse(req.body ?? {});
      const order = await placeOrder(req.user!, body.confirmation_id, body.high_value_confirmed, {
        source: 'MANUAL',
        paymentMethod: body.payment_method,
        transactionId: body.transaction_id,
      });
      res.status(201).json(order);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/orders/:id', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await trackOrder(req.user!, String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:id/cancel', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      res.json(await cancelOrder(req.user!, String(req.params.id)));
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/orders/:id/help', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const body = z.object({ message: z.string().min(1).max(500) }).parse(req.body ?? {});
      res.status(201).json(await requestOrderHelp(req.user!, String(req.params.id), body.message));
    } catch (err) {
      next(err);
    }
  });

  // Multi-Thread Chat Management
  app.get('/api/chats', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const threads = await prisma.chatThread.findMany({
        where: { userId: req.user!.id },
        orderBy: { updatedAt: 'desc' },
      });
      res.json({
        threads: threads.map((t) => ({
          id: t.id,
          title: t.title,
          messages: JSON.parse(t.messagesJson),
          created_at: t.createdAt.toISOString(),
          updated_at: t.updatedAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/chats', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().min(1).max(80).default('New Order Chat'),
          messages: z.array(z.unknown()).default([]),
        })
        .parse(req.body ?? {});
      const thread = await prisma.chatThread.create({
        data: {
          userId: req.user!.id,
          title: body.title,
          messagesJson: JSON.stringify(body.messages),
        },
      });
      res.status(201).json({
        id: thread.id,
        title: thread.title,
        messages: JSON.parse(thread.messagesJson),
        created_at: thread.createdAt.toISOString(),
        updated_at: thread.updatedAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/chats/:id', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const body = z
        .object({
          title: z.string().min(1).max(80).optional(),
          messages: z.array(z.unknown()).optional(),
        })
        .parse(req.body ?? {});
      const existing = await prisma.chatThread.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing || existing.userId !== req.user!.id) {
        res.status(404).json({ error: 'Chat thread not found' });
        return;
      }
      const updated = await prisma.chatThread.update({
        where: { id: existing.id },
        data: {
          ...(body.title ? { title: body.title } : {}),
          ...(body.messages ? { messagesJson: JSON.stringify(body.messages) } : {}),
        },
      });
      res.json({
        id: updated.id,
        title: updated.title,
        messages: JSON.parse(updated.messagesJson),
        created_at: updated.createdAt.toISOString(),
        updated_at: updated.updatedAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/chats/:id', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const existing = await prisma.chatThread.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing || existing.userId !== req.user!.id) {
        res.status(404).json({ error: 'Chat thread not found' });
        return;
      }
      await prisma.chatThread.delete({ where: { id: existing.id } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin / Live Dispatch Settings (ADMIN role only)
  app.get('/api/admin/settings', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    res.json({ auto_simulation: isAutoSimulationEnabled() });
  });

  app.post('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const body = z.object({ auto_simulation: z.boolean() }).parse(req.body ?? {});
      const enabled = await setAutoSimulationEnabled(body.auto_simulation);
      res.json({ auto_simulation: enabled });
    } catch (err) {
      next(err);
    }
  });

  // Admin / Live Dispatch Order Management (ADMIN role only)
  app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req: AuthedRequest, res, next) => {
    try {
      await syncInFlightOrders();
      const include = { restaurant: true, user: true, events: { orderBy: { createdAt: 'asc' as const } } };
      const [active, recent] = await Promise.all([
        prisma.order.findMany({ where: { status: { notIn: ['DELIVERED', 'CANCELLED'] } }, include, orderBy: { createdAt: 'asc' }, take: 200 }),
        prisma.order.findMany({ where: { status: { in: ['DELIVERED', 'CANCELLED'] } }, include, orderBy: { createdAt: 'desc' }, take: 50 }),
      ]);
      const orders = [...active, ...recent];
      res.json({
        orders: orders.map((o) => ({
          id: o.id,
          status: o.status,
          restaurant: { id: o.restaurant.id, name: o.restaurant.name, city: o.restaurant.city },
          customer: { name: o.user.name, city: o.user.city, diet: o.user.diet },
          items: JSON.parse(o.itemsJson),
          total_amount: o.totalAmount,
          eta_minutes: o.etaMinutes,
          created_at: o.createdAt.toISOString(),
          events: o.events.map((e) => ({ status: e.status, message: e.message, created_at: e.createdAt.toISOString() })),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/support', requireAuth, requireAdmin, async (_req, res, next) => {
    try {
      const tickets = await prisma.supportTicket.findMany({
        include: { order: { include: { restaurant: true, user: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      res.json({ tickets: tickets.map((t) => ({
        id: t.id, orderId: t.orderId, message: t.message, status: t.status,
        assignedTo: t.assignedTo, createdAt: t.createdAt.toISOString(),
        resolvedAt: t.resolvedAt?.toISOString() ?? null,
        restaurant: t.order.restaurant.name, customer: t.order.user.name,
      })) });
    } catch (err) { next(err); }
  });

  app.post('/api/admin/support/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const { action } = z.object({ action: z.enum(['claim', 'resolve', 'reopen']) }).parse(req.body);
      const id = String(req.params.id);
      const ticket = await prisma.supportTicket.findUnique({ where: { id } });
      if (!ticket) { res.status(404).json({ error: 'Support ticket not found' }); return; }
      const adminId = req.user!.id;
      if (action === 'claim' && ticket.status !== 'OPEN' ||
          action === 'resolve' && (ticket.status === 'RESOLVED' || (ticket.assignedTo && ticket.assignedTo !== adminId)) ||
          action === 'reopen' && ticket.status !== 'RESOLVED') {
        res.status(409).json({ error: 'Ticket changed or is assigned to another admin. Refresh the queue.' });
        return;
      }
      const result = await prisma.supportTicket.updateMany({
        where: { id, status: ticket.status, assignedTo: ticket.assignedTo },
        data: action === 'claim' ? { status: 'IN_PROGRESS', assignedTo: adminId }
          : action === 'resolve' ? { status: 'RESOLVED', assignedTo: adminId, resolvedAt: new Date() }
          : { status: 'OPEN', assignedTo: null, resolvedAt: null },
      });
      if (!result.count) { res.status(409).json({ error: 'Ticket changed. Refresh the queue.' }); return; }
      orderEvents.emit('admin:orders', { type: 'support_update', ticketId: id });
      res.json({ ok: true });
    } catch (err) { next(err); }
  });

  app.post('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const body = z
        .object({
          status: z
            .enum(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'])
            .optional(),
        })
        .parse(req.body ?? {});
      const updated = await adminUpdateOrderStatus(String(req.params.id), body.status);
      if (!updated) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }
      res.json(updated);
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/admin/orders/stream', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const listener = (payload: unknown) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };
    orderEvents.on('admin:orders', listener);
    const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);
    req.on('close', () => {
      clearInterval(heartbeat);
      orderEvents.off('admin:orders', listener);
    });
  });

  // Admin / Active Users Management (ADMIN role only)
  app.get('/api/admin/users', requireAuth, requireAdmin, async (_req: AuthedRequest, res, next) => {
    try {
      const now = new Date();
      const users = await prisma.user.findMany({
        include: {
          tokens: { where: { expiresAt: { gt: now } }, orderBy: { createdAt: 'desc' } },
          orders: { select: { id: true, status: true, totalAmount: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        take: 300,
      });

      res.json({
        users: users.map((u) => {
          const activeOrders = u.orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
          const totalSpent = u.orders
            .filter((o) => o.status !== 'CANCELLED')
            .reduce((sum, o) => sum + o.totalAmount, 0);
          const latestTokenAt = u.tokens[0]?.createdAt.getTime() ?? 0;
          const latestOrderAt = u.orders[0]?.createdAt.getTime() ?? 0;
          const lastActiveMs = Math.max(latestTokenAt, latestOrderAt, u.createdAt.getTime());

          return {
            id: u.id,
            email: u.email,
            name: u.name,
            city: u.city,
            diet: u.diet,
            default_budget: u.defaultBudget,
            role: u.role,
            active_sessions: u.tokens.length,
            active_orders: activeOrders,
            total_orders: u.orders.length,
            total_spent: totalSpent,
            is_active: u.tokens.length > 0 || activeOrders > 0,
            last_active_at: new Date(lastActiveMs).toISOString(),
            created_at: u.createdAt.toISOString(),
          };
        }),
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      const body = z
        .object({
          city: z.string().min(1).max(60).optional(),
          diet: DietSchema.optional(),
          default_budget: z.number().int().min(100).max(10000).optional(),
          role: z.enum(['USER', 'ADMIN']).optional(),
        })
        .parse(req.body ?? {});

      if (id === req.user!.id && body.role && body.role !== 'ADMIN') {
        res.status(400).json({ error: 'You cannot demote your own admin account.' });
        return;
      }

      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      const coords = body.city ? getCityCoordinates(body.city) : null;
      const updated = await prisma.user.update({
        where: { id },
        data: {
          ...(body.city ? { city: body.city.trim(), ...(coords ?? {}) } : {}),
          ...(body.diet ? { diet: body.diet } : {}),
          ...(body.default_budget !== undefined ? { defaultBudget: body.default_budget } : {}),
          ...(body.role ? { role: body.role } : {}),
        },
      });

      res.json({
        user: {
          id: updated.id,
          email: updated.email,
          name: updated.name,
          city: updated.city,
          diet: updated.diet,
          default_budget: updated.defaultBudget,
          role: updated.role,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/admin/users/:id/revoke-sessions', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      if (id === req.user!.id) {
        res.status(400).json({ error: 'Cannot revoke your own active admin session.' });
        return;
      }
      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      const deleted = await prisma.token.deleteMany({ where: { userId: id } });
      res.json({ ok: true, revoked_count: deleted.count });
    } catch (err) {
      next(err);
    }
  });

  app.delete('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthedRequest, res, next) => {
    try {
      const id = String(req.params.id);
      if (id === req.user!.id) {
        res.status(400).json({ error: 'You cannot delete your own admin account.' });
        return;
      }
      const existing = await prisma.user.findUnique({ where: { id } });
      if (!existing) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      await prisma.user.delete({ where: { id } });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // M4 & G1: Genie Chat Endpoints
  const ChatSchema = z.object({
    messages: z.array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(24000),
      }),
    ).min(1).max(60),
  });

  app.post('/api/chat', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const { messages } = ChatSchema.parse(req.body);
      const reply = await runGenieTurn(req.user!, messages);
      res.json(reply);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/chat/stream', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const { messages } = ChatSchema.parse(req.body);
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      await streamGenieTurn(req.user!, messages, (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      });
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        next(err);
      } else {
        const msg = err instanceof Error ? err.message : 'Stream error';
        res.write(`event: error\ndata: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
      }
    }
  });

  // Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof OrderTransitionError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof CommerceError) {
      res.status(err.statusCode).json({
        error: err.message,
        code: err.code,
        details: err.details,
      });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({ error: 'Validation error', issues: err.issues });
      return;
    }
    console.error('Unhandled error:', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
