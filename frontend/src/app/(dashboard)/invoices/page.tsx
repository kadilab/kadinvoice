"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  Download,
  FileText,
  ChevronLeft,
  ChevronRight,
  Send,
  CreditCard,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loading } from "@/components/ui/loading";
import { invoicesAPI, clientsAPI, productsAPI } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, '');

interface InvoiceItem {
  productId: string;
  productName?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  totalHT: number;
  totalTTC: number;
}

interface Invoice {
  id: string;
  number: string;
  issueDate: string;
  dueDate: string;
  status: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  notes: string;
  client: { id: string; name: string };
  items: any[];
  payments: any[];
  createdAt: string;
}

const statusLabels: Record<string, string> = {
  DRAFT: "Brouillon",
  SENT: "Envoyée",
  PAID: "Payée",
  CANCELLED: "Annulée",
  OVERDUE: "En retard",
};

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  SENT: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  PAID: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  CANCELLED: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  OVERDUE: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("fr-FR");

export default function InvoicesPage() {
  const { company: authCompany } = useAuthStore();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    clientId: "",
    issueDate: new Date().toISOString().split("T")[0],
    dueDate: "",
    notes: "",
    discount: 0,
  });
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    method: "bank_transfer",
    reference: "",
    paidAt: new Date().toISOString().split("T")[0],
  });

  const fetchInvoices = useCallback(async () => {
    try {
      setLoading(true);
      const res = await invoicesAPI.getAll({ page, search, status: statusFilter });
      setInvoices(res.data.data);
      setTotalPages(res.data.pagination?.totalPages || 1);
      setTotal(res.data.pagination?.total || 0);
    } catch {
      toast.error("Erreur lors du chargement des factures");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  const fetchResources = async () => {
    try {
      const [clientsRes, productsRes] = await Promise.all([
        clientsAPI.getAll({ limit: 500 }),
        productsAPI.getAll({ limit: 500 }),
      ]);
      setClients(clientsRes.data.data || []);
      setProducts(productsRes.data.data || []);
    } catch {}
  };

  useEffect(() => {
    fetchInvoices();
    fetchResources();
  }, [fetchInvoices]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const openCreate = () => {
    setSelectedInvoice(null);
    setEditMode(false);
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 30);
    setForm({
      clientId: "",
      issueDate: new Date().toISOString().split("T")[0],
      dueDate: dueDate.toISOString().split("T")[0],
      notes: "",
      discount: 0,
    });
    setItems([]);
    setDialogOpen(true);
  };

  const openEdit = async (invoice: Invoice) => {
    try {
      const res = await invoicesAPI.getOne(invoice.id);
      const data = res.data.data;
      setSelectedInvoice(data);
      setEditMode(true);
      setForm({
        clientId: data.client?.id || "",
        issueDate: data.issueDate ? new Date(data.issueDate).toISOString().split("T")[0] : "",
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString().split("T")[0] : "",
        notes: data.notes || "",
        discount: data.discount || 0,
      });
      setItems(
        (data.items || []).map((item: any) => ({
          productId: item.productId || "",
          productName: item.product?.name || item.description,
          description: item.description || "",
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          totalHT: item.quantity * item.unitPrice,
          totalTTC: item.quantity * item.unitPrice * (1 + item.taxRate / 100),
        }))
      );
      setDialogOpen(true);
    } catch {
      toast.error("Erreur lors du chargement de la facture");
    }
  };

  const openPreview = async (invoice: Invoice) => {
    try {
      const res = await invoicesAPI.getOne(invoice.id);
      setSelectedInvoice(res.data.data);
      setPreviewDialogOpen(true);
    } catch {
      toast.error("Erreur lors du chargement de la facture");
    }
  };

  const openView = async (invoice: Invoice) => {
    try {
      const res = await invoicesAPI.getOne(invoice.id);
      setSelectedInvoice(res.data.data);
      setViewDialogOpen(true);
    } catch {
      toast.error("Erreur lors du chargement de la facture");
    }
  };

  const openPayment = (invoice: Invoice) => {
    setSelectedInvoice(invoice);
    setPaymentForm({
      amount: invoice.total - invoice.paidAmount,
      method: "bank_transfer",
      reference: "",
      paidAt: new Date().toISOString().split("T")[0],
    });
    setPaymentDialogOpen(true);
  };

  const addItem = () => {
    setItems([
      ...items,
      {
        productId: "",
        description: "",
        quantity: 1,
        unitPrice: 0,
        taxRate: 20,
        totalHT: 0,
        totalTTC: 0,
      },
    ]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const newItems = [...items];
    (newItems[index] as any)[field] = value;

    if (field === "productId" && value) {
      const product = products.find((p: any) => p.id === value);
      if (product) {
        newItems[index].unitPrice = product.salePrice;
        newItems[index].taxRate = product.taxRate;
        newItems[index].description = product.name;
        newItems[index].productName = product.name;
      }
    }

    const item = newItems[index];
    item.totalHT = item.quantity * item.unitPrice;
    item.totalTTC = item.totalHT * (1 + item.taxRate / 100);

    setItems(newItems);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const totalHT = items.reduce((sum, item) => sum + item.totalHT, 0);
  const totalTax = items.reduce((sum, item) => sum + item.totalHT * (item.taxRate / 100), 0);
  const totalTTC = totalHT + totalTax;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error("Ajoutez au moins un article");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        discount: Number(form.discount),
        items: items.map((item) => ({
          productId: item.productId || undefined,
          description: item.description,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          taxRate: Number(item.taxRate),
        })),
      };
      if (editMode && selectedInvoice) {
        await invoicesAPI.update(selectedInvoice.id, payload);
        toast.success("Facture modifiée avec succès");
      } else {
        await invoicesAPI.create(payload);
        toast.success("Facture créée avec succès");
      }
      setDialogOpen(false);
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors de la sauvegarde");
    } finally {
      setSaving(false);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    try {
      await invoicesAPI.addPayment(selectedInvoice.id, {
        ...paymentForm,
        amount: Number(paymentForm.amount),
      });
      toast.success("Paiement enregistré avec succès");
      setPaymentDialogOpen(false);
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur");
    }
  };

  const handleStatusChange = async (invoice: Invoice, status: string) => {
    try {
      await invoicesAPI.updateStatus(invoice.id, status);
      toast.success("Statut mis à jour");
      fetchInvoices();
    } catch (error: any) {
      toast.error("Erreur lors de la mise à jour");
    }
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    try {
      const res = await invoicesAPI.downloadPDF(invoice.id);
      const blob = res.data instanceof Blob
        ? res.data
        : new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${invoice.number}.pdf`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 200);
      toast.success("PDF téléchargé");
    } catch (err) {
      console.error("PDF download error:", err);
      toast.error("Erreur lors du téléchargement du PDF");
    }
  };

  const handleDelete = async () => {
    if (!selectedInvoice) return;
    try {
      await invoicesAPI.delete(selectedInvoice.id);
      toast.success("Facture supprimée");
      setDeleteDialogOpen(false);
      fetchInvoices();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Factures</h1>
          <p className="text-muted-foreground mt-1">{total} facture(s)</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" />
          Nouvelle facture
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Rechercher par numéro, client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm min-w-[160px]"
            >
              <option value="">Tous les statuts</option>
              <option value="DRAFT">Brouillon</option>
              <option value="SENT">Envoyée</option>
              <option value="PAID">Payée</option>
              <option value="OVERDUE">En retard</option>
              <option value="CANCELLED">Annulée</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <Loading />
            </div>
          ) : invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <FileText className="h-12 w-12 mb-3 opacity-30" />
              <p className="text-lg font-medium">Aucune facture trouvée</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>N° Facture</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Échéance</TableHead>
                    <TableHead className="text-right">Montant TTC</TableHead>
                    <TableHead className="text-right">Payé</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((invoice) => (
                    <TableRow key={invoice.id}>
                      <TableCell className="font-medium">{invoice.number}</TableCell>
                      <TableCell>{invoice.client?.name}</TableCell>
                      <TableCell>{formatDate(invoice.issueDate)}</TableCell>
                      <TableCell>{formatDate(invoice.dueDate)}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatCurrency(invoice.total)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(invoice.paidAmount || 0)}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            statusColors[invoice.status] || ""
                          }`}
                        >
                          {statusLabels[invoice.status] || invoice.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openView(invoice)}
                            title="Voir"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openPreview(invoice)}
                            title="Prévisualiser"
                          >
                            <FileText className="h-4 w-4 text-purple-500" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownloadPDF(invoice)}
                            title="Télécharger PDF"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {invoice.status === "DRAFT" && (
                            <>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEdit(invoice)}
                                title="Modifier"
                              >
                                <Edit className="h-4 w-4 text-amber-500" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleStatusChange(invoice, "SENT")}
                                title="Marquer comme envoyée"
                              >
                                <Send className="h-4 w-4 text-blue-500" />
                              </Button>
                            </>
                          )}
                          {(invoice.status === "SENT" || invoice.status === "OVERDUE") && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openPayment(invoice)}
                              title="Enregistrer paiement"
                            >
                              <CreditCard className="h-4 w-4 text-green-500" />
                            </Button>
                          )}
                          {invoice.status === "DRAFT" && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedInvoice(invoice);
                                setDeleteDialogOpen(true);
                              }}
                              className="text-red-600"
                              title="Supprimer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex items-center justify-between p-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Page {page} sur {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Invoice Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editMode ? "Modifier la facture" : "Nouvelle facture"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-2 space-y-2">
                <Label>Client *</Label>
                <select
                  value={form.clientId}
                  onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                  required
                  className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">Sélectionner un client</option>
                  {clients.map((client: any) => (
                    <option key={client.id} value={client.id}>
                      {client.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Date *</Label>
                <Input
                  type="date"
                  value={form.issueDate}
                  onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Date d&apos;échéance *</Label>
                <Input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  required
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Articles</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="h-4 w-4 mr-1" />
                  Ajouter
                </Button>
              </div>

              {items.length === 0 ? (
                <div className="border rounded-lg p-8 text-center text-muted-foreground">
                  Cliquez sur &quot;Ajouter&quot; pour ajouter un article
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div key={idx} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">
                          Article {idx + 1}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeItem(idx)}
                          className="text-red-500 h-6 w-6 p-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                        <div className="col-span-2 space-y-1">
                          <Label className="text-xs">Produit</Label>
                          <select
                            value={item.productId}
                            onChange={(e) => updateItem(idx, "productId", e.target.value)}
                            className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                          >
                            <option value="">Libre</option>
                            {products.map((p: any) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({formatCurrency(p.salePrice)})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Quantité</Label>
                          <Input
                            type="number"
                            min="1"
                            step="0.01"
                            value={item.quantity}
                            onChange={(e) => updateItem(idx, "quantity", parseFloat(e.target.value) || 0)}
                            className="h-9"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Prix unitaire HT</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitPrice}
                            onChange={(e) => updateItem(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                            className="h-9"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">TVA %</Label>
                          <Input
                            type="number"
                            min="0"
                            value={item.taxRate}
                            onChange={(e) => updateItem(idx, "taxRate", parseFloat(e.target.value) || 0)}
                            className="h-9"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Total HT</Label>
                          <div className="h-9 flex items-center font-semibold text-sm">
                            {formatCurrency(item.totalHT)}
                          </div>
                        </div>
                      </div>
                      {!item.productId && (
                        <div className="space-y-1">
                          <Label className="text-xs">Description</Label>
                          <Input
                            value={item.description}
                            onChange={(e) => updateItem(idx, "description", e.target.value)}
                            placeholder="Description de l'article"
                            className="h-9"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Totals */}
              {items.length > 0 && (
                <div className="flex justify-end">
                  <div className="w-64 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total HT</span>
                      <span className="font-medium">{formatCurrency(totalHT)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total TVA</span>
                      <span className="font-medium">{formatCurrency(totalTax)}</span>
                    </div>
                    <div className="flex justify-between border-t pt-2 text-base">
                      <span className="font-semibold">Total TTC</span>
                      <span className="font-bold text-primary">{formatCurrency(totalTTC)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
                placeholder="Notes ou conditions..."
              />
            </div>

            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Enregistrement..." : editMode ? "Enregistrer les modifications" : "Créer la facture"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Invoice Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Facture {selectedInvoice?.number}</DialogTitle>
          </DialogHeader>
          {selectedInvoice && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-muted-foreground">Client</p>
                  <p className="font-medium">{selectedInvoice.client?.name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Statut</p>
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[selectedInvoice.status]}`}>
                    {statusLabels[selectedInvoice.status]}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">{formatDate(selectedInvoice.issueDate)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Échéance</p>
                  <p className="font-medium">{formatDate(selectedInvoice.dueDate)}</p>
                </div>
              </div>

              {/* Items table */}
              <div>
                <p className="text-sm font-semibold mb-2">Articles</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Qté</TableHead>
                      <TableHead className="text-right">P.U. HT</TableHead>
                      <TableHead className="text-right">TVA</TableHead>
                      <TableHead className="text-right">Total HT</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedInvoice.items?.map((item: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell>{item.description || item.product?.name}</TableCell>
                        <TableCell className="text-right">{item.quantity}</TableCell>
                        <TableCell className="text-right">{formatCurrency(item.unitPrice)}</TableCell>
                        <TableCell className="text-right">{item.taxRate}%</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(item.total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end">
                <div className="w-64 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Total HT</span>
                    <span className="font-medium">{formatCurrency(selectedInvoice.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>TVA</span>
                    <span className="font-medium">{formatCurrency(selectedInvoice.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t pt-2 text-base font-semibold">
                    <span>Total TTC</span>
                    <span>{formatCurrency(selectedInvoice.total)}</span>
                  </div>
                  <div className="flex justify-between text-green-600">
                    <span>Payé</span>
                    <span>{formatCurrency(selectedInvoice.paidAmount || 0)}</span>
                  </div>
                  {selectedInvoice.total - (selectedInvoice.paidAmount || 0) > 0 && (
                    <div className="flex justify-between text-red-600 font-semibold">
                      <span>Reste dû</span>
                      <span>{formatCurrency(selectedInvoice.total - (selectedInvoice.paidAmount || 0))}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Payments */}
              {selectedInvoice.payments?.length > 0 && (
                <div>
                  <p className="text-sm font-semibold mb-2">Paiements</p>
                  <div className="space-y-2">
                    {selectedInvoice.payments.map((payment: any, idx: number) => (
                      <div key={idx} className="flex justify-between p-3 border rounded-lg text-sm">
                        <div>
                          <p className="font-medium">{formatDate(payment.paidAt)}</p>
                          <p className="text-muted-foreground">{payment.method} {payment.reference && `- ${payment.reference}`}</p>
                        </div>
                        <p className="font-semibold text-green-600">{formatCurrency(payment.amount)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Invoice Print Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto p-0">
          <DialogHeader className="p-4 pb-0 flex flex-row items-center justify-between">
            <DialogTitle>Prévisualisation - {selectedInvoice?.number}</DialogTitle>
            <Button
              size="sm"
              onClick={() => selectedInvoice && handleDownloadPDF(selectedInvoice)}
            >
              <Download className="h-4 w-4 mr-2" />
              Télécharger PDF
            </Button>
          </DialogHeader>
          {selectedInvoice && (
            <div className="bg-white text-black p-8 mx-4 mb-4 shadow-lg border" style={{ fontFamily: 'Arial, sans-serif', minHeight: '842px' }}>
              {/* PDF-like preview */}
              <div className="flex justify-between items-start mb-8">
                <div>
                  {((selectedInvoice as any).company?.logo || authCompany?.logo) && (
                    <img
                      src={`${BASE_URL}/uploads/${(selectedInvoice as any).company?.logo || authCompany?.logo}`}
                      alt="Logo"
                      className="h-14 object-contain mb-2"
                    />
                  )}
                  <h1 className="text-2xl font-bold text-gray-900">{(selectedInvoice as any).company?.name || authCompany?.name || "Mon Entreprise"}</h1>
                  <div className="text-sm text-gray-600 mt-1 space-y-0.5">
                    {(selectedInvoice as any).company?.address && <p>{(selectedInvoice as any).company.address}</p>}
                    {(selectedInvoice as any).company?.city && <p>{(selectedInvoice as any).company?.postalCode} {(selectedInvoice as any).company.city}</p>}
                    {(selectedInvoice as any).company?.phone && <p>Tél: {(selectedInvoice as any).company.phone}</p>}
                    {(selectedInvoice as any).company?.email && <p>Email: {(selectedInvoice as any).company.email}</p>}
                    {(selectedInvoice as any).company?.taxId && <p>N° TVA: {(selectedInvoice as any).company.taxId}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <h2 className="text-3xl font-bold text-gray-900">FACTURE</h2>
                  <p className={`text-sm font-semibold mt-1 ${
                    selectedInvoice.status === 'PAID' ? 'text-green-600' :
                    selectedInvoice.status === 'SENT' ? 'text-blue-600' :
                    selectedInvoice.status === 'CANCELLED' ? 'text-red-600' :
                    selectedInvoice.status === 'OVERDUE' ? 'text-amber-600' : 'text-gray-500'
                  }`}>
                    {statusLabels[selectedInvoice.status]}
                  </p>
                  <div className="text-sm text-gray-700 mt-2 space-y-0.5">
                    <p>N°: {selectedInvoice.number}</p>
                    <p>Date: {formatDate(selectedInvoice.issueDate)}</p>
                    {selectedInvoice.dueDate && <p>Échéance: {formatDate(selectedInvoice.dueDate)}</p>}
                  </div>
                </div>
              </div>

              {/* Client box */}
              <div className="bg-gray-50 rounded-lg p-4 mb-6 max-w-xs ml-auto">
                <p className="text-xs font-bold text-gray-900 mb-2">FACTURER À</p>
                <p className="font-medium text-sm">{selectedInvoice.client?.name}</p>
                {(selectedInvoice.client as any)?.address && <p className="text-sm text-gray-600">{(selectedInvoice.client as any).address}</p>}
                {(selectedInvoice.client as any)?.city && <p className="text-sm text-gray-600">{(selectedInvoice.client as any).postalCode} {(selectedInvoice.client as any).city}</p>}
                {(selectedInvoice.client as any)?.email && <p className="text-sm text-gray-600">{(selectedInvoice.client as any).email}</p>}
              </div>

              {/* Items table */}
              <table className="w-full mb-6 text-sm">
                <thead>
                  <tr className="bg-gray-900 text-white">
                    <th className="text-left p-2 rounded-tl">Description</th>
                    <th className="text-center p-2">Qté</th>
                    <th className="text-right p-2">Prix Unit.</th>
                    <th className="text-center p-2">TVA %</th>
                    <th className="text-right p-2 rounded-tr">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.items?.map((item: any, idx: number) => (
                    <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                      <td className="p-2">{item.description || item.product?.name}</td>
                      <td className="text-center p-2">{item.quantity}</td>
                      <td className="text-right p-2">{formatCurrency(item.unitPrice)}</td>
                      <td className="text-center p-2">{item.taxRate}%</td>
                      <td className="text-right p-2 font-medium">{formatCurrency(item.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals */}
              <div className="flex justify-end mb-6">
                <div className="w-72">
                  <div className="bg-gray-50 rounded p-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Sous-total HT</span>
                      <span>{formatCurrency(selectedInvoice.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">TVA</span>
                      <span>{formatCurrency(selectedInvoice.taxAmount)}</span>
                    </div>
                  </div>
                  <div className="bg-gray-900 text-white rounded mt-1 p-3 flex justify-between text-base font-bold">
                    <span>TOTAL TTC</span>
                    <span>{formatCurrency(selectedInvoice.total)}</span>
                  </div>
                  {(selectedInvoice.paidAmount || 0) > 0 && (
                    <div className="p-2 text-sm space-y-1 mt-1">
                      <div className="flex justify-between text-green-700">
                        <span>Payé</span>
                        <span>{formatCurrency(selectedInvoice.paidAmount || 0)}</span>
                      </div>
                      {selectedInvoice.total - (selectedInvoice.paidAmount || 0) > 0 && (
                        <div className="flex justify-between text-red-700 font-semibold">
                          <span>Reste dû</span>
                          <span>{formatCurrency(selectedInvoice.total - (selectedInvoice.paidAmount || 0))}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Bank details */}
              {(selectedInvoice as any).company?.bankName && (
                <div className="text-xs text-gray-600 mb-4">
                  <p className="font-bold text-gray-800 mb-1">Coordonnées bancaires :</p>
                  <p>Banque: {(selectedInvoice as any).company.bankName}</p>
                  {(selectedInvoice as any).company?.bankIban && <p>IBAN: {(selectedInvoice as any).company.bankIban}</p>}
                  {(selectedInvoice as any).company?.bankBic && <p>BIC: {(selectedInvoice as any).company.bankBic}</p>}
                </div>
              )}

              {/* Notes */}
              {selectedInvoice.notes && (
                <div className="text-xs text-gray-600 mt-4">
                  <p className="font-bold text-gray-800">Notes :</p>
                  <p>{selectedInvoice.notes}</p>
                </div>
              )}

              {/* Footer */}
              <div className="border-t mt-8 pt-3">
                {(selectedInvoice as any).company?.legalMention && (
                  <p className="text-xs text-gray-400 text-center">{(selectedInvoice as any).company.legalMention}</p>
                )}
                <p className="text-xs text-gray-300 text-center mt-1">
                  Facture générée par SmartInvoice Pro
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enregistrer un paiement</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePayment} className="space-y-4">
            <div className="p-3 bg-muted rounded-lg text-sm">
              <p>Facture: <strong>{selectedInvoice?.number}</strong></p>
              <p>Reste dû: <strong className="text-red-600">{formatCurrency((selectedInvoice?.total || 0) - (selectedInvoice?.paidAmount || 0))}</strong></p>
            </div>
            <div className="space-y-2">
              <Label>Montant *</Label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                value={paymentForm.amount}
                onChange={(e) => setPaymentForm({ ...paymentForm, amount: parseFloat(e.target.value) || 0 })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>Mode de paiement</Label>
              <select
                value={paymentForm.method}
                onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="bank_transfer">Virement bancaire</option>
                <option value="check">Chèque</option>
                <option value="cash">Espèces</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Référence</Label>
              <Input
                value={paymentForm.reference}
                onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
                placeholder="N° de chèque, référence virement..."
              />
            </div>
            <div className="space-y-2">
              <Label>Date *</Label>
              <Input
                type="date"
                value={paymentForm.paidAt}
                onChange={(e) => setPaymentForm({ ...paymentForm, paidAt: e.target.value })}
                required
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setPaymentDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit">Enregistrer le paiement</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Supprimer la facture</DialogTitle>
          </DialogHeader>
          <p>
            Êtes-vous sûr de vouloir supprimer la facture{" "}
            <strong>{selectedInvoice?.number}</strong> ?
          </p>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Supprimer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
