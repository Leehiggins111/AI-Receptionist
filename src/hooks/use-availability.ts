/**
 * useAvailability hook
 *
 * React wrapper around the pure Availability Engine. Collects data from the
 * Time-Off and Rota contexts automatically; callers only need to supply the
 * appointment list (local to the calendar) and optionally business hours.
 *
 * Usage:
 *   const { check, findSlots, findStaff } = useAvailability();
 *
 *   const result = check(
 *     { staffId: 1, date: "2026-06-25", startTime: "10:00", endTime: "11:00" },
 *     appointments,        // local Appointment[] from the calendar
 *     profile?.openingHours,
 *   );
 *
 *   if (result.requiresConfirmation) {
 *     alert(result.confirmationMessage);
 *   }
 */

import { useCallback } from "react";
import { useTimeOff } from "@/contexts/time-off-context";
import { useRota } from "@/contexts/rota-context";
import {
  checkAvailability,
  findAvailableSlots,
  findAvailableStaff,
  type AvailabilitySlot,
  type AvailabilityResult,
  type EngineAppointment,
} from "@/lib/availability-engine";

type BusinessHours = Record<string, string | null | undefined> | undefined;

export function useAvailability() {
  const { records: timeOffRecords } = useTimeOff();
  const { rotas } = useRota();

  /**
   * Check availability for a single slot.
   * Returns an AvailabilityResult with the exact blocking rule (if any).
   */
  const check = useCallback(
    (
      slot: AvailabilitySlot,
      appointments: EngineAppointment[],
      businessHours?: BusinessHours,
    ): AvailabilityResult => {
      return checkAvailability(slot, {
        timeOffRecords,
        rotas,
        appointments,
        businessHours,
      });
    },
    [timeOffRecords, rotas],
  );

  /**
   * Find all 30-minute-aligned start times on `date` where a slot of
   * `durationMins` passes all availability checks for `staffId`.
   */
  const findSlots = useCallback(
    (
      staffId: number,
      date: string,
      durationMins: number,
      appointments: EngineAppointment[],
      businessHours?: BusinessHours,
    ): string[] => {
      return findAvailableSlots(staffId, date, durationMins, {
        timeOffRecords,
        rotas,
        appointments,
        businessHours,
      });
    },
    [timeOffRecords, rotas],
  );

  /**
   * Check all `staffIds` for a fixed slot and return their individual results.
   * Useful for staff-picker UIs or AI booking agents that need to suggest
   * alternative staff members.
   */
  const findStaff = useCallback(
    (
      staffIds: number[],
      date: string,
      startTime: string,
      endTime: string,
      appointments: EngineAppointment[],
      businessHours?: BusinessHours,
    ): { staffId: number; result: AvailabilityResult }[] => {
      return findAvailableStaff(staffIds, date, startTime, endTime, {
        timeOffRecords,
        rotas,
        appointments,
        businessHours,
      });
    },
    [timeOffRecords, rotas],
  );

  return { check, findSlots, findStaff };
}
