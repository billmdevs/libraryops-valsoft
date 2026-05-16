import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const envFile = process.env.ENV_FILE;
if (envFile) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!match) continue;
    const [, key, raw] = match;
    process.env[key] ??= raw.replace(/^"|"$/g, "");
  }
}

process.env.DATABASE_URL ??= "file:./dev.db";

const prisma = new PrismaClient();

const demoBooks = [
  {
    title: "Foundation",
    author: "Isaac Asimov",
    isbn: "9780553293357",
    year: 1951,
    category: "Science Fiction",
    tags: "science-fiction,foundation,classic,series",
    shelf: "FIC-A1",
    coverUrl: "https://images.unsplash.com/photo-1516979187457-637abb4f9353?auto=format&fit=crop&w=900&q=80",
    description: "The first book in Asimov's Foundation series, following psychohistory and the fall of empire.",
    barcode: "LO-FND-0001"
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
    description: "A landmark Batman mystery following a year-long case across Gotham's criminal underworld.",
    barcode: "LO-BAT-0001"
  }
];

async function main() {
  for (const book of demoBooks) {
    const { barcode, ...data } = book;
    const savedBook = await prisma.book.upsert({
      where: { isbn: data.isbn },
      update: data,
      create: {
        ...data
      }
    });

    await prisma.bookCopy.upsert({
      where: { barcode },
      update: {
        bookId: savedBook.id,
        status: "AVAILABLE",
        condition: "GOOD"
      },
      create: {
        barcode,
        bookId: savedBook.id,
        status: "AVAILABLE",
        condition: "GOOD"
      }
    });
  }

  console.log(`Upserted ${demoBooks.length} demo books.`);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
