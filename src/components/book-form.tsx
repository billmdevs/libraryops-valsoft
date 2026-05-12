import type { Book } from "@prisma/client";

export function BookForm({
  action,
  book,
  submitLabel = "Save book"
}: {
  action: (formData: FormData) => Promise<void>;
  book?: Partial<Book>;
  submitLabel?: string;
}) {
  return (
    <form action={action} className="form-grid">
      <label>
        Title
        <input name="title" defaultValue={book?.title ?? ""} required />
      </label>
      <label>
        Author
        <input name="author" defaultValue={book?.author ?? ""} required />
      </label>
      <label>
        ISBN
        <input name="isbn" defaultValue={book?.isbn ?? ""} />
      </label>
      <label>
        Year
        <input name="year" type="number" defaultValue={book?.year ?? ""} />
      </label>
      <label>
        Category
        <input name="category" defaultValue={book?.category ?? "General Collection"} />
      </label>
      <label>
        Tags
        <input name="tags" defaultValue={book?.tags ?? ""} placeholder="ai, operations, saas" />
      </label>
      <label>
        Shelf
        <input name="shelf" defaultValue={book?.shelf ?? "GEN-NEW"} />
      </label>
      <label>
        Cover URL
        <input name="coverUrl" defaultValue={book?.coverUrl ?? ""} />
      </label>
      {!book?.id ? (
        <label>
          First copy barcode
          <input name="barcode" placeholder="LO-0006-A" />
        </label>
      ) : null}
      <label className="span-2">
        Description
        <textarea name="description" rows={4} defaultValue={book?.description ?? ""} />
      </label>
      <button className="primary-button span-2" type="submit">
        {submitLabel}
      </button>
    </form>
  );
}
