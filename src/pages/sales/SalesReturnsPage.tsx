import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { salesReturnsApi, customersApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { StatusBadge } from "@/components/StatusBadge";

export default function SalesReturnsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customer_id: "", total: "", reason: "" });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["sales_returns"],
    queryFn: () => salesReturnsApi.list(),
  });

  const { data: customers = [] } = useQuery({ queryKey: ["customers"], queryFn: customersApi.list });

  const createMut = useMutation({
    mutationFn: () => salesReturnsApi.create({
      document_number: `SR-${Date.now()}`,
      customer_id: form.customer_id,
      total: Number(form.total) || 0,
      subtotal: Number(form.total) || 0,
      reason: form.reason,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["sales_returns"] }); setOpen(false); toast({ title: "Created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-foreground">Sales Returns</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4 mr-1" /> New Return</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Sales Return</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select Customer" /></SelectTrigger>
                <SelectContent>{customers.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Amount" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
              <Input placeholder="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              <Button onClick={() => createMut.mutate()} disabled={!form.customer_id} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Number</TableHead><TableHead>Customer</TableHead><TableHead>Date</TableHead>
            <TableHead>Amount</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow> :
            records.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No sales returns</TableCell></TableRow> :
            records.map((r: any) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.document_number || r.documentNumber}</TableCell>
                <TableCell>{r.customers?.name}</TableCell>
                <TableCell>{r.date}</TableCell>
                <TableCell>₹{Number(r.total).toLocaleString()}</TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
