import { useEffect } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { 
  useGetBusinessProfile, 
  useUpsertBusinessProfile,
  getGetBusinessProfileQueryKey
} from "@workspace/api-client-react";
import type { BusinessProfileInput } from "@workspace/api-client-react";

const formSchema = z.object({
  businessName: z.string().min(1, "Business name is required"),
  businessType: z.string().min(1, "Business type is required"),
  ownerName: z.string().min(1, "Owner name is required"),
  phone: z.string().min(1, "Phone number is required"),
  email: z.string().email("Invalid email address"),
  website: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  openingHours: z.object({
    monday: z.string().optional().nullable(),
    tuesday: z.string().optional().nullable(),
    wednesday: z.string().optional().nullable(),
    thursday: z.string().optional().nullable(),
    friday: z.string().optional().nullable(),
    saturday: z.string().optional().nullable(),
    sunday: z.string().optional().nullable(),
  }).optional(),
});

type FormValues = z.infer<typeof formSchema>;

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

export default function BusinessProfile() {
  const { toast } = useToast();
  
  const { data: profile, isLoading } = useGetBusinessProfile({ 
    query: { queryKey: getGetBusinessProfileQueryKey() } 
  });
  
  const upsertProfile = useUpsertBusinessProfile();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      businessName: "",
      businessType: "",
      ownerName: "",
      phone: "",
      email: "",
      website: "",
      address: "",
      openingHours: {
        monday: "",
        tuesday: "",
        wednesday: "",
        thursday: "",
        friday: "",
        saturday: "",
        sunday: "",
      }
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        businessName: profile.businessName,
        businessType: profile.businessType,
        ownerName: profile.ownerName,
        phone: profile.phone,
        email: profile.email,
        website: profile.website || "",
        address: profile.address || "",
        openingHours: profile.openingHours || {
          monday: "", tuesday: "", wednesday: "", thursday: "", friday: "", saturday: "", sunday: ""
        }
      });
    }
  }, [profile, form]);

  const onSubmit = (values: FormValues) => {
    // Transform to input type
    const input: BusinessProfileInput = {
      ...values,
      website: values.website || undefined,
      address: values.address || undefined,
      openingHours: values.openingHours as any
    };

    upsertProfile.mutate({ data: input }, {
      onSuccess: () => {
        toast({
          title: "Profile saved",
          description: "Your business profile has been updated successfully.",
        });
      },
      onError: () => {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to save profile. Please try again.",
        });
      }
    });
  };

  if (isLoading) {
    return <PageContainer><div className="py-16 text-center text-muted-foreground">Loading profile...</div></PageContainer>;
  }

  return (
    <PageContainer>
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Business Profile</h1>
        <p className="text-muted-foreground mt-2">
          Manage your business information and operating hours. The AI receptionist will use this knowledge.
        </p>
      </div>

      <Card className="border-none shadow-sm">
        <CardHeader>
          <CardTitle>Business Details</CardTitle>
          <CardDescription>Core information about your business</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              
              <div className="grid gap-6 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Acme Corp" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="businessType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Type</FormLabel>
                      <FormControl>
                        <Input placeholder="Dental Clinic, Salon, etc." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="ownerName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Owner Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Jane Doe" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input placeholder="(555) 123-4567" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="contact@acme.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="https://acme.com" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="123 Main St..." 
                        className="resize-none"
                        {...field} 
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="pt-6 border-t">
                <h3 className="text-lg font-medium mb-4">Opening Hours</h3>
                <div className="space-y-4">
                  {DAYS.map((day) => (
                    <FormField
                      key={day}
                      control={form.control}
                      name={`openingHours.${day}`}
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-4 space-y-0">
                          <FormLabel className="w-24 capitalize">{day}</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="9:00 AM - 5:00 PM" 
                              className="max-w-xs"
                              {...field} 
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t flex justify-end">
                <Button 
                  type="submit" 
                  size="lg" 
                  disabled={upsertProfile.isPending}
                  className="px-8"
                >
                  {upsertProfile.isPending ? "Saving..." : "Save Business Profile"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
    </PageContainer>
  );
}
