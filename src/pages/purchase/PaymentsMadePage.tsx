import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreateDialog } from "@/components/CreateDialog";
import { paymentsMadeApi, vendorsApi, billsApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PaymentsMadePage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedVendor, setSelectedVendor] = useState("");
  const [selectedBill, setSelectedBill] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: payments = [], isLoading } = useQuery({ queryKey: ["payments_made"], queryFn: paymentsMadeApi.list });
  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: vendorsApi.list });
  const { data: bills = [] } = useQuery({ queryKey: ["bills"], queryFn: billsApi.list });

  const unpaidBills = bills.filter((b: any) => b.vendor_id === selectedVendor && Number(b.balance_due) > 0);

  const createMutation = useMutation({
    mutationFn: paymentsMadeApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments_made"] });
      queryClient.invalidateQueries({ queryKey: ["bills"] });
      setOpen(false); setSelectedVendor(""); setSelectedBill("");
      toast({ title: "Payment recorded" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      vendor_id: selectedVendor,
      bill_id: selectedBill || undefined,
      amount: Number(fd.get("amount")),
      payment_mode: (fd.get("payment_mode") as string) || "bank_transfer",
      reference_number: fd.get("reference_number") as string,
      notes: fd.get("notes") as string,
    });
  };

  const filtered = payments.filter((p: any) =>
    p.payment_number?.toLowerCase().includes(search.toLowerCase()) ||
    p.vendors?.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Payments Made" subtitle="Track vendor payments">
        <CreateDialog title="Record Payment" buttonLabel="New Payment" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Vendor *</Label>
              <Select value={selectedVendor} onValueChange={(v) => { setSelectedVendor(v); setSelectedBill(""); }}>
                <SelectTrigger><SelectValue placeholder="Select vendor" /></SelectTrigger>
                <SelectContent>{vendors.map((v: any) => (<SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>))}</SelectContent>
              </Select>
            </div>
            {unpaidBills.length > 0 && (
              <div className="space-y-2">
                <Label>Against Bill</Label>
                <Select value={selectedBill} onValueChange={setSelectedBill}>
                  <SelectTrigger><SelectValue placeholder="Select bill (optional)" /></SelectTrigger>
                  <SelectContent>
                    {unpaidBills.map((b: any) => (
                      <SelectItem key={b.id} value={b.id}>{b.document_number} — ₹{Number(b.balance_due).toLocaleString()} due</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2"><Label>Amount *</Label><Input name="amount" type="number" step="0.01" required /></div>
            <div className="space-y-2"><Label>Payment Mode</Label><Input name="payment_mode" placeholder="bank_transfer / cash / upi" /></div>
            <div className="space-y-2"><Label>Reference Number</Label><Input name="reference_number" /></div>
            <div className="space-y-2"><Label>Notes</Label><Input name="notes" /></div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending || !selectedVendor}>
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
          <div className="p-12 text-center text-muted-foreground">No payments made yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Payment #</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Vendor</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Date</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Bill</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Amount</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Mode</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p: any) => (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 font-medium text-primary">{p.payment_number}</td>
                    <td className="px-5 py-3 text-card-foreground">{p.vendors?.name}</td>
                    <td className="px-5 py-3 text-muted-foreground">{p.date}</td>
                    <td className="px-5 py-3 text-muted-foreground">{p.bills?.document_number || "—"}</td>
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
