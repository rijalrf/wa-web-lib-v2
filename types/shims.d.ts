declare module "dotenv" {
  const dotenv: { config: (options?: Record<string, unknown>) => void };
  export default dotenv;
}

declare module "express" {
  export interface Request {
    body?: any;
    params: Record<string, any>;
    query: Record<string, any>;
    headers: Record<string, string | string[] | undefined>;
  }
  export interface Response {
    json(body: any): Response;
    status(code: number): Response;
    send(body?: any): Response;
    setHeader(name: string, value: string): void;
  }
  export type NextFunction = (...args: any[]) => void;
  export interface ExpressApp {
    use(...handlers: any[]): ExpressApp;
    get(path: string, handler: any): ExpressApp;
    post(path: string, handler: any): ExpressApp;
    listen(
      port: number,
      hostname?: string | (() => void),
      callback?: () => void
    ): any;
  }
  export interface ExpressFactory {
    (): ExpressApp;
    json(): any;
  }
  const express: ExpressFactory;
  export default express;
}

declare module "qrcode" {
  export function toString(
    text: string,
    options?: { type?: string; margin?: number }
  ): Promise<string>;
  const QR: { toString: typeof toString };
  export default QR;
}

declare module "qrcode-terminal" {
  const terminal: { generate(text: string, opts?: Record<string, unknown>): void };
  export default terminal;
}

declare module "@whiskeysockets/baileys" {
  export type AnyMessageContent = any;
  export const DisconnectReason: Record<string, number | string>;
  export type WAMessage = any;
  export interface WASocket {
    ev: { on(event: string, handler: (...args: any[]) => void): void };
    sendMessage(jid: string, content: AnyMessageContent): Promise<any>;
    logout(): Promise<void>;
    end?(reason?: string): void;
    ws?: { close: () => void };
    user?: { id?: string };
  }
  export function fetchLatestBaileysVersion(): Promise<{
    version: [number, number, number];
    isLatest: boolean;
  }>;
  export function jidNormalizedUser(jid: string): string;
  export function useMultiFileAuthState(
    dir: string
  ): Promise<{ state: any; saveCreds: () => Promise<void> }>;
  export default function makeWASocket(options: Record<string, unknown>): WASocket;
  export { WASocket };
}

declare module "pino" {
  interface Logger {
    info(obj: any, msg?: string): void;
    warn(obj: any, msg?: string): void;
    error(obj: any, msg?: string): void;
    child(bindings: Record<string, unknown>): Logger;
  }
  interface DestinationStream {
    write(chunk: any): void;
  }
  interface PinoFactory {
    (
      options?: Record<string, unknown>,
      destination?: DestinationStream
    ): Logger;
    stdTimeFunctions: { epochTime: () => number };
  }
  const pino: PinoFactory;
  export default pino;
}

declare module "fs/promises" {
  export const mkdir: (...args: any[]) => Promise<any>;
  export const rm: (...args: any[]) => Promise<any>;
  export const rename: (...args: any[]) => Promise<any>;
  export const readdir: (...args: any[]) => Promise<any>;
  export const stat: (...args: any[]) => Promise<any>;
  export const statfs: (...args: any[]) => Promise<any>;
  export const readFile: (...args: any[]) => Promise<any>;
  export const writeFile: (...args: any[]) => Promise<any>;
}

declare module "os" {
  export function hostname(): string;
  export function totalmem(): number;
  export function freemem(): number;
  export function loadavg(): [number, number, number];
  export function uptime(): number;
  export function cpus():
    | Array<{ model: string; speed?: number; times?: Record<string, number> }>
    | undefined;
}

declare module "node:stream" {
  export class Writable {
    constructor(options?: {
      write?: (
        chunk: any,
        encoding: string,
        callback: (error?: Error | null) => void
      ) => void;
    });
    write(chunk: any, encoding?: string, callback?: (error?: Error | null) => void): boolean;
    end(): void;
  }
}

declare module "node:util" {
  export function inspect(value: unknown, options?: Record<string, unknown>): string;
}

declare const process: {
  env: Record<string, string | undefined>;
  [key: string]: any;
};

declare const Buffer: any;

declare namespace NodeJS {
  type Timeout = number;
}
