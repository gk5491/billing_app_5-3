import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { recurringBillsApi, vendorsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { StatusBadge } from "@/components/StatusBadge";

export default function RecurringBillsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ vendor_id: "", frequency: "monthly", total: "" });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["recurring_bills"],
    queryFn: () => recurringBillsApi.list(),
  });

  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: vendorsApi.list });

  const createMut = useMutation({
    mutationFn: () => recurringBillsApi.create({
      vendor_id: form.vendor_id,
      frequency: form.frequency,
      total: Number(form.total) || 0,
      subtotal: Number(form.total) || 0,
      next_bill_date: new Date().toISOString().split("T")[0],
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["recurring_bills"] }); setOpen(false); toast({ title: "Created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => recurringBillsApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recurring_bills"] }),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-foreground">Recurring Bills</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4 mr-1" /> New</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Recurring Bill</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={form.vendor_id} onValueChange={(v) => setForm({ ...form, vendor_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select Vendor" /></SelectTrigger>
                <SelectContent>{vendors.map((v: any) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value={form.frequency} onValueChange={(v) => setForm({ ...form, frequency: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
              <Input placeholder="Amount" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
              <Button onClick={() => createMut.mutate()} disabled={!form.vendor_id} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Vendor</TableHead><TableHead>Frequency</TableHead><TableHead>Next Date</TableHead>
            <TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead></TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {isLoading ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow> :
            records.length === 0 ? <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No recurring bills</TableCell></TableRow> :
            records.map((r: any) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.vendors?.name}</TableCell>
                <TableCell className="capitalize">{r.frequency}</TableCell>
                <TableCell>{r.next_bill_date || r.nextBillDate}</TableCell>
                <TableCell>₹{Number(r.total).toLocaleString()}</TableCell>
                <TableCell><StatusBadge status={r.is_active || r.isActive ? "confirmed" : "cancelled"} /></TableCell>
                <TableCell><Button variant="ghost" size="icon" onClick={() => deleteMut.mutate(r.id)}><Trash2 className="w-4 h-4 text-destructive" /></Button></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
