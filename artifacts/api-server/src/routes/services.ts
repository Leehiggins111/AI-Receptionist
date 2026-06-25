import { Router, type IRouter } from "express";
import { db, servicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListServicesResponse,
  CreateServiceBody,
  CreateServiceResponse,
  UpdateServiceParams,
  UpdateServiceBody,
  UpdateServiceResponse,
  DeleteServiceParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/services", async (_req, res): Promise<void> => {
  const services = await db
    .select()
    .from(servicesTable)
    .orderBy(servicesTable.createdAt);

  const mapped = services.map((s) => ({
    ...s,
    price: parseFloat(s.price),
  }));

  res.json(ListServicesResponse.parse(mapped));
});

router.post("/services", async (req, res): Promise<void> => {
  const parsed = CreateServiceBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid service body");
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [service] = await db
    .insert(servicesTable)
    .values({
      name: parsed.data.name,
      price: String(parsed.data.price),
      durationMinutes: parsed.data.durationMinutes,
      description: parsed.data.description ?? null,
      requiresConsultation: parsed.data.requiresConsultation,
      requiresDeposit: parsed.data.requiresDeposit,
      aiCanAutoBook: parsed.data.aiCanAutoBook,
    })
    .returning();

  res.status(201).json(CreateServiceResponse.parse({ ...service, price: parseFloat(service.price) }));
});

router.put("/services/:id", async (req, res): Promise<void> => {
  const params = UpdateServiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateServiceBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid service update body");
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [service] = await db
    .update(servicesTable)
    .set({
      name: parsed.data.name,
      price: String(parsed.data.price),
      durationMinutes: parsed.data.durationMinutes,
      description: parsed.data.description ?? null,
      requiresConsultation: parsed.data.requiresConsultation,
      requiresDeposit: parsed.data.requiresDeposit,
      aiCanAutoBook: parsed.data.aiCanAutoBook,
    })
    .where(eq(servicesTable.id, params.data.id))
    .returning();

  if (!service) {
    res.status(404).json({ error: "Service not found" });
    return;
  }

  res.json(UpdateServiceResponse.parse({ ...service, price: parseFloat(service.price) }));
});

router.delete("/services/:id", async (req, res): Promise<void> => {
  const params = DeleteServiceParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(servicesTable)
    .where(eq(servicesTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Service not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
