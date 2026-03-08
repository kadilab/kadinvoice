"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Receipt,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
import { expensesAPI, suppliersAPI, invoicesAPI } from "@/services/api";
import toast from "react-hot-toast";

const categoryLabels: Record<string, string> = {
  OFFICE: "Bureau",
  TRAVEL: "Déplacement",
  SUPPLIES: "Fournitures",
  SALARY: "Salaires",
  TAX: "Impôts & Taxes",
  RENT: "Loyer",
  UTILITIES: "Services publics",
  MARKETING: "Marketing",
  OTHER: "Autre",
};

const statusLabels: Record<string, string> = {
  DRAFT: "Brouillon",
  SENT: "Envoyée",
  PAID: "Payée",
  CANCELLED: "Annulée",
  OVERDUE: "En retard",
};

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  SENT: "bg-blue-100 text-blue-700",
  PAID: "bg-green-100 text-green-700",
  CANCELLED: "bg-red-100 text-red-700",
  OVERDUE: "bg-amber-100 text-amber-700",
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);
const formatDate = (date: string) => new Date(date).toLocaleDateString("fr-FR");

export default function TransactionsPage() {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [unpaidInvoices, setUnpaidInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<any>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    description: "",
    amount: 0,
    category: "OTHER",
    date: new Date().toISOString().split("T")[0],
    reference: "",
    supplierId: "",
    notes: "",
  });

  const [paymentForm, setPaymentForm] = useState({
    invoiceId: "",
    amount: 0,
    method: "bank_transfer",
    reference: "",
    paidAt: new Date().toISOString().split("T")[0],
  });

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const res = await expensesAPI.getAll({ page, search });
      setExpenses(res.data.data);
      setTotalPages(res.data.pagination?.totalPages || 1);
      setTotal(res.data.pagination?.total || 0);
    } catch {
      toast.error("Erreur lors du chargement des transactions");
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  const fetchUnpaidInvoices = useCallback(async () => {
    try {
      const [sentRes, overdueRes] = await Promise.all([
        invoicesAPI.getAll({ status: "SENT", limit: 100 }),
        invoicesAPI.getAll({ status: "OVERDUE", limit: 100 }),
      ]);
      const all = [...(sentRes.data.data || []), ...(overdueRes.data.data || [])];
      setUnpaidInvoices(all);
    } catch {}
  }, []);

  useEffect(() => {
    fetchExpenses();
    fetchUnpaidInvoices();
    suppliersAPI.getAll({ limit: 500 }).then((r) => setSuppliers(r.data.data || [])).catch(() => {});
  }, [fetchExpenses, fetchUnpaidInvoices]);

  useEffect(() => { setPage(1); }, [search]);

  const openCreate = () => {
    setSelectedExpense(null);
    setForm({ description: "", amount: 0, category: "OTHER", date: new Date().toISOString().split("T")[0], reference: "", supplierId: "", notes: "" });
    setDialogOpen(true);
  };

  const openEdit = (expense: any) => {
    setSelectedExpense(expense);
    setForm({
      description: expense.description || "",
      amount: expense.amount || 0,
      category: expense.category || "OTHER",
      date: expense.date ? new Date(expense.date).toISOString().split("T")[0] : "",
      reference: expense.reference || "",
      supplierId: expense.supplierId || "",
      notes: expense.notes || "",
    });
    setDialogOpen(true);
  };

  const openPayment = (invoice?: any) => {
    if (invoice) {
      setSelectedInvoice(invoice);
      setPaymentForm({
        invoiceId: invoice.id,
        amount: invoice.total - (invoice.paidAmount || 0),
        method: "bank_transfer",
        reference: "",
        paidAt: new Date().toISOString().split("T")[0],
      });
    } else {
      setSelectedInvoice(null);
      setPaymentForm({
        invoiceId: "",
        amount: 0,
        method: "bank_transfer",
        reference: "",
        paidAt: new Date().toISOString().split("T")[0],
      });
    }
    setPaymentDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        supplierId: form.supplierId || undefined,
      };
      if (selectedExpense) {
        await expensesAPI.update(selectedExpense.id, payload);
        toast.success("Transaction mise à jour");
      } else {
        await expensesAPI.create(payload);
        toast.success("Transaction créée");
      }
      setDialogOpen(false);
      fetchExpenses();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur");
    } finally { setSaving(false); }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.invoiceId) {
      toast.error("Sélectionnez une facture");
      return;
    }
    setSaving(true);
    try {
      await invoicesAPI.addPayment(paymentForm.invoiceId, {
        amount: Number(paymentForm.amount),
        method: paymentForm.method,
        reference: paymentForm.reference,
        paidAt: paymentForm.paidAt,
      });
      toast.success("Paiement enregistré avec succès");
      setPaymentDialogOpen(false);
      fetchUnpaidInvoices();
      fetchExpenses();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors de l'enregistrement du paiement");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!selectedExpense) return;
    try {
      await expensesAPI.delete(selectedExpense.id);
      toast.success("Transaction supprimée");
      setDeleteDialogOpen(false);
      fetchExpenses();
    } catch { toast.error("Erreur"); }
  };

  const handleInvoiceSelect = (invoiceId: string) => {
    const inv = unpaidInvoices.find((i) => i.id === invoiceId);
    setSelectedInvoice(inv || null);
    setPaymentForm({
      ...paymentForm,
      invoiceId,
      amount: inv ? inv.total - (inv.paidAmount || 0) : 0,
    });
  };

  const totalExpenses = expenses.reduce((s, e) => s + (e.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Transactions</h1>
          <p className="text-muted-foreground mt-1">{total} transaction(s) — Total: {formatCurrency(totalExpenses)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openPayment()}>
            <CreditCard className="h-4 w-4 mr-2" /> Paiement facture
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> Nouvelle transaction
          </Button>
        </div>
      </div>

      {/* Unpaid invoices summary */}
      {unpaidInvoices.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Factures en attente de paiement ({unpaidInvoices.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {unpaidInvoices.slice(0, 6).map((inv) => (
                <div key={inv.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-accent/50 transition-colors">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{inv.number}</p>
                    <p className="text-xs text-muted-foreground truncate">{inv.client?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Reste: <span className="text-red-600 font-semibold">{formatCurrency(inv.total - (inv.paidAmount || 0))}</span>
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => openPayment(inv)} className="shrink-0 ml-2">
                    <CreditCard className="h-3 w-3 mr-1" /> Payer
                  </Button>
                </div>
              ))}
            </div>
            {unpaidInvoices.length > 6 && (
              <p className="text-xs text-muted-foreground mt-2">... et {unpaidInvoices.length - 6} autre(s)</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64"><Loading /></div>
          ) : expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <Receipt className="h-12 w-12 mb-3 opacity-30" />
              <p className="text-lg font-medium">Aucune transaction trouvée</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Description</TableHead>
                    <TableHead>Catégorie</TableHead>
                    <TableHead>Fournisseur</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Montant</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{expense.description}</p>
                          {expense.reference && <p className="text-xs text-muted-foreground">Réf: {expense.reference}</p>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{categoryLabels[expense.category] || expense.category}</Badge>
                      </TableCell>
                      <TableCell>{expense.supplier?.name || "-"}</TableCell>
                      <TableCell>{formatDate(expense.date)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(expense.amount)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(expense)}><Edit className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" onClick={() => { setSelectedExpense(expense); setDeleteDialogOpen(true); }} className="text-red-600"><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex items-center justify-between p-4 border-t">
                <p className="text-sm text-muted-foreground">Page {page} sur {totalPages}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}><ChevronLeft className="h-4 w-4" /></Button>
                  <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Transaction Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>{selectedExpense ? "Modifier la transaction" : "Nouvelle transaction"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-2">
                <Label>Description *</Label>
                <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Montant *</Label>
                <Input type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: parseFloat(e.target.value) || 0 })} required />
              </div>
              <div className="space-y-2">
                <Label>Catégorie</Label>
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                  {Object.entries(categoryLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Date *</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Fournisseur</Label>
                <select value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Aucun</option>
                  {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Référence</Label>
                <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="N° facture fournisseur..." />
              </div>
              <div className="col-span-2 space-y-2">
                <Label>Notes</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={saving}>{saving ? "Enregistrement..." : selectedExpense ? "Mettre à jour" : "Créer"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invoice Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enregistrer un paiement de facture</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePayment} className="space-y-4">
            <div className="space-y-2">
              <Label>Facture *</Label>
              <select
                value={paymentForm.invoiceId}
                onChange={(e) => handleInvoiceSelect(e.target.value)}
                required
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Sélectionner une facture</option>
                {unpaidInvoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.number} — {inv.client?.name} — Reste: {formatCurrency(inv.total - (inv.paidAmount || 0))}
                  </option>
                ))}
              </select>
            </div>
            {selectedInvoice && (
              <div className="p-3 bg-muted rounded-lg text-sm space-y-1">
                <div className="flex justify-between">
                  <span>Facture:</span>
                  <strong>{selectedInvoice.number}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Client:</span>
                  <span>{selectedInvoice.client?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Total:</span>
                  <span>{formatCurrency(selectedInvoice.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Déjà payé:</span>
                  <span className="text-green-600">{formatCurrency(selectedInvoice.paidAmount || 0)}</span>
                </div>
                <div className="flex justify-between font-semibold">
                  <span>Reste dû:</span>
                  <span className="text-red-600">{formatCurrency(selectedInvoice.total - (selectedInvoice.paidAmount || 0))}</span>
                </div>
                <div className="flex justify-between">
                  <span>Statut:</span>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[selectedInvoice.status] || ""}`}>
                    {statusLabels[selectedInvoice.status] || selectedInvoice.status}
                  </span>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label>Montant du paiement *</Label>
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
              <Label>Date de paiement *</Label>
              <Input
                type="date"
                value={paymentForm.paidAt}
                onChange={(e) => setPaymentForm({ ...paymentForm, paidAt: e.target.value })}
                required
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setPaymentDialogOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Enregistrement..." : "Enregistrer le paiement"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Supprimer la transaction</DialogTitle></DialogHeader>
          <p>Supprimer la transaction <strong>{selectedExpense?.description}</strong> ?</p>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Annuler</Button>
            <Button variant="destructive" onClick={handleDelete}>Supprimer</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
