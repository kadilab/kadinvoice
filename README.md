# SmartInvoice Pro 🧾

Application SaaS de gestion commerciale et facturation professionnelle.

## 🏗 Architecture

```
smartinvoice-pro/
├── backend/          # API Node.js + Express + Prisma
├── frontend/         # Next.js 14 + TailwindCSS + Shadcn UI
├── nginx/            # Reverse proxy config
├── docker-compose.yml
└── README.md
```

## ⚡ Stack technique

| Composant | Technologie |
|-----------|-------------|
| **Frontend** | Next.js 14, React 18, TypeScript, TailwindCSS, Shadcn UI, Zustand, Chart.js |
| **Backend** | Node.js, Express.js, TypeScript, Prisma ORM |
| **Base de données** | PostgreSQL 15 |
| **Auth** | JWT (Access + Refresh tokens), bcrypt |
| **PDF** | PDFKit + QR Code |
| **Validation** | Zod |
| **Déploiement** | Docker, Docker Compose, Nginx |

## 🚀 Démarrage rapide

### Prérequis

- Node.js 18+
- PostgreSQL 15+
- npm ou yarn

### Installation locale

#### 1. Base de données

Créez une base PostgreSQL :
```sql
CREATE DATABASE smartinvoice;
```

#### 2. Backend

```bash
cd backend
cp .env.example .env     # Editez les variables si nécessaire
npm install
npx prisma migrate dev   # Crée les tables
npx prisma db seed       # Données de démo
npm run dev              # Démarre sur http://localhost:5000
```

**Compte admin par défaut :**
- Email : `admin@smartinvoice.com`
- Mot de passe : `Admin@123`

#### 3. Frontend

```bash
cd frontend
npm install
npm run dev              # Démarre sur http://localhost:3000
```

### Déploiement Docker

```bash
docker-compose up --build -d
```

L'application sera accessible sur `http://localhost` (port 80).

## 📋 Fonctionnalités

### Gestion commerciale
- ✅ **Clients** — CRUD complet avec recherche et pagination
- ✅ **Produits & Services** — Gestion avec catégories, stock, marge
- ✅ **Fournisseurs** — Gestion complète
- ✅ **Catégories** — Organisation des produits

### Facturation
- ✅ **Devis** — Création, envoi, acceptation/rejet, conversion en facture
- ✅ **Factures** — Création avec articles, PDF professionnel, QR code
- ✅ **Paiements** — Enregistrement partiel/total, multi-modes
- ✅ **Statuts** — Brouillon → Envoyée → Payée (workflow complet)

### Comptabilité
- ✅ **Dépenses** — Suivi par catégorie et fournisseur
- ✅ **Rapports** — Chiffre d'affaires, dépenses, analyse clients/produits, P&L
- ✅ **Export CSV** — Téléchargement des rapports

### Gestion des stocks
- ✅ **Suivi en temps réel** — Déduction automatique à la facturation
- ✅ **Alertes stock faible** — Seuil configurable par produit
- ✅ **Mouvements** — Historique IN/OUT/ADJUSTMENT

### Tableau de bord
- ✅ **KPIs** — CA, clients, factures, produits
- ✅ **Graphiques** — Évolution mensuelle, répartition factures, top produits
- ✅ **Alertes** — Stock faible, factures en retard
- ✅ **Aperçu rapide** — Dernières factures et devis

### Système
- ✅ **Multi-tenant** — Isolation par entreprise
- ✅ **Rôles** — SUPER_ADMIN, ADMIN, ACCOUNTANT, SALES
- ✅ **Authentification** — JWT + Refresh tokens
- ✅ **Thème** — Clair / Sombre
- ✅ **Audit log** — Traçabilité des actions
- ✅ **PDF professionnel** — En-tête entreprise, QR code, mentions légales

## 🔑 API Endpoints

| Méthode | Route | Description |
|---------|-------|-------------|
| POST | `/api/auth/register` | Inscription |
| POST | `/api/auth/login` | Connexion |
| POST | `/api/auth/refresh` | Rafraîchir le token |
| GET | `/api/auth/me` | Profil utilisateur |
| GET/POST | `/api/clients` | Lister / Créer clients |
| GET/PUT/DELETE | `/api/clients/:id` | Détail / Modifier / Supprimer |
| GET/POST | `/api/products` | Lister / Créer produits |
| GET/PUT/DELETE | `/api/products/:id` | Détail / Modifier / Supprimer |
| GET/POST | `/api/categories` | Lister / Créer catégories |
| GET/POST | `/api/quotes` | Lister / Créer devis |
| POST | `/api/quotes/:id/convert` | Convertir devis en facture |
| GET/POST | `/api/invoices` | Lister / Créer factures |
| POST | `/api/invoices/:id/payment` | Ajouter un paiement |
| GET | `/api/invoices/:id/pdf` | Télécharger PDF |
| GET/POST | `/api/expenses` | Lister / Créer dépenses |
| GET/POST | `/api/suppliers` | Lister / Créer fournisseurs |
| GET | `/api/dashboard/stats` | Statistiques tableau de bord |
| POST | `/api/reports/generate` | Générer un rapport |
| GET/PUT | `/api/company` | Infos entreprise |
| GET/POST | `/api/stock/movements` | Mouvements de stock |
| GET | `/api/audit-logs` | Journal d'audit |

## 🗃 Modèle de données

### Entités principales
- **User** — Utilisateurs avec rôles
- **Company** — Multi-tenant (racine)
- **Client** — Clients de l'entreprise
- **Product** — Produits/Services avec stock
- **Category** — Catégories de produits
- **Quote / QuoteItem** — Devis
- **Invoice / InvoiceItem** — Factures
- **Payment** — Paiements (partiel/total)
- **Expense** — Dépenses
- **Supplier** — Fournisseurs
- **StockMovement** — Historique stock
- **AuditLog** — Journal d'audit

## 📄 Licence

Projet privé — Tous droits réservés.
