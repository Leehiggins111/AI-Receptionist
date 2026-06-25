import { Router, type IRouter } from "express";
import { db, businessProfileTable } from "@workspace/db";
import {
  GetBusinessProfileResponse,
  UpsertBusinessProfileBody,
  UpsertBusinessProfileResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/business-profile", async (req, res): Promise<void> => {
  const [profile] = await db.select().from(businessProfileTable).limit(1);

  if (!profile) {
    res.status(404).json({ error: "Business profile not found" });
    return;
  }

  res.json(GetBusinessProfileResponse.parse(profile));
});

router.put("/business-profile", async (req, res): Promise<void> => {
  const parsed = UpsertBusinessProfileBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ errors: parsed.error.message }, "Invalid business profile body");
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db.select().from(businessProfileTable).limit(1);

  if (existing) {
    const [updated] = await db
      .update(businessProfileTable)
      .set({
        businessName: parsed.data.businessName,
        businessType: parsed.data.businessType,
        ownerName: parsed.data.ownerName,
        phone: parsed.data.phone,
        email: parsed.data.email,
        website: parsed.data.website ?? null,
        address: parsed.data.address ?? null,
        openingHours: parsed.data.openingHours ?? null,
      })
      .returning();
    res.json(UpsertBusinessProfileResponse.parse(updated));
  } else {
    const [created] = await db
      .insert(businessProfileTable)
      .values({
        businessName: parsed.data.businessName,
        businessType: parsed.data.businessType,
        ownerName: parsed.data.ownerName,
        phone: parsed.data.phone,
        email: parsed.data.email,
        website: parsed.data.website ?? null,
        address: parsed.data.address ?? null,
        openingHours: parsed.data.openingHours ?? null,
      })
      .returning();
    res.json(UpsertBusinessProfileResponse.parse(created));
  }
});

export default router;
