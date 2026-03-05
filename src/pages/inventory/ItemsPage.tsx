import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PageHeader, DataToolbar } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2 } from "lucide-react";
import { CreateDialog } from "@/components/CreateDialog";
import { itemsApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export default function ItemsPage() {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: items = [], isLoading } = useQuery({ queryKey: ["items"], queryFn: itemsApi.list });

  const createMutation = useMutation({
    mutationFn: itemsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      setOpen(false);
      toast({ title: "Item created successfully" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: itemsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items"] });
      toast({ title: "Item deleted" });
    },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    createMutation.mutate({
      name: fd.get("name") as string,
      sku: fd.get("sku") as string,
      hsn_code: fd.get("hsn_code") as string,
      category: fd.get("category") as string,
      unit: (fd.get("unit") as string) || "pcs",
      purchase_rate: Number(fd.get("purchase_rate")) || 0,
      selling_rate: Number(fd.get("selling_rate")) || 0,
      opening_stock: Number(fd.get("opening_stock")) || 0,
      reorder_level: Number(fd.get("reorder_level")) || 10,
    });
  };

  const filtered = items.filter((i: any) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <PageHeader title="Items" subtitle="Manage inventory items and stock">
        <CreateDialog title="New Item" buttonLabel="New Item" open={open} onOpenChange={setOpen}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2"><Label>Item Name *</Label><Input name="name" required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>SKU</Label><Input name="sku" /></div>
              <div className="space-y-2"><Label>HSN Code</Label><Input name="hsn_code" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Category</Label><Input name="category" /></div>
              <div className="space-y-2"><Label>Unit</Label><Input name="unit" placeholder="pcs" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Purchase Rate</Label><Input name="purchase_rate" type="number" step="0.01" /></div>
              <div className="space-y-2"><Label>Selling Rate</Label><Input name="selling_rate" type="number" step="0.01" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Opening Stock</Label><Input name="opening_stock" type="number" /></div>
              <div className="space-y-2"><Label>Reorder Level</Label><Input name="reorder_level" type="number" defaultValue="10" /></div>
            </div>
            <Button type="submit" className="w-full" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Creating..." : "Create Item"}
            </Button>
          </form>
        </CreateDialog>
      </PageHeader>
      <DataToolbar searchPlaceholder="Search items..." onSearch={setSearch} />

      <div className="bg-card rounded-lg border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground">No items found. Create your first item.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Item Name</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">SKU</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">HSN</th>
                  <th className="text-left px-5 py-3 text-xs font-medium text-muted-foreground">Category</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Stock</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Rate</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground">Value</th>
                  <th className="text-right px-5 py-3 text-xs font-medium text-muted-foreground"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item: any) => (
                  <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/30 transition-colors">
                    <td className="px-5 py-3 font-medium text-card-foreground">{item.name}</td>
                    <td className="px-5 py-3 font-mono text-xs text-muted-foreground">{item.sku || "—"}</td>
                    <td className="px-5 py-3 text-muted-foreground">{item.hsn_code || "—"}</td>
                    <td className="px-5 py-3 text-muted-foreground">{item.category || "—"}</td>
                    <td className="px-5 py-3 text-right">
                      <span className={`font-medium ${Number(item.current_stock) <= Number(item.reorder_level) ? "text-destructive" : "text-card-foreground"}`}>
                        {Number(item.current_stock)} {item.unit}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right text-card-foreground">₹{Number(item.selling_rate).toLocaleString()}</td>
                    <td className="px-5 py-3 text-right font-medium text-card-foreground">₹{(Number(item.current_stock) * Number(item.selling_rate)).toLocaleString()}</td>
                    <td className="px-5 py-3 text-right">
                      <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => {
                        if (confirm("Delete this item?")) deleteMutation.mutate(item.id);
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
