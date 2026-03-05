import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { salesOrdersApi } from "@/lib/api";
import { DocumentDetailView } from "@/components/DocumentDetailView";
import { useToast } from "@/hooks/use-toast";

export default function SalesOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: order, isLoading } = useQuery({
    queryKey: ["sales_order", id],
    queryFn: () => salesOrdersApi.get(id!),
    enabled: !!id,
  });

  const updateStatusMutation = useMutation({
    mutationFn: (status: string) => salesOrdersApi.updateStatus(id!, status),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sales_order", id] }); toast({ title: "Status updated" }); },
  });

  const deleteMutation = useMutation({
    mutationFn: () => salesOrdersApi.delete(id!),
    onSuccess: () => { toast({ title: "Deleted" }); navigate("/sales/orders"); },
  });

  const convertToInv = useMutation({
    mutationFn: () => salesOrdersApi.convertToInvoice(id!),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sales_order", id] }); toast({ title: "Converted to Invoice" }); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const convertToDC = useMutation({
    mutationFn: () => salesOrdersApi.convertToDeliveryChallan(id!),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["sales_order", id] }); toast({ title: "Delivery Challan created" }); },
    onError: (err: any) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const items = (order?.sales_order_items || order?.salesOrderItems || []).map((li: any) => ({
    name: li.items?.name || li.description || "",
    hsn: li.items?.hsn_code || li.items?.hsnCode || "",
    quantity: Number(li.quantity), rate: Number(li.rate),
    amount: Number(li.amount), taxAmount: Number(li.tax_amount || li.taxAmount),
  }));

  const convertActions = order?.status !== "converted" && order?.status !== "cancelled" ? [
    { label: "→ Invoice", onClick: () => convertToInv.mutate() },
    { label: "→ Delivery Challan", onClick: () => convertToDC.mutate() },
  ] : [];

  return (
    <DocumentDetailView
      title="Sales Order" document={order} partyLabel="Customer"
      partyName={order?.customers?.name || ""}
      partyGstin={order?.customers?.gstin}
      partyAddress={order?.customers?.billing_address || order?.customers?.billingAddress}
      items={items}
      subtotal={Number(order?.subtotal || 0)} taxAmount={Number(order?.tax_amount || order?.taxAmount || 0)}
      total={Number(order?.total || 0)} backPath="/sales/orders" status={order?.status || "confirmed"}
      onStatusChange={(s) => updateStatusMutation.mutate(s)}
      statusOptions={["confirmed", "converted", "closed", "cancelled"]}
      onDelete={() => deleteMutation.mutate()}
      onEdit={() => navigate(`/sales/orders/${id}/edit`)}
      convertActions={convertActions} isLoading={isLoading}
    />
  );
}
