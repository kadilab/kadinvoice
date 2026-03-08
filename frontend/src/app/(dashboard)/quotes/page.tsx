"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  Eye,
  FileText,
  ChevronLeft,
  ChevronRight,
  Send,
  Check,
  X,
  ArrowRight,
  Download,
  Printer,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { quotesAPI, clientsAPI, productsAPI } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, '');

const statusLabels: Record<string, string> = {
  DRAFT: "Brouillon",
  SENT: "Envoyé",
  ACCEPTED: "Accepté",
  REJECTED: "Rejeté",
};

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  SENT: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  ACCEPTED: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  REJECTED: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);

const formatDate = (date: string) => new Date(date).toLocaleDateString("fr-FR");

export default function QuotesPage() {
  const { company: authCompany } = useAuthStore();
  const [quotes, setQuotes] = useState<any[]>([]);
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
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [convertDialogOpen, setConvertDialogOpen] = useState(false);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<any>(null);
  const [editMode, setEditMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);

  const [form, setForm] = useState({
    clientId: "",
    issueDate: new Date().toISOString().split("T")[0],
    validUntil: "",
    notes: "",
    discount: 0,
  });
  const [items, setItems] = useState<any[]>([]);

  const fetchQuotes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await quotesAPI.getAll({ page, search, status: statusFilter });
      setQuotes(res.data.data);
      setTotalPages(res.data.pagination?.totalPages || 1);
      setTotal(res.data.pagination?.total || 0);
    } catch {
      toast.error("Erreur lors du chargement des devis");
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    fetchQuotes();
    const fetchResources = async () => {
      try {
        const [c, p] = await Promise.all([
          clientsAPI.getAll({ limit: 500 }),
          productsAPI.getAll({ limit: 500 }),
        ]);
        setClients(c.data.data || []);
        setProducts(p.data.data || []);
      } catch {}
    };
    fetchResources();
  }, [fetchQuotes]);

  useEffect(() => { setPage(1); }, [search, statusFilter]);

  const openCreate = () => {
    setSelectedQuote(null);
    setEditMode(false);
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 30);
    setForm({
      clientId: "",
      issueDate: new Date().toISOString().split("T")[0],
      validUntil: validUntil.toISOString().split("T")[0],
      notes: "",
      discount: 0,
    });
    setItems([]);
    setDialogOpen(true);
  };

  const openEdit = async (quote: any) => {
    try {
      const res = await quotesAPI.getOne(quote.id);
      const data = res.data.data;
      setSelectedQuote(data);
      setEditMode(true);
      setForm({
        clientId: data.client?.id || "",
        issueDate: data.issueDate ? new Date(data.issueDate).toISOString().split("T")[0] : "",
        validUntil: data.validUntil ? new Date(data.validUntil).toISOString().split("T")[0] : "",
        notes: data.notes || "",
        discount: data.discount || 0,
      });
      setItems(
        (data.items || []).map((item: any) => ({
          productId: item.productId || "",
          description: item.description || "",
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          taxRate: item.taxRate,
          totalHT: item.quantity * item.unitPrice,
        }))
      );
      setDialogOpen(true);
    } catch {
      toast.error("Erreur lors du chargement du devis");
    }
  };

  const openView = async (quote: any) => {
    try {
      const res = await quotesAPI.getOne(quote.id);
      setSelectedQuote(res.data.data);
      setViewDialogOpen(true);
    } catch {
      toast.error("Erreur");
    }
  };

  const openPreview = async (quote: any) => {
    try {
      const res = await quotesAPI.getOne(quote.id);
      setSelectedQuote(res.data.data);
      setPreviewDialogOpen(true);
    } catch {
      toast.error("Erreur lors du chargement du devis");
    }
  };

  const handleDownloadPDF = async (quote: any) => {
    try {
      const res = await quotesAPI.downloadPDF(quote.id);
      const blob = res.data instanceof Blob
        ? res.data
        : new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${quote.number || 'devis'}.pdf`;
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

  const handlePrint = () => {
    if (!previewRef.current) return;
    const printContent = previewRef.current.innerHTML;
    const printWindow = window.open('', '_blank');
    if (!printWindow) { toast.error("Impossible d'ouvrir la fenêtre d'impression"); return; }
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>Devis ${selectedQuote?.number}</title>
      <style>
        body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #000; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 8px; text-align: left; }
        th { background-color: #1a1a2e; color: white; }
        .text-right { text-align: right; }
        .text-center { text-align: center; }
        @media print { body { padding: 0; } }
      </style>
      </head><body>${printContent}</body></html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
  };

  const addItem = () => {
    setItems([...items, { productId: "", description: "", quantity: 1, unitPrice: 0, taxRate: 20, totalHT: 0 }]);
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
      }
    }
    newItems[index].totalHT = newItems[index].quantity * newItems[index].unitPrice;
    setItems(newItems);
  };

  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));

  const totalHT = items.reduce((s, i) => s + i.totalHT, 0);
  const totalTax = items.reduce((s, i) => s + i.totalHT * (i.taxRate / 100), 0);
  const totalTTC = totalHT + totalTax;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) { toast.error("Ajoutez au moins un article"); return; }
    setSaving(true);
    try {
      const payload = {
        ...form,
        discount: Number(form.discount),
        items: items.map((i) => ({
          productId: i.productId || undefined,
          description: i.description,
          quantity: Number(i.quantity),
          unitPrice: Number(i.unitPrice),
          taxRate: Number(i.taxRate),
        })),
      };
      if (editMode && selectedQuote) {
        await quotesAPI.update(selectedQuote.id, payload);
        toast.success("Devis modifié avec succès");
      } else {
        await quotesAPI.create(payload);
        toast.success("Devis créé avec succès");
      }
      setDialogOpen(false);
      fetchQuotes();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur");
    } finally { setSaving(false); }
  };

  const handleStatusChange = async (quote: any, status: string) => {
    try {
      await quotesAPI.updateStatus(quote.id, status);
      toast.success("Statut mis à jour");
      fetchQuotes();
    } catch { toast.error("Erreur"); }
  };

  const handleConvert = async () => {
    if (!selectedQuote) return;
    try {
      await quotesAPI.convert(selectedQuote.id);
      toast.success("Devis converti en facture avec succès !");
      setConvertDialogOpen(false);
      fetchQuotes();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors de la conversion");
    }
  };

  const handleDelete = async () => {
    if (!selectedQuote) return;
    try {
      await quotesAPI.delete(selectedQuote.id);
      toast.success("Devis supprimé");
      setDeleteDialogOpen(false);
      fetchQuotes();
    } catch (error: any) { toast.error("Erreur"); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Devis</h1>
          <p className="text-muted-foreground mt-1">{total} devis</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4 mr-2" /> Nouveau devis
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Rechercher..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm min-w-[160px]">
              <option value="">Tous les statuts</option>
              <option value="DRAFT">Brouillon</option>
              <option value="SENT">Envoyé</option>
              <option value="ACCEPTED">Accepté</option>
              <option value="REJECTED">Rejeté</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64"><Loading /></div>
          ) : quotes.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <FileText className="h-12 w-12 mb-3 opacity-30" />
              <p className="text-lg font-medium">Aucun devis trouvé</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>N° Devis</TableHead>
                    <TableHead>Client</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Validité</TableHead>
                    <TableHead className="text-right">Montant TTC</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotes.map((quote) => (
                    <TableRow key={quote.id}>
                      <TableCell className="font-medium">{quote.number}</TableCell>
                      <TableCell>{quote.client?.name}</TableCell>
                      <TableCell>{formatDate(quote.issueDate)}</TableCell>
                      <TableCell>{quote.validUntil ? formatDate(quote.validUntil) : "-"}</TableCell>
                      <TableCell className="text-right font-semibold">{formatCurrency(quote.total)}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[quote.status] || ""}`}>
                          {statusLabels[quote.status] || quote.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openPreview(quote)} title="Prévisualiser">
                            <Eye className="h-4 w-4 text-purple-500" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDownloadPDF(quote)} title="Télécharger PDF">
                            <Download className="h-4 w-4 text-cyan-600" />
                          </Button>
                          {(quote.status === "DRAFT" || quote.status === "SENT") && (
                            <Button variant="ghost" size="sm" onClick={() => openEdit(quote)} title="Modifier">
                              <Edit className="h-4 w-4 text-amber-500" />
                            </Button>
                          )}
                          {quote.status === "DRAFT" && (
                            <Button variant="ghost" size="sm" onClick={() => handleStatusChange(quote, "SENT")} title="Envoyer">
                              <Send className="h-4 w-4 text-blue-500" />
                            </Button>
                          )}
                          {quote.status === "SENT" && (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => handleStatusChange(quote, "ACCEPTED")} title="Accepter">
                                <Check className="h-4 w-4 text-green-500" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleStatusChange(quote, "REJECTED")} title="Rejeter">
                                <X className="h-4 w-4 text-red-500" />
                              </Button>
                            </>
                          )}
                          {(quote.status === "SENT" || quote.status === "ACCEPTED") && !quote.invoiceId && (
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedQuote(quote); setConvertDialogOpen(true); }} title="Convertir en facture">
                              <ArrowRight className="h-4 w-4 text-primary" />
                            </Button>
                          )}
                          {quote.status === "DRAFT" && (
                            <Button variant="ghost" size="sm" onClick={() => { setSelectedQuote(quote); setDeleteDialogOpen(true); }} className="text-red-600">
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
                <p className="text-sm text-muted-foreground">Page {page} sur {totalPages}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Quote Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editMode ? "Modifier le devis" : "Nouveau devis"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="col-span-2 space-y-2">
                <Label>Client *</Label>
                <select value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })} required className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
                  <option value="">Sélectionner un client</option>
                  {clients.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Date *</Label>
                <Input type="date" value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} required />
              </div>
              <div className="space-y-2">
                <Label>Valide jusqu&apos;au</Label>
                <Input type="date" value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Articles</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="h-4 w-4 mr-1" /> Ajouter
                </Button>
              </div>
              {items.length === 0 ? (
                <div className="border rounded-lg p-8 text-center text-muted-foreground">Ajoutez des articles</div>
              ) : (
                <div className="space-y-3">
                  {items.map((item: any, idx: number) => (
                    <div key={idx} className="border rounded-lg p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium text-muted-foreground">Article {idx + 1}</span>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(idx)} className="text-red-500 h-6 w-6 p-0">
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                        <div className="col-span-2 space-y-1">
                          <Label className="text-xs">Produit</Label>
                          <select value={item.productId} onChange={(e) => updateItem(idx, "productId", e.target.value)} className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm">
                            <option value="">Libre</option>
                            {products.map((p: any) => <option key={p.id} value={p.id}>{p.name} ({formatCurrency(p.salePrice)})</option>)}
                          </select>
                        </div>
                        <div className="space-y-1"><Label className="text-xs">Qté</Label><Input type="number" min="1" value={item.quantity} onChange={(e) => updateItem(idx, "quantity", parseFloat(e.target.value) || 0)} className="h-9" /></div>
                        <div className="space-y-1"><Label className="text-xs">P.U. HT</Label><Input type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(idx, "unitPrice", parseFloat(e.target.value) || 0)} className="h-9" /></div>
                        <div className="space-y-1"><Label className="text-xs">TVA %</Label><Input type="number" min="0" value={item.taxRate} onChange={(e) => updateItem(idx, "taxRate", parseFloat(e.target.value) || 0)} className="h-9" /></div>
                        <div className="space-y-1"><Label className="text-xs">Total HT</Label><div className="h-9 flex items-center font-semibold text-sm">{formatCurrency(item.totalHT)}</div></div>
                      </div>
                      {!item.productId && (
                        <div className="space-y-1"><Label className="text-xs">Description</Label><Input value={item.description} onChange={(e) => updateItem(idx, "description", e.target.value)} className="h-9" /></div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {items.length > 0 && (
                <div className="flex justify-end">
                  <div className="w-64 space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">Total HT</span><span className="font-medium">{formatCurrency(totalHT)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">TVA</span><span className="font-medium">{formatCurrency(totalTax)}</span></div>
                    <div className="flex justify-between border-t pt-2 text-base"><span className="font-semibold">Total TTC</span><span className="font-bold text-primary">{formatCurrency(totalTTC)}</span></div>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Annuler</Button>
              <Button type="submit" disabled={saving}>{saving ? "Enregistrement..." : editMode ? "Enregistrer les modifications" : "Créer le devis"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Devis {selectedQuote?.number}</DialogTitle></DialogHeader>
          {selectedQuote && (
            <div className="space-y-6">
              {/* Company header with logo above name */}
              <div className="pb-4 border-b">
                {authCompany?.logo && (
                  <img
                    src={`${BASE_URL}/uploads/${authCompany.logo}`}
                    alt="Logo"
                    className="h-14 object-contain mb-2"
                  />
                )}
                <div>
                  <h3 className="text-lg font-bold">{authCompany?.name || "Mon Entreprise"}</h3>
                  <p className="text-xs text-muted-foreground">Devis N° {selectedQuote.number}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-6">
                <div><p className="text-sm text-muted-foreground">Client</p><p className="font-medium">{selectedQuote.client?.name}</p></div>
                <div><p className="text-sm text-muted-foreground">Statut</p><span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[selectedQuote.status]}`}>{statusLabels[selectedQuote.status]}</span></div>
                <div><p className="text-sm text-muted-foreground">Date</p><p className="font-medium">{formatDate(selectedQuote.issueDate)}</p></div>
                <div><p className="text-sm text-muted-foreground">Validité</p><p className="font-medium">{selectedQuote.validUntil ? formatDate(selectedQuote.validUntil) : "-"}</p></div>
              </div>
              <Table>
                <TableHeader><TableRow><TableHead>Description</TableHead><TableHead className="text-right">Qté</TableHead><TableHead className="text-right">P.U. HT</TableHead><TableHead className="text-right">TVA</TableHead><TableHead className="text-right">Total HT</TableHead></TableRow></TableHeader>
                <TableBody>
                  {selectedQuote.items?.map((item: any, idx: number) => (
                    <TableRow key={idx}><TableCell>{item.description || item.product?.name}</TableCell><TableCell className="text-right">{item.quantity}</TableCell><TableCell className="text-right">{formatCurrency(item.unitPrice)}</TableCell><TableCell className="text-right">{item.taxRate}%</TableCell><TableCell className="text-right font-medium">{formatCurrency(item.total)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex justify-end">
                <div className="w-64 space-y-2 text-sm">
                  <div className="flex justify-between"><span>Total HT</span><span className="font-medium">{formatCurrency(selectedQuote.subtotal)}</span></div>
                  <div className="flex justify-between"><span>TVA</span><span className="font-medium">{formatCurrency(selectedQuote.taxAmount)}</span></div>
                  <div className="flex justify-between border-t pt-2 text-base font-semibold"><span>Total TTC</span><span>{formatCurrency(selectedQuote.total)}</span></div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewDialogOpen} onOpenChange={setPreviewDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[95vh] overflow-y-auto p-0">
          <DialogHeader className="p-4 pb-0 flex flex-row items-center justify-between">
            <DialogTitle>Prévisualisation - {selectedQuote?.number}</DialogTitle>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={handlePrint}>
                <Printer className="h-4 w-4 mr-2" />
                Imprimer
              </Button>
              <Button size="sm" onClick={() => selectedQuote && handleDownloadPDF(selectedQuote)}>
                <Download className="h-4 w-4 mr-2" />
                Télécharger PDF
              </Button>
            </div>
          </DialogHeader>
          {selectedQuote && (
            <div ref={previewRef} className="bg-white text-black p-8 mx-4 mb-4 shadow-lg border" style={{ fontFamily: 'Arial, sans-serif', minHeight: '842px' }}>
              {/* Header */}
              <div className="flex justify-between items-start mb-8">
                <div>
                  {((selectedQuote as any).company?.logo || authCompany?.logo) && (
                    <img
                      src={`${BASE_URL}/uploads/${(selectedQuote as any).company?.logo || authCompany?.logo}`}
                      alt="Logo"
                      className="h-14 object-contain mb-2"
                    />
                  )}
                  <h1 className="text-2xl font-bold text-gray-900">{(selectedQuote as any).company?.name || authCompany?.name || "Mon Entreprise"}</h1>
                  <div className="text-sm text-gray-600 mt-1 space-y-0.5">
                    {(selectedQuote as any).company?.address && <p>{(selectedQuote as any).company.address}</p>}
                    {(selectedQuote as any).company?.city && <p>{(selectedQuote as any).company?.postalCode} {(selectedQuote as any).company.city}</p>}
                    {(selectedQuote as any).company?.phone && <p>Tél: {(selectedQuote as any).company.phone}</p>}
                    {(selectedQuote as any).company?.email && <p>Email: {(selectedQuote as any).company.email}</p>}
                    {(selectedQuote as any).company?.taxId && <p>N° TVA: {(selectedQuote as any).company.taxId}</p>}
                  </div>
                </div>
                <div className="text-right">
                  <h2 className="text-3xl font-bold text-gray-900">DEVIS</h2>
                  <p className={`text-sm font-semibold mt-1 ${
                    selectedQuote.status === 'ACCEPTED' ? 'text-green-600' :
                    selectedQuote.status === 'SENT' ? 'text-blue-600' :
                    selectedQuote.status === 'REJECTED' ? 'text-red-600' : 'text-gray-500'
                  }`}>
                    {statusLabels[selectedQuote.status]}
                  </p>
                  <div className="text-sm text-gray-700 mt-2 space-y-0.5">
                    <p>N°: {selectedQuote.number}</p>
                    <p>Date: {formatDate(selectedQuote.issueDate)}</p>
                    {selectedQuote.validUntil && <p>Valide jusqu&apos;au: {formatDate(selectedQuote.validUntil)}</p>}
                  </div>
                </div>
              </div>

              {/* Client box */}
              <div className="bg-gray-50 rounded-lg p-4 mb-6 max-w-xs ml-auto">
                <p className="text-xs font-bold text-gray-900 mb-2">CLIENT</p>
                <p className="font-medium text-sm">{selectedQuote.client?.name}</p>
                {(selectedQuote.client as any)?.address && <p className="text-sm text-gray-600">{(selectedQuote.client as any).address}</p>}
                {(selectedQuote.client as any)?.city && <p className="text-sm text-gray-600">{(selectedQuote.client as any).postalCode} {(selectedQuote.client as any).city}</p>}
                {(selectedQuote.client as any)?.email && <p className="text-sm text-gray-600">{(selectedQuote.client as any).email}</p>}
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
                  {selectedQuote.items?.map((item: any, idx: number) => (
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
                      <span>{formatCurrency(selectedQuote.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">TVA</span>
                      <span>{formatCurrency(selectedQuote.taxAmount)}</span>
                    </div>
                  </div>
                  <div className="bg-gray-900 text-white rounded mt-1 p-3 flex justify-between text-base font-bold">
                    <span>TOTAL TTC</span>
                    <span>{formatCurrency(selectedQuote.total)}</span>
                  </div>
                </div>
              </div>

              {/* Notes */}
              {selectedQuote.notes && (
                <div className="text-xs text-gray-600 mt-4">
                  <p className="font-bold text-gray-800">Notes :</p>
                  <p>{selectedQuote.notes}</p>
                </div>
              )}

              {/* Footer */}
              <div className="border-t mt-8 pt-3">
                {(selectedQuote as any).company?.legalMention && (
                  <p className="text-xs text-gray-400 text-center">{(selectedQuote as any).company.legalMention}</p>
                )}
                <p className="text-xs text-gray-300 text-center mt-1">
                  Devis généré par SmartInvoice Pro
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Convert Dialog */}
      <Dialog open={convertDialogOpen} onOpenChange={setConvertDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Convertir en facture</DialogTitle></DialogHeader>
          <p>Convertir le devis <strong>{selectedQuote?.number}</strong> en facture ? Les stocks seront automatiquement mis à jour.</p>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setConvertDialogOpen(false)}>Annuler</Button>
            <Button onClick={handleConvert}>Convertir en facture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Supprimer le devis</DialogTitle></DialogHeader>
          <p>Supprimer le devis <strong>{selectedQuote?.number}</strong> ?</p>
          <div className="flex justify-end gap-3 mt-4">
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>Annuler</Button>
            <Button variant="destructive" onClick={handleDelete}>Supprimer</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
