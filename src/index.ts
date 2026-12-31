export function greet(name: string): string {
  return `Hello, ${name}!`;
}

declare const process: { argv: string[] };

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
  console.log(greet("world"));
}
