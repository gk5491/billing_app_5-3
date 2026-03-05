import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { CreateDialog } from "@/components/CreateDialog";
import { creditNotesApi, customersApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LineItemsForm, emptyLineItem } from "@/components/LineItemsForm";
import type { LineItem } from "@/components/LineItemsForm";

export default function CreditNotesPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [lineItems, setLineItems] = useState<LineItem[]>([emptyLineItem()]);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: creditNotes = [], isLoading } = useQuery({ queryKey: ["credit_notes"], queryFn: creditNotesApi.list });
  const { data: customers = [] } = useQuery({ queryKey: ["customers"], queryFn: customersApi.list });

  const createMutation = useMutation({
    mutationFn: ({ cn, items }: any) => creditNotesApi.create(cn, items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["credit_notes"] });
      queryClient.invalidateQueries({ queryKey: ["items"] });
      setOpen(false); setLineItems([emptyLineItem()]); setSelectedCustomer("");
      toast({ title: "Credit note created" });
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
      cn: { customer_id: selectedCustomer, reason: fd.get("reason") as string, subtotal, tax_amount: taxTotal, total: subtotal + taxTotal },
      items: validItems,
    });
  };

  const filtered = creditNotes.filter((cn: any) =>
    cn.document_number?.toLowerCase().includes(search.toLowerCase()) ||
    cn.customers?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Credit Notes" subtitle="Issue credit notes for returns">
        <CreateDialog title="New Credit Note" buttonLabel="New Credit Note" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Customer *</Label>
              <Select value={selectedCustomer} onValueChange={setSelectedCustomer}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>{customers.map((c: any) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Reason</Label><Input name="reason" /></div>
            <LineItemsForm lineItems={lineItems} setLineItems={setLineItems} />
            <Button type="submit" className="w-full" disabled={createMutation.isPending || !selectedCustomer}>
              {createMutation.isPending ? "Creating..." : "Create Credit Note"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search credit notes..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No credit notes yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Credit Note #</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Customer</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Total</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((cn: any) => (
                  <tr key={cn.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 font-medium text-primary">{cn.document_number}</td>
                    <td className="px-5 py-3 text-card-foreground">{cn.customers?.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{cn.date}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{Number(cn.total).toLocaleString()}</td>
                    <td className="px-5 py-3"><StatusBadge status={cn.status} /></td>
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
