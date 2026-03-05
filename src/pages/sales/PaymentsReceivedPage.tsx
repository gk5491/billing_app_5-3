import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateDialog } from "@/components/CreateDialog";
import { paymentsReceivedApi, customersApi, invoicesApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PaymentsReceivedPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: payments = [], isLoading } = useQuery({ queryKey: ["payments_received"], queryFn: paymentsReceivedApi.list });
  const { data: customers = [] } = useQuery({ queryKey: ["customers"], queryFn: customersApi.list });
  const { data: invoices = [] } = useQuery({ queryKey: ["invoices"], queryFn: invoicesApi.list });

  const unpaidInvoices = invoices.filter((inv: any) => inv.customer_id === selectedCustomer && Number(inv.balance_due) > 0);

  const createMutation = useMutation({
    mutationFn: paymentsReceivedApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments_received"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      setOpen(false); setSelectedCustomer(""); setSelectedInvoice("");
      toast({ title: "Payment recorded" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      customer_id: selectedCustomer,
      invoice_id: selectedInvoice || undefined,
      amount: Number(fd.get("amount")),
      payment_mode: (fd.get("payment_mode") as string) || "cash",
      reference_number: fd.get("reference_number") as string,
      notes: fd.get("notes") as string,
    });
  };

  const filtered = payments.filter((p: any) =>
    p.payment_number?.toLowerCase().includes(search.toLowerCase()) ||
    p.customers?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Payments Received" subtitle="Record customer payments">
        <CreateDialog title="Record Payment" buttonLabel="New Payment" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Customer *</Label>
              <Select value={selectedCustomer} onValueChange={(v) => { setSelectedCustomer(v); setSelectedInvoice(""); }}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>{customers.map((c: any) => (<SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            {unpaidInvoices.length > 0 && (
              <div className="space-y-2">
                <Label>Against Invoice</Label>
                <Select value={selectedInvoice} onValueChange={setSelectedInvoice}>
                  <SelectTrigger><SelectValue placeholder="Select invoice (optional)" /></SelectTrigger>
                  <SelectContent>
                    {unpaidInvoices.map((inv: any) => (
                      <SelectItem key={inv.id} value={inv.id}>{inv.document_number} — ₹{Number(inv.balance_due).toLocaleString()} due</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2"><Label>Amount *</Label><Input name="amount" type="number" step="0.01" required /></div>
            <div className="space-y-2"><Label>Payment Mode</Label><Input name="payment_mode" placeholder="cash / bank_transfer / upi" /></div>
            <div className="space-y-2"><Label>Reference Number</Label><Input name="reference_number" /></div>
            <div className="space-y-2"><Label>Notes</Label><Input name="notes" /></div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending || !selectedCustomer}>
              {createMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search payments..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No payments received yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Payment #</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Customer</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Invoice</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Mode</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p: any) => (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 font-medium text-primary">{p.payment_number}</td>
                    <td className="px-5 py-3 text-card-foreground">{p.customers?.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{p.date}</td>
                    <td className="px-5 py-3 text-muted-foreground">{p.invoices?.document_number || "—"}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{Number(p.amount).toLocaleString()}</td>
                    <td className="px-5 py-3 text-muted-foreground capitalize">{p.payment_mode?.replace("_", " ")}</td>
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
