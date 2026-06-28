// ─── Service definition ───────────────────────────────────────────────────────

export interface ServiceDefinition {
  name: string;
  pricePence: number;
  durationMinutes: number;
  requiresPatchTest: boolean;
  requiresDeposit: boolean;
  requiresConsultation: boolean;
  aiCanAutoBook: boolean;
}

// ─── Demo data ────────────────────────────────────────────────────────────────

export const DEMO_SERVICES: ServiceDefinition[] = [
  { name: "Dry Cut",         pricePence:  2500, durationMinutes:  30, requiresPatchTest: false, requiresDeposit: false, requiresConsultation: false, aiCanAutoBook: true  },
  { name: "Cut & Blow Dry",  pricePence:  4000, durationMinutes:  60, requiresPatchTest: false, requiresDeposit: false, requiresConsultation: false, aiCanAutoBook: true  },
  { name: "Kids Cut",        pricePence:  1500, durationMinutes:  30, requiresPatchTest: false, requiresDeposit: false, requiresConsultation: false, aiCanAutoBook: true  },
  { name: "Full Colour",     pricePence:  9500, durationMinutes: 180, requiresPatchTest: true,  requiresDeposit: true,  requiresConsultation: true,  aiCanAutoBook: false },
  { name: "Highlights",      pricePence:  9000, durationMinutes: 150, requiresPatchTest: true,  requiresDeposit: true,  requiresConsultation: true,  aiCanAutoBook: false },
  { name: "Balayage",        pricePence: 12000, durationMinutes: 180, requiresPatchTest: true,  requiresDeposit: true,  requiresConsultation: true,  aiCanAutoBook: false },
  { name: "Colour Correction", pricePence: 15000, durationMinutes: 240, requiresPatchTest: true, requiresDeposit: true, requiresConsultation: true,  aiCanAutoBook: false },
  { name: "Blow Dry",        pricePence:  2500, durationMinutes:  45, requiresPatchTest: false, requiresDeposit: false, requiresConsultation: false, aiCanAutoBook: true  },
];
