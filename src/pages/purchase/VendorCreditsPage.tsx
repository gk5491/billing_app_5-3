import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { CreateDialog } from "@/components/CreateDialog";
import { vendorCreditsApi, vendorsApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineItemsForm, emptyLineItem } from "@/components/LineItemsForm";
import type { LineItem } from "@/components/LineItemsForm";

export default function VendorCreditsPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedVendor, setSelectedVendor] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([emptyLineItem()]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: credits = [], isLoading } = useQuery({ queryKey: ["vendor_credits"], queryFn: vendorCreditsApi.list });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: vendorsApi.list });

  const createMutation = useMutation({
    mutationFn: ({ vc, items }: any) => vendorCreditsApi.create(vc, items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["vendor_credits"] });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      setOpen(false); setLineItems([emptyLineItem()]); setSelectedVendor("");
      toast({ title: "Vendor credit created" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const validItems = lineItems.filter(li => li.item_id);
    const subtotal = validItems.reduce((s, li) => s + li.amount, 0);
    const taxTotal = validItems.reduce((s, li) => s + li.tax_amount, 0);
    createMutation.mutate({
      vc: { vendor_id: selectedVendor, reason: fd.get("reason") as string, subtotal, tax_amount: taxTotal, total: subtotal + taxTotal },
      items: validItems,
    });
  };

  const filtered = credits.filter((vc: any) =>
    vc.document_number?.toLowerCase().includes(search.toLowerCase()) ||
    vc.vendors?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Vendor Credits" subtitle="Manage vendor credit notes">
        <CreateDialog title="New Vendor Credit" buttonLabel="New Vendor Credit" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Vendor *</Label>
              <Select value={selectedVendor} onValueChange={setSelectedVendor}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendors.map((v: any) => (<SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Reason</Label><Input name="reason" /></div>
            <LineItemsForm lineItems={lineItems} setLineItems={setLineItems} rateField="purchase_rate" />
            <Button type="submit" className="w-full" disabled={createMutation.isPending || !selectedVendor}>
              {createMutation.isPending ? "Creating..." : "Create Vendor Credit"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search vendor credits..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No vendor credits yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Credit #</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Vendor</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Total</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((vc: any) => (
                  <tr key={vc.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 font-medium text-primary">{vc.document_number}</td>
                    <td className="px-5 py-3 text-card-foreground">{vc.vendors?.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{vc.date}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{Number(vc.total).toLocaleString()}</td>
                    <td className="px-5 py-3"><StatusBadge status={vc.status} /></td>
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
