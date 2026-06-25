import { useMemo } from "react";
import type { CustomerAppointment, CustomerMessage } from "@/data/customers";
import {
  computeCustomerInsights,
  type CustomerInsights,
} from "@/lib/customer-learning-engine";

/**
 * Reactively computes customer behavioural insights from appointment and message history.
 * Re-runs automatically whenever `appointments` or `messages` change reference.
 *
 * Future: wrap the useMemo body with an async AI enrichment call once the
 * OpenAI integration is ready — the signature stays the same for consumers.
 */
export function useCustomerInsights(
  appointments: CustomerAppointment[],
  messages: CustomerMessage[],
): CustomerInsights {
  return useMemo(
    () => computeCustomerInsights(appointments, messages),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appointments, messages],
  );
}
