"use client";

import React, { useState, useEffect } from "react";
import { Download, FileBarChart, Calendar, TrendingUp, DollarSign, Users, Package } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loading } from "@/components/ui/loading";
import { reportsAPI } from "@/services/api";
import toast from "react-hot-toast";

// Lazy chart wrappers - Chart.js loaded only when needed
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

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(amount);

export default function ReportsPage() {
  const [loading, setLoading] = useState(false);
  const [reportType, setReportType] = useState("revenue");
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 12);
    return d.toISOString().split("T")[0];
  });
  const [dateTo, setDateTo] = useState(new Date().toISOString().split("T")[0]);
  const [reportData, setReportData] = useState<any>(null);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = { startDate: dateFrom, endDate: dateTo };
      let res;
      switch (reportType) {
        case "revenue":
          res = await reportsAPI.sales(params);
          break;
        case "expenses":
          res = await reportsAPI.profit(params);
          break;
        case "products":
          res = await reportsAPI.stock();
          break;
        case "profitloss":
          res = await reportsAPI.profit(params);
          break;
        default:
          res = await reportsAPI.sales(params);
      }
      setReportData(res.data.data);
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors de la génération du rapport");
    } finally {
      setLoading(false);
    }
  };

  const downloadCSV = () => {
    if (!reportData) return;
    try {
      let csv = "";
      const title = reportTypes.find((r) => r.value === reportType)?.label || "Rapport";
      csv += `${title}\n`;
      csv += `Période: ${dateFrom} au ${dateTo}\n\n`;

      if (reportData.summary) {
        csv += "Résumé\n";
        Object.entries(reportData.summary).forEach(([key, value]) => {
          csv += `${key},${value}\n`;
        });
        csv += "\n";
      }

      if (reportData.details && Array.isArray(reportData.details) && reportData.details.length > 0) {
        const headers = Object.keys(reportData.details[0]);
        csv += headers.join(",") + "\n";
        reportData.details.forEach((row: any) => {
          csv += headers.map((h) => row[h]).join(",") + "\n";
        });
      }

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rapport_${reportType}_${dateFrom}_${dateTo}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Rapport téléchargé");
    } catch {
      toast.error("Erreur lors du téléchargement");
    }
  };

  const reportTypes = [
    { value: "revenue", label: "Chiffre d'affaires", icon: TrendingUp, color: "text-green-500" },
    { value: "expenses", label: "Dépenses", icon: DollarSign, color: "text-red-500" },
    { value: "clients", label: "Analyse clients", icon: Users, color: "text-blue-500" },
    { value: "products", label: "Analyse produits", icon: Package, color: "text-purple-500" },
    { value: "profitloss", label: "Résultat (P&L)", icon: FileBarChart, color: "text-indigo-500" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Rapports</h1>
        <p className="text-muted-foreground mt-1">Analysez vos données commerciales</p>
      </div>

      {/* Report Selection */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {reportTypes.map((r) => (
          <button
            key={r.value}
            onClick={() => { setReportType(r.value); setReportData(null); }}
            className={`p-4 rounded-xl border-2 transition-all text-left ${
              reportType === r.value
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            }`}
          >
            <r.icon className={`h-6 w-6 ${r.color} mb-2`} />
            <p className="text-sm font-medium">{r.label}</p>
          </button>
        ))}
      </div>

      {/* Date Range */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <Label>Du</Label>
              <Input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Au</Label>
              <Input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </div>
            <Button onClick={fetchReport} disabled={loading}>
              {loading ? "Chargement..." : "Générer le rapport"}
            </Button>
            {reportData && (
              <Button variant="outline" onClick={downloadCSV}>
                <Download className="h-4 w-4 mr-2" />
                Exporter CSV
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Report Results */}
      {loading && (
        <div className="flex items-center justify-center h-64">
          <Loading size="lg" />
        </div>
      )}

      {reportData && !loading && (
        <div className="space-y-6">
          {/* Summary Cards */}
          {reportData.summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(reportData.summary).map(([key, value]: [string, any]) => (
                <Card key={key}>
                  <CardContent className="p-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      {key.replace(/_/g, " ")}
                    </p>
                    <p className="text-2xl font-bold mt-1">
                      {typeof value === "number"
                        ? key.toLowerCase().includes("count") || key.toLowerCase().includes("nombre")
                          ? value
                          : formatCurrency(value)
                        : value}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Chart */}
          {reportData.chartData && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Graphique</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  {reportData.chartType === "doughnut" ? (
                    <LazyDoughnut
                      data={reportData.chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { position: "bottom" } },
                      }}
                    />
                  ) : reportData.chartType === "bar" ? (
                    <LazyBar
                      data={reportData.chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: {
                          y: { beginAtZero: true, ticks: { callback: (v: any) => formatCurrency(v as number) } },
                          x: { grid: { display: false } },
                        },
                      }}
                    />
                  ) : (
                    <LazyLine
                      data={reportData.chartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: true } },
                        scales: {
                          y: { beginAtZero: true, ticks: { callback: (v: any) => formatCurrency(v as number) } },
                          x: { grid: { display: false } },
                        },
                      }}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Details Table */}
          {reportData.details && Array.isArray(reportData.details) && reportData.details.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Détails</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        {Object.keys(reportData.details[0]).map((key) => (
                          <th key={key} className="px-4 py-3 text-left font-medium">
                            {key.replace(/_/g, " ")}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.details.map((row: any, idx: number) => (
                        <tr key={idx} className="border-b hover:bg-muted/30">
                          {Object.values(row).map((val: any, i: number) => (
                            <td key={i} className="px-4 py-3">
                              {typeof val === "number"
                                ? val % 1 !== 0
                                  ? formatCurrency(val)
                                  : val
                                : val}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!reportData && !loading && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <FileBarChart className="h-12 w-12 mb-3 opacity-30" />
            <p className="text-lg font-medium">Sélectionnez un type de rapport</p>
            <p className="text-sm">Choisissez la période et cliquez sur &quot;Générer&quot;</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
