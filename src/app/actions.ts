"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { suggestCatalogMetadata } from "@/lib/ai";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { isAllowedOauthEmail } from "@/lib/roles";
import { requirePermission, requireSignedIn } from "@/lib/session";

function stringValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalInt(formData: FormData, key: string) {
  const value = stringValue(formData, key);
  if (!value) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function demoLoginAction(formData: FormData) {
  if (process.env.DEMO_AUTH !== "true") {
    throw new Error("Demo login is disabled for this deployment.");
  }

  await signIn("credentials", {
    email: stringValue(formData, "email"),
    password: "demo-pass",
    redirectTo: "/dashboard"
  });
}

export async function githubLoginAction() {
  await signIn("github", { redirectTo: "/dashboard" });
}

export async function googleLoginAction() {
  await signIn("google", { redirectTo: "/dashboard" });
}

export async function facebookLoginAction() {
  await signIn("facebook", { redirectTo: "/dashboard" });
}

export async function emailLoginAction(formData: FormData) {
  const email = stringValue(formData, "email").toLowerCase();

  if (!isAllowedOauthEmail(email)) {
    throw new Error("This email is not allowed to access LibraryOps.");
  }

  await signIn("nodemailer", {
    email,
    redirectTo: "/dashboard"
  });
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

export async function createBookAction(formData: FormData) {
  const { user } = await requirePermission("manageBooks");
  const title = stringValue(formData, "title");
  const author = stringValue(formData, "author");

  if (!title || !author) {
    throw new Error("Title and author are required.");
  }

  const book = await prisma.book.create({
    data: {
      title,
      author,
      isbn: stringValue(formData, "isbn") || null,
      year: optionalInt(formData, "year"),
      category: stringValue(formData, "category") || "General Collection",
      tags: stringValue(formData, "tags"),
      shelf: stringValue(formData, "shelf") || "GEN-NEW",
      coverUrl: stringValue(formData, "coverUrl") || null,
      description: stringValue(formData, "description") || null,
      copies: {
        create: {
          barcode: stringValue(formData, "barcode") || `LO-${Date.now()}`,
          condition: "GOOD",
          status: "AVAILABLE"
        }
      }
    }
  });

  await audit({
    action: "CREATE_BOOK",
    entity: "Book",
    entityId: book.id,
    actorEmail: user.email,
    metadata: { title: book.title, author: book.author }
  });

  revalidatePath("/catalog");
  redirect(`/catalog/${book.id}`);
}

export async function updateBookAction(bookId: string, formData: FormData) {
  const { user } = await requirePermission("manageBooks");
  const book = await prisma.book.update({
    where: { id: bookId },
    data: {
      title: stringValue(formData, "title"),
      author: stringValue(formData, "author"),
      isbn: stringValue(formData, "isbn") || null,
      year: optionalInt(formData, "year"),
      category: stringValue(formData, "category") || "General Collection",
      tags: stringValue(formData, "tags"),
      shelf: stringValue(formData, "shelf") || "GEN-NEW",
      coverUrl: stringValue(formData, "coverUrl") || null,
      description: stringValue(formData, "description") || null
    }
  });

  await audit({
    action: "UPDATE_BOOK",
    entity: "Book",
    entityId: book.id,
    actorEmail: user.email,
    metadata: { title: book.title }
  });

  revalidatePath("/catalog");
  revalidatePath(`/catalog/${book.id}`);
}

export async function deleteBookAction(bookId: string) {
  const { user } = await requirePermission("deleteBooks");
  await prisma.book.delete({ where: { id: bookId } });
  await audit({
    action: "DELETE_BOOK",
    entity: "Book",
    entityId: bookId,
    actorEmail: user.email
  });
  revalidatePath("/catalog");
  redirect("/catalog");
}

export async function addCopyAction(bookId: string, formData: FormData) {
  const { user } = await requirePermission("manageBooks");
  const copy = await prisma.bookCopy.create({
    data: {
      bookId,
      barcode: stringValue(formData, "barcode") || `LO-${Date.now()}`,
      condition: stringValue(formData, "condition") || "GOOD",
      status: "AVAILABLE"
    }
  });
  await audit({
    action: "ADD_COPY",
    entity: "BookCopy",
    entityId: copy.id,
    actorEmail: user.email,
    metadata: { bookId, barcode: copy.barcode }
  });
  revalidatePath(`/catalog/${bookId}`);
}

export async function checkoutAction(formData: FormData) {
  const { user } = await requirePermission("manageLoans");
  const copyId = stringValue(formData, "copyId");
  const patronEmail = user.email.toLowerCase();
  const patronName = user.name ?? user.email;

  if (!copyId) {
    throw new Error("Choose a copy to check out.");
  }

  const copy = await prisma.bookCopy.findUnique({ where: { id: copyId }, include: { book: true } });
  if (!copy || copy.status !== "AVAILABLE") {
    throw new Error("Only available copies can be checked out.");
  }

  const patron = await prisma.patron.upsert({
    where: { email: patronEmail },
    update: { name: patronName },
    create: { email: patronEmail, name: patronName }
  });

  const dueAt = new Date();
  dueAt.setDate(dueAt.getDate() + Number.parseInt(stringValue(formData, "days") || "14", 10));

  const loan = await prisma.loan.create({
    data: {
      copyId,
      patronId: patron.id,
      userId: user.id,
      status: "ACTIVE",
      dueAt,
      notes: stringValue(formData, "notes") || null
    }
  });

  await prisma.bookCopy.update({ where: { id: copyId }, data: { status: "CHECKED_OUT" } });
  await audit({
    action: "CHECKOUT_COPY",
    entity: "Loan",
    entityId: loan.id,
    actorEmail: user.email,
    metadata: { copyId, patronEmail, title: copy.book.title, dueAt }
  });

  revalidatePath("/circulation");
  revalidatePath("/catalog");
}

export async function checkinAction(loanId: string) {
  const { user } = await requirePermission("manageLoans");
  const existingLoan = await prisma.loan.findUnique({
    where: { id: loanId },
    include: { user: true }
  });

  if (!existingLoan || existingLoan.status !== "ACTIVE") {
    throw new Error("Only active loans can be checked in.");
  }

  if (user.role !== "ADMIN" && existingLoan.user?.email !== user.email) {
    throw new Error("You can only check in books borrowed with your account.");
  }

  const loan = await prisma.loan.update({
    where: { id: loanId },
    data: { status: "RETURNED", returnedAt: new Date() },
    include: { copy: true }
  });
  await prisma.bookCopy.update({ where: { id: loan.copyId }, data: { status: "AVAILABLE" } });
  await audit({
    action: "CHECKIN_COPY",
    entity: "Loan",
    entityId: loan.id,
    actorEmail: user.email,
    metadata: { copyId: loan.copyId }
  });
  revalidatePath("/circulation");
  revalidatePath("/catalog");
}

export async function createAiSuggestionAction(formData: FormData) {
  const { user } = await requirePermission("useAi");
  const input = stringValue(formData, "input");
  const suggestion = await suggestCatalogMetadata(input);

  await prisma.aiSuggestion.create({
    data: {
      type: "CATALOGER",
      input,
      output: JSON.stringify(suggestion),
      confidence: suggestion.confidence,
      actorEmail: user.email
    }
  });

  const params = new URLSearchParams({ suggestion: JSON.stringify(suggestion), input });
  redirect(`/ai?${params.toString()}`);
}

export async function ensureSignedInAction() {
  await requireSignedIn();
}
