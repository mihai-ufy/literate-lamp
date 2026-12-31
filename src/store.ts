import { randomUUID } from "node:crypto";

export interface Book {
  id: string;
  title: string;
  author: string;
  borrowed: boolean;
}

/** In-memory book catalogue. A fresh instance is an empty catalogue. */
export class BookStore {
  private readonly books = new Map<string, Book>();

  create(title: string, author: string): Book {
    const book: Book = { id: randomUUID(), title, author, borrowed: false };
    this.books.set(book.id, book);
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
    return { ...book };
  }
}
