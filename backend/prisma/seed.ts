import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Create default company
  const company = await prisma.company.create({
    data: {
      name: 'SmartInvoice Demo',
      email: 'contact@smartinvoice.com',
      phone: '+33 1 23 45 67 89',
      address: '123 Rue de la Paix',
      city: 'Paris',
      country: 'France',
      postalCode: '75001',
      currency: 'EUR',
      taxRate: 20.0,
      invoicePrefix: 'INV',
      quotePrefix: 'QUO',
      legalMention: 'TVA non applicable, art. 293 B du CGI',
      bankName: 'Banque Nationale',
      bankIban: 'FR76 1234 5678 9012 3456 7890 123',
      bankBic: 'BNPAFRPP',
    },
  });

  // Create super admin
  const hashedPassword = await bcrypt.hash('Admin@123', 12);
  await prisma.user.create({
    data: {
      email: 'admin@smartinvoice.com',
      password: hashedPassword,
      firstName: 'Super',
      lastName: 'Admin',
      role: Role.SUPER_ADMIN,
      companyId: company.id,
    },
  });

  // Create categories
  const categories = await Promise.all(
    ['Électronique', 'Bureautique', 'Services', 'Logiciels'].map((name) =>
      prisma.category.create({
        data: { name, companyId: company.id },
      })
    )
  );

  // Create sample products
  const products = [
    { name: 'Ordinateur Portable', sku: 'LAPTOP-001', purchasePrice: 600, salePrice: 899, stock: 25, categoryId: categories[0].id },
    { name: 'Écran 27"', sku: 'MON-001', purchasePrice: 200, salePrice: 349, stock: 40, categoryId: categories[0].id },
    { name: 'Clavier Mécanique', sku: 'KEY-001', purchasePrice: 50, salePrice: 89, stock: 100, categoryId: categories[1].id },
    { name: 'Souris Sans Fil', sku: 'MOU-001', purchasePrice: 20, salePrice: 39, stock: 150, categoryId: categories[1].id },
    { name: 'Consultation IT', sku: 'SRV-001', purchasePrice: 0, salePrice: 150, stock: 999, categoryId: categories[2].id },
    { name: 'Licence Office 365', sku: 'SW-001', purchasePrice: 80, salePrice: 120, stock: 500, categoryId: categories[3].id },
  ];

  for (const p of products) {
    await prisma.product.create({
      data: { ...p, companyId: company.id, taxRate: 20.0 },
    });
  }

  // Create sample clients
  const clients = [
    { name: 'Entreprise Alpha', contactName: 'Jean Dupont', email: 'jean@alpha.com', phone: '+33 6 12 34 56 78', city: 'Lyon' },
    { name: 'Société Beta', contactName: 'Marie Martin', email: 'marie@beta.com', phone: '+33 6 98 76 54 32', city: 'Marseille' },
    { name: 'Groupe Gamma', contactName: 'Pierre Durand', email: 'pierre@gamma.com', phone: '+33 6 11 22 33 44', city: 'Toulouse' },
  ];

  for (const c of clients) {
    await prisma.client.create({
      data: { ...c, companyId: company.id },
    });
  }

  console.log('✅ Seed completed!');
  console.log('📧 Admin: admin@smartinvoice.com');
  console.log('🔑 Password: Admin@123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
