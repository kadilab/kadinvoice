import { z } from 'zod';

// ─── Auth ──────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
});

export const registerSchema = z.object({
  email: z.string().email('Email invalide'),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères'),
  firstName: z.string().min(2, 'Le prénom doit contenir au moins 2 caractères'),
  lastName: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  companyName: z.string().min(2, 'Le nom de l\'entreprise doit contenir au moins 2 caractères'),
});

// ─── Client ────────────────────────────────
export const clientSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  contactName: z.string().optional(),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  postalCode: z.string().optional(),
  taxId: z.string().optional(),
  notes: z.string().optional(),
});

// ─── Product ───────────────────────────────
export const productSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  description: z.string().optional(),
  sku: z.string().optional(),
  barcode: z.string().optional(),
  purchasePrice: z.number().min(0, 'Le prix d\'achat doit être positif'),
  salePrice: z.number().min(0, 'Le prix de vente doit être positif'),
  taxRate: z.number().min(0).max(100).default(20),
  stock: z.number().int().min(0).default(0),
  minStock: z.number().int().min(0).default(5),
  unit: z.string().default('unit'),
  categoryId: z.string().uuid().optional().nullable(),
});

// ─── Category ──────────────────────────────
export const categorySchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  description: z.string().optional(),
});

// ─── Quote / Invoice Items ─────────────────
const lineItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  description: z.string().min(1, 'La description est requise'),
  quantity: z.number().int().min(1, 'La quantité doit être au moins 1'),
  unitPrice: z.number().min(0, 'Le prix unitaire doit être positif'),
  taxRate: z.number().min(0).max(100).default(20),
  discount: z.number().min(0).max(100).default(0),
});

// ─── Quote ─────────────────────────────────
export const quoteSchema = z.object({
  clientId: z.string().uuid('Client invalide'),
  issueDate: z.string().optional(),
  validUntil: z.string().optional(),
  discount: z.number().min(0).default(0),
  discountType: z.enum(['percentage', 'fixed']).default('percentage'),
  notes: z.string().optional(),
  terms: z.string().optional(),
  items: z.array(lineItemSchema).min(1, 'Au moins un article est requis'),
});

// ─── Invoice ───────────────────────────────
export const invoiceSchema = z.object({
  clientId: z.string().uuid('Client invalide'),
  issueDate: z.string().optional(),
  dueDate: z.string().optional(),
  discount: z.number().min(0).default(0),
  discountType: z.enum(['percentage', 'fixed']).default('percentage'),
  notes: z.string().optional(),
  terms: z.string().optional(),
  items: z.array(lineItemSchema).min(1, 'Au moins un article est requis'),
});

// ─── Expense ───────────────────────────────
export const expenseSchema = z.object({
  description: z.string().min(2, 'La description doit contenir au moins 2 caractères'),
  amount: z.number().min(0, 'Le montant doit être positif'),
  category: z.enum(['OFFICE', 'TRAVEL', 'SUPPLIES', 'UTILITIES', 'SALARY', 'MARKETING', 'OTHER']).default('OTHER'),
  date: z.string().optional(),
  reference: z.string().optional(),
  notes: z.string().optional(),
  supplierId: z.string().uuid().optional().nullable(),
});

// ─── Supplier ──────────────────────────────
export const supplierSchema = z.object({
  name: z.string().min(2, 'Le nom doit contenir au moins 2 caractères'),
  contactName: z.string().optional(),
  email: z.string().email('Email invalide').optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
});

// ─── Company ───────────────────────────────
export const companySchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  postalCode: z.string().optional(),
  website: z.string().optional(),
  taxId: z.string().optional(),
  currency: z.string().optional(),
  taxRate: z.number().min(0).max(100).optional(),
  invoicePrefix: z.string().optional(),
  quotePrefix: z.string().optional(),
  legalMention: z.string().optional(),
  bankName: z.string().optional(),
  bankIban: z.string().optional(),
  bankBic: z.string().optional(),
});

// ─── Payment ───────────────────────────────
export const paymentSchema = z.object({
  amount: z.number().min(0.01, 'Le montant doit être supérieur à 0'),
  method: z.enum(['cash', 'bank_transfer', 'check']).default('cash'),
  reference: z.string().optional(),
  notes: z.string().optional(),
  paidAt: z.string().optional(),
});

// ─── Stock Movement ────────────────────────
export const stockMovementSchema = z.object({
  productId: z.string().uuid('Produit invalide'),
  type: z.enum(['IN', 'OUT', 'ADJUSTMENT']),
  quantity: z.number().int().min(1, 'La quantité doit être au moins 1'),
  reason: z.string().optional(),
});

// ─── Pagination ────────────────────────────
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
