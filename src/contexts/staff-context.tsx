import { createContext, useContext, useState, useEffect } from "react";
import type { StaffMember } from "@/data/staff";
import { useAuth } from "@/contexts/auth-context";

interface StaffContextValue {
  staff: StaffMember[];
  addStaff: (member: StaffMember) => void;
  updateStaff: (member: StaffMember) => void;
  deleteStaff: (id: number) => void;
}

const StaffContext = createContext<StaffContextValue | null>(null);

function staffKey(userId: string): string {
  return `staff-${userId}`;
}

export function StaffProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const userId = user!.id; // safe — StaffProvider only mounts inside AuthenticatedApp

  const [staff, setStaff] = useState<StaffMember[]>(() => {
    try {
      const raw = localStorage.getItem(staffKey(userId));
      return raw ? (JSON.parse(raw) as StaffMember[]) : [];
    } catch {
      return [];
    }
  });

  // Persist whenever staff changes
  useEffect(() => {
    localStorage.setItem(staffKey(userId), JSON.stringify(staff));
  }, [staff, userId]);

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
