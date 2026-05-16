"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { signIn, signOut } from "@/auth";
import { catalogSuggestionSchema, suggestCatalogMetadata } from "@/lib/ai";
import { audit } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requirePermission, requireSignedIn } from "@/lib/session";
import { friendlyError, formString, parseBookInput, parseCheckoutInput, parseCopyInput } from "@/lib/validation";

function stringValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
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

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}

function generatedBarcode(prefix = "LO") {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function throwAppError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const fields = Array.isArray(error.meta?.target) ? error.meta.target.join(", ") : "unique field";
    throw new Error(`A record with that ${fields} already exists.`);
  }

  throw new Error(friendlyError(error));
}

export async function createBookAction(formData: FormData) {
  const { user } = await requirePermission("manageBooks");
  let bookId = "";

  try {
    const bookInput = parseBookInput(formData);
    const copyInput = parseCopyInput(formData, generatedBarcode());

    const book = await prisma.book.create({
      data: {
        ...bookInput,
        copies: {
          create: {
            barcode: copyInput.barcode,
            condition: copyInput.condition,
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

    bookId = book.id;
    revalidatePath("/catalog");
  } catch (error) {
    throwAppError(error);
  }

  redirect(`/catalog/${bookId}`);
}

export async function updateBookAction(bookId: string, formData: FormData) {
  const { user } = await requirePermission("manageBooks");

  try {
    const input = parseBookInput(formData);
    const book = await prisma.book.update({
      where: { id: bookId },
      data: input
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
  } catch (error) {
    throwAppError(error);
  }
}

export async function deleteBookAction(bookId: string) {
  const { user } = await requirePermission("deleteBooks");

  const activeLoans = await prisma.loan.count({
    where: { status: "ACTIVE", copy: { bookId } }
  });

  if (activeLoans > 0) {
    throw new Error("Books with active loans cannot be deleted. Check in all copies first.");
  }

  try {
    await prisma.book.delete({ where: { id: bookId } });
    await audit({
      action: "DELETE_BOOK",
      entity: "Book",
      entityId: bookId,
      actorEmail: user.email
    });
    revalidatePath("/catalog");
  } catch (error) {
    throwAppError(error);
  }

  redirect("/catalog");
}

export async function addCopyAction(bookId: string, formData: FormData) {
  const { user } = await requirePermission("manageBooks");

  try {
    const input = parseCopyInput(formData);
    const copy = await prisma.bookCopy.create({
      data: {
        bookId,
        barcode: input.barcode,
        condition: input.condition,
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
  } catch (error) {
    throwAppError(error);
  }
}

export async function checkoutAction(formData: FormData) {
  const { user } = await requirePermission("manageLoans");

  try {
    const input = parseCheckoutInput(formData);
    const patronEmail = user.email.toLowerCase();
    const patronName = user.name ?? user.email;
    const dueAt = new Date();
    dueAt.setDate(dueAt.getDate() + input.days);

    await prisma.$transaction(async (tx) => {
      const copy = await tx.bookCopy.findUnique({ where: { id: input.copyId }, include: { book: true } });
      if (!copy) throw new Error("Copy not found.");

      const claimed = await tx.bookCopy.updateMany({
        where: { id: input.copyId, status: "AVAILABLE" },
        data: { status: "CHECKED_OUT" }
      });

      if (claimed.count !== 1) {
        throw new Error("Only available copies can be checked out.");
      }

      const patron = await tx.patron.upsert({
        where: { email: patronEmail },
        update: { name: patronName },
        create: { email: patronEmail, name: patronName }
      });

      const loan = await tx.loan.create({
        data: {
          copyId: input.copyId,
          patronId: patron.id,
          userId: user.id,
          status: "ACTIVE",
          dueAt,
          notes: input.notes || null
        }
      });

      await tx.auditLog.create({
        data: {
          action: "CHECKOUT_COPY",
          entity: "Loan",
          entityId: loan.id,
          actorEmail: user.email,
          metadata: JSON.stringify({ copyId: input.copyId, patronEmail, title: copy.book.title, dueAt })
        }
      });
    });

    revalidatePath("/circulation");
    revalidatePath("/catalog");
  } catch (error) {
    throwAppError(error);
  }
}

export async function checkinAction(loanId: string) {
  const { user } = await requirePermission("manageLoans");

  try {
    await prisma.$transaction(async (tx) => {
      const existingLoan = await tx.loan.findUnique({
        where: { id: loanId },
        include: { user: true }
      });

      if (!existingLoan || existingLoan.status !== "ACTIVE") {
        throw new Error("Only active loans can be checked in.");
      }

      if (user.role !== "ADMIN" && existingLoan.userId !== user.id) {
        throw new Error("You can only check in books borrowed with your account.");
      }

      const updated = await tx.loan.updateMany({
        where: { id: loanId, status: "ACTIVE" },
        data: { status: "RETURNED", returnedAt: new Date() }
      });

      if (updated.count !== 1) {
        throw new Error("This loan has already been returned.");
      }

      await tx.bookCopy.update({ where: { id: existingLoan.copyId }, data: { status: "AVAILABLE" } });
      await tx.auditLog.create({
        data: {
          action: "CHECKIN_COPY",
          entity: "Loan",
          entityId: loanId,
          actorEmail: user.email,
          metadata: JSON.stringify({ copyId: existingLoan.copyId })
        }
      });
    });

    revalidatePath("/circulation");
    revalidatePath("/catalog");
  } catch (error) {
    throwAppError(error);
  }
}

export async function createAiSuggestionAction(formData: FormData) {
  const { user } = await requirePermission("useAi");
  const input = formString(formData, "input").trim();
  if (!input) throw new Error("Enter catalog notes before generating a suggestion.");

  const suggestion = await suggestCatalogMetadata(input);

  const created = await prisma.aiSuggestion.create({
    data: {
      type: "CATALOGER",
      input,
      output: JSON.stringify(suggestion),
      confidence: suggestion.confidence,
      actorEmail: user.email
    }
  });

  const params = new URLSearchParams({ suggestionId: created.id });
  redirect(`/ai?${params.toString()}`);
}

export async function approveAiSuggestionAction(suggestionId: string) {
  const { user } = await requirePermission("manageBooks");
  let bookId = "";

  try {
    const suggestion = await prisma.aiSuggestion.findUnique({ where: { id: suggestionId } });
    if (!suggestion) throw new Error("AI suggestion not found.");
    if (suggestion.status === "APPROVED") throw new Error("This AI suggestion has already been approved.");

    const parsed = catalogSuggestionSchema.parse(JSON.parse(suggestion.output));
    const book = await prisma.$transaction(async (tx) => {
      const created = await tx.book.create({
        data: {
          title: parsed.title,
          author: parsed.author,
          isbn: parsed.isbn || null,
          year: parsed.year ?? null,
          category: parsed.category,
          tags: parsed.tags.join(","),
          shelf: parsed.shelf,
          description: parsed.description,
          copies: {
            create: {
              barcode: generatedBarcode("AI"),
              condition: "GOOD",
              status: "AVAILABLE"
            }
          }
        }
      });

      await tx.aiSuggestion.update({
        where: { id: suggestion.id },
        data: { status: "APPROVED", bookId: created.id }
      });

      await tx.auditLog.create({
        data: {
          action: "APPROVE_AI_CATALOG_SUGGESTION",
          entity: "AiSuggestion",
          entityId: suggestion.id,
          actorEmail: user.email,
          metadata: JSON.stringify({ bookId: created.id, title: created.title })
        }
      });

      return created;
    });

    revalidatePath("/ai");
    revalidatePath("/catalog");
    bookId = book.id;
  } catch (error) {
    throwAppError(error);
  }

  redirect(`/catalog/${bookId}`);
}

export async function ensureSignedInAction() {
  await requireSignedIn();
}
