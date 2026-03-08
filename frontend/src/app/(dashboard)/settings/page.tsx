"use client";

import React, { useEffect, useState, useRef } from "react";
import { Building2, Save, User, Shield, Upload, Trash2, Image, Sun, Moon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loading } from "@/components/ui/loading";
import { companyAPI } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import toast from "react-hot-toast";

// Base URL for static files (without /api path)
const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, '');

export default function SettingsPage() {
  const { user, company: authCompany, setUser } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLogoDark, setUploadingLogoDark] = useState(false);
  const [tab, setTab] = useState<"company" | "profile">("company");
  const [currentLogo, setCurrentLogo] = useState<string | null>(null);
  const [currentLogoDark, setCurrentLogoDark] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputDarkRef = useRef<HTMLInputElement>(null);

  const [companyForm, setCompanyForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    postalCode: "",
    country: "France",
    taxId: "",
    website: "",
    bankName: "",
    bankIban: "",
    bankBic: "",
    invoicePrefix: "FAC-",
    quotePrefix: "DEV-",
    legalMention: "",
  });

  useEffect(() => {
    fetchCompany();
  }, []);

  const fetchCompany = async () => {
    try {
      const res = await companyAPI.get();
      const data = res.data.data;
      if (data) {
        setCurrentLogo(data.logo || null);
        setCurrentLogoDark(data.logoDark || null);
        setCompanyForm({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          address: data.address || "",
          city: data.city || "",
          postalCode: data.postalCode || "",
          country: data.country || "France",
          taxId: data.taxId || "",
          website: data.website || "",
          bankName: data.bankName || "",
          bankIban: data.bankIban || "",
          bankBic: data.bankBic || "",
          invoicePrefix: data.invoicePrefix || "FAC-",
          quotePrefix: data.quotePrefix || "DEV-",
          legalMention: data.legalMention || "",
        });
      }
    } catch {
      toast.error("Erreur de chargement");
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Le fichier est trop volumineux (max 5 Mo)");
      return;
    }

    setUploadingLogo(true);
    try {
      const res = await companyAPI.uploadLogo(file);
      const newLogo = res.data.data.logo;
      setCurrentLogo(newLogo);
      // Sync to auth store
      const storedCompany = JSON.parse(localStorage.getItem('company') || '{}');
      storedCompany.logo = newLogo;
      localStorage.setItem('company', JSON.stringify(storedCompany));
      useAuthStore.setState({ company: storedCompany });
      toast.success("Logo mis à jour avec succès");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors du téléchargement du logo");
    } finally {
      setUploadingLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDeleteLogo = async () => {
    try {
      await companyAPI.deleteLogo();
      setCurrentLogo(null);
      // Sync to auth store
      const storedCompany = JSON.parse(localStorage.getItem('company') || '{}');
      storedCompany.logo = null;
      localStorage.setItem('company', JSON.stringify(storedCompany));
      useAuthStore.setState({ company: storedCompany });
      toast.success("Logo supprimé");
    } catch {
      toast.error("Erreur lors de la suppression du logo");
    }
  };

  const handleLogoDarkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Le fichier est trop volumineux (max 5 Mo)");
      return;
    }

    setUploadingLogoDark(true);
    try {
      const res = await companyAPI.uploadLogoDark(file);
      const newLogo = res.data.data.logoDark;
      setCurrentLogoDark(newLogo);
      const storedCompany = JSON.parse(localStorage.getItem('company') || '{}');
      storedCompany.logoDark = newLogo;
      localStorage.setItem('company', JSON.stringify(storedCompany));
      useAuthStore.setState({ company: storedCompany });
      toast.success("Logo dark mis à jour avec succès");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur lors du téléchargement du logo");
    } finally {
      setUploadingLogoDark(false);
      if (fileInputDarkRef.current) fileInputDarkRef.current.value = "";
    }
  };

  const handleDeleteLogoDark = async () => {
    try {
      await companyAPI.deleteLogoDark();
      setCurrentLogoDark(null);
      const storedCompany = JSON.parse(localStorage.getItem('company') || '{}');
      storedCompany.logoDark = null;
      localStorage.setItem('company', JSON.stringify(storedCompany));
      useAuthStore.setState({ company: storedCompany });
      toast.success("Logo dark supprimé");
    } catch {
      toast.error("Erreur lors de la suppression du logo");
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await companyAPI.update(companyForm);
      // Sync updated company name/logo to auth store & localStorage
      const updatedCompany = res.data.data;
      if (updatedCompany) {
        const storedCompany = JSON.parse(localStorage.getItem('company') || '{}');
        const merged = { ...storedCompany, name: updatedCompany.name, logo: updatedCompany.logo, logoDark: updatedCompany.logoDark };
        localStorage.setItem('company', JSON.stringify(merged));
        useAuthStore.setState({ company: merged });
      }
      toast.success("Informations mises à jour avec succès");
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Erreur");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loading size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Paramètres</h1>
        <p className="text-muted-foreground mt-1">Gérez les paramètres de votre entreprise</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setTab("company")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "company"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Building2 className="h-4 w-4 inline mr-2" />
          Entreprise
        </button>
        <button
          onClick={() => setTab("profile")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "profile"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <User className="h-4 w-4 inline mr-2" />
          Profil
        </button>
      </div>

      {tab === "company" && (
        <form onSubmit={handleSaveCompany} className="space-y-6">
          {/* Logo Section */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Logos de l&apos;entreprise</CardTitle>
              <CardDescription>Uploadez un logo pour le mode clair et un logo pour le mode sombre. Ils seront affichés selon le thème actif.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Light mode logo */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Sun className="h-4 w-4 text-amber-500" />
                    <Label className="text-sm font-semibold">Logo mode clair</Label>
                  </div>
                  <div className="w-32 h-32 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center overflow-hidden bg-white">
                    {currentLogo ? (
                      <img
                        src={`${BASE_URL}/uploads/${currentLogo}`}
                        alt="Logo mode clair"
                        className="w-full h-full object-contain p-2"
                      />
                    ) : (
                      <div className="text-center text-gray-400">
                        <Image className="h-8 w-8 mx-auto mb-1 opacity-40" />
                        <p className="text-xs">Aucun logo</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={handleLogoUpload}
                      title="Logo mode clair"
                      aria-label="Logo mode clair"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingLogo}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {uploadingLogo ? "Envoi..." : currentLogo ? "Changer" : "Uploader"}
                    </Button>
                    {currentLogo && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600"
                        onClick={handleDeleteLogo}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Supprimer
                      </Button>
                    )}
                  </div>
                </div>

                {/* Dark mode logo */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Moon className="h-4 w-4 text-blue-400" />
                    <Label className="text-sm font-semibold">Logo mode sombre</Label>
                  </div>
                  <div className="w-32 h-32 border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center overflow-hidden bg-gray-900">
                    {currentLogoDark ? (
                      <img
                        src={`${BASE_URL}/uploads/${currentLogoDark}`}
                        alt="Logo mode sombre"
                        className="w-full h-full object-contain p-2"
                      />
                    ) : (
                      <div className="text-center text-gray-500">
                        <Image className="h-8 w-8 mx-auto mb-1 opacity-40" />
                        <p className="text-xs">Aucun logo</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <input
                      ref={fileInputDarkRef}
                      type="file"
                      accept="image/png,image/jpeg,image/gif,image/svg+xml,image/webp"
                      className="hidden"
                      onChange={handleLogoDarkUpload}
                      title="Logo mode sombre"
                      aria-label="Logo mode sombre"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputDarkRef.current?.click()}
                      disabled={uploadingLogoDark}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {uploadingLogoDark ? "Envoi..." : currentLogoDark ? "Changer" : "Uploader"}
                    </Button>
                    {currentLogoDark && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600"
                        onClick={handleDeleteLogoDark}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Supprimer
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground mt-4">PNG, JPG, GIF, SVG ou WebP. Max 5 Mo chacun.</p>
            </CardContent>
          </Card>

          {/* Company Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Informations générales</CardTitle>
              <CardDescription>Coordonnées de votre entreprise</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nom de l&apos;entreprise *</Label>
                  <Input
                    value={companyForm.name}
                    onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={companyForm.email}
                    onChange={(e) => setCompanyForm({ ...companyForm, email: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Téléphone</Label>
                  <Input
                    value={companyForm.phone}
                    onChange={(e) => setCompanyForm({ ...companyForm, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Site web</Label>
                  <Input
                    value={companyForm.website}
                    onChange={(e) => setCompanyForm({ ...companyForm, website: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <Label>Adresse</Label>
                  <Input
                    value={companyForm.address}
                    onChange={(e) => setCompanyForm({ ...companyForm, address: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Ville</Label>
                  <Input
                    value={companyForm.city}
                    onChange={(e) => setCompanyForm({ ...companyForm, city: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Code postal</Label>
                  <Input
                    value={companyForm.postalCode}
                    onChange={(e) => setCompanyForm({ ...companyForm, postalCode: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Pays</Label>
                  <Input
                    value={companyForm.country}
                    onChange={(e) => setCompanyForm({ ...companyForm, country: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>N° TVA / SIRET</Label>
                  <Input
                    value={companyForm.taxId}
                    onChange={(e) => setCompanyForm({ ...companyForm, taxId: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Bank Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Coordonnées bancaires</CardTitle>
              <CardDescription>Affichées sur les factures pour le règlement</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Banque</Label>
                  <Input
                    value={companyForm.bankName}
                    onChange={(e) => setCompanyForm({ ...companyForm, bankName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>IBAN</Label>
                  <Input
                    value={companyForm.bankIban}
                    onChange={(e) => setCompanyForm({ ...companyForm, bankIban: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>BIC</Label>
                  <Input
                    value={companyForm.bankBic}
                    onChange={(e) => setCompanyForm({ ...companyForm, bankBic: e.target.value })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Invoice / Quote Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Paramètres de facturation</CardTitle>
              <CardDescription>Préfixes et mentions légales</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Préfixe factures</Label>
                  <Input
                    value={companyForm.invoicePrefix}
                    onChange={(e) => setCompanyForm({ ...companyForm, invoicePrefix: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Préfixe devis</Label>
                  <Input
                    value={companyForm.quotePrefix}
                    onChange={(e) => setCompanyForm({ ...companyForm, quotePrefix: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Mentions légales factures</Label>
                <Textarea
                  value={companyForm.legalMention}
                  onChange={(e) => setCompanyForm({ ...companyForm, legalMention: e.target.value })}
                  rows={3}
                  placeholder="Mentions légales affichées en bas de chaque facture..."
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving} className="min-w-[200px]">
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Enregistrement..." : "Enregistrer les modifications"}
            </Button>
          </div>
        </form>
      )}

      {tab === "profile" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Mon profil</CardTitle>
            <CardDescription>Informations de votre compte</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Prénom</Label>
                <Input value={user?.firstName || ""} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Nom</Label>
                <Input value={user?.lastName || ""} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={user?.email || ""} disabled className="bg-muted" />
              </div>
              <div className="space-y-2">
                <Label>Rôle</Label>
                <div className="flex items-center gap-2 h-10">
                  <Shield className="h-4 w-4 text-primary" />
                  <span className="font-medium">{user?.role}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
