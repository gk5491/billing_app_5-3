import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { purchaseReturnsApi, vendorsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { StatusBadge } from "@/components/StatusBadge";

export default function PurchaseReturnsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ vendor_id: "", total: "", reason: "" });

  const { data: records = [], isLoading } = useQuery({
    queryKey: ["purchase_returns"],
    queryFn: () => purchaseReturnsApi.list(),
  });

  const { data: vendors = [] } = useQuery({ queryKey: ["vendors"], queryFn: vendorsApi.list });

  const createMut = useMutation({
    mutationFn: () => purchaseReturnsApi.create({
      document_number: `PR-${Date.now()}`,
      vendor_id: form.vendor_id,
      total: Number(form.total) || 0,
      subtotal: Number(form.total) || 0,
      reason: form.reason,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["purchase_returns"] }); setOpen(false); toast({ title: "Created" }); },
    onError: (e: any) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-foreground">Purchase Returns</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild><Button size="sm"><Plus className="w-4 h-4 mr-1" /> New Return</Button></DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>New Purchase Return</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <Select value={form.vendor_id} onValueChange={(v) => setForm({ ...form, vendor_id: v })}>
                <SelectTrigger><SelectValue placeholder="Select Vendor" /></SelectTrigger>
                <SelectContent>{vendors.map((v: any) => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
              </Select>
              <Input placeholder="Amount" type="number" value={form.total} onChange={(e) => setForm({ ...form, total: e.target.value })} />
              <Input placeholder="Reason" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              <Button onClick={() => createMut.mutate()} disabled={!form.vendor_id} className="w-full">Create</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader><TableRow>
            <TableHead>Number</TableHead><TableHead>Vendor</TableHead><TableHead>Date</TableHead>
            <TableHead>Amount</TableHead><TableHead>Status</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {isLoading ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow> :
            records.length === 0 ? <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No purchase returns</TableCell></TableRow> :
            records.map((r: any) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.document_number || r.documentNumber}</TableCell>
                <TableCell>{r.vendors?.name}</TableCell>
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
