import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MoreHorizontal, Mail, Phone, Trash2 } from "lucide-react";
import { CreateDialog } from "@/components/CreateDialog";
import { customersApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function CustomersPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: customers = [], isLoading } = useQuery({ queryKey: ["customers"], queryFn: customersApi.list });

  const createMutation = useMutation({
    mutationFn: customersApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      setOpen(false);
      toast({ title: "Customer created successfully" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: customersApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast({ title: "Customer deleted" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      name: fd.get("name") as string,
      email: fd.get("email") as string,
      phone: fd.get("phone") as string,
      gstin: fd.get("gstin") as string,
      billing_address: fd.get("billing_address") as string,
      state: fd.get("state") as string,
    });
  };

  const filtered = customers.filter((c: any) => c.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader title="Customers" subtitle="Manage your customer database">
        <CreateDialog title="New Customer" buttonLabel="New Customer" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2"><Label>Name *</Label><Input name="name" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Email</Label><Input name="email" type="email" /></div>
              <div className="space-y-2"><Label>Phone</Label><Input name="phone" /></div>
            </div>
            <div className="space-y-2"><Label>GSTIN</Label><Input name="gstin" /></div>
            <div className="space-y-2"><Label>State</Label><Input name="state" /></div>
            <div className="space-y-2"><Label>Billing Address</Label><Input name="billing_address" /></div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Customer"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search customers..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No customers found. Create your first customer.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Name</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Contact</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">GSTIN</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Outstanding</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c: any) => (
                  <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3"><p className="font-medium text-card-foreground">{c.name}</p></td>
                    <td className="px-5 py-3">
                      <div className="space-y-0.5">
                        {c.email && <p className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3" /> {c.email}</p>}
                        {c.phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" /> {c.phone}</p>}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs font-mono text-muted-foreground">{c.gstin || "—"}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{Number(c.outstanding_balance).toLocaleString()}</td>
                    <td className="px-5 py-3"><StatusBadge status={c.is_active ? "Active" : "Inactive"} /></td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                        if (confirm("Delete this customer?")) deleteMutation.mutate(c.id);
                      }}>
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
