import { createContext, useContext, useState } from "react";
import { DEMO_STAFF, StaffMember } from "@/data/staff";

interface StaffContextValue {
  staff: StaffMember[];
  addStaff: (member: StaffMember) => void;
  updateStaff: (member: StaffMember) => void;
  deleteStaff: (id: number) => void;
}

const StaffContext = createContext<StaffContextValue | null>(null);

export function StaffProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<StaffMember[]>(DEMO_STAFF);

  const addStaff = (member: StaffMember) =>
    setStaff(prev => [...prev, member]);

  const updateStaff = (member: StaffMember) =>
    setStaff(prev => prev.map(m => (m.id === member.id ? member : m)));

  const deleteStaff = (id: number) =>
    setStaff(prev => prev.filter(m => m.id !== id));

  return (
    <StaffContext.Provider value={{ staff, addStaff, updateStaff, deleteStaff }}>
      {children}
    </StaffContext.Provider>
  );
}

export function useStaff(): StaffContextValue {
  const ctx = useContext(StaffContext);
  if (!ctx) throw new Error("useStaff must be used within StaffProvider");
  return ctx;
}
