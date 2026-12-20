declare module 'unzipper' {
  import { Transform } from 'stream';

  interface Entry {
    path: string;
    type: 'Directory' | 'File';
    size: number;
    buffer(): Promise<Buffer>;
    pipe(stream: Transform): void;
    autodrain(): void;
  }

  interface Parse extends Transform {
    on(event: 'entry', listener: (entry: Entry) => void): this;
    on(event: 'close', listener: () => void): this;
    on(event: 'error', listener: (err: Error) => void): this;
  }

  export function Parse(): Parse;
}
