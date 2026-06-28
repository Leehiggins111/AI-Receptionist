import { useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Pencil, Trash2, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

// ─── Local Service type ───────────────────────────────────────────────────────

export interface Service {
  id: number;
  name: string;
  price: number;
  durationMinutes: number;
  description?: string;
  requiresConsultation: boolean;
  requiresDeposit: boolean;
  aiCanAutoBook: boolean;
}

// ─── Demo seed data ───────────────────────────────────────────────────────────

const DEMO_SERVICES: Omit<Service, "id">[] = [
  { name: "Dry Cut",          price: 25,  durationMinutes:  30, requiresConsultation: false, requiresDeposit: false, aiCanAutoBook: true  },
  { name: "Cut & Blow Dry",   price: 40,  durationMinutes:  60, requiresConsultation: false, requiresDeposit: false, aiCanAutoBook: true  },
  { name: "Kids Cut",         price: 15,  durationMinutes:  30, requiresConsultation: false, requiresDeposit: false, aiCanAutoBook: true  },
  { name: "Full Colour",      price: 95,  durationMinutes: 180, requiresConsultation: true,  requiresDeposit: true,  aiCanAutoBook: false },
  { name: "Highlights",       price: 90,  durationMinutes: 150, requiresConsultation: true,  requiresDeposit: true,  aiCanAutoBook: false },
  { name: "Balayage",         price: 120, durationMinutes: 180, requiresConsultation: true,  requiresDeposit: true,  aiCanAutoBook: false },
];

const LS_KEY = "services";

function loadFromStorage(): Service[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    // Validate: must be an array of objects with at least id and name
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (s): s is Service =>
        s !== null &&
        typeof s === "object" &&
        typeof s.id === "number" &&
        typeof s.name === "string",
    );
  } catch {
    return [];
  }
}

function saveToStorage(services: Service[]): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(services));
  } catch {
    // quota exceeded or private mode — silently ignore
  }
}

function nextId(services: Service[]): number {
  return services.length === 0 ? 1 : Math.max(...services.map((s) => s.id)) + 1;
}

// ─── Form schema ──────────────────────────────────────────────────────────────

const formSchema = z.object({
  name: z.string().min(1, "Service name is required"),
  price: z.coerce.number().min(0, "Price must be at least 0"),
  durationMinutes: z.coerce.number().min(1, "Duration must be at least 1 minute"),
  description: z.string().optional(),
  requiresConsultation: z.boolean().default(false),
  requiresDeposit: z.boolean().default(false),
  aiCanAutoBook: z.boolean().default(true),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_FORM: FormValues = {
  name: "",
  price: 0,
  durationMinutes: 30,
  description: "",
  requiresConsultation: false,
  requiresDeposit: false,
  aiCanAutoBook: true,
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ServicesPage() {
  const { toast } = useToast();

  const [services, setServices] = useState<Service[]>(loadFromStorage);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<Service | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_FORM,
  });

  // ── Helpers ──────────────────────────────────────────────────────────────

  function persist(updated: Service[]) {
    setServices(updated);
    saveToStorage(updated);
  }

  function openCreateDialog() {
    setEditingService(null);
    form.reset(EMPTY_FORM);
    setIsDialogOpen(true);
  }

  function openEditDialog(service: Service) {
    setEditingService(service);
    form.reset({
      name: service.name,
      price: service.price,
      durationMinutes: service.durationMinutes,
      description: service.description ?? "",
      requiresConsultation: service.requiresConsultation,
      requiresDeposit: service.requiresDeposit,
      aiCanAutoBook: service.aiCanAutoBook,
    });
    setIsDialogOpen(true);
  }

  function openDeleteDialog(service: Service) {
    setServiceToDelete(service);
    setIsDeleteDialogOpen(true);
  }

  function closeDialog() {
    setIsDialogOpen(false);
    setEditingService(null);
    form.reset(EMPTY_FORM);
  }

  // ── CRUD ─────────────────────────────────────────────────────────────────

  function onSubmit(values: FormValues) {
    if (editingService) {
      const updated = services.map((s) =>
        s.id === editingService.id ? { ...s, ...values } : s,
      );
      persist(updated);
      toast({ title: "Service updated" });
    } else {
      const newService: Service = { id: nextId(services), ...values };
      persist([...services, newService]);
      toast({ title: "Service created" });
    }
    closeDialog();
  }

  function handleDelete() {
    if (!serviceToDelete) return;
    persist(services.filter((s) => s.id !== serviceToDelete.id));
    toast({ title: "Service deleted" });
    setIsDeleteDialogOpen(false);
    setServiceToDelete(null);
  }

  function handleSeedData() {
    const seeded: Service[] = DEMO_SERVICES.map((s, i) => ({
      id: nextId(services) + i,
      ...s,
    }));
    persist([...services, ...seeded]);
    toast({ title: "Demo data added", description: "6 hair salon services have been added." });
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <PageContainer>
    <div className="space-y-6">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Services</h2>
          <p className="text-muted-foreground">
            Manage the services your business offers
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={handleSeedData}>
            <Sparkles className="mr-2 h-4 w-4" />
            Seed Demo Data
          </Button>
          <Button onClick={openCreateDialog} className="bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus className="mr-2 h-4 w-4" /> Add Service
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {services.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <Sparkles className="h-6 w-6 text-primary" />
              </div>
              <h3 className="text-lg font-semibold mb-2">No services yet</h3>
              <p className="text-muted-foreground max-w-sm mb-6">
                Add your first service to let the AI receptionist start booking appointments for you.
              </p>
              <Button onClick={openCreateDialog}>Add your first service</Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service Name</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Requires Consultation</TableHead>
                  <TableHead>Requires Deposit</TableHead>
                  <TableHead>AI Can Auto Book</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((service) => (
                  <TableRow key={service.id}>
                    <TableCell className="font-medium">{service.name}</TableCell>
                    <TableCell>
                      {new Intl.NumberFormat("en-GB", {
                        style: "currency",
                        currency: "GBP",
                      }).format(service.price)}
                    </TableCell>
                    <TableCell>{service.durationMinutes} min</TableCell>
                    <TableCell>
                      <Badge variant={service.requiresConsultation ? "default" : "secondary"} className={service.requiresConsultation ? "bg-green-500 hover:bg-green-600 text-white" : "bg-muted text-muted-foreground"}>
                        {service.requiresConsultation ? "Yes" : "No"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={service.requiresDeposit ? "default" : "secondary"} className={service.requiresDeposit ? "bg-green-500 hover:bg-green-600 text-white" : "bg-muted text-muted-foreground"}>
                        {service.requiresDeposit ? "Yes" : "No"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={service.aiCanAutoBook ? "default" : "secondary"} className={service.aiCanAutoBook ? "bg-green-500 hover:bg-green-600 text-white" : "bg-muted text-muted-foreground"}>
                        {service.aiCanAutoBook ? "Yes" : "No"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEditDialog(service)}>
                          <Pencil className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          onClick={() => openDeleteDialog(service)}
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* ── Add / Edit dialog ──────────────────────────────────────────────── */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingService ? "Edit Service" : "Add Service"}</DialogTitle>
            <DialogDescription>
              {editingService
                ? "Make changes to your service here."
                : "Add a new service to your business offerings."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Service Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. Haircut" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Price (£)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" placeholder="50.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="durationMinutes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duration (minutes)</FormLabel>
                      <FormControl>
                        <Input type="number" step="1" placeholder="45" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Brief description of the service..."
                        className="resize-none"
                        {...field}
                        value={field.value ?? ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="space-y-4 pt-2">
                <FormField
                  control={form.control}
                  name="requiresConsultation"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                      <div className="space-y-0.5">
                        <FormLabel>Requires Consultation</FormLabel>
                        <FormDescription>Client must have a consultation first</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="requiresDeposit"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                      <div className="space-y-0.5">
                        <FormLabel>Requires Deposit</FormLabel>
                        <FormDescription>Client must pay a deposit to book</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="aiCanAutoBook"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm">
                      <div className="space-y-0.5">
                        <FormLabel>AI Can Auto Book</FormLabel>
                        <FormDescription>Allow the AI receptionist to book this directly</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={closeDialog}>Cancel</Button>
                <Button type="submit">{editingService ? "Save Changes" : "Create Service"}</Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirmation ────────────────────────────────────────────── */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{serviceToDelete?.name}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </PageContainer>
  );
}
