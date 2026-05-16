import { PrismaClient } from "@prisma/client";

process.env.DATABASE_URL ??= "file:./dev.db";

const prisma = new PrismaClient();

const users = [
  { email: "admin@libraryops.test", name: "Avery Admin", role: "ADMIN" },
  { email: "user@libraryops.test", name: "Patron User", role: "USER" }
];

const books = [
  {
    title: "The Pragmatic Programmer",
    author: "David Thomas, Andrew Hunt",
    isbn: "9780135957059",
    year: 2019,
    category: "Software Engineering",
    tags: "craft,engineering,career",
    shelf: "TECH-A1",
    coverUrl: "https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80",
    description: "A practical guide to durable engineering habits and judgment."
  },
  {
    title: "Thinking in Systems",
    author: "Donella H. Meadows",
    isbn: "9781603580557",
    year: 2008,
    category: "Operations",
    tags: "systems,operations,management",
    shelf: "OPS-B2",
    coverUrl: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=900&q=80",
    description: "A clear introduction to feedback loops, incentives, and systemic thinking."
  },
  {
    title: "Inspired",
    author: "Marty Cagan",
    isbn: "9781119387503",
    year: 2017,
    category: "Product",
    tags: "product,discovery,saas",
    shelf: "PROD-C3",
    coverUrl: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=80",
    description: "Lessons on building technology products customers value."
  },
  {
    title: "Designing Data-Intensive Applications",
    author: "Martin Kleppmann",
    isbn: "9781449373320",
    year: 2017,
    category: "Architecture",
    tags: "data,architecture,reliability",
    shelf: "TECH-D4",
    coverUrl: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80",
    description: "Deep treatment of data systems, consistency, and resilience."
  },
  {
    title: "The Lean Startup",
    author: "Eric Ries",
    isbn: "9780307887894",
    year: 2011,
    category: "Business",
    tags: "experiments,startup,metrics",
    shelf: "BIZ-E5",
    coverUrl: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80",
    description: "A framework for validated learning and iterative product development."
  },
  {
    title: "Foundation",
    author: "Isaac Asimov",
    isbn: "9780553293357",
    year: 1951,
    category: "Science Fiction",
    tags: "science-fiction,foundation,classic,series",
    shelf: "FIC-A1",
    coverUrl: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=900&q=80",
    description: "The first book in Asimov's Foundation series, following psychohistory and the fall of empire."
  },
  {
    title: "Batman: The Long Halloween",
    author: "Jeph Loeb, Tim Sale",
    isbn: "9781401232597",
    year: 1996,
    category: "Graphic Novel",
    tags: "batman,graphic-novel,comics,mystery",
    shelf: "GN-B1",
    coverUrl: "https://images.unsplash.com/photo-1612036782180-6f0b6cd846fe?auto=format&fit=crop&w=900&q=80",
    description: "A landmark Batman mystery following a year-long case across Gotham's criminal underworld."
  }
];

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.aiSuggestion.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.bookCopy.deleteMany();
  await prisma.book.deleteMany();
  await prisma.patron.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.user.deleteMany();

  for (const user of users) {
    await prisma.user.create({ data: user });
  }

  const patron = await prisma.patron.create({
    data: {
      name: "Maya Patel",
      email: "maya.patel@example.com",
      phone: "+1 555 0142"
    }
  });

  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@libraryops.test" } });

  for (const [index, book] of books.entries()) {
    const created = await prisma.book.create({
      data: {
        ...book,
        copies: {
          create: [
            { barcode: `LO-${String(index + 1).padStart(4, "0")}-A`, status: "AVAILABLE", condition: "GOOD" },
            { barcode: `LO-${String(index + 1).padStart(4, "0")}-B`, status: index === 1 ? "CHECKED_OUT" : "AVAILABLE", condition: "GOOD" }
          ]
        }
      },
      include: { copies: true }
    });

    if (index === 1) {
      await prisma.loan.create({
        data: {
          copyId: created.copies[1].id,
          patronId: patron.id,
          userId: admin.id,
          status: "ACTIVE",
          checkoutAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
          dueAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
          notes: "Seeded overdue example for dashboard demo."
        }
      });
    }
  }

  await prisma.auditLog.create({
    data: {
      action: "SEED_DEMO_DATA",
      entity: "System",
      entityId: "seed",
      actorEmail: "system@libraryops.test",
      metadata: JSON.stringify({ books: books.length, users: users.length })
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
