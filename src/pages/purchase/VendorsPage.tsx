import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, Mail, Phone } from "lucide-react";
import { CreateDialog } from "@/components/CreateDialog";
import { vendorsApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function VendorsPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: vendors = [], isLoading } = useQuery({ queryKey: ["vendors"], queryFn: vendorsApi.list });

  const createMutation = useMutation({
    mutationFn: vendorsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendors"] });
      setOpen(false);
      toast({ title: "Vendor created successfully" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: vendorsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendors"] });
      toast({ title: "Vendor deleted" });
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
      address: fd.get("address") as string,
      state: fd.get("state") as string,
    });
  };

  const filtered = vendors.filter((v: any) => v.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Manage vendor database">
        <CreateDialog title="New Vendor" buttonLabel="New Vendor" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2"><Label>Name *</Label><Input name="name" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Email</Label><Input name="email" type="email" /></div>
              <div className="space-y-2"><Label>Phone</Label><Input name="phone" /></div>
            </div>
            <div className="space-y-2"><Label>GSTIN</Label><Input name="gstin" /></div>
            <div className="space-y-2"><Label>State</Label><Input name="state" /></div>
            <div className="space-y-2"><Label>Address</Label><Input name="address" /></div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Vendor"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search vendors..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No vendors found. Create your first vendor.</div>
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
                {filtered.map((v: any) => (
                  <tr key={v.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3"><p className="font-medium text-card-foreground">{v.name}</p></td>
                    <td className="px-5 py-3">
                      <div className="space-y-0.5">
                        {v.email && <p className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3" /> {v.email}</p>}
                        {v.phone && <p className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3" /> {v.phone}</p>}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-xs font-mono text-muted-foreground">{v.gstin || "—"}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{Number(v.outstanding_balance).toLocaleString()}</td>
                    <td className="px-5 py-3"><StatusBadge status={v.is_active ? "Active" : "Inactive"} /></td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                        if (confirm("Delete this vendor?")) deleteMutation.mutate(v.id);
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
