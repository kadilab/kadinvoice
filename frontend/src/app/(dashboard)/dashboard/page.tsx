"use client";

import React, { useEffect, useState } from "react";
import {
  DollarSign,
  Users,
  Package,
  FileText,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loading } from "@/components/ui/loading";
import { dashboardAPI } from "@/services/api";
import toast from "react-hot-toast";

// Lazy chart wrappers - Chart.js (~200KB) loaded only when needed
const LazyLine = (props: any) => {
  const [Charts, setCharts] = useState<any>(null);
  useEffect(() => { import("@/components/charts/ChartComponents").then(m => setCharts(m)); }, []);
  if (!Charts) return <div className="h-64 flex items-center justify-center"><Loading size="sm" /></div>;
  return <Charts.Line {...props} />;
};
const LazyBar = (props: any) => {
  const [Charts, setCharts] = useState<any>(null);
  useEffect(() => { import("@/components/charts/ChartComponents").then(m => setCharts(m)); }, []);
  if (!Charts) return <div className="h-64 flex items-center justify-center"><Loading size="sm" /></div>;
  return <Charts.Bar {...props} />;
};
const LazyDoughnut = (props: any) => {
  const [Charts, setCharts] = useState<any>(null);
  useEffect(() => { import("@/components/charts/ChartComponents").then(m => setCharts(m)); }, []);
  if (!Charts) return <div className="h-64 flex items-center justify-center"><Loading size="sm" /></div>;
  return <Charts.Doughnut {...props} />;
};

interface DashboardData {
  totalClients: number;
  totalProducts: number;
  totalInvoices: number;
  totalQuotes: number;
  revenue: {
    total: number;
    paid: number;
    pending: number;
    overdue: number;
  };
  recentInvoices: any[];
  recentQuotes: any[];
  topProducts: any[];
  lowStockProducts: any[];
  monthlyRevenue: { month: string; total: number }[];
  invoicesByStatus: { status: string; count: number }[];
}

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
};

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const statusColors: Record<string, string> = {
  DRAFT: "secondary",
  SENT: "default",
  PAID: "success",
  CANCELLED: "destructive",
  OVERDUE: "warning",
  ACCEPTED: "success",
  REJECTED: "destructive",
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await dashboardAPI.getStats();
      setData(res.data.data);
    } catch (error: any) {
      toast.error("Erreur lors du chargement du tableau de bord");
    } finally {
      setLoading(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loading size="lg" />
      </div>
    );
  }

  const monthlyChartData = {
    labels: data.monthlyRevenue?.map((m) => m.month) || [],
    datasets: [
      {
        label: "Chiffre d'affaires",
        data: data.monthlyRevenue?.map((m) => m.total) || [],
        borderColor: "rgb(99, 102, 241)",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        fill: true,
        tension: 0.4,
        pointRadius: 4,
        pointBackgroundColor: "rgb(99, 102, 241)",
      },
    ],
  };

  const invoiceStatusData = {
    labels: ["Payées", "En attente", "En retard", "Brouillons"],
    datasets: [
      {
        data: [
          data.revenue?.paid || 0,
          data.revenue?.pending || 0,
          data.revenue?.overdue || 0,
          data.invoicesByStatus?.find((s) => s.status === "DRAFT")?.count || 0,
        ],
        backgroundColor: [
          "rgb(34, 197, 94)",
          "rgb(59, 130, 246)",
          "rgb(239, 68, 68)",
          "rgb(156, 163, 175)",
        ],
        borderWidth: 0,
      },
    ],
  };

  const topProductsData = {
    labels: data.topProducts?.map((p) => p.name?.substring(0, 15)) || [],
    datasets: [
      {
        label: "Quantité vendue",
        data: data.topProducts?.map((p) => p.totalQuantity || p.total_quantity) || [],
        backgroundColor: [
          "rgba(99, 102, 241, 0.8)",
          "rgba(59, 130, 246, 0.8)",
          "rgba(14, 165, 233, 0.8)",
          "rgba(6, 182, 212, 0.8)",
          "rgba(20, 184, 166, 0.8)",
        ],
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tableau de bord</h1>
        <p className="text-muted-foreground mt-1">
          Vue d&apos;ensemble de votre activité commerciale
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Chiffre d&apos;affaires</p>
                <p className="text-2xl font-bold mt-1">{formatCurrency(data.revenue?.total || 0)}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900/30">
                <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
            <div className="flex items-center mt-3 text-xs">
              <TrendingUp className="h-3 w-3 text-green-500 mr-1" />
              <span className="text-green-500 font-medium">
                {formatCurrency(data.revenue?.paid || 0)} encaissé
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Clients</p>
                <p className="text-2xl font-bold mt-1">{data.totalClients}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-900/30">
                <Users className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
            <div className="flex items-center mt-3 text-xs text-muted-foreground">
              Clients actifs
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Factures</p>
                <p className="text-2xl font-bold mt-1">{data.totalInvoices}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-900/30">
                <FileText className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
              </div>
            </div>
            <div className="flex items-center mt-3 text-xs">
              {(data.revenue?.overdue || 0) > 0 ? (
                <>
                  <ArrowDownRight className="h-3 w-3 text-red-500 mr-1" />
                  <span className="text-red-500 font-medium">
                    {formatCurrency(data.revenue.overdue)} en retard
                  </span>
                </>
              ) : (
                <span className="text-green-500 font-medium">Tout est à jour</span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Produits</p>
                <p className="text-2xl font-bold mt-1">{data.totalProducts}</p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/30">
                <Package className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
            <div className="flex items-center mt-3 text-xs">
              {(data.lowStockProducts?.length || 0) > 0 ? (
                <>
                  <AlertTriangle className="h-3 w-3 text-amber-500 mr-1" />
                  <span className="text-amber-500 font-medium">
                    {data.lowStockProducts.length} en stock faible
                  </span>
                </>
              ) : (
                <span className="text-green-500 font-medium">Stocks OK</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Évolution du chiffre d&apos;affaires</CardTitle>
            <CardDescription>Revenus mensuels sur les 12 derniers mois</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <LazyLine
                data={monthlyChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (ctx: any) => formatCurrency(ctx.parsed.y),
                      },
                    },
                  },
                  scales: {
                    y: {
                      beginAtZero: true,
                      ticks: {
                        callback: (value: any) =>
                          new Intl.NumberFormat("fr-FR", {
                            notation: "compact",
                            compactDisplay: "short",
                          }).format(value as number) + " €",
                      },
                      grid: { color: "rgba(0,0,0,0.05)" },
                    },
                    x: { grid: { display: false } },
                  },
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Invoice Status Doughnut */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Répartition des factures</CardTitle>
            <CardDescription>Par statut de paiement</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 flex items-center justify-center">
              <LazyDoughnut
                data={invoiceStatusData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: {
                    legend: { position: "bottom", labels: { padding: 16, usePointStyle: true } },
                  },
                  cutout: "65%",
                }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Second Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Produits les plus vendus</CardTitle>
            <CardDescription>Top 5 par quantité</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <LazyBar
                data={topProductsData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.05)" } },
                    x: { grid: { display: false } },
                  },
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Alertes stock faible
            </CardTitle>
            <CardDescription>Produits à réapprovisionner</CardDescription>
          </CardHeader>
          <CardContent>
            {data.lowStockProducts?.length > 0 ? (
              <div className="space-y-3">
                {data.lowStockProducts.map((product: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-lg bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800"
                  >
                    <div>
                      <p className="font-medium text-sm">{product.name}</p>
                      <p className="text-xs text-muted-foreground">{product.reference}</p>
                    </div>
                    <Badge variant="warning" className="bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                      Stock: {product.stock}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                <Package className="h-10 w-10 mb-2 opacity-30" />
                <p>Aucune alerte de stock</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Invoices */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Dernières factures</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.recentInvoices?.length > 0 ? (
                data.recentInvoices.map((invoice: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div>
                      <p className="font-medium text-sm">{invoice.number}</p>
                      <p className="text-xs text-muted-foreground">
                      {invoice.client?.name} • {formatDate(invoice.issueDate || invoice.createdAt)}
                    </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-sm">{formatCurrency(invoice.total || 0)}</p>
                      <Badge variant={statusColors[invoice.status] as any || "default"} className="text-xs mt-1">
                        {invoice.status}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-8">Aucune facture récente</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Recent Quotes */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Derniers devis</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.recentQuotes?.length > 0 ? (
                data.recentQuotes.map((quote: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div>
                      <p className="font-medium text-sm">{quote.number}</p>
                      <p className="text-xs text-muted-foreground">
                      {quote.client?.name} • {formatDate(quote.issueDate || quote.createdAt)}
                    </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-sm">{formatCurrency(quote.total || 0)}</p>
                      <Badge variant={statusColors[quote.status] as any || "default"} className="text-xs mt-1">
                        {quote.status}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center text-muted-foreground py-8">Aucun devis récent</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
