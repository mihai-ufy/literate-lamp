import { createHandler, createServerInstance } from "./server.ts";
import { BookStore, defaultDataFilePath } from "./store.ts";

export function greet(name: string): string {
  return `Hello, ${name}!`;
}

declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
};

declare global {
  interface ImportMeta {
    url: string;
  }
  var URL: new (url: string) => { href: string };
  var console: { log(...args: unknown[]): void };
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  // Startup loads data.json (if present); every mutation rewrites it.
  const store = new BookStore(defaultDataFilePath());
  createServerInstance(createHandler(store)).listen(port, () => {
    console.log(`Lamp Library listening on http://localhost:${port}`);
  });
}
