import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface Book {
  id: string;
  title: string;
  author: string;
  borrowed: boolean;
  archived: boolean;
}

/** Default persistence file: `data.json` next to `src/` (project root). */
export function defaultDataFilePath(): string {
  return fileURLToPath(new URL("../data.json", import.meta.url));
}

function isBook(value: unknown): value is Book {
  if (typeof value !== "object" || value === null) return false;
  const book = value as Record<string, unknown>;
  return (
    typeof book.id === "string" &&
    typeof book.title === "string" &&
    typeof book.author === "string" &&
    typeof book.borrowed === "boolean" &&
    (book.archived === undefined || typeof book.archived === "boolean")
  );
}

function parsePersisted(text: string): Book[] {
  try {
    const parsed: unknown = JSON.parse(text);
    const books: unknown[] = Array.isArray(parsed)
      ? parsed
      : typeof parsed === "object" && parsed !== null && Array.isArray((parsed as { books?: unknown }).books)
        ? ((parsed as { books: unknown[] }).books as unknown[])
        : [];
    return books
      .filter(isBook)
      .map((book) => ({ ...book, archived: book.archived ?? false }));
  } catch {
    return [];
  }
}

/**
 * Book catalogue. Without a `filePath` it is purely in-memory (the
 * behaviour the test factories rely on). With a `filePath`, saved books
 * are loaded on construction and the file is rewritten synchronously on
 * every mutation, so state survives a restart.
 */
export class BookStore {
  private readonly books = new Map<string, Book>();
  private readonly filePath: string | undefined;

  constructor(filePath?: string) {
    this.filePath = filePath;
    if (filePath !== undefined && existsSync(filePath)) {
      for (const book of parsePersisted(readFileSync(filePath, "utf8"))) {
        this.books.set(book.id, book);
      }
    }
  }

  private persist(): void {
    if (this.filePath === undefined) return;
    mkdirSync(dirname(this.filePath), { recursive: true });
    writeFileSync(this.filePath, `${JSON.stringify(this.list(), null, 2)}\n`, "utf8");
  }

  create(title: string, author: string): Book {
    const book: Book = { id: randomUUID(), title, author, borrowed: false, archived: false };
    this.books.set(book.id, book);
    this.persist();
    return { ...book };
  }

  list(): Book[] {
    return [...this.books.values()].map((book) => ({ ...book }));
  }

  /** Case-insensitive substring search over title and author. */
  search(q: string): Book[] {
    const needle = q.toLowerCase();
    return this.list().filter(
      (book) =>
        book.title.toLowerCase().includes(needle) ||
        book.author.toLowerCase().includes(needle),
    );
  }

  getById(id: string): Book | undefined {
    const book = this.books.get(id);
    return book ? { ...book } : undefined;
  }

  setBorrowed(id: string, borrowed: boolean): Book | undefined {
    const book = this.books.get(id);
    if (!book) return undefined;
    book.borrowed = borrowed;
    this.persist();
    return { ...book };
  }

  setArchived(id: string, archived: boolean): Book | undefined {
    const book = this.books.get(id);
    if (!book) return undefined;
    book.archived = archived;
    this.persist();
    return { ...book };
  }

  delete(id: string): boolean {
    if (!this.books.delete(id)) return false;
    this.persist();
    return true;
  }
}
