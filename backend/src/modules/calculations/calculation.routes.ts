import { Router } from "express";
import { STATE_TARIFFS } from "../../config/tariffs";
import { ApiError } from "../../middleware/error-handler";
import { calculationSchema } from "./calculation.schema";
import { calculateAppliance } from "./calculation.service";
import { env } from "../../config/env";
import { z, ZodError } from "zod";
import type { OfficialTariff } from "../tariffs/official-tariff";
import { validCnpj } from "../tariffs/official-tariff";
import type { RequestHandler } from "express";

export const createCalculationRouter = (
  findTariff?: (cnpj: string) => Promise<OfficialTariff | undefined>,
  limitTariffLookup?: RequestHandler,
) => {
  const router = Router();

  const officialTariff: RequestHandler = async (req, res, next) => {
    try {
      const { cnpj } = z.object({ cnpj: z.string().refine(validCnpj) }).strict().parse(req.query);
      const tariff = await findTariff?.(cnpj);
      res.set("Cache-Control", "no-store").json({ tariff: tariff ? {
        rate: tariff.tariffPerKwh, distributor: tariff.distributor, validFrom: tariff.validFrom, validTo: tariff.validTo,
      } : null });
    } catch (error) { next(error); }
  };
  router.get("/tariffs/official", ...(limitTariffLookup ? [limitTariffLookup] : []), officialTariff);

  router.get("/tariffs", (_req, res) => {
    const fetchTariffs = async () => {
      if (!env.tariffsApiUrl) return null;
      try {
        const response = await fetch(env.tariffsApiUrl);
        if (!response.ok) return null;
        const data = await response.json();
        return data?.tariffs || data;
      } catch (err) {
        return null;
      }
    };

    fetchTariffs().then((remote) => {
      res.json({ tariffs: remote || STATE_TARIFFS, source: remote ? "remote" : "fallback" });
    });
  });

  router.post("/appliance", (req, res, next) => {
    try {
      const parsed = calculationSchema.parse(req.body);
      const result = calculateAppliance(parsed);
      res.json({ input: parsed, result });
    } catch (err) {
      if (err instanceof ZodError) {
        next(err);
        return;
      }
      if (err instanceof Error) {
        next(new ApiError(400, err.message));
        return;
      }
      next(err);
    }
  });

  return router;
};
